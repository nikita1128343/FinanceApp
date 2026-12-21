import Constants from 'expo-constants';
import { Platform } from 'react-native';

// В режиме разработки API и Expo запускаются на одном компьютере.
const host = Platform.OS === 'web' ? window.location.hostname : Constants.expoConfig?.hostUri?.split(':')[0];
export const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://' + (host || '127.0.0.1') + ':5000';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// Универсальная функция запроса к REST API (ТЗ п. 4.5)
export const apiRequest = async <T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
    body?: unknown;
    token?: string | null;
  } = {}
): Promise<T> => {
  const { method = 'GET', body, token } = options;

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  let response: Response;
  let text: string;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    text = await response.text();
  } catch {
    const hint = API_URL.startsWith('http://100.') ? 'Проверьте Tailscale на обоих устройствах.' : 'Проверьте подключение к сети.';
    throw new ApiError(0, `Нет ответа от ${API_URL}. ${hint} Убедитесь, что сервер запущен.`);
  } finally {
    clearTimeout(timer);
  }
  const data = text ? JSON.parse(text) : null;

  if (!response.ok) {
    const message = data?.message || `Ошибка запроса (${response.status})`;
    throw new ApiError(response.status, message);
  }

  return data as T;
};
