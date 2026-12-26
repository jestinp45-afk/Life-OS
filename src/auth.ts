import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { secureStore } from "./storage";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export let authClient: SupabaseClient | null = null;

// Called after unlock, because the saved session can only be read with the vault key.
export function initAuth() {
  if (!authClient && url && key) authClient = createClient(url, key, { auth: { persistSession: true, storage: secureStore, autoRefreshToken: true, detectSessionInUrl: true } });
}
