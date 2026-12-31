import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { ApiClientError, apiFetch } from '../api';
import type { ConfigResponse, LoginResponse, OrganizationResponse } from '../types';

const SESSION_KEY = 'kasmawa_akun';

interface AuthContextValue {
  config: ConfigResponse | null;
  configError: string | null;
  booting: boolean;
  akun: LoginResponse | null;
  organization: OrganizationResponse | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  clearSession: () => void;
  sessionNotice: string | null;
  setSessionNotice: (message: string | null) => void;
  refreshOrganization: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readStoredAkun(): LoginResponse | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LoginResponse>;
    if (typeof parsed.akunId === 'number' && parsed.peran && parsed.email) {
      return parsed as LoginResponse;
    }
  } catch {
    sessionStorage.removeItem(SESSION_KEY);
  }
  return null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<ConfigResponse | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);
  const [booting, setBooting] = useState(true);
  const [akun, setAkun] = useState<LoginResponse | null>(null);
  const [organization, setOrganization] = useState<OrganizationResponse | null>(null);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const cfg = await apiFetch<ConfigResponse>('/config');
        const saved = readStoredAkun();
        let validAkun: LoginResponse | null = null;
        let org: OrganizationResponse | null = null;
        if (saved) {
          try {
            org = await apiFetch<OrganizationResponse>('/organization');
            validAkun = saved;
          } catch (err) {
            if (!(err instanceof ApiClientError && err.status === 401)) throw err;
            sessionStorage.removeItem(SESSION_KEY);
          }
        }
        if (active) {
          setConfig(cfg);
          setAkun(validAkun);
          setOrganization(org);
        }
      } catch (err) {
        if (active) setConfigError(err instanceof Error ? err.message : 'Gagal memuat konfigurasi');
      } finally {
        if (active) setBooting(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const clearSession = useCallback(() => {
    sessionStorage.removeItem(SESSION_KEY);
    setAkun(null);
    setOrganization(null);
  }, []);

  const refreshOrganization = useCallback(async () => {
    setOrganization(await apiFetch<OrganizationResponse>('/organization'));
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      setSessionNotice(null);
      const result = await apiFetch<LoginResponse>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(result));
      setAkun(result);
      await refreshOrganization();
    },
    [refreshOrganization],
  );

  const logout = useCallback(async () => {
    try {
      await apiFetch<void>('/auth/logout', { method: 'POST' });
    } catch (err) {
      if (!(err instanceof ApiClientError && err.status === 401)) throw err;
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      config,
      configError,
      booting,
      akun,
      organization,
      login,
      logout,
      clearSession,
      sessionNotice,
      setSessionNotice,
      refreshOrganization,
    }),
    [
      config,
      configError,
      booting,
      akun,
      organization,
      login,
      logout,
      clearSession,
      sessionNotice,
      setSessionNotice,
      refreshOrganization,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus dipakai di dalam AuthProvider');
  return ctx;
}
