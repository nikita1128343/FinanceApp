import unittest

from receipt import parse_receipt


class ReceiptTests(unittest.TestCase):
    def test_jpeg_missing_separator(self):
        result = parse_receipt(["ПЯТЁРОЧКА", "КАССОВЫЙ ЧЕК", "15.12 2026 18 : 42",
                                "Молоко 89.99", "ИТОГО 504.89", "БЕЗНАЛИЧНЫМИ 504.89"])
        self.assertEqual(result, {"store": "Пятёрочка", "category": "Продукты", "date": "2026-12-15",
                                  "amount": 504.89, "items": ["Молоко"]})

    def test_k_oplate(self):
        result = parse_receipt(["Лукойл", "03/07/26", "К оплате:", "1 234,56 руб.", "СДАЧА 765,44"])
        self.assertEqual(result["amount"], 1234.56)
        self.assertEqual(result["date"], "2026-07-03")
        self.assertEqual(result["category"], "Транспорт")

    def test_missing_and_conflicting_totals(self):
        for lines in [["ЧЕК", "Скидка 10.00", "НДС 20.00", "31.02.2026"],
                      ["ИТОГ 1200", "К ОПЛАТЕ 900.00"], ["ИТОГО НДС 50.00"]]:
            result = parse_receipt(lines)
            self.assertIsNone(result["amount"])
            self.assertIsNone(result["date"])

    def test_unknown_merchant(self):
        result = parse_receipt(["ООО «Маяк»", "ИТОГ = 350,00"])
        self.assertEqual(result["store"], "ООО «Маяк»")
        self.assertIsNone(result["category"])
        self.assertEqual(result["amount"], 350)

    def test_reject_other_images_and_refunds(self):
        for lines in [[], ["Случайный текст"], ["ВОЗВРАТ ПРИХОДА", "ИТОГО 400.00"]]:
            with self.assertRaises(ValueError):
                parse_receipt(lines)
