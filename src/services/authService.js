import { supabase, isSupabaseConfigured } from './supabaseClient';

const MOCK_AUTH_STORAGE_KEY = 'saavi_mock_user';

export async function signIn({ email, password }) {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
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

  // Fallback demo mode when Supabase is not configured yet
  let role = 'guardian';
  if (email.toLowerCase().includes('teacher') || email.toLowerCase().includes('admin')) {
    role = 'teacher';
  }
  const mockUser = {
    id: `mock-user-${Date.now()}`,
    email,
    user_metadata: { full_name: email.split('@')[0] }
  };
  const mockProfile = {
    id: mockUser.id,
    full_name: email.split('@')[0],
    email,
    role
  };
  localStorage.setItem(MOCK_AUTH_STORAGE_KEY, JSON.stringify({ user: mockUser, profile: mockProfile }));
  return { session: { access_token: 'mock-token' }, user: mockUser, profile: mockProfile };
}

export async function signOut() {
  if (isSupabaseConfigured) {
    const { error } = await supabase.auth.signOut();
    if (error) throw new Error(error.message);
  } else {
    localStorage.removeItem(MOCK_AUTH_STORAGE_KEY);
  }
}

export async function getCurrentSession() {
  if (isSupabaseConfigured) {
    const { data: { session }, error } = await supabase.auth.getSession();
    if (error) throw error;
    return session;
  }
  const stored = localStorage.getItem(MOCK_AUTH_STORAGE_KEY);
  return stored ? { access_token: 'mock-token' } : null;
}

export async function getCurrentUser() {
  if (isSupabaseConfigured) {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error) throw error;
    return user;
  }
  const stored = localStorage.getItem(MOCK_AUTH_STORAGE_KEY);
  if (stored) {
    const parsed = JSON.parse(stored);
    return parsed.user;
  }
  return null;
}

export async function fetchProfile(userId) {
  if (!userId) return null;

  if (isSupabaseConfigured) {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (error && error.code !== 'PGRST116') {
      console.error('Error fetching user profile:', error);
    }

    if (data) return data;

    // Auto-create missing profile row for valid authenticated user
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user && user.id === userId) {
        const defaultRole = user.user_metadata?.role || (user.email?.toLowerCase().includes('teacher') ? 'teacher' : 'guardian');
        const defaultName = user.user_metadata?.full_name || user.email;

        const { data: inserted, error: insertError } = await supabase
          .from('profiles')
          .insert([{ id: userId, full_name: defaultName, email: user.email, role: defaultRole }])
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

  const stored = localStorage.getItem(MOCK_AUTH_STORAGE_KEY);
  if (stored) {
    const parsed = JSON.parse(stored);
    return parsed.profile;
  }
  return null;
}

export async function resetPassword(email) {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/login`,
    });
    if (error) throw new Error(error.message);
    return data;
  }
  return { message: 'Password reset email simulated for local demo mode.' };
}

export async function changePassword(newPassword) {
  if (isSupabaseConfigured) {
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

  // Local storage mock fallback
  const stored = localStorage.getItem(MOCK_AUTH_STORAGE_KEY);
  if (stored) {
    const parsed = JSON.parse(stored);
    parsed.profile.must_change_password = false;
    localStorage.setItem(MOCK_AUTH_STORAGE_KEY, JSON.stringify(parsed));
  }
  return { message: 'Password changed successfully in local mode.' };
}

export function subscribeAuthStateChange(callback) {
  if (isSupabaseConfigured) {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      let profile = null;
      if (session?.user) {
        profile = await fetchProfile(session.user.id);
      }
      callback(event, session, profile);
    });
    return subscription;
  }

  // Local storage listener fallback
  const handleStorageChange = () => {
    const stored = localStorage.getItem(MOCK_AUTH_STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      callback('SIGNED_IN', { access_token: 'mock-token' }, parsed.profile);
    } else {
      callback('SIGNED_OUT', null, null);
    }
  };

  window.addEventListener('storage', handleStorageChange);
  return {
    unsubscribe: () => window.removeEventListener('storage', handleStorageChange)
  };
}
