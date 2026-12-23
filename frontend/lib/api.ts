import axios, { AxiosError, type AxiosRequestConfig } from 'axios';
import type { ApiResponse, DataApi, RetroCategory, RetroItem, User } from '@/types';
import { AppError, describeError, UNREACHABLE } from './errors.ts';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:5000/api';

const client = axios.create({ baseURL: BASE_URL, withCredentials: true });

// Kept in memory only, so a script on the page cannot read it from storage.
let accessToken: string | null = null;
let handleSessionLost: () => void = () => {};

export const setAccessToken = (token: string | null) => {
  accessToken = token;
};

/** Called when the server no longer accepts the refresh cookie. */
export const onSessionLost = (handler: () => void) => {
  handleSessionLost = handler;
};

const toAppError = (error: unknown): AppError => {
  if (error instanceof AppError) return error;
  const response = (error as AxiosError<ApiResponse<unknown>>).response;
  if (!response) return new AppError(UNREACHABLE, 0);
  return new AppError(describeError(response.status, response.data?.message), response.status);
};

// Each refresh token works once, so parallel requests share a single refresh.
let pendingRefresh: Promise<void> | null = null;

export const refreshSession = (): Promise<void> => {
  pendingRefresh ??= axios
    .post<ApiResponse<{ accessToken: string }>>(`${BASE_URL}/auth/refresh`, {}, { withCredentials: true })
    .then(({ data }) => setAccessToken(data.data?.accessToken ?? null))
    .catch((error: unknown) => {
      throw toAppError(error);
    })
    .finally(() => {
      pendingRefresh = null;
    });
  return pendingRefresh;
};

const send = async <T>(config: AxiosRequestConfig): Promise<T> => {
  const attempt = () =>
    client.request<ApiResponse<T>>({
      ...config,
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
    });

  try {
    return (await attempt()).data.data as T;
  } catch (error) {
    const isExpired = (error as AxiosError).response?.status === 401 && !config.url?.startsWith('/auth/');
    if (!isExpired) throw toAppError(error);
  }

  try {
    await refreshSession();
    return (await attempt()).data.data as T;
  } catch (error) {
    const failure = toAppError(error);
    if (failure.status === 401) {
      setAccessToken(null);
      handleSessionLost();
    }
    throw failure;
  }
};

const get = <T>(url: string) => send<T>({ method: 'get', url });
const post = <T>(url: string, data?: unknown) => send<T>({ method: 'post', url, data });
const patch = <T>(url: string, data: unknown) => send<T>({ method: 'patch', url, data });
const put = <T>(url: string, data: unknown) => send<T>({ method: 'put', url, data });
// A deletion is sent when its undo period ends, which can be while the tab closes.
const remove = (url: string) =>
  send<void>({ method: 'delete', url, adapter: 'fetch', fetchOptions: { keepalive: true } });

interface Session {
  user: User;
  accessToken: string;
}

const startSession = async (url: string, data?: unknown): Promise<User> => {
  const session = await post<Session>(url, data);
  setAccessToken(session.accessToken);
  return session.user;
};

export const authApi = {
  login: (email: string, password: string) => startSession('/auth/login', { email, password }),
  register: (name: string, email: string, password: string) =>
    startSession('/auth/register', { name, email, password }),
  demo: () => startSession('/auth/demo-login'),
  logout: () => post<void>('/auth/logout'),
  me: async () => (await get<{ user: User }>('/auth/me')).user,
};

export const httpApi: DataApi = {
  tasks: {
    list: () => get('/tasks'),
    create: (input) => post('/tasks', input),
    update: (id, changes) => patch(`/tasks/${id}`, changes),
    remove: (id) => remove(`/tasks/${id}`),
  },
  sprints: {
    list: () => get('/sprints'),
    get: (id) => get(`/sprints/${encodeURIComponent(id)}`),
    create: (input) => post('/sprints', input),
    update: (id, changes) => patch(`/sprints/${id}`, changes),
    remove: (id) => remove(`/sprints/${id}`),
  },
  standups: {
    list: (sprintId) => get(`/sprints/${encodeURIComponent(sprintId)}/standups`),
    save: (sprintId, input) => put(`/sprints/${sprintId}/standups`, input),
  },
  retro: {
    list: async (sprintId) =>
      Object.values(
        await get<Record<RetroCategory, RetroItem[]>>(`/sprints/${encodeURIComponent(sprintId)}/retro`)
      ).flat(),
    create: (sprintId, input) => post(`/sprints/${sprintId}/retro`, input),
    update: (sprintId, id, changes) => patch(`/sprints/${sprintId}/retro/${id}`, changes),
    remove: (sprintId, id) => remove(`/sprints/${sprintId}/retro/${id}`),
  },
};
