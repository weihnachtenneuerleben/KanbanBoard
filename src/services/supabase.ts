import { createClient } from '@supabase/supabase-js';

// Muss VOR createClient gelesen werden — supabase-js räumt den URL-Hash nach dem
// Einlösen des Tokens weg. Invite-Links verifizieren als type=invite und feuern
// nur SIGNED_IN (kein PASSWORD_RECOVERY) — der Store zeigt darüber trotzdem den
// "Neues Passwort setzen"-Screen.
export const urlAuthType: string | null =
  typeof window !== 'undefined'
    ? new URLSearchParams(window.location.hash.slice(1)).get('type')
    : null;

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  throw new Error(
    'VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY fehlen — .env.local anlegen (siehe README).'
  );
}

export const supabase = createClient(url, anonKey);
