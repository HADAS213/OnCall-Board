import type { Shift, ShiftsPage, ShiftInput, TeamMember } from './types';
const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';
const TOKEN_KEY = 'token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token: string) => localStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

export class ApiError extends Error {
  status: number;
  details?: { field: string; message: string }[];

  constructor(status: number, message: string, details?: { field: string; message: string }[]) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  if (res.status === 204) return undefined as T;

  const body = await res.json().catch(() => null);

  if (!res.ok) {
    // טוקן שפג תוקף: מנקים ומחזירים ללוגין
    if (res.status === 401 && token) {
      clearToken();
      window.location.href = '/login';
    }
    throw new ApiError(res.status, body?.error ?? 'Request failed', body?.details);
  }

  return body as T;
}

export const api = {
  login: (email: string, password: string) =>
    request<{ token: string; user: { id: number; email: string } }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  shifts: {
    list: (page: number, limit: number) =>
      request<ShiftsPage>(`/shifts?page=${page}&limit=${limit}`),
    members: () => request<TeamMember[]>('/shifts/members'),
    today: () => request<Shift[]>('/shifts/today'),
    current: () => request<Shift[]>('/shifts/current'),
    create: (data: ShiftInput) =>
      request<Shift>('/shifts', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number, data: ShiftInput) =>
      request<Shift>(`/shifts/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    remove: (id: number) => request<void>(`/shifts/${id}`, { method: 'DELETE' }),
  },
};