import axios from 'axios';
import { STORAGE_KEYS } from '../utils/constants';
import { storage } from './storage';

let inMemoryToken: string | null = null;

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  timeout: 15000,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

export function getAccessToken(): string | null {
  return inMemoryToken || storage.get<string>(STORAGE_KEYS.AUTH_TOKEN) || storage.cookies.get(STORAGE_KEYS.AUTH_TOKEN);
}

export function setAccessToken(token?: string) {
  inMemoryToken = token || null;
  if (token) {
    api.defaults.headers.common.Authorization = `Bearer ${token}`;
    storage.set(STORAGE_KEYS.AUTH_TOKEN, token);
    storage.cookies.set(STORAGE_KEYS.AUTH_TOKEN, token);
  } else {
    delete api.defaults.headers.common.Authorization;
    storage.remove(STORAGE_KEYS.AUTH_TOKEN);
    storage.cookies.remove(STORAGE_KEYS.AUTH_TOKEN);
  }
}

api.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const apiClient = api;
