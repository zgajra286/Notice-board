import { supabase } from './supabaseClient';

// Clean up legacy mock storage key if present from previous sessions
if (typeof window !== 'undefined') {
  localStorage.removeItem('saavi_mock_user');
}

export async function signIn({ email, password }) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });

  if (error) {
    throw new Error(error.message);
  }

  const profile = await fetchProfile(data.user.id);
  if (!profile) {
    throw new Error('Account authenticated, but user profile was not found in the database. Please contact your system administrator.');
  }

  return { session: data.session, user: data.user, profile };
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw new Error(error.message);
}

export async function getCurrentSession() {
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error) throw error;
  return session;
}

export async function getCurrentUser() {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error) throw error;
  return user;
}

export async function fetchProfile(userId) {
  if (!userId) return null;

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();

  if (error && error.code !== 'PGRST116') {
    console.error('Error fetching user profile from profiles table:', error);
  }

  if (data) return data;

  // Auto-heal missing profile row for valid authenticated user
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (user && user.id === userId) {
      const defaultRole = user.user_metadata?.role || (user.email?.toLowerCase().includes('teacher') ? 'teacher' : 'guardian');
      const defaultName = user.user_metadata?.full_name || user.email;

      const { data: inserted, error: insertError } = await supabase
        .from('profiles')
        .insert([{
          id: userId,
          full_name: defaultName,
          email: user.email?.toLowerCase(),
          role: defaultRole,
          must_change_password: Boolean(user.user_metadata?.must_change_password)
        }])
        .select()
        .single();

      if (!insertError && inserted) {
        return inserted;
      }
    }
  } catch (autoHealErr) {
    console.warn('Auto-heal profile creation warning:', autoHealErr);
  }

  return null;
}

export async function resetPassword(email) {
  const { data, error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
    redirectTo: `${window.location.origin}/login`,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function changePassword(newPassword) {
  const { data: { user }, error: authError } = await supabase.auth.updateUser({ password: newPassword });
  if (authError) throw new Error(authError.message);

  if (user) {
    const { error: profileError } = await supabase
      .from('profiles')
      .update({ must_change_password: false })
      .eq('id', user.id);

    if (profileError) {
      console.warn('Profile update warning after password change:', profileError);
    }
  }
  return user;
}

export function subscribeAuthStateChange(callback) {
  const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
    let profile = null;
    if (session?.user) {
      profile = await fetchProfile(session.user.id);
    }
    callback(event, session, profile);
  });
  return subscription;
}
