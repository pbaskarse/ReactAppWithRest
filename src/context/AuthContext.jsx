import { createContext, useContext, useState, useEffect, useRef } from 'react';

const AuthContext = createContext(null);

const API_BASE_URL = import.meta.env.PROD
  ? 'https://crud-rest-api-ou0z.onrender.com'
  : '';

export function AuthProvider({ children }) {
  const [userData, setUserData] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [sessionChecked, setSessionChecked] = useState(false);
  const hasFetchedProfile = useRef(false);

  const fetchProfile = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/profile`, {
        method: 'GET',
        credentials: 'include',
      });

      if (response.ok) {
        const profile = await response.json();
        setUserData(profile);
      } else {
        setUserData(null);
      }
    } catch {
      setUserData(null);
    } finally {
      setCheckingAuth(false);
      setSessionChecked(true);
    }
  };

  useEffect(() => {
    if (hasFetchedProfile.current) return;
    hasFetchedProfile.current = true;
    fetchProfile();
  }, []);

  const login = async (username, password) => {
    const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ username, password }),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.message || 'Username or password is invalid.');
    }

    await fetchProfile();
  };

  const logout = async () => {
    try {
      await fetch(`${API_BASE_URL}/api/auth/logout`, {
        method: 'POST',
        credentials: 'include',
      });
    } finally {
      setUserData(null);
    }
  };

  const authFetch = (endpoint, options = {}) => {
    return fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });
  };

  return (
    <AuthContext.Provider
      value={{ userData, checkingAuth, sessionChecked, login, logout, authFetch }}
    >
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
