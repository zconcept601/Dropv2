// DropAffy — js/services/auth.js

import { sb } from './supabase.js';

export async function loadSession() {
  const {data} = await sb.auth.getSession(); const user = data.session?.user || null; let admin = false, amb = false;
  let cats = [];
  if (user) { const r = await sb.rpc('is_admin'); admin = r.data === true; const a = await sb.rpc('is_ambassador'); amb = a.data === true; const sc = await sb.rpc('my_support_categories'); cats = sc.data || []; }
  return {user, admin, amb, cats};
}
