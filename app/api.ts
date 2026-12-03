import AsyncStorage from '@react-native-async-storage/async-storage';
import type { User } from './types';

const BASE = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3333';
let token: string | null = null;

export const setToken = async (t: string | null) => {
  token = t;
  if (t) await AsyncStorage.setItem('token', t);
  else await AsyncStorage.multiRemove(['token', 'user']);
};
export const loadSession = async (): Promise<User | null> => {
  token = await AsyncStorage.getItem('token');
  const u = await AsyncStorage.getItem('user');
  return token && u ? (JSON.parse(u) as User) : null;
};
export const saveUser = (u: User) => AsyncStorage.setItem('user', JSON.stringify(u));

async function req<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const r = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const d = r.status === 204 ? null : await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d?.error || 'Falha na requisição');
  return d as T;
}
export default {
  get: <T,>(p: string) => req<T>(p),
  post: <T,>(p: string, b?: unknown) => req<T>(p, 'POST', b),
  put: <T,>(p: string, b?: unknown) => req<T>(p, 'PUT', b),
  del: (p: string) => req<null>(p, 'DELETE'),
};
