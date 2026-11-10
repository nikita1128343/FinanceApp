import { Transaction } from '../api/finance';

export const catIdOf = (t: Transaction): string =>
  typeof t.categoryId === 'object' ? t.categoryId._id : t.categoryId;

// Детектор аномалий (leave-one-out): каждая операция сравнивается
// со средним μ и отклонением σ ОСТАЛЬНЫХ операций своей категории.
// Порог: amount > μ + 2σ → операция помечается как аномальная.
export const detectAnomalies = (transactions: Transaction[]): Set<string> => {
  const byCat: Record<string, Transaction[]> = {};
  transactions
    .filter((t) => t.type === 'expense')
    .forEach((t) => {
      const cid = catIdOf(t);
      if (!byCat[cid]) byCat[cid] = [];
      byCat[cid].push(t);
    });

  const ids = new Set<string>();
  Object.values(byCat).forEach((arr) => {
    if (arr.length < 4) return; // мало данных для статистики
    const total = arr.reduce((s, t) => s + t.amount, 0);
    const sq = arr.reduce((s, t) => s + t.amount * t.amount, 0);
    arr.forEach((t) => {
      const n = arr.length - 1;
      const mu = (total - t.amount) / n;
      const variance = (sq - t.amount * t.amount) / n - mu * mu;
      const sigma = Math.sqrt(Math.max(variance, 0));
      if (sigma > 0 && t.amount > mu + 2 * sigma) ids.add(t._id);
    });
  });
  return ids;
};

export interface HealthReport {
  score: number;
  tips: string[];
}

// Индекс финансового здоровья 0–100:
// 40 баллов — норма сбережений (цель: откладывать 20% дохода)
// 30 баллов — соблюдение бюджетов по категориям
// 30 баллов — отсутствие аномальных трат
export const computeHealth = (
  monthTransactions: Transaction[],
  allTransactions: Transaction[],
  incomeTotal: number,
  expenseTotal: number,
  budgets: Record<string, number>,
  categoryTotals: Record<string, number>
): HealthReport => {
  const tips: string[] = [];

  let savingsScore = 0;
  if (incomeTotal > 0) {
    const rate = (incomeTotal - expenseTotal) / incomeTotal;
    savingsScore = Math.max(0, Math.min(rate / 0.2, 1)) * 40;
    if (rate < 0.1) tips.push('Старайся откладывать минимум 10–20% дохода.');
  } else {
    tips.push('В этом месяце нет доходов — индекс считается только по расходам.');
  }

  const limited = Object.entries(budgets).filter(([, v]) => v > 0);
  let budgetScore = 15; // нейтрально, если лимиты не заданы
  if (limited.length > 0) {
    const ok = limited.filter(([cid, limit]) => (categoryTotals[cid] || 0) <= limit).length;
    budgetScore = (ok / limited.length) * 30;
    const over = limited.length - ok;
    if (over > 0) tips.push(`Превышен бюджет в ${over} категор. — пересмотри траты или лимиты.`);
  }

  const anomalies = detectAnomalies(allTransactions);
  const monthAnomalies = monthTransactions.filter((t) => anomalies.has(t._id)).length;
  const expenseCount = monthTransactions.filter((t) => t.type === 'expense').length;
  let anomalyScore = 30;
  if (expenseCount > 0) {
    anomalyScore = (1 - monthAnomalies / expenseCount) * 30;
    if (monthAnomalies > 0) tips.push(`Необычных трат за месяц: ${monthAnomalies}. Ищи отметки ⚠️ в истории.`);
  }

  const score = Math.round(savingsScore + budgetScore + anomalyScore);
  if (tips.length === 0) tips.push('Отличные показатели! Так держать.');
  return { score, tips };
};