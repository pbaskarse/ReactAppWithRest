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

  const fetchProfile = async (signal) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/profile`, {
        method: 'GET',
        credentials: 'include',
        signal,
      });

      if (response.ok) {
        const profile = await response.json();
        setUserData(profile);
      } else {
        setUserData(null);
      }
    } catch (err) {
      if (err.name === 'AbortError') throw err;
      setUserData(null);
    } finally {
      setCheckingAuth(false);
      setSessionChecked(true);
    }
  };

  useEffect(() => {
    if (hasFetchedProfile.current) return;
    hasFetchedProfile.current = true;

    const controller = new AbortController();

    fetchProfile(controller.signal).catch((err) => {
      if (err.name !== 'AbortError') {
        console.error('Initial profile check failed:', err);
      }
    });

    return () => controller.abort();
  }, []);

  const login = async (username, password, signal) => {
    const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ username, password }),
      signal,
    });

    if (response.status === 504) {
      throw new Error('Server timed out. Please try again.');
    }
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.message || 'Username or password is invalid.');
    }

    await fetchProfile(signal);
  };

  const signup = async (username, fullName, password, signal) => {
    const response = await fetch(`${API_BASE_URL}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ username, fullName, password }),
      signal,
    });

    if (response.status === 504) {
      throw new Error('Server timed out. Please try again.');
    }
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.message || 'Could not create account.');
    }

    // Backend sets auth_token cookie on 201 Created, so fetch profile directly
    await fetchProfile(signal);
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
      value={{ userData, checkingAuth, sessionChecked, login, signup, logout, authFetch }}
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
