import asyncio
import os
from contextlib import asynccontextmanager
from io import BytesIO
from pathlib import Path

import cv2
import easyocr
import numpy as np
import torch
from fastapi import FastAPI, HTTPException, Request
from PIL import Image, ImageOps, UnidentifiedImageError
from starlette.concurrency import run_in_threadpool

from receipt import parse_receipt

MODELS = Path(__file__).parent / ".models"
MAX_BYTES = 5 * 1024 * 1024


@asynccontextmanager
async def lifespan(app: FastAPI):
    if not torch.cuda.is_available():
        raise RuntimeError("Для запуска требуется PyTorch с CUDA и доступная видеокарта NVIDIA.")
    os.environ["TORCH_FORCE_WEIGHTS_ONLY_LOAD"] = "1"
    app.state.reader = easyocr.Reader(
        ["ru", "en"], gpu="cuda", model_storage_directory=str(MODELS),
        user_network_directory=str(MODELS / "user_network"), verbose=False,
    )
    app.state.busy = asyncio.Lock()
    yield


app = FastAPI(lifespan=lifespan)


@app.get("/health")
def health():
    return {"device": app.state.reader.device, "gpu": torch.cuda.get_device_name()}


def straighten(gray):
    # Объединяем буквы в строки и оцениваем наклон по нескольким длинным строкам.
    height, width = gray.shape
    ink = cv2.adaptiveThreshold(gray, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
                                cv2.THRESH_BINARY_INV, 31, 15)
    kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (max(9, width // 40), 3))
    contours, _ = cv2.findContours(cv2.dilate(ink, kernel), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    angles = []
    for contour in contours:
        _, (w, h), angle = cv2.minAreaRect(contour)
        if max(w, h) < max(width / 6, 4 * min(w, h)):
            continue
        if w < h:
            angle -= 90
        if abs(angle) < 15:
            angles.append(angle)
    if len(angles) < 3 or abs(np.median(angles)) < 0.7:
        return gray
    rotation = cv2.getRotationMatrix2D((width / 2, height / 2), float(np.median(angles)), 1)
    return cv2.warpAffine(gray, rotation, (width, height), borderValue=255)


def recognize(data):
    try:
        with Image.open(BytesIO(data), formats=["JPEG", "PNG"]) as source:
            if source.width * source.height > 16_000_000:
                raise ValueError("Слишком большое разрешение фотографии.")
            image = ImageOps.exif_transpose(source)
            image.thumbnail((1800, 1800))
            gray = np.asarray(image.convert("L"))
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as error:
        raise ValueError("Не удалось открыть фото. Выберите JPEG или PNG.") from error

    gray = straighten(cv2.normalize(gray, None, 0, 255, cv2.NORM_MINMAX))
    boxes = app.state.reader.readtext(gray, canvas_size=1800, batch_size=4)
    # EasyOCR часто возвращает название слева и цену справа отдельными блоками.
    rows = []
    for box, text, _ in sorted(boxes, key=lambda item: min(y for _, y in item[0])):
        top, bottom = min(y for _, y in box), max(y for _, y in box)
        center = (top + bottom) / 2
        if not rows or abs(center - rows[-1][0]) > (bottom - top) * 0.6:
            rows.append((center, []))
        rows[-1][1].append((min(x for x, _ in box), text))
    return parse_receipt([" ".join(text for _, text in sorted(row)) for _, row in rows])


@app.post("/scan")
async def scan(request: Request):
    if app.state.busy.locked():
        raise HTTPException(429, "Обрабатывается другой чек. Попробуйте через несколько секунд.")
    async with app.state.busy:
        data = bytearray()
        async for chunk in request.stream():
            if len(data) + len(chunk) > MAX_BYTES:
                raise HTTPException(413, "Фото больше 5 МБ.")
            data.extend(chunk)
        try:
            return await run_in_threadpool(recognize, data)
        except ValueError as error:
            raise HTTPException(422, str(error)) from error
