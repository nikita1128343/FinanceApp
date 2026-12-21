import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { fetchAccounts, fetchTransactions, Account, Transaction } from '../api/finance';
import { ApiError } from '../api/client';

export const HomeScreen = ({ navigation }: any) => {
  const { user, token, logout } = useAuth();
  const { theme } = useTheme();
  const styles = getStyles(theme);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<ApiError | null>(null);

  const load = useCallback(async () => {
    try {
      const [acc, tr] = await Promise.all([fetchAccounts(token!), fetchTransactions(token!)]);
      setAccounts(acc);
      setTransactions(tr);
      setLoadError(null);
    } catch (error) {
      setLoadError(error instanceof ApiError ? error : new ApiError(0, 'Не удалось загрузить данные.'));
    } finally {
      setLoading(false);
    }
  }, [token]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const total = accounts.reduce((sum, a) => sum + a.balance, 0);
  const recent = transactions.slice(0, 5);
  const catName = (t: Transaction) => (typeof t.categoryId === 'object' ? t.categoryId.name : 'Категория');

  if (loading) {
    return <View style={styles.center}><ActivityIndicator size="large" color={theme.accent} /></View>;
  }

  if (loadError) {
    const expired = loadError.status === 401;
    return (
      <View style={[styles.container, styles.center]}>
        <Text style={styles.sectionTitle}>{expired ? 'Войдите в аккаунт заново' : 'Данные недоступны'}</Text>
        <Text style={styles.empty}>{loadError.message}</Text>
        <TouchableOpacity style={styles.retry} onPress={() => {
          if (expired) { void logout(); return; }
          setLoading(true);
          void load();
        }}>
          <Text style={styles.addLink}>{expired ? 'Перейти ко входу' : 'Повторить'}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.hello}>Привет, {user?.name}! 👋</Text>
      <View style={styles.balanceCard}>
        <Text style={styles.balanceLabel}>Общий баланс</Text>
        <Text style={styles.balanceValue}>{total.toFixed(2)} ₽</Text>
      </View>
      <View style={styles.row}>
        <Text style={styles.sectionTitle}>Последние операции</Text>
        <TouchableOpacity onPress={() => navigation.navigate('AddTransaction')}>
          <Text style={styles.addLink}>+ Добавить</Text>
        </TouchableOpacity>
      </View>
      <FlatList
        data={recent}
        keyExtractor={(item) => item._id}
        renderItem={({ item }) => (
          <View style={styles.trRow}>
            <Text style={styles.trName}>{catName(item)}</Text>
            <Text style={[styles.trAmount, { color: item.type === 'income' ? theme.income : theme.expense }]}>
              {item.type === 'income' ? '+' : '−'}{item.amount}
            </Text>
          </View>
        )}
        ListEmptyComponent={<Text style={styles.empty}>Пока нет операций — добавь первую!</Text>}
      />
    </View>
  );
};

const getStyles = (theme: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background, padding: 20 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  retry: { padding: 16 },
  hello: { fontSize: 22, fontWeight: '700', color: theme.text, marginBottom: 12 },
  balanceCard: { backgroundColor: theme.accent, borderRadius: 16, padding: 20, marginBottom: 20 },
  balanceLabel: { color: '#FFFFFF', opacity: 0.85, fontSize: 14 },
  balanceValue: { color: '#FFFFFF', fontSize: 32, fontWeight: '800', marginTop: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: theme.text },
  addLink: { color: theme.accent, fontSize: 15, fontWeight: '600' },
  trRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: theme.border },
  trName: { color: theme.text, fontSize: 16 },
  trAmount: { fontSize: 16, fontWeight: '700' },
  empty: { color: theme.subtext, textAlign: 'center', marginTop: 24 },
});
