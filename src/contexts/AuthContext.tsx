import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, extractErrorMessage } from '../services/api';
import type { AuthConfig, DoctorantProfile, Utilisateur } from '../types';

export interface RegisterCandidateInput {
  nom: string;
  prenom: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export interface RegisterCandidateResult {
  user: Utilisateur;
  accountCreated: boolean;
  activated: boolean;
  emailVerificationConfigured: boolean;
  verificationEmailSent: boolean;
  message: string;
}

interface AuthContextValue {
  user: Utilisateur | null;
  doctorant: DoctorantProfile | null;
  unreadNotifications: number;
  authMode: 'password' | 'google' | 'demo' | null;
  authConfig: AuthConfig | null;
  loading: boolean;
  refreshMe: () => Promise<Utilisateur | null>;
  refreshConfig: () => Promise<void>;
  loginWithPassword: (email: string, password: string) => Promise<Utilisateur>;
  registerCandidate: (input: RegisterCandidateInput) => Promise<RegisterCandidateResult>;
  loginDemo: (email: string) => Promise<Utilisateur>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<Utilisateur | null>(null);
  const [doctorant, setDoctorant] = useState<DoctorantProfile | null>(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [authMode, setAuthMode] = useState<'password' | 'google' | 'demo' | null>(null);
  const [authConfig, setAuthConfig] = useState<AuthConfig | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshConfig = useCallback(async () => {
    try {
      const { data } = await api.get<AuthConfig>('/auth/config');
      setAuthConfig(data);
    } catch {
      // Ignore if offline
    }
  }, []);

  const refreshMe = useCallback(async (): Promise<Utilisateur | null> => {
    try {
      const { data } = await api.get<{
        user: Utilisateur;
        doctorant: DoctorantProfile | null;
        unreadNotifications: number;
        authMode: 'password' | 'google' | 'demo';
      }>('/auth/me');
      setUser(data.user);
      setDoctorant(data.doctorant);
      setUnreadNotifications(data.unreadNotifications);
      setAuthMode(data.authMode);
      return data.user;
    } catch {
      setUser(null);
      setDoctorant(null);
      setUnreadNotifications(0);
      setAuthMode(null);
      return null;
    }
  }, []);

  useEffect(() => {
    Promise.all([refreshConfig(), refreshMe()]).finally(() => {
      setLoading(false);
    });
  }, [refreshConfig, refreshMe]);

  const loginWithPassword = useCallback(
    async (email: string, password: string): Promise<Utilisateur> => {
      try {
        const { data } = await api.post<{ user: Utilisateur; authMode: 'password' }>(
          '/auth/login',
          { email, password }
        );
        const me = await refreshMe();
        return me || data.user;
      } catch (err) {
        throw new Error(extractErrorMessage(err));
      }
    },
    [refreshMe]
  );

  const registerCandidate = useCallback(
    async (input: RegisterCandidateInput): Promise<RegisterCandidateResult> => {
      try {
        const { data } = await api.post<RegisterCandidateResult>('/auth/register', input);
        return data;
      } catch (err) {
        throw new Error(extractErrorMessage(err));
      }
    },
    []
  );

  const loginDemo = useCallback(
    async (email: string): Promise<Utilisateur> => {
      try {
        const { data } = await api.post<{ user: Utilisateur }>('/auth/demo-login', { email });
        const me = await refreshMe();
        return me || data.user;
      } catch (err) {
        throw new Error(extractErrorMessage(err));
      }
    },
    [refreshMe]
  );

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setUser(null);
      setDoctorant(null);
      setUnreadNotifications(0);
      setAuthMode(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        doctorant,
        unreadNotifications,
        authMode,
        authConfig,
        loading,
        refreshMe,
        refreshConfig,
        loginWithPassword,
        registerCandidate,
        loginDemo,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth doit être utilisé dans AuthProvider');
  return ctx;
}
