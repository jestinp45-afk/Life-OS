/**
 * Authentication is intentionally disabled in this local-first release.
 * Keep this compatibility module so older imports do not reintroduce a
 * missing Supabase dependency or accidentally enable account sign-in.
 */
export const authClient = null;
export function initAuth(): null { return null; }
