import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, TextInput, Alert, Dimensions,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { PieChart, BarChart } from 'react-native-chart-kit';
import * as Sharing from 'expo-sharing';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  fetchTransactions, fetchCategories, getBudget, setBudget, Transaction, Category,
} from '../api/finance';
import { computeHealth } from '../utils/analytics';

// Legacy API expo-file-system (SDK 58 пометил старый API deprecated)
const FileSystem = require('expo-file-system/legacy');
const cacheDirectory = FileSystem.cacheDirectory as string;
const writeAsStringAsync = FileSystem.writeAsStringAsync;
const EncodingType = FileSystem.EncodingType;

const SW = Dimensions.get('window').width;
const PIE_COLORS = ['#4CAF50', '#F44336', '#FFB74D', '#64B5F6', '#9575CD', '#4DB6AC', '#F06292', '#AED581', '#FF8A65', '#90A4AE'];

interface CatSum {
  categoryId: string;
  name: string;
  type: 'income' | 'expense';
  total: number;
  limit: number;
}

const monthKey = (d: Date) => d.getFullYear() * 12 + d.getMonth();
const sumBy = (list: Transaction[], type: 'income' | 'expense') =>
  list.filter((t) => t.type === type).reduce((s, t) => s + t.amount, 0);

export const ReportsScreen = () => {
  const { token } = useAuth();
  const { theme } = useTheme();
  const styles = getStyles(theme);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [budgets, setBudgets] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [monthOffset, setMonthOffset] = useState(0);
  const [editId, setEditId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [exporting, setExporting] = useState(false);

  const now = new Date();
  const viewDate = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  const viewKey = monthKey(viewDate);
  const isCurrentMonth = viewKey === monthKey(now);

  const load = useCallback(async () => {
    try {
      const [tr, cat] = await Promise.all([fetchTransactions(token!), fetchCategories(token!)]);
      setTransactions(tr);
      setCategories(cat);
      const expenseCats = cat.filter((c) => c.type === 'expense');
      const entries = await Promise.all(
        expenseCats.map(async (c) => {
          const b = await getBudget(token!, c._id);
          return [c._id, b.limit || 0] as [string, number];
        })
      );
      setBudgets(Object.fromEntries(entries));
    } catch {
      // ошибка сети
    } finally {
      setLoading(false);
    }
  }, [token]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const trOf = (key: number) => transactions.filter((t) => monthKey(new Date(t.date)) === key);
  const monthTr = trOf(viewKey);
  const prevDate = new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1);
  const prevExpenseTotal = sumBy(trOf(monthKey(prevDate)), 'expense');

  const incomeTotal = sumBy(monthTr, 'income');
  const expenseTotal = sumBy(monthTr, 'expense');
  const expenseCount = monthTr.filter((t) => t.type === 'expense').length;

  const daysInMonth = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 0).getDate();
  const daysPassed = isCurrentMonth ? now.getDate() : daysInMonth;
  const avgCheck = expenseCount > 0 ? expenseTotal / expenseCount : 0;
  const perDay = daysPassed > 0 ? expenseTotal / daysPassed : 0;
  const delta = prevExpenseTotal > 0 ? ((expenseTotal - prevExpenseTotal) / prevExpenseTotal) * 100 : null;
  const forecast = isCurrentMonth ? perDay * daysInMonth : expenseTotal;

  const totalLimits = Object.values(budgets).reduce((s, v) => s + v, 0);
  const daysRemaining = daysInMonth - daysPassed + 1;
  const reserve = totalLimits > 0 ? totalLimits - expenseTotal : incomeTotal - expenseTotal;
  const safeToday = isCurrentMonth && daysRemaining > 0 ? Math.max(0, reserve / daysRemaining) : 0;

  const barLabels: string[] = [];
  const barData: number[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    barLabels.push(d.toLocaleDateString('ru-RU', { month: 'short' }).replace('.', ''));
    barData.push(Math.round(sumBy(trOf(monthKey(d)), 'expense')));
  }

  const sums: CatSum[] = categories
    .map((c) => ({
      categoryId: c._id,
      name: c.name,
      type: c.type,
      total: monthTr
        .filter((t) => (typeof t.categoryId === 'object' ? t.categoryId._id === c._id : t.categoryId === c._id))
        .reduce((s, t) => s + t.amount, 0),
      limit: budgets[c._id] || 0,
    }))
    .filter((s) => s.total > 0 || (s.type === 'expense' && s.limit > 0));

  const expenses = sums.filter((s) => s.type === 'expense').sort((a, b) => b.total - a.total);
  const incomes = sums.filter((s) => s.type === 'income').sort((a, b) => b.total - a.total);

  const categoryTotals: Record<string, number> = {};
  expenses.forEach((s) => { categoryTotals[s.categoryId] = s.total; });
  const health = computeHealth(monthTr, transactions, incomeTotal, expenseTotal, budgets, categoryTotals);
  const healthColor = health.score >= 70 ? theme.income : health.score >= 40 ? '#FFB74D' : theme.expense;

  const exportCsv = async () => {
    setExporting(true);
    try {
      const header = 'Дата;Тип;Категория;Счёт;Сумма;Примечание\n';
      const rows = monthTr
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
        .map((t) => {
          const cat = typeof t.categoryId === 'object' ? t.categoryId.name : '—';
          const acc = typeof t.accountId === 'object' ? t.accountId.name : '—';
          const date = new Date(t.date).toLocaleDateString('ru-RU');
          const type = t.type === 'income' ? 'Доход' : 'Расход';
          const note = (t.note || '').replace(/;/g, ',');
          return `${date};${type};${cat};${acc};${t.amount};${note}`;
        })
        .join('\n');
      const csv = '\uFEFF' + header + rows;
      const fileUri = cacheDirectory + `report_${viewDate.getFullYear()}_${viewDate.getMonth() + 1}.csv`;
      await writeAsStringAsync(fileUri, csv, { encoding: EncodingType.UTF8 });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, { mimeType: 'text/csv', dialogTitle: 'Отчёт за месяц' });
      } else {
        Alert.alert('Готово', `Файл сохранён: ${fileUri}`);
      }
    } catch (e: any) {
      Alert.alert('Ошибка экспорта', e.message);
    } finally {
      setExporting(false);
    }
  };

  const pieData = expenses.filter((s) => s.total > 0).map((s, i) => ({
    name: s.name,
    population: s.total,
    color: PIE_COLORS[i % PIE_COLORS.length],
    legendFontColor: theme.text,
    legendFontSize: 12,
  }));

  const chartConfig = {
    color: (opacity = 1) => theme.accent,
    labelColor: (opacity = 1) => theme.text,
    strokeWidth: 2,
    propsForBackgroundLines: { stroke: theme.border },
  };

  const saveLimit = async (categoryId: string) => {
    const value = Number(editValue);
    if (isNaN(value) || value < 0) {
      Alert.alert('Ошибка', 'Лимит должен быть числом не меньше 0');
      return;
    }
    try {
      await setBudget(token!, categoryId, value);
      setBudgets({ ...budgets, [categoryId]: value });
      setEditId(null);
      setEditValue('');
    } catch (e: any) {
      Alert.alert('Ошибка', e.message);
    }
  };

  const monthLabel = viewDate.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' });

  if (loading) {
    return <View style={styles.center}><ActivityIndicator size="large" color={theme.accent} /></View>;
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.monthRow}>
        <TouchableOpacity style={styles.monthBtn} onPress={() => setMonthOffset(monthOffset - 1)}>
          <Text style={styles.monthBtnText}>‹</Text>
        </TouchableOpacity>
        <Text style={styles.monthLabel}>{monthLabel}</Text>
        <TouchableOpacity style={styles.monthBtn} onPress={() => setMonthOffset(monthOffset + 1)} disabled={monthOffset >= 0}>
          <Text style={styles.monthBtnText}>›</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.healthCard}>
        <Text style={styles.healthTitle}>Индекс финансового здоровья</Text>
        <Text style={[styles.healthScore, { color: healthColor }]}>{health.score}/100</Text>
        {health.tips.map((tip, i) => (
          <Text key={i} style={styles.healthTip}>• {tip}</Text>
        ))}
      </View>

      <View style={styles.summaryRow}>
        <View style={[styles.summaryCard, { backgroundColor: theme.income }]}>
          <Text style={styles.summaryLabel}>Доходы</Text>
          <Text style={styles.summaryValue}>+{incomeTotal.toFixed(2)}</Text>
        </View>
        <View style={[styles.summaryCard, { backgroundColor: theme.expense }]}>
          <Text style={styles.summaryLabel}>Расходы</Text>
          <Text style={styles.summaryValue}>−{expenseTotal.toFixed(2)}</Text>
        </View>
      </View>
      <View style={styles.diffCard}>
        <Text style={styles.diffText}>Итог за месяц: {(incomeTotal - expenseTotal).toFixed(2)} ₽</Text>
      </View>

      {isCurrentMonth && (
        <View style={styles.safeCard}>
          <Text style={styles.safeText}>
            💡 Сегодня безопасно потратить: {safeToday.toFixed(0)} ₽
          </Text>
        </View>
      )}

      <View style={styles.kpiRow}>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Средний чек</Text>
          <Text style={styles.kpiValue}>{avgCheck.toFixed(0)} ₽</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Расходов в день</Text>
          <Text style={styles.kpiValue}>{perDay.toFixed(0)} ₽</Text>
        </View>
      </View>
      <View style={styles.kpiRow}>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>К прошлому месяцу</Text>
          <Text style={[styles.kpiValue, { color: delta === null ? theme.subtext : delta > 0 ? theme.expense : theme.income }]}>
            {delta === null ? '—' : `${delta > 0 ? '+' : ''}${delta.toFixed(0)}%`}
          </Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>{isCurrentMonth ? 'Прогноз до конца месяца' : 'Итого за месяц'}</Text>
          <Text style={styles.kpiValue}>{forecast.toFixed(0)} ₽</Text>
        </View>
      </View>

      {pieData.length > 0 && (
        <>
          <Text style={styles.section}>Структура расходов</Text>
          <PieChart
            data={pieData}
            width={SW - 40}
            height={200}
            chartConfig={chartConfig}
            accessor="population"
            backgroundColor="transparent"
            paddingLeft="16"
          />
        </>
      )}

      <Text style={styles.section}>Расходы за 6 месяцев</Text>
      <BarChart
        data={{ labels: barLabels, datasets: [{ data: barData }] }}
        width={SW - 44}
        height={200}
        chartConfig={chartConfig}
        fromZero
        yAxisLabel=""
        yAxisSuffix=""
        style={styles.chart}
      />

      <Text style={styles.section}>Расходы по категориям</Text>
      {expenses.length === 0 && <Text style={styles.empty}>Нет расходов за этот месяц</Text>}
      {expenses.map((s) => {
        const over = s.limit > 0 && s.total > s.limit;
        const percent = s.limit > 0 ? Math.min(s.total / s.limit, 1) : 0;
        return (
          <View key={s.categoryId} style={styles.catBlock}>
            <TouchableOpacity
              style={styles.catRow}
              onPress={() => {
                setEditId(editId === s.categoryId ? null : s.categoryId);
                setEditValue(s.limit ? String(s.limit) : '');
              }}
            >
              <Text style={styles.catName}>{s.name}</Text>
              <Text style={[styles.catTotal, { color: theme.expense }]}>−{s.total.toFixed(2)}</Text>
            </TouchableOpacity>
            {s.limit > 0 && (
              <>
                <View style={styles.barOuter}>
                  <View style={[styles.barInner, { width: `${percent * 100}%`, backgroundColor: over ? theme.expense : theme.accent }]} />
                </View>
                <Text style={[styles.barText, over && { color: theme.expense }]}>
                  {over ? 'Превышен лимит! ' : ''}Потрачено {s.total.toFixed(0)} из {s.limit.toFixed(0)} ₽
                </Text>
              </>
            )}
            {editId === s.categoryId && (
              <View style={styles.editRow}>
                <TextInput
                  style={styles.editInput}
                  placeholder="Лимит на месяц"
                  placeholderTextColor={theme.subtext}
                  keyboardType="decimal-pad"
                  value={editValue}
                  onChangeText={setEditValue}
                />
                <TouchableOpacity style={styles.editBtn} onPress={() => saveLimit(s.categoryId)}>
                  <Text style={styles.editBtnText}>Сохранить</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        );
      })}

      <Text style={styles.section}>Доходы по категориям</Text>
      {incomes.length === 0 && <Text style={styles.empty}>Нет доходов за этот месяц</Text>}
      {incomes.map((s) => (
        <View key={s.categoryId} style={styles.catRow}>
          <Text style={styles.catName}>{s.name}</Text>
          <Text style={[styles.catTotal, { color: theme.income }]}>+{s.total.toFixed(2)}</Text>
        </View>
      ))}

      <TouchableOpacity
        style={[styles.addBtn, { backgroundColor: theme.income, marginTop: 16 }]}
        onPress={exportCsv}
        disabled={exporting || monthTr.length === 0}
      >
        <Text style={styles.addBtnText}>
          {exporting ? 'Формирование...' : `📄 Экспорт отчёта за ${monthLabel} (CSV)`}
        </Text>
      </TouchableOpacity>

      <Text style={styles.hint}>Нажми на категорию расходов, чтобы задать или изменить лимит на месяц (ВИ №3).</Text>
    </ScrollView>
  );
};

const getStyles = (theme: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  content: { padding: 20, paddingBottom: 40 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  monthBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: theme.card, alignItems: 'center', justifyContent: 'center' },
  monthBtnText: { color: theme.text, fontSize: 22, fontWeight: '700' },
  monthLabel: { color: theme.text, fontSize: 17, fontWeight: '700', textTransform: 'capitalize' },
  healthCard: { backgroundColor: theme.card, borderRadius: 14, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: theme.border },
  healthTitle: { color: theme.text, fontSize: 15, fontWeight: '700' },
  healthScore: { fontSize: 30, fontWeight: '800', marginTop: 4, marginBottom: 6 },
  healthTip: { color: theme.subtext, fontSize: 13, marginTop: 3 },
  summaryRow: { flexDirection: 'row', marginBottom: 10 },
  summaryCard: { flex: 1, borderRadius: 14, padding: 14, marginHorizontal: 4 },
  summaryLabel: { color: '#FFFFFF', opacity: 0.85, fontSize: 13 },
  summaryValue: { color: '#FFFFFF', fontSize: 20, fontWeight: '800', marginTop: 2 },
  diffCard: { backgroundColor: theme.card, borderRadius: 12, padding: 12, marginBottom: 12, borderWidth: 1, borderColor: theme.border },
  diffText: { color: theme.text, fontSize: 15, fontWeight: '600', textAlign: 'center' },
  safeCard: { backgroundColor: theme.accent, borderRadius: 12, padding: 12, marginBottom: 12 },
  safeText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700', textAlign: 'center' },
  kpiRow: { flexDirection: 'row', marginBottom: 10 },
  kpiCard: { flex: 1, backgroundColor: theme.card, borderRadius: 12, padding: 12, marginHorizontal: 4, borderWidth: 1, borderColor: theme.border },
  kpiLabel: { color: theme.subtext, fontSize: 12 },
  kpiValue: { color: theme.text, fontSize: 18, fontWeight: '800', marginTop: 4 },
  section: { color: theme.text, fontSize: 17, fontWeight: '700', marginTop: 12, marginBottom: 8 },
  chart: { borderRadius: 16, marginVertical: 4 },
  empty: { color: theme.subtext, marginBottom: 8 },
  catBlock: { marginBottom: 14 },
  catRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8 },
  catName: { color: theme.text, fontSize: 16 },
  catTotal: { fontSize: 16, fontWeight: '700' },
  barOuter: { height: 8, borderRadius: 4, backgroundColor: theme.card, overflow: 'hidden', marginTop: 4 },
  barInner: { height: 8, borderRadius: 4 },
  barText: { color: theme.subtext, fontSize: 12, marginTop: 4 },
  editRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  editInput: { flex: 1, borderWidth: 1, borderColor: theme.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, color: theme.text, backgroundColor: theme.card },
  editBtn: { marginLeft: 8, backgroundColor: theme.accent, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 10 },
  editBtnText: { color: '#FFFFFF', fontWeight: '700' },
  addBtn: { backgroundColor: theme.accent, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  addBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  hint: { color: theme.subtext, fontSize: 13, marginTop: 16 },
});