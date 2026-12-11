// DropAffy — js/services/supabase.js
import { toast } from '../components/ui.js';
import { SUPABASE_KEY, SUPABASE_URL } from '../config.js';

const SUPABASE_CDNS = [
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm',
  'https://fastly.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm',
  'https://gcore.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm',
  'https://esm.sh/@supabase/supabase-js@2.45.4'
];

let createClient = null;

for (const u of SUPABASE_CDNS) {
  try { ({createClient} = await import(u)); if (createClient) break; } catch (_) {}
}

if (!createClient) {
  window.__dropaffyFail('Un composant nécessaire n’a pas pu être chargé : votre réseau semble bloquer certains services. Essayez avec un autre réseau (Wi-Fi ou données mobiles), puis réessayez.');
  await new Promise(() => {});
}

export const sb = createClient(SUPABASE_URL, SUPABASE_KEY);

export async function q(p) {
  let r; try { r = await p; } catch (e) { toast('Connexion instable. Réessayez.'); throw e; }
  if (r.error) {
    const e = r.error;
    if (e.code === 'PGRST301' || /jwt/i.test(e.message)) { toast('Session expirée : reconnectez-vous.'); await sb.auth.signOut(); }
    else toast(e.message);
    throw e;
  }
  return r.data;
}
