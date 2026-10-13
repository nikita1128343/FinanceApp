import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView, Alert, ActivityIndicator,
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  fetchAccounts, fetchCategories, createTransaction, createCategory, Account, Category,
} from '../api/finance';

export const AddTransactionScreen = ({ navigation }: any) => {
  const { token } = useAuth();
  const { theme } = useTheme();
  const styles = getStyles(theme);
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [accountId, setAccountId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [newCatName, setNewCatName] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [acc, cat] = await Promise.all([fetchAccounts(token!), fetchCategories(token!)]);
        setAccounts(acc);
        setCategories(cat);
        if (acc.length) setAccountId(acc[0]._id);
      } finally {
        setLoading(false);
      }
    })();
  }, [token]);

  const visibleCategories = categories.filter((c) => c.type === type);

  const addCategory = async () => {
    if (!newCatName.trim()) return;
    try {
      const cat = await createCategory(token!, { name: newCatName.trim(), type });
      setCategories([...categories, cat]);
      setCategoryId(cat._id);
      setNewCatName('');
    } catch (e: any) {
      Alert.alert('Ошибка', e.message);
    }
  };

  const switchType = (t: 'expense' | 'income') => {
    setType(t);
    setCategoryId('');
  };

  const save = async () => {
    const value = Number(amount);
    if (!value || value <= 0) { Alert.alert('Ошибка', 'Введите сумму больше нуля'); return; }
    if (!accountId) { Alert.alert('Ошибка', 'Выберите счёт'); return; }
    if (!categoryId) { Alert.alert('Ошибка', 'Выберите категорию'); return; }
    setSaving(true);
    try {
      await createTransaction(token!, { accountId, categoryId, type, amount: value, note: note.trim() || undefined });
      navigation.goBack();
    } catch (e: any) {
      Alert.alert('Ошибка', e.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <View style={styles.center}><ActivityIndicator size="large" color={theme.accent} /></View>;
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.typeRow}>
        <TouchableOpacity style={[styles.typeBtn, type === 'expense' && { backgroundColor: theme.expense }]} onPress={() => switchType('expense')}>
          <Text style={[styles.typeText, type === 'expense' && styles.typeTextActive]}>Расход</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.typeBtn, type === 'income' && { backgroundColor: theme.income }]} onPress={() => switchType('income')}>
          <Text style={[styles.typeText, type === 'income' && styles.typeTextActive]}>Доход</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.label}>Сумма</Text>
      <TextInput style={styles.input} placeholder="0" placeholderTextColor={theme.subtext} keyboardType="decimal-pad" value={amount} onChangeText={setAmount} />

      <Text style={styles.label}>Счёт</Text>
      <View style={styles.chips}>
        {accounts.map((a) => (
          <TouchableOpacity key={a._id} style={[styles.chip, accountId === a._id && styles.chipActive]} onPress={() => setAccountId(a._id)}>
            <Text style={[styles.chipText, accountId === a._id && styles.chipTextActive]}>{a.name}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.label}>Категория</Text>
      <View style={styles.chips}>
        {visibleCategories.map((c) => (
          <TouchableOpacity key={c._id} style={[styles.chip, categoryId === c._id && styles.chipActive]} onPress={() => setCategoryId(c._id)}>
            <Text style={[styles.chipText, categoryId === c._id && styles.chipTextActive]}>{c.name}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <View style={styles.newCatRow}>
        <TextInput style={[styles.input, styles.newCatInput]} placeholder="Новая категория" placeholderTextColor={theme.subtext} value={newCatName} onChangeText={setNewCatName} />
        <TouchableOpacity style={styles.newCatBtn} onPress={addCategory}>
          <Text style={styles.newCatBtnText}>+</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.label}>Примечание</Text>
      <TextInput style={styles.input} placeholder="Необязательно" placeholderTextColor={theme.subtext} value={note} onChangeText={setNote} />

      <TouchableOpacity style={styles.saveBtn} onPress={save} disabled={saving}>
        <Text style={styles.saveBtnText}>{saving ? 'Сохранение...' : 'Сохранить'}</Text>
      </TouchableOpacity>
    </ScrollView>
  );
};

const getStyles = (theme: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  content: { padding: 20, paddingBottom: 40 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  typeRow: { flexDirection: 'row', marginBottom: 16 },
  typeBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, backgroundColor: theme.card, alignItems: 'center', marginHorizontal: 4 },
  typeText: { color: theme.subtext, fontWeight: '600' },
  typeTextActive: { color: '#FFFFFF' },
  label: { color: theme.text, fontWeight: '600', marginBottom: 8, marginTop: 8 },
  input: { borderWidth: 1, borderColor: theme.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, color: theme.text, backgroundColor: theme.card, fontSize: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: theme.card, marginRight: 8, marginBottom: 8, borderWidth: 1, borderColor: theme.border },
  chipActive: { backgroundColor: theme.accent, borderColor: theme.accent },
  chipText: { color: theme.text },
  chipTextActive: { color: '#FFFFFF', fontWeight: '600' },
  newCatRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  newCatInput: { flex: 1 },
  newCatBtn: { marginLeft: 8, width: 44, height: 44, borderRadius: 12, backgroundColor: theme.accent, alignItems: 'center', justifyContent: 'center' },
  newCatBtnText: { color: '#FFFFFF', fontSize: 22, fontWeight: '700' },
  saveBtn: { backgroundColor: theme.accent, borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 20 },
  saveBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});