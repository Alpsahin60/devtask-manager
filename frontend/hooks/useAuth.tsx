'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { DataApi, User } from '@/types';
import { authApi, httpApi, onSessionLost, refreshSession, setAccessToken } from '@/lib/api';
import { createDemoApi } from '@/lib/demoApi';
import { AppError, messageOf } from '@/lib/errors';

type AuthState =
  | { status: 'loading' }
  | { status: 'signed-in'; user: User }
  | { status: 'signed-out'; reason: 'none' | 'expired' }
  | { status: 'signed-out'; reason: 'logout'; next: '/login' | '/register' }
  | { status: 'unreachable'; message: string };

interface AuthContextValue {
  state: AuthState;
  api: DataApi;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  startDemo: () => Promise<void>;
  logout: (next?: '/login' | '/register') => Promise<void>;
  retry: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const useAuth = (): AuthContextValue => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
};

// The refresh cookie is httpOnly, so the page cannot see whether there is one.
// This marker saves first-time visitors a refresh request that has to fail.
const MARKER = 'devtask.session';

const mayHaveSession = (): boolean => {
  try {
    return localStorage.getItem(MARKER) !== null;
  } catch {
    return true;
  }
};

const markSession = (active: boolean) => {
  try {
    if (active) localStorage.setItem(MARKER, '1');
    else localStorage.removeItem(MARKER);
  } catch {
    // Without storage every visit simply tries the cookie.
  }
};

const restoreSession = async (): Promise<AuthState> => {
  if (!mayHaveSession()) return { status: 'signed-out', reason: 'none' };
  try {
    await refreshSession();
    return { status: 'signed-in', user: await authApi.me() };
  } catch (error) {
    if (error instanceof AppError && [401, 404].includes(error.status)) {
      markSession(false);
      return { status: 'signed-out', reason: 'expired' };
    }
    return { status: 'unreachable', message: messageOf(error) };
  }
};

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [state, setState] = useState<AuthState>({ status: 'loading' });
  const channel = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    let current = true;
    const restore = () => restoreSession().then((next) => current && setState(next));

    onSessionLost(() => {
      markSession(false);
      setState({ status: 'signed-out', reason: 'expired' });
    });

    // All tabs share one cookie. After signing in or out in one of them, the
    // others would otherwise keep showing the previous account.
    channel.current = new BroadcastChannel('devtask.session');
    channel.current.onmessage = () => {
      setAccessToken(null);
      restore();
    };

    restore();
    return () => {
      current = false;
      channel.current?.close();
    };
  }, []);

  const enter = async (session: Promise<User>) => {
    const user = await session;
    markSession(true);
    setState({ status: 'signed-in', user });
    channel.current?.postMessage('changed');
  };

  const logout = async (next: '/login' | '/register' = '/login') => {
    // Signing out has to work without a connection too.
    await authApi.logout().catch(() => {});
    setAccessToken(null);
    markSession(false);
    setState({ status: 'signed-out', reason: 'logout', next });
    channel.current?.postMessage('changed');
  };

  const retry = useCallback(() => {
    setState({ status: 'loading' });
    restoreSession().then(setState);
  }, []);

  const demoId = state.status === 'signed-in' && state.user.isDemo ? state.user.id : null;
  const api = useMemo(() => (demoId ? createDemoApi(httpApi) : httpApi), [demoId]);

  return (
    <AuthContext.Provider
      value={{
        state,
        api,
        login: (email, password) => enter(authApi.login(email, password)),
        register: (name, email, password) => enter(authApi.register(name, email, password)),
        startDemo: () => enter(authApi.demo()),
        logout,
        retry,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
