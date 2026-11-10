import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TextInput, TouchableOpacity, ActivityIndicator, Alert, Switch } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { fetchAccounts, createAccount, setPin, Account } from '../api/finance';
import { fetchCbrRates, CbrRate } from '../api/cbr';

export const AccountsScreen = () => {
  const { token, logout, user, markPinSet } = useAuth();
  const { theme, isDark, toggleTheme } = useTheme();
  const styles = getStyles(theme);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [balance, setBalance] = useState('');
  const [pin, setPinValue] = useState('');
  const [rates, setRates] = useState<CbrRate[]>([]);
  const [ratesLoading, setRatesLoading] = useState(false);

  const load = useCallback(async () => {
    try {
      setAccounts(await fetchAccounts(token!));
    } finally {
      setLoading(false);
    }
  }, [token]);

  const loadRates = async () => {
    setRatesLoading(true);
    try {
      const data = await fetchCbrRates();
      const codes = ['USD', 'EUR', 'CNY'];
      setRates(codes.map((c) => data.Valute[c]).filter(Boolean));
    } catch (e: any) {
      Alert.alert('Ошибка', e.message);
    } finally {
      setRatesLoading(false);
    }
  };

  useFocusEffect(useCallback(() => {
    load();
    loadRates();
  }, [load]));

  const add = async () => {
    if (!name.trim()) {
      Alert.alert('Ошибка', 'Введите название счёта');
      return;
    }
    try {
      await createAccount(token!, { name: name.trim(), balance: Number(balance) || 0 });
      setName('');
      setBalance('');
      load();
    } catch (e: any) {
      Alert.alert('Ошибка', e.message);
    }
  };

  const savePin = async () => {
    if (!/^\d{4}$/.test(pin)) {
      Alert.alert('Ошибка', 'PIN — ровно 4 цифры');
      return;
    }
    try {
      await setPin(token!, pin);
      await markPinSet();
      setPinValue('');
      Alert.alert('Готово', 'PIN-код установлен. Он будет запрашиваться при входе в приложение.');
    } catch (e: any) {
      Alert.alert('Ошибка', e.message);
    }
  };

  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={styles.content}
      data={accounts}
      keyExtractor={(item) => item._id}
      renderItem={({ item }) => (
        <View style={styles.card}>
          <Text style={styles.cardName}>{item.name}</Text>
          <Text style={styles.cardBalance}>{item.balance.toFixed(2)} {item.currency}</Text>
        </View>
      )}
      ListEmptyComponent={loading ? <ActivityIndicator color={theme.accent} /> : <Text style={styles.empty}>Пока нет счетов</Text>}
      ListFooterComponent={
        <View style={styles.form}>
          <Text style={styles.formTitle}>Новый счёт</Text>
          <TextInput
            style={styles.input}
            placeholder="Название (например, Карта)"
            placeholderTextColor={theme.subtext}
            value={name}
            onChangeText={setName}
          />
          <TextInput
            style={styles.input}
            placeholder="Начальный баланс"
            placeholderTextColor={theme.subtext}
            keyboardType="decimal-pad"
            value={balance}
            onChangeText={setBalance}
          />
          <TouchableOpacity style={styles.addBtn} onPress={add}>
            <Text style={styles.addBtnText}>Добавить счёт</Text>
          </TouchableOpacity>

          <Text style={styles.formTitle}>Курсы валют ЦБ РФ</Text>
          {ratesLoading ? (
            <ActivityIndicator color={theme.accent} style={{ marginVertical: 8 }} />
          ) : (
            rates.map((r) => (
              <View key={r.CharCode} style={styles.rateRow}>
                <Text style={styles.rateCode}>{r.CharCode}</Text>
                <Text style={styles.rateName}>{r.Name}</Text>
                <Text style={styles.rateValue}>{r.Value.toFixed(2)} ₽</Text>
              </View>
            ))
          )}

          <Text style={styles.formTitle}>Безопасность</Text>
          <TextInput
            style={styles.input}
            placeholder={user?.hasPin ? 'Изменить PIN (4 цифры)' : 'Установить PIN (4 цифры)'}
            placeholderTextColor={theme.subtext}
            keyboardType="number-pad"
            maxLength={4}
            value={pin}
            onChangeText={(t) => setPinValue(t.replace(/\D/g, '').slice(0, 4))}
          />
          <TouchableOpacity style={styles.addBtn} onPress={savePin}>
            <Text style={styles.addBtnText}>{user?.hasPin ? 'Изменить PIN' : 'Установить PIN'}</Text>
          </TouchableOpacity>

          <View style={styles.themeRow}>
            <Text style={styles.themeText}>Тёмная тема</Text>
            <Switch value={isDark} onValueChange={toggleTheme} trackColor={{ true: theme.accent }} />
          </View>
          <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
            <Text style={styles.logoutText}>Выйти из аккаунта</Text>
          </TouchableOpacity>
        </View>
      }
    />
  );
};

const getStyles = (theme: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  content: { padding: 20, paddingBottom: 40 },
  card: { backgroundColor: theme.card, borderRadius: 14, padding: 16, marginBottom: 10, borderWidth: 1, borderColor: theme.border },
  cardName: { color: theme.text, fontSize: 16, fontWeight: '600' },
  cardBalance: { color: theme.accent, fontSize: 20, fontWeight: '800', marginTop: 4 },
  empty: { color: theme.subtext, textAlign: 'center', marginTop: 24 },
  form: { marginTop: 24 },
  formTitle: { color: theme.text, fontSize: 17, fontWeight: '700', marginBottom: 10, marginTop: 12 },
  input: { borderWidth: 1, borderColor: theme.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, color: theme.text, backgroundColor: theme.card, fontSize: 16, marginBottom: 10 },
  addBtn: { backgroundColor: theme.accent, borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginBottom: 8 },
  addBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  rateRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: theme.border },
  rateCode: { color: theme.accent, fontWeight: '700', width: 48 },
  rateName: { color: theme.text, flex: 1, fontSize: 14 },
  rateValue: { color: theme.text, fontWeight: '700', fontSize: 14 },
  themeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, paddingVertical: 8 },
  themeText: { color: theme.text, fontSize: 15, fontWeight: '600' },
  logoutBtn: { marginTop: 12, paddingVertical: 10, alignItems: 'center' },
  logoutText: { color: theme.expense, fontSize: 15, fontWeight: '600' },
});