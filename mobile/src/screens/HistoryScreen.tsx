import React, { useState, useCallback, useMemo } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { fetchTransactions, deleteTransaction, Transaction } from '../api/finance';
import { detectAnomalies } from '../utils/analytics';

export const HistoryScreen = ({ navigation }: any) => {
  const { token } = useAuth();
  const { theme } = useTheme();
  const styles = getStyles(theme);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setTransactions(await fetchTransactions(token!));
    } finally {
      setLoading(false);
    }
  }, [token]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  // Статистический детектор аномалий (Этап 17)
  const anomalies = useMemo(() => detectAnomalies(transactions), [transactions]);

  const remove = (t: Transaction) => {
    Alert.alert('Удаление операции', 'Операция будет удалена, баланс счёта пересчитается.', [
      { text: 'Отмена', style: 'cancel' },
      {
        text: 'Удалить',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteTransaction(token!, t._id);
            load();
          } catch (e: any) {
            Alert.alert('Ошибка', e.message);
          }
        },
      },
    ]);
  };

  const catName = (t: Transaction) => (typeof t.categoryId === 'object' ? t.categoryId.name : 'Категория');
  const accName = (t: Transaction) => (typeof t.accountId === 'object' ? t.accountId.name : '');
  const dateStr = (t: Transaction) => new Date(t.date).toLocaleDateString('ru-RU');

  if (loading) {
    return <View style={styles.center}><ActivityIndicator size="large" color={theme.accent} /></View>;
  }

  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={styles.content}
      data={transactions}
      keyExtractor={(item) => item._id}
      renderItem={({ item }) => (
        <View style={styles.row}>
          <View style={styles.rowInfo}>
            <Text style={styles.rowTitle}>{catName(item)}</Text>
            <Text style={styles.rowSub}>{accName(item)} · {dateStr(item)}</Text>
            {anomalies.has(item._id) && (
              <Text style={styles.anomalyText}>⚠️ необычная сумма для этой категории</Text>
            )}
          </View>
          <Text style={[styles.rowAmount, { color: item.type === 'income' ? theme.income : theme.expense }]}>
            {item.type === 'income' ? '+' : '−'}{item.amount}
          </Text>
          <TouchableOpacity onPress={() => remove(item)} style={styles.delBtn}>
            <Text style={styles.delText}>✕</Text>
          </TouchableOpacity>
        </View>
      )}
      ListEmptyComponent={<Text style={styles.empty}>История пуста</Text>}
      ListHeaderComponent={
        <TouchableOpacity style={styles.addBtn} onPress={() => navigation.navigate('AddTransaction')}>
          <Text style={styles.addBtnText}>+ Добавить операцию</Text>
        </TouchableOpacity>
      }
    />
  );
};

const getStyles = (theme: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  content: { padding: 20, paddingBottom: 40 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  addBtn: { backgroundColor: theme.accent, borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginBottom: 16 },
  addBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: theme.border },
  rowInfo: { flex: 1 },
  rowTitle: { color: theme.text, fontSize: 16, fontWeight: '600' },
  rowSub: { color: theme.subtext, fontSize: 13, marginTop: 2 },
  anomalyText: { color: '#FFB74D', fontSize: 12, marginTop: 2, fontWeight: '600' },
  rowAmount: { fontSize: 16, fontWeight: '700', marginRight: 12 },
  delBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: theme.card, alignItems: 'center', justifyContent: 'center' },
  delText: { color: theme.expense, fontSize: 14, fontWeight: '700' },
  empty: { color: theme.subtext, textAlign: 'center', marginTop: 24 },
});