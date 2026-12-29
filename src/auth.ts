import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";
import { secureStore } from "./storage";

let client: SupabaseClient | null | undefined;

/**
 * Account sessions are persisted through the encrypted local vault. This
 * module supports email/password only; no Google OAuth provider is exposed.
 */
export function hasAuthConfiguration() {
  return Boolean(import.meta.env.VITE_SUPABASE_URL?.trim() && import.meta.env.VITE_SUPABASE_ANON_KEY?.trim());
}

export function initAuth(): SupabaseClient | null {
  if (client !== undefined) return client;
  const url = import.meta.env.VITE_SUPABASE_URL?.trim();
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) {
    client = null;
    return client;
  }

  client = createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      flowType: "pkce",
      storage: {
        getItem: async (key: string) => (await secureStore.getItem(key)) as string | null,
        setItem: async (key: string, value: string) => { await secureStore.setItem(key, value); },
        removeItem: async (key: string) => { await secureStore.removeItem(key); },
      },
    },
  });
  return client;
}

export async function getAuthSession(): Promise<Session | null> {
  const auth = initAuth();
  if (!auth) return null;
  const { data, error } = await auth.auth.getSession();
  if (error) throw error;
  return data.session;
}

export async function signInWithEmail(email: string, password: string): Promise<Session | null> {
  const auth = initAuth();
  if (!auth) throw new Error("Account sign-in is not configured. Add the Supabase URL and public anon key to the app environment.");
  const { data, error } = await auth.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw error;
  return data.session;
}

export async function signUpWithEmail(email: string, password: string): Promise<Session | null> {
  const auth = initAuth();
  if (!auth) throw new Error("Account registration is not configured. Add the Supabase URL and public anon key to the app environment.");
  const { data, error } = await auth.auth.signUp({ email: email.trim(), password });
  if (error) throw error;
  return data.session;
}

export async function signOutAccount(): Promise<void> {
  const auth = initAuth();
  if (!auth) return;
  const { error } = await auth.auth.signOut({ scope: "local" });
  if (error) throw error;
}

export function subscribeToAuthChanges(callback: (session: Session | null) => void) {
  const auth = initAuth();
  if (!auth) return () => {};
  const { data } = auth.auth.onAuthStateChange((_event, session) => callback(session));
  return () => data.subscription.unsubscribe();
}

export type { Session as AuthSession };
