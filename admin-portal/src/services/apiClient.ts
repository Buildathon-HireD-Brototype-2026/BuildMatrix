import { STORAGE_KEYS } from '../utils/constants';

export interface RequestOptions extends RequestInit {
  params?: Record<string, string | number | boolean | undefined>;
}

export class ApiClient {
  private baseUrl: string;
  private inMemoryToken: string | null = null;

  constructor(baseUrl: string = import.meta.env.VITE_API_BASE_URL || '/api/v1') {
    this.baseUrl = baseUrl;
  }

  setAuthToken(token: string | null): void {
    this.inMemoryToken = token;
  }

  getAuthToken(): string | null {
    return this.inMemoryToken || localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);
  }

  private buildUrl(endpoint: string, params?: Record<string, string | number | boolean | undefined>): string {
    let fullUrlString: string;

    if (endpoint.startsWith('http://') || endpoint.startsWith('https://')) {
      fullUrlString = endpoint;
    } else if (this.baseUrl.startsWith('http://') || this.baseUrl.startsWith('https://')) {
      const normalizedBase = this.baseUrl.replace(/\/+$/, '');
      const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
      fullUrlString = `${normalizedBase}${normalizedEndpoint}`;
    } else {
      const normalizedBase = this.baseUrl.startsWith('/') ? this.baseUrl : `/${this.baseUrl}`;
      const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
      fullUrlString = `${window.location.origin}${normalizedBase.replace(/\/+$/, '')}${normalizedEndpoint}`;
    }

    const url = new URL(fullUrlString);
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          url.searchParams.append(key, String(value));
        }
      });
    }
    return url.toString();
  }

  async request<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
    const { params, headers, ...restOptions } = options;
    const url = this.buildUrl(endpoint, params);

    const token = this.getAuthToken();
    const defaultHeaders: HeadersInit = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    };

    let response: Response;
    try {
      response = await fetch(url, {
        credentials: 'include',
        ...restOptions,
        headers: defaultHeaders,
      });
    } catch (networkErr: unknown) {
      const msg = networkErr instanceof Error ? networkErr.message : 'Network request failed';
      if (msg.includes('Failed to fetch') || msg.includes('NetworkError') || msg.includes('ECONNREFUSED')) {
        throw new Error('Unable to connect to backend server. Please verify backend is running on port 5000.');
      }
      throw new Error(msg);
    }

    if (!response.ok) {
      const errorData = await response.json().catch(() => null);

      let errorMessage = `HTTP Error ${response.status}`;

      if (errorData) {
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

      throw new Error(errorMessage);
    }

    if (response.status === 204) {
      return {} as T;
    }

    return response.json();
  }

  get<T>(endpoint: string, params?: Record<string, string | number | boolean | undefined>): Promise<T> {
    return this.request<T>(endpoint, { method: 'GET', params });
  }

  post<T>(endpoint: string, body?: unknown): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  put<T>(endpoint: string, body?: unknown): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'PUT',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  patch<T>(endpoint: string, body?: unknown): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'PATCH',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  delete<T>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, { method: 'DELETE' });
  }
}

export const apiClient = new ApiClient();
export const api = apiClient;
