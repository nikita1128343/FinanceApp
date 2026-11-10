// Неофициальное, но стабильное JSON-зеркало курсов ЦБ РФ.
// Источник: https://www.cbr-xml-daily.ru/ (CORS разрешён).
// Для production можно заменить на официальный XML API ЦБ:
// https://www.cbr.ru/scripts/XML_daily.asp?date_req=DD/MM/YYYY

export interface CbrRate {
 CharCode: string;   // USD, EUR, CNY ...
  Nominal: number;    // номинал (обычно 1)
  Name: string;       // "Доллар США"
  Value: number;      // курс в рублях
}

export interface CbrResponse {
  Date: string;
  Valute: Record<string, CbrRate>;
}

const CBR_URL = 'https://www.cbr-xml-daily.ru/daily_json.js';

let cached: { data: CbrResponse; ts: number } | null = null;
const CACHE_TTL = 30 * 60 * 1000; // 30 минут

export const fetchCbrRates = async (): Promise<CbrResponse> => {
  if (cached && Date.now() - cached.ts < CACHE_TTL) return cached.data;
  const res = await fetch(CBR_URL);
  if (!res.ok) throw new Error('Не удалось загрузить курсы ЦБ РФ');
  const data = await res.json();
  cached = { data, ts: Date.now() };
  return data;
};

// Получить курс конкретной валюты (USD/EUR/CNY)
export const getRate = async (code: string): Promise<CbrRate | null> => {
  const data = await fetchCbrRates();
  return data.Valute[code] ?? null;
};