import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { verifyPin } from '../api/finance';

export const PinLockScreen = ({ onUnlocked }: { onUnlocked: () => void }) => {
  const { token, user, logout } = useAuth();
  const { theme } = useTheme();
  const styles = getStyles(theme);
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (pin.length !== 4) {
      Alert.alert('Ошибка', 'Введите 4 цифры');
      return;
    }
    setLoading(true);
    try {
      await verifyPin(token!, pin);
      onUnlocked();
    } catch (e: any) {
      Alert.alert('Блокировка', e.message || 'Неверный PIN');
      setPin('');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>🔒 Привет, {user?.name}!</Text>
      <Text style={styles.subtitle}>Введите PIN-код, чтобы войти</Text>
      <TextInput
        style={styles.input}
        value={pin}
        onChangeText={(t) => setPin(t.replace(/\D/g, '').slice(0, 4))}
        keyboardType="number-pad"
        secureTextEntry
        placeholder="••••"
        placeholderTextColor={theme.subtext}
      />
      <TouchableOpacity style={styles.button} onPress={submit} disabled={loading}>
        <Text style={styles.buttonText}>Открыть приложение</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.logoutLink} onPress={logout}>
        <Text style={styles.logoutText}>Выйти из аккаунта</Text>
      </TouchableOpacity>
    </View>
  );
};

const getStyles = (theme: any) => StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 32, backgroundColor: theme.background },
  title: { fontSize: 24, fontWeight: '700', color: theme.text, textAlign: 'center', marginBottom: 8 },
  subtitle: { fontSize: 15, color: theme.subtext, textAlign: 'center', marginBottom: 24 },
  input: {
    borderWidth: 1, borderColor: theme.border, borderRadius: 12, backgroundColor: theme.card,
    color: theme.text, fontSize: 24, letterSpacing: 8, textAlign: 'center', paddingVertical: 12, marginBottom: 16,
  },
  button: { backgroundColor: theme.accent, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  buttonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  logoutLink: { marginTop: 24, alignItems: 'center' },
  logoutText: { color: theme.subtext, fontSize: 14, textDecorationLine: 'underline' },
});