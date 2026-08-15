import React, { createContext, useContext, useState, useEffect } from 'react';
import { 
  signIn as apiSignIn, 
  signOut as apiSignOut, 
  getCurrentUser, 
  fetchProfile, 
  resetPassword as apiResetPassword,
  changePassword as apiChangePassword,
  subscribeAuthStateChange 
} from '../services/authService';
import { getRolePermissions } from '../utils/permissions';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    async function initAuth() {
      try {
        const currentUser = await getCurrentUser();
        if (currentUser) {
          setUser(currentUser);
          const userProfile = await fetchProfile(currentUser.id);
          if (isMounted) {
            setProfile(userProfile);
          }
        } else {
          if (isMounted) {
            setUser(null);
            setProfile(null);
          }
        }
      } catch (err) {
        console.error('Failed to initialize session:', err);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    initAuth();

    const subscription = subscribeAuthStateChange(async (event, session, updatedProfile) => {
      if (!isMounted) return;

      if (session?.user) {
        setUser(session.user);
        if (updatedProfile) {
          setProfile(updatedProfile);
        } else {
          const fetched = await fetchProfile(session.user.id);
          if (isMounted) setProfile(fetched);
        }
      } else {
        setUser(null);
        setProfile(null);
      }
      setLoading(false);
    });

    return () => {
      isMounted = false;
      if (subscription?.unsubscribe) subscription.unsubscribe();
    };
  }, []);

  const signIn = async (credentials) => {
    setLoading(true);
    try {
      const res = await apiSignIn(credentials);
      setUser(res.user);
      setProfile(res.profile);
      return res;
    } finally {
      setLoading(false);
    }
  };

  const signOut = async () => {
    setLoading(true);
    try {
      await apiSignOut();
      setUser(null);
      setProfile(null);
    } finally {
      setLoading(false);
    }
  };

  const resetPassword = async (email) => {
    return await apiResetPassword(email);
  };

  const changePassword = async (newPassword) => {
    const res = await apiChangePassword(newPassword);
    if (user?.id) {
      const updatedProf = await fetchProfile(user.id);
      setProfile(updatedProf);
    }
    return res;
  };

  const role = profile?.role || null;
  const userPermissions = getRolePermissions(role);
  const isAuthenticated = Boolean(user && role);

  const value = {
    user,
    profile,
    role,
    loading,
    isAuthenticated,
    permissions: userPermissions,
    signIn,
    signOut,
    resetPassword,
    changePassword,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
