import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, getToken, setToken, setUnauthorizedHandler } from './api';

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [state, setState] = useState({ loading: true, user: null, profile: null, plan: null });

  const refresh = useCallback(async () => {
    const t = await getToken();
    if (!t) { setState({ loading: false, user: null, profile: null, plan: null }); return; }
    try {
      const { profile, plan } = await api('/me');
      setState({ loading: false, user: { id: profile.id, fullName: profile.fullName, email: profile.email, onboarded: profile.onboarded }, profile, plan });
    } catch (e) {
      if (e.status === 401) await setToken(null);
      setState((s) => ({ ...s, loading: false, user: e.status === 401 ? null : s.user }));
    }
  }, []);

  const signOut = useCallback(async () => {
    await setToken(null);
    setState({ loading: false, user: null, profile: null, plan: null });
  }, []);

  useEffect(() => { setUnauthorizedHandler(signOut); refresh(); }, [refresh, signOut]);

  const signIn = useCallback(async (mode, body) => {
    const { token } = await api(mode === 'signup' ? '/auth/signup' : '/auth/login', { method: 'POST', body });
    await setToken(token);
    await refresh();
  }, [refresh]);

  // Used after a password reset or change: the server returns a fresh token.
  const applyToken = useCallback(async (token) => {
    await setToken(token);
    await refresh();
  }, [refresh]);

  // During onboarding we keep user.onboarded false until the user has seen their plan.
  const saveProfile = useCallback(async (answers, { finish = true } = {}) => {
    const { profile, plan } = await api('/me/profile', { method: 'PUT', body: answers });
    setState((s) => ({ ...s, profile, plan, user: finish ? { ...s.user, onboarded: true } : s.user }));
    return plan;
  }, []);

  const finishOnboarding = useCallback(() => {
    setState((s) => ({ ...s, user: { ...s.user, onboarded: true } }));
  }, []);

  const value = useMemo(() => ({ ...state, signIn, signOut, refresh, saveProfile, finishOnboarding, applyToken }), [state, signIn, signOut, refresh, saveProfile, finishOnboarding, applyToken]);
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);
