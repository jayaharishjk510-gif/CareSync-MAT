import React, { createContext, useContext, useState, useEffect } from 'react';
import { apiClient } from '../api/client';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('caresync_token'));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchCurrentUser = async () => {
      if (!token) {
        setUser(null);
        setLoading(false);
        return;
      }

      try {
        const res = await apiClient('/auth/me');
        const userData = res.data?.user || res.data;
        if (userData && (userData._id || userData.uid || userData.email)) {
          setUser(userData);
          localStorage.setItem('caresync_user', JSON.stringify(userData));
        } else {
          throw new Error('User record missing');
        }
      } catch (err) {
        console.warn('Failed to restore session:', err.message);
        localStorage.removeItem('caresync_token');
        localStorage.removeItem('caresync_user');
        setToken(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    fetchCurrentUser();
  }, [token]);

  const login = async (email, password) => {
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

  const register = async (userData) => {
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

  const logout = () => {
    localStorage.removeItem('caresync_token');
    localStorage.removeItem('caresync_user');
    setToken(null);
    setUser(null);
  };

  const updateProfile = async (updates) => {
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
        isAuthenticated: !!user,
        isPatient,
        isCaregiver,
        login,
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
