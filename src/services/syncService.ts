import type { User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { PersistedState } from '../store/useWissenStore';

export interface CloudSyncStatus {
  configured: boolean;
  user: User | null;
  lastSyncedAt: string | null;
}

export async function getCurrentCloudUser(): Promise<User | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
}

export async function signInWithGoogle(): Promise<void> {
  if (!supabase) {
    throw new Error('Cloud sync is not configured yet (add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY).');
  }
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin,
    },
  });
  if (error) throw new Error(error.message);
}

export async function signInWithMagicLink(email: string): Promise<void> {
  if (!supabase) {
    throw new Error('Cloud sync is not configured yet.');
  }
  const { error } = await supabase.auth.signInWithOtp({
    email: email.trim(),
    options: {
      emailRedirectTo: window.location.origin,
    },
  });
  if (error) throw new Error(error.message);
}

export async function signOutCloud(): Promise<void> {
  if (!supabase) return;
  await supabase.auth.signOut();
}

export async function pushCloudSnapshot(
  snapshot: PersistedState
): Promise<{ updatedAt: string }> {
  if (!supabase || !isSupabaseConfigured) {
    throw new Error('Cloud sync is not configured.');
  }
  const user = await getCurrentCloudUser();
  if (!user) throw new Error('Sign in first to sync to the cloud.');

  const updatedAt = new Date().toISOString();
  const { error } = await supabase.from('user_snapshots').upsert(
    {
      user_id: user.id,
      snapshot,
      updated_at: updatedAt,
    },
    { onConflict: 'user_id' }
  );

  if (error) throw new Error(error.message);
  return { updatedAt };
}

export async function pullCloudSnapshot(): Promise<{
  snapshot: Partial<PersistedState> | null;
  updatedAt: string | null;
}> {
  if (!supabase || !isSupabaseConfigured) {
    return { snapshot: null, updatedAt: null };
  }
  const user = await getCurrentCloudUser();
  if (!user) return { snapshot: null, updatedAt: null };

  const { data, error } = await supabase
    .from('user_snapshots')
    .select('snapshot, updated_at')
    .eq('user_id', user.id)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return { snapshot: null, updatedAt: null };

  return {
    snapshot: data.snapshot as Partial<PersistedState>,
    updatedAt: (data.updated_at as string) || null,
  };
}
