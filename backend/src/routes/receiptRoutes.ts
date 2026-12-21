import { Router, raw } from 'express';
import { protect } from '../middleware/auth.js';

const router = Router();
const photo = raw({ type: ['image/jpeg', 'image/png'], limit: '5mb', inflate: false });

// Фото передаём только локальному сервису, без записи на диск и без создания операции.
router.post('/scan', protect, (req, res, next) => {
  photo(req, res, (error) => {
    if (error) {
      const tooLarge = error.status === 413;
      res.status(tooLarge ? 413 : 400).json({
        message: tooLarge ? 'Фото больше 5 МБ.' : 'Не удалось прочитать фотографию.',
      });
      return;
    }
    next();
  });
}, async (req, res) => {
  if (!Buffer.isBuffer(req.body) || !req.body.length) {
    res.status(415).json({ message: 'Выберите фотографию в формате JPEG или PNG.' });
    return;
  }
  try {
    const response = await fetch('http://127.0.0.1:8765/scan', {
      method: 'POST',
      headers: { 'Content-Type': req.get('Content-Type')! },
      body: new Uint8Array(req.body),
      signal: AbortSignal.timeout(30000),
    });
    if (response.ok) {
      res.json(await response.json());
    } else if ([413, 422, 429].includes(response.status)) {
      const data = await response.json() as { detail: string };
      res.status(response.status).json({ message: data.detail });
    } else {
      res.status(502).json({ message: 'Ошибка обработки чека. Попробуйте другое фото.' });
    }
  } catch {
    res.status(503).json({ message: 'Сервис распознавания недоступен. Можно ввести расход вручную.' });
  }
});

export default router;
