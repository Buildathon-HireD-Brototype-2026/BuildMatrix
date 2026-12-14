import { STORAGE_KEYS } from '../utils/constants';
import { useAuthStore } from '../features/auth/authStore';

export interface RequestOptions extends RequestInit {
  params?: Record<string, string | number | boolean | undefined>;
  _retry?: boolean;
}

export class ApiClient {
  private baseUrl: string;
  private inMemoryToken: string | null = null;
  private isRefreshing = false;
  private refreshSubscribers: Array<(token: string) => void> = [];

  constructor(baseUrl: string = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) || '/api/v1') {
    this.baseUrl = baseUrl;
  }

  setAuthToken(token: string | null): void {
    this.inMemoryToken = token;
    try {
      useAuthStore.getState().setAccessToken(token);
    } catch {
      // safe fallback if store uninitialized
    }
    // Clean up any legacy tokens from localStorage
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
      localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
    }
  }

  getAuthToken(): string | null {
    if (this.inMemoryToken) return this.inMemoryToken;
    try {
      const storeToken = useAuthStore.getState().accessToken;
      if (storeToken) {
        this.inMemoryToken = storeToken;
        return storeToken;
      }
    } catch {
      // safe fallback
    }
    return null;
  }

  public handleUnauthorized(): void {
    this.inMemoryToken = null;
    try {
      useAuthStore.getState().clearSession();
    } catch {
      // safe fallback
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
      localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
      localStorage.removeItem(STORAGE_KEYS.AUTH_USER);
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('hired:unauthorized'));
      const path = window.location.pathname;
      if (!path.includes('/login')) {
        const returnUrl = encodeURIComponent(window.location.pathname + window.location.search);
        window.location.href = `/auth/login?redirect=${returnUrl}`;
      }
    }
  }

  private onRefreshed(token: string): void {
    this.refreshSubscribers.forEach((cb) => cb(token));
    this.refreshSubscribers = [];
  }

  private addRefreshSubscriber(cb: (token: string) => void): void {
    this.refreshSubscribers.push(cb);
  }

  private async refreshAccessToken(): Promise<string> {
    const refreshUrl = this.buildUrl('/admin/refresh');

    const res = await fetch(refreshUrl, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({}),
    });

    if (!res.ok) {
      throw new Error(`Refresh failed with status ${res.status}`);
    }

    const data = await res.json();
    const tokenPayload = data && typeof data === 'object' && 'data' in data ? data.data : data;
    const newAccessToken = tokenPayload?.accessToken;

    if (!newAccessToken) {
      throw new Error('No access token returned from refresh');
    }

    this.inMemoryToken = newAccessToken;
    try {
      useAuthStore.getState().setAccessToken(newAccessToken);
      if (tokenPayload.user) {
        useAuthStore.getState().setUser(tokenPayload.user);
      }
    } catch {
      // safe fallback
    }

    // Clean up any legacy localStorage tokens
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
      localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
    }

    return newAccessToken;
  }

  private buildUrl(endpoint: string, params?: Record<string, string | number | boolean | undefined>): string {
    let fullUrlString: string;

    if (endpoint.startsWith('http://') || endpoint.startsWith('https://')) {
      fullUrlString = endpoint;
    } else if (this.baseUrl.startsWith('http://') || this.baseUrl.startsWith('https://')) {
      const normalizedBase = this.baseUrl.replace(/\/+$/, '');
      const normalizedEndpoint = endpoint.replace(/^\/+/, '');
      fullUrlString = `${normalizedBase}/${normalizedEndpoint}`;
    } else {
      const normalizedBase = this.baseUrl.replace(/^\/+|\/+$/g, '');
      const normalizedEndpoint = endpoint.replace(/^\/+/, '');
      fullUrlString = normalizedBase ? `/${normalizedBase}/${normalizedEndpoint}` : `/${normalizedEndpoint}`;
    }

    const url = new URL(fullUrlString, typeof window !== 'undefined' ? window.location.origin : 'http://localhost');

    if (params) {
      Object.entries(params).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== '') {
          url.searchParams.set(key, String(val));
        }
      });
    }

    if (endpoint.startsWith('http://') || endpoint.startsWith('https://') || this.baseUrl.startsWith('http://') || this.baseUrl.startsWith('https://')) {
      return url.toString();
    }

    return url.pathname + url.search;
  }

  async request<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
    const url = this.buildUrl(endpoint, options.params);
    const token = this.getAuthToken();

    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...((options.headers as Record<string, string>) || {}),
    };

    if (options.body && !(typeof FormData !== 'undefined' && options.body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
    }

    if (token && !headers['Authorization'] && !headers['authorization']) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    let response: Response;
    try {
      response = await fetch(url, {
        ...options,
        credentials: 'include',
        headers,
      });
    } catch (networkError) {
      const err: any = new Error(
        'Unable to connect to the HireD operations server. Please check your network connection.'
      );
      err.isNetworkError = true;
      throw err;
    }

    if (!response.ok) {
      const isAuthEndpoint =
        endpoint.includes('/admin/login') ||
        endpoint.includes('/admin/refresh') ||
        endpoint.includes('/admin/logout') ||
        endpoint.includes('/auth/login');

      // Intercept 401 Unauthorized for authenticated endpoints
      if (response.status === 401 && !isAuthEndpoint) {
        if (options._retry) {
          this.handleUnauthorized();
          throw new Error('Session expired. Please log in again.');
        }

        if (this.isRefreshing) {
          return new Promise<T>((resolve, reject) => {
            this.addRefreshSubscriber((newToken: string) => {
              const retryHeaders = {
                ...headers,
                Authorization: `Bearer ${newToken}`,
              };
              this.request<T>(endpoint, { ...options, _retry: true, headers: retryHeaders })
                .then(resolve)
                .catch(reject);
            });
          });
        }

        this.isRefreshing = true;

        try {
          const newToken = await this.refreshAccessToken();
          this.isRefreshing = false;
          this.onRefreshed(newToken);

          const retryHeaders = {
            ...headers,
            Authorization: `Bearer ${newToken}`,
          };
          return this.request<T>(endpoint, { ...options, _retry: true, headers: retryHeaders });
        } catch (refreshErr) {
          this.isRefreshing = false;
          this.refreshSubscribers = [];
          this.handleUnauthorized();
          throw new Error('Session expired. Please log in again.');
        }
      }

      const errorData = await response.json().catch(() => null);

      let errorMessage = `HTTP Error ${response.status}`;

      if (response.status === 429) {
        const rawServerMessage =
          errorData?.error?.message ||
          errorData?.message ||
          (typeof errorData?.error === 'string' ? errorData.error : null);

        if (rawServerMessage && typeof rawServerMessage === 'string' && !rawServerMessage.includes('ThrottlerException')) {
          errorMessage = rawServerMessage;
        } else {
          errorMessage = 'Too many requests. Please wait a moment before trying again.';
        }
      } else if (errorData) {
        if (errorData.error && typeof errorData.error === 'object' && errorData.error.message) {
          errorMessage = Array.isArray(errorData.error.message)
            ? errorData.error.message.join(', ')
            : String(errorData.error.message);
        } else if (typeof errorData.message === 'string') {
          errorMessage = errorData.message;
        } else if (Array.isArray(errorData.message)) {
          errorMessage = errorData.message.join(', ');
        } else if (typeof errorData.error === 'string') {
          errorMessage = errorData.error;
        }
      }

      // Security guard: never leak raw NestJS ThrottlerException strings to the UI
      if (typeof errorMessage === 'string' && errorMessage.includes('ThrottlerException')) {
        errorMessage = 'Too many requests. Please wait a moment before trying again.';
      }

      const err: any = new Error(errorMessage);
      err.status = response.status;
      err.isRateLimited = response.status === 429;
      throw err;
    }

    if (response.status === 204) {
      return {} as T;
    }

    return response.json();
  }

  get<T>(endpoint: string, params?: Record<string, string | number | boolean | undefined>): Promise<T> {
    return this.request<T>(endpoint, { method: 'GET', params });
  }

  post<T>(endpoint: string, body?: unknown, options: Omit<RequestOptions, 'method' | 'body'> = {}): Promise<T> {
    const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
    return this.request<T>(endpoint, {
      ...options,
      method: 'POST',
      body: isFormData ? (body as FormData) : body !== undefined ? JSON.stringify(body) : undefined,
    });
  }

  put<T>(endpoint: string, body?: unknown, options: Omit<RequestOptions, 'method' | 'body'> = {}): Promise<T> {
    const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
    return this.request<T>(endpoint, {
      ...options,
      method: 'PUT',
      body: isFormData ? (body as FormData) : body !== undefined ? JSON.stringify(body) : undefined,
    });
  }

  patch<T>(endpoint: string, body?: unknown, options: Omit<RequestOptions, 'method' | 'body'> = {}): Promise<T> {
    const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
    return this.request<T>(endpoint, {
      ...options,
      method: 'PATCH',
      body: isFormData ? (body as FormData) : body !== undefined ? JSON.stringify(body) : undefined,
    });
  }

  delete<T>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, { method: 'DELETE' });
  }

  /**
   * Downloads a binary file using authenticated stream and triggers browser save
   */
  async downloadFile(endpoint: string, fallbackFilename: string = 'document'): Promise<void> {
    const url = this.buildUrl(endpoint);
    const token = this.getAuthToken();

    const response = await fetch(url, {
      credentials: 'include',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });

    if (!response.ok) {
      if (response.status === 401) {
        this.handleUnauthorized();
        throw new Error('Session expired. Please log in again.');
      }
      const errorData = await response.json().catch(() => null);
      const errorMsg = errorData?.message || `Failed to download file (HTTP ${response.status})`;
      throw new Error(errorMsg);
    }

    const blob = await response.blob();
    const contentDisposition = response.headers.get('Content-Disposition') || response.headers.get('content-disposition');
    let filename = fallbackFilename;
    if (contentDisposition) {
      const match = contentDisposition.match(/filename=["']?([^"';]+)["']?/i);
      if (match && match[1]) {
        filename = match[1].trim();
      }
    }

    const objectUrl = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(objectUrl);
    document.body.removeChild(a);
  }
}

export const apiClient = new ApiClient();
export const api = apiClient;
