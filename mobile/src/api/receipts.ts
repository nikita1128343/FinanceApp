import * as ImagePicker from 'expo-image-picker';
import { fetch } from 'expo/fetch';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Platform } from 'react-native';
import { API_URL } from './client';

export interface Receipt {
  store: string | null;
  amount: number | null;
  date: string | null;
  category: string | null;
  items: string[];
}

export async function pickReceipt(camera: boolean) {
  if (camera && Platform.OS !== 'web') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      throw new Error('Нет доступа к камере. Разрешите его в настройках или выберите фото из галереи.');
    }
  }
  const pick = camera ? ImagePicker.launchCameraAsync : ImagePicker.launchImageLibraryAsync;
  const result = await pick({ mediaTypes: ['images'], quality: 1 });
  return result.canceled ? null : result.assets[0];
}

export async function scanReceipt(token: string, asset: ImagePicker.ImagePickerAsset): Promise<Receipt> {
  const context = ImageManipulator.manipulate(asset.uri);
  if (Math.max(asset.width, asset.height) > 1800) {
    context.resize(asset.width > asset.height ? { width: 1800 } : { height: 1800 });
  }
  const image = await context.renderAsync().finally(() => context.release());
  const photo = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.9 }).finally(() => image.release());
  const file = Platform.OS === 'web' ? null : new File(photo.uri);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 40000);
  try {
    const response = await fetch(API_URL + '/receipts/scan', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'image/jpeg' },
      body: file ?? await (await fetch(photo.uri)).blob(),
      signal: controller.signal,
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || 'Не удалось распознать чек.');
    return data;
  } finally {
    clearTimeout(timer);
    // Удаляем только созданную нами сжатую копию.
    if (file) {
      if (file.exists) file.delete();
    } else {
      URL.revokeObjectURL(photo.uri);
    }
  }
}
