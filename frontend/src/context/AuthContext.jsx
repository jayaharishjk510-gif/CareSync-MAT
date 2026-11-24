import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  signInWithPopup,
  signOut as firebaseSignOut,
  onAuthStateChanged
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db, googleProvider } from '../config/firebase';
import { apiClient, clearApiCache } from '../api/client';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem('caresync_user');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('caresync_token'));
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState(null);

  // Synchronize and persist Firebase auth state
  useEffect(() => {
    let isMounted = true;

    // Safety timeout: Never leave the user stuck on loading/white screen for more than 1500ms
    const safetyTimer = setTimeout(() => {
      if (isMounted) {
        setLoading(false);
      }
    }, 1500);

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      clearTimeout(safetyTimer);
      try {
        if (firebaseUser) {
          const idToken = await firebaseUser.getIdToken().catch(() => null);

          // Check Firestore user record with quick timeout to prevent hanging on PC firewalls
          let resolvedUser = null;
          try {
            const userDocRef = doc(db, 'users', firebaseUser.uid);
            const userSnap = await Promise.race([
              getDoc(userDocRef),
              new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 2000))
            ]);
            if (userSnap && userSnap.exists()) {
              resolvedUser = { _id: userSnap.id, uid: userSnap.id, ...userSnap.data() };
            }
          } catch (e) {
            console.warn('[AuthContext] Firestore user fetch deferred:', e.message);
          }

          if (!resolvedUser) {
            // Check if we have cached user data in localStorage
            try {
              const cached = localStorage.getItem('caresync_user');
              if (cached) {
                const parsed = JSON.parse(cached);
                if (parsed._id === firebaseUser.uid || parsed.uid === firebaseUser.uid) {
                  resolvedUser = parsed;
                }
              }
            } catch (_) {}
          }

          if (!resolvedUser) {
            resolvedUser = {
              _id: firebaseUser.uid,
              uid: firebaseUser.uid,
              name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'User',
              email: (firebaseUser.email || '').toLowerCase().trim(),
              photoURL: firebaseUser.photoURL || null,
              role: 'patient',
              timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
              createdAt: new Date().toISOString()
            };
            setDoc(doc(db, 'users', firebaseUser.uid), resolvedUser).catch(() => {});
          }

          if (isMounted) {
            if (idToken) localStorage.setItem('caresync_token', idToken);
            localStorage.setItem('caresync_user', JSON.stringify(resolvedUser));
            if (idToken) setToken(idToken);
            setUser(resolvedUser);
          }
        } else {
          // Preserve local session if present (offline PWA cache / test session)
          const cachedUser = localStorage.getItem('caresync_user');
          const cachedToken = localStorage.getItem('caresync_token');
          if (cachedUser && cachedToken) {
            try {
              const parsed = JSON.parse(cachedUser);
              if (isMounted) {
                setUser(parsed);
                setToken(cachedToken);
              }
            } catch {
              if (isMounted) {
                setUser(null);
                setToken(null);
              }
            }
          } else {
            if (isMounted) {
              setUser(null);
              setToken(null);
            }
          }
        }
      } catch (err) {
        console.warn('[AuthContext] Session restore note:', err.message);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    });

    return () => {
      isMounted = false;
      clearTimeout(safetyTimer);
      unsubscribe();
    };
  }, []);

  // Standard Email / Password login
  const login = async (email, password) => {
    setAuthError(null);
    clearApiCache();
    const res = await apiClient('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });

    const receivedToken = res.data?.token || `fb_token_${Date.now()}`;
    const receivedUser = res.data?.user || res.data;

    localStorage.setItem('caresync_token', receivedToken);
    localStorage.setItem('caresync_user', JSON.stringify(receivedUser));
    setToken(receivedToken);
    setUser(receivedUser);
    return receivedUser;
  };

  // Google Sign-In with Firebase Auth
  const loginWithGoogle = async (selectedRole = 'patient') => {
    setAuthError(null);
    clearApiCache();
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const fbUser = result.user;
      const idToken = await fbUser.getIdToken();

      // Check or create user profile in Firestore
      const userRef = doc(db, 'users', fbUser.uid);
      const userSnap = await getDoc(userRef);

      let profileData;
      if (userSnap.exists()) {
        profileData = { _id: userSnap.id, uid: userSnap.id, ...userSnap.data() };
      } else {
        profileData = {
          _id: fbUser.uid,
          uid: fbUser.uid,
          name: fbUser.displayName || fbUser.email?.split('@')[0] || 'CareSync User',
          email: (fbUser.email || '').toLowerCase().trim(),
          photoURL: fbUser.photoURL || null,
          role: selectedRole,
          phone: fbUser.phoneNumber || '',
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
          createdAt: new Date().toISOString()
        };
        await setDoc(userRef, profileData);
      }

      localStorage.setItem('caresync_token', idToken);
      localStorage.setItem('caresync_user', JSON.stringify(profileData));
      setToken(idToken);
      setUser(profileData);
      return profileData;
    } catch (err) {
      console.error('[Google Auth Error]:', err);
      let userFriendlyMessage = 'Google Sign-In failed.';
      if (err.code === 'auth/popup-closed-by-user') {
        userFriendlyMessage = 'Sign-in popup closed before completion.';
      } else if (err.code === 'auth/popup-blocked') {
        userFriendlyMessage = 'Sign-in popup was blocked by browser. Please allow popups.';
      } else if (err.code === 'auth/network-request-failed') {
        userFriendlyMessage = 'Network error during Google sign-in. Please check your connection.';
      } else if (err.message) {
        userFriendlyMessage = err.message;
      }
      setAuthError(userFriendlyMessage);
      throw new Error(userFriendlyMessage);
    }
  };

  // Standard Registration
  const register = async (userData) => {
    setAuthError(null);
    clearApiCache();
    const res = await apiClient('/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData),
    });

    const receivedToken = res.data?.token || `fb_token_${Date.now()}`;
    const receivedUser = res.data?.user || res.data;

    localStorage.setItem('caresync_token', receivedToken);
    localStorage.setItem('caresync_user', JSON.stringify(receivedUser));
    setToken(receivedToken);
    setUser(receivedUser);
    return receivedUser;
  };

  // Sign out cleanly
  const logout = async () => {
    try {
      await firebaseSignOut(auth);
    } catch (err) {
      console.warn('Firebase signOut note:', err.message);
    }
    clearApiCache();
    localStorage.removeItem('caresync_token');
    localStorage.removeItem('caresync_user');
    setToken(null);
    setUser(null);
    setAuthError(null);
  };

  // Update profile
  const updateProfile = async (updates) => {
    clearApiCache();
    const res = await apiClient('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
    const updatedUser = res.data?.user || res.data;
    localStorage.setItem('caresync_user', JSON.stringify(updatedUser));
    setUser(updatedUser);
    return updatedUser;
  };

  const isPatient = user?.role === 'patient';
  const isCaregiver = user?.role === 'caregiver';

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        authError,
        isAuthenticated: !!user,
        isPatient,
        isCaregiver,
        login,
        loginWithGoogle,
        register,
        logout,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
