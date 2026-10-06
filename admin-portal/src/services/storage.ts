import { STORAGE_KEYS } from '../utils/constants';

export const storage = {
  get: <T = string>(key: string): T | null => {
    try {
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
      localStorage.removeItem(key);
    } catch (e) {
      console.error(`Failed to remove from localStorage for key: ${key}`, e);
    }
  },

  clear: (): void => {
    try {
      localStorage.clear();
    } catch (e) {
      console.error('Failed to clear localStorage', e);
    }
  },

  session: {
    get: (key: string): string | null => {
      try {
        return sessionStorage.getItem(key);
      } catch {
        return null;
      }
    },
    set: (key: string, value: string): void => {
      try {
        sessionStorage.setItem(key, value);
      } catch (e) {
        console.error(`Failed to save to sessionStorage for key: ${key}`, e);
      }
    },
    remove: (key: string): void => {
      try {
        sessionStorage.removeItem(key);
      } catch (e) {
        console.error(`Failed to remove from sessionStorage for key: ${key}`, e);
      }
    },
  },
};

export { STORAGE_KEYS };
