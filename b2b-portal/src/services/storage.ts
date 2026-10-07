import { STORAGE_KEYS } from '../utils/constants';
import { cookies } from '../utils/cookies';

export const storage = {
  get: <T = string>(key: string): T | null => {
    try {
      if (typeof localStorage === 'undefined') return null;
      const item = localStorage.getItem(key);
      if (!item) return null;
      try {
        return JSON.parse(item) as T;
      } catch {
        return item as unknown as T;
      }
    } catch {
      return null;
    }
  },

  set: (key: string, value: unknown): void => {
    try {
      if (typeof localStorage === 'undefined') return;
      if (typeof value === 'string') {
        localStorage.setItem(key, value);
      } else {
        localStorage.setItem(key, JSON.stringify(value));
      }
    } catch (e) {
      console.error(`Failed to save to localStorage for key: ${key}`, e);
    }
  },

  remove: (key: string): void => {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.removeItem(key);
    } catch (e) {
      console.error(`Failed to remove from localStorage for key: ${key}`, e);
    }
  },

  clear: (): void => {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.clear();
    } catch (e) {
      console.error('Failed to clear localStorage', e);
    }
  },

  session: {
    get: (key: string): string | null => {
      try {
        if (typeof sessionStorage === 'undefined') return null;
        return sessionStorage.getItem(key);
      } catch {
        return null;
      }
    },
    set: (key: string, value: string): void => {
      try {
        if (typeof sessionStorage === 'undefined') return;
        sessionStorage.setItem(key, value);
      } catch (e) {
        console.error(`Failed to save to sessionStorage for key: ${key}`, e);
      }
    },
    remove: (key: string): void => {
      try {
        if (typeof sessionStorage === 'undefined') return;
        sessionStorage.removeItem(key);
      } catch (e) {
        console.error(`Failed to remove from sessionStorage for key: ${key}`, e);
      }
    },
  },

  cookies,
};

export { STORAGE_KEYS };
