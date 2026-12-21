import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { pickReceipt, scanReceipt, Receipt } from '../api/receipts';

interface Props {
  token: string;
  busy: boolean;
  onBusy: (busy: boolean) => void;
  onReceipt: (receipt: Receipt) => void;
}

export const ReceiptScanner = ({ token, busy, onBusy, onReceipt }: Props) => {
  const { theme, isDark } = useTheme();
  const [message, setMessage] = useState('Снимите чек целиком или выберите готовое фото.');
  const [failed, setFailed] = useState(false);

  const scan = async (camera: boolean) => {
    try {
      const asset = await pickReceipt(camera);
      if (!asset) return;
      onBusy(true);
      setFailed(false);
      setMessage('Дождитесь распознавания фотографии.');
      const result = await scanReceipt(token, asset);
      onReceipt(result);
      setMessage(result.amount ? 'Проверьте данные чека и выберите счёт.' :
        'Итог не распознан. Введите сумму вручную.');
    } catch (e) {
      setFailed(true);
      setMessage(e instanceof Error && /[а-яё]/i.test(e.message) ? e.message :
        'Не удалось обработать фото. Проверьте подключение к серверу или введите расход вручную.');
    } finally {
      onBusy(false);
    }
  };

  return (
    <View style={[styles.panel, { backgroundColor: theme.card }]}>
      <View style={styles.row}>
        <TouchableOpacity accessibilityRole="button" style={styles.camera} onPress={() => scan(true)} disabled={busy}>
          {busy ? <ActivityIndicator color={theme.text} /> :
            <Ionicons name="scan-outline" size={22} color={isDark ? theme.accent : '#24743B'} />}
          <Text style={[styles.title, { color: theme.text }]}>{busy ? 'Распознаём чек…' : 'Сканировать чек'}</Text>
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" style={[styles.gallery, { backgroundColor: theme.background }]}
          onPress={() => scan(false)} disabled={busy}>
          <Ionicons name="images-outline" size={18} color={theme.text} />
          <Text style={{ color: theme.text }}>Галерея</Text>
        </TouchableOpacity>
      </View>
      <Text accessibilityLiveRegion="polite" style={[styles.hint, { color: failed ? theme.expense : theme.subtext }]}>{message}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  panel: { padding: 14, marginBottom: 10, borderRadius: 16 },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  camera: { flexDirection: 'row', alignItems: 'center', gap: 8, flexGrow: 1, minHeight: 44 },
  title: { fontSize: 16, fontWeight: '600' },
  gallery: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 12, paddingHorizontal: 10, minHeight: 44 },
  hint: { fontSize: 13, lineHeight: 18, marginTop: 6 },
});
