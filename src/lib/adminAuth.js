import { isSupabaseConfigured, supabase } from './supabase';

export async function getSession() {
  if (!isSupabaseConfigured || !supabase) return { session: null, error: null };
  const { data, error } = await supabase.auth.getSession();
  return { session: data?.session ?? null, error };
}

export async function getAdminProfile() {
  if (!isSupabaseConfigured || !supabase) {
    return { profile: null, error: new Error('Supabase is not configured.') };
  }
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) return { profile: null, error: sessionError };
  const session = sessionData?.session;
  if (!session?.user) return { profile: null, error: null };

  const { data, error } = await supabase
    .from('admin_users')
    .select('id, auth_user_id, email, full_name, role, is_active')
    .eq('auth_user_id', session.user.id)
    .eq('is_active', true)
    .maybeSingle();

  if (error) return { profile: null, error };
  if (!data) return { profile: null, error: new Error('This account is not authorized for admin access.') };
  return { profile: { ...data, user_id: session.user.id }, error: null };
}

export async function signInAdmin(email, password) {
  if (!isSupabaseConfigured || !supabase) {
    return { error: new Error('Supabase is not configured.') };
  }
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error };
  const { profile, error: profileError } = await getAdminProfile();
  if (profileError || !profile) {
    await supabase.auth.signOut();
    return { error: profileError || new Error('This account is not authorized for admin access.') };
  }
  return { error: null, profile };
}

export async function signOutAdmin() {
  if (!isSupabaseConfigured || !supabase) return;
  await supabase.auth.signOut();
}
