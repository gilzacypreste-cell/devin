/**
 * Admin Auth Service — Validação server-side da senha admin
 * Chama Supabase Edge Function verify-admin-password (senha nunca exposta no client)
 */
import { supabase } from './supabaseService';

export async function verifyAdminPassword(password: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const { data, error } = await supabase.functions.invoke('verify-admin-password', {
      body: { password },
    });

    if (error) {
      return { ok: false, error: error.message };
    }

    const ok = data?.ok === true;
    return { ok };
  } catch (e) {
    return { ok: false, error: 'Falha ao verificar senha' };
  }
}
