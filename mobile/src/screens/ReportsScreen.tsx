import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, TextInput, Alert,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  fetchTransactions, fetchCategories, getBudget, setBudget, Transaction, Category,
} from '../api/finance';

interface CatSum {
  categoryId: string;
  name: string;
  type: 'income' | 'expense';
  total: number;
  limit: number;
}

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

  const now = new Date();
  const viewDate = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);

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
      // ошибка сети — покажем пустой отчёт
    } finally {
      setLoading(false);
    }
  }, [token]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const monthTr = transactions.filter((t) => {
    const d = new Date(t.date);
    return d.getFullYear() === viewDate.getFullYear() && d.getMonth() === viewDate.getMonth();
  });

  const incomeTotal = monthTr.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expenseTotal = monthTr.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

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
  summaryRow: { flexDirection: 'row', marginBottom: 10 },
  summaryCard: { flex: 1, borderRadius: 14, padding: 14, marginHorizontal: 4 },
  summaryLabel: { color: '#FFFFFF', opacity: 0.85, fontSize: 13 },
  summaryValue: { color: '#FFFFFF', fontSize: 20, fontWeight: '800', marginTop: 2 },
  diffCard: { backgroundColor: theme.card, borderRadius: 12, padding: 12, marginBottom: 20, borderWidth: 1, borderColor: theme.border },
  diffText: { color: theme.text, fontSize: 15, fontWeight: '600', textAlign: 'center' },
  section: { color: theme.text, fontSize: 17, fontWeight: '700', marginTop: 8, marginBottom: 8 },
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
  hint: { color: theme.subtext, fontSize: 13, marginTop: 16 },
});