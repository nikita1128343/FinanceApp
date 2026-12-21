import re
from datetime import date


STORES = {
    "Продукты": ("Пятёрочка", "Магнит", "Перекрёсток", "Лента", "Ашан", "ВкусВилл", "Дикси", "О'Кей"),
    "Транспорт": ("Лукойл", "Газпромнефть", "Роснефть", "Татнефть"),
    "Здоровье": ("Аптека", "Вита", "Ригла", "Горздрав"),
    "Кафе и рестораны": ("Бургер Кинг", "Додо Пицца", "Вкусно и точка", "Ростикс"),
    "Электроника": ("DNS", "ДНС", "М.Видео", "Эльдорадо"),
}
TOTAL = re.compile(r"^(?:сумма\s+к\s+оплате|к\s+оплате|итог[о0]?|всего\s+к\s+оплате)(?!\w)", re.I)
LOOKALIKES = str.maketrans("OTAKEMC", "ОТАКЕМС")
PRICE = re.compile(r"(?<![\d.,-])(\d{1,3}(?: \d{3})+|\d{1,8})(?:[.,]\s*(\d{2}))?\s*(?:₽|р\.?|руб\.?)?$", re.I)
DATE = re.compile(r"(?<!\d)(\d{2})\s*[./-]\s*(\d{2})(?:\s*[./-]\s*| (?=20\d{2}))(20\d{2}|\d{2})(?!\d)")


def read_date(lines):
    for line in lines:
        for day, month, year in DATE.findall(line):
            try:
                return date(int(year[-2:]) + 2000, int(month), int(day)).isoformat()
            except ValueError:
                continue
    return None


def read_store(lines):
    header = lines[:6]
    for line in header:
        normalized = re.sub(r"\W+", " ", line.lower().replace("ё", "е"))
        for category, stores in STORES.items():
            for name in stores:
                key = re.sub(r"\W+", " ", name.lower().replace("ё", "е"))
                if f" {key} " in f" {normalized} ":
                    return name, category
    for line in header:
        if re.match(r"^(?:ООО|АО|ИП|магазин|кафе)\s", line, re.I):
            return line[:80], None
    if header and re.fullmatch(r"[A-Za-zА-Яа-яЁё '«».-]{3,60}", header[0]) and not re.search(
        r"чек|приход|продажа|касс|оплат|итог|скидк|сумма|возврат|фискал", header[0], re.I
    ):
        return header[0], None
    return None, None


def read_total(lines):
    totals = set()
    for i, line in enumerate(lines):
        # В одном слове распознаватель может смешать латиницу и кириллицу.
        label = TOTAL.match(line.upper().translate(LOOKALIKES))
        if not label:
            continue
        value = line[label.end():].strip(" :=*")
        if not value and i + 1 < len(lines):
            value = lines[i + 1].lstrip(" :=*")
        match = PRICE.fullmatch(value)
        if match:
            cents = int(match[1].replace(" ", "")) * 100 + int(match[2] or 0)
            if cents > 0:
                totals.add(cents)
    # При противоречивых итогах сумму должен проверить пользователь.
    return totals.pop() / 100 if len(totals) == 1 else None


def parse_receipt(lines):
    lines = [" ".join(line.split()) for line in lines if line.strip()]
    if any(re.search(r"возврат\s+прихода", line, re.I) for line in lines):
        raise ValueError("Это чек возврата. Введите операцию вручную.")
    amount = read_total(lines)
    if not amount and not any(re.search(r"\b(?:чек|фискальный|касса|приход|итог[о0]?|оплате)\b", s, re.I) for s in lines):
        raise ValueError("Чек не найден. Снимите его целиком при хорошем освещении.")

    store, category = read_store(lines)
    items = []
    for line in lines:
        if TOTAL.match(line.upper().translate(LOOKALIKES)):
            break
        match = PRICE.search(line)
        if not match or not match[2] or DATE.search(line):
            continue
        name = line[:match.start()].strip(" :=*")
        if re.search(r"[а-яёa-z]{2}", name, re.I) and not re.search(
            r"скидк|ндс|бонус|подытог|сумма|руб|налич|оплат|сдача|цена", name, re.I
        ):
            items.append(name[:60])
    return {"store": store, "amount": amount, "date": read_date(lines),
            "category": category, "items": items[:30]}
