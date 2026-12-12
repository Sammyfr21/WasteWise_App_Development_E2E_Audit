import React, { createContext, useContext, useEffect, useState, useCallback, useRef, type ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import { isSupabaseConfigured } from '../lib/config';
import type { Session } from '@supabase/supabase-js';
import type { Profile, UserRole } from '../types';

interface AuthState {
  session: Session | null;
  profile: Profile | null;
  profileError: string | null;
  role: UserRole | null;
  isLoading: boolean;
  signIn: (identifier: string, password: string) => Promise<string | null>;
  signUp: (data: { email: string; password: string; full_name: string; phone: string; address: string; community: string; account_type: string }) => Promise<{ error: string | null; needsConfirmation: boolean }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthState>({
  session: null, profile: null, profileError: null, role: null, isLoading: true,
  signIn: async () => null, signUp: async () => ({ error: null, needsConfirmation: false }),
  signOut: async () => {}, refreshProfile: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const currentUserId = useRef<string | null>(null);

  const fetchProfile = useCallback(async (uid: string) => {
    try {
      const { data, error } = await supabase.from('profiles').select('*').eq('id', uid).maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('Your account profile could not be found. Please contact WasteWise support.');
      if (currentUserId.current === uid) {
        setProfile(data as Profile);
        setProfileError(null);
      }
    } catch (error) {
      if (currentUserId.current === uid) {
        setProfile(null);
        setProfileError(error instanceof Error ? error.message : 'Could not load your account profile.');
      }
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setIsLoading(false);
      return;
    }
    let active = true;
    // Subscribe first and use Supabase's INITIAL_SESSION event as the single
    // source of truth. This avoids getSession() racing the auth listener.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      const nextUserId = nextSession?.user?.id ?? null;
      currentUserId.current = nextUserId;
      setSession(nextSession);
      setProfile(null);
      setProfileError(null);

      if (!nextUserId) {
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      // Defer database work until after the auth callback returns; Supabase
      // warns against awaiting other Supabase calls inside this callback.
      Promise.resolve()
        .then(() => fetchProfile(nextUserId))
        .finally(() => {
          if (active && currentUserId.current === nextUserId) setIsLoading(false);
        });
    });

    return () => {
      active = false;
      currentUserId.current = null;
      subscription.unsubscribe();
    };
  }, [fetchProfile]);

  const signIn = useCallback(async (identifier: string, password: string): Promise<string | null> => {
    if (!isSupabaseConfigured) return 'Supabase is not configured. Add your project URL and anon key to the .env file.';
    try {
      let email = identifier.trim();
      if (!email.includes('@')) {
        const { data, error } = await supabase.rpc('email_for_phone', { p_phone: email });
        if (error) return error.message;
        if (typeof data !== 'string' || !data) return 'No account found with this phone number.';
        email = data;
      }
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      return error?.message ?? null;
    } catch (error) {
      return error instanceof Error ? error.message : 'Unable to sign in. Please try again.';
    }
  }, []);

  const signUp = useCallback(async (data: { email: string; password: string; full_name: string; phone: string; address: string; community: string; account_type: string }) => {
    if (!isSupabaseConfigured) return { error: 'Supabase is not configured. Add your project URL and anon key to the .env file.', needsConfirmation: false };
    try {
      const { data: authData, error } = await supabase.auth.signUp({
        email: data.email.trim(),
        password: data.password,
        options: {
          data: {
            full_name: data.full_name.trim(),
            phone: data.phone.trim(),
            address: data.address.trim(),
            community: data.community,
            account_type: data.account_type,
          },
        },
      });
      if (error) return { error: error.message, needsConfirmation: false };
      return { error: null, needsConfirmation: !authData?.session };
    } catch (error) {
      return { error: error instanceof Error ? error.message : 'Unable to create account. Please try again.', needsConfirmation: false };
    }
  }, []);

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    currentUserId.current = null;
    setProfile(null);
    setProfileError(null);
    setSession(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    const uid = session?.user?.id;
    if (uid) await fetchProfile(uid);
  }, [session, fetchProfile]);

  return (
    <AuthContext.Provider value={{ session, profile, profileError, role: profile?.role ?? null, isLoading, signIn, signUp, signOut, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
