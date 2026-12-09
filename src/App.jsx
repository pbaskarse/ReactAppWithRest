import { useState, useRef, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import ScreenerDashboard from './components/ScreenerDashboard';
import './App.css';

function LoginForm() {
  const { login, sessionChecked } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const usernameInputRef = useRef(null);
  const abortControllerRef = useRef(null);

  useEffect(() => {

    usernameInputRef.current?.focus();
    // Cancel any active login request if LoginForm unmounts
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!username || !password) {
      setError('Please enter both username and password.');
      usernameInputRef.current?.focus();
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    // Create a fresh AbortController for this login attempt
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setLoading(true);
    try {
      await login(username, password, controller.signal);
    } catch (err) {
      if (err.name === 'AbortError') {
        setError('Login request was canceled.');
      } else {
        setError(err.message || 'Unable to connect to the server.');
      }
      // Wait for React to re-enable the input before focusing
      setTimeout(() => usernameInputRef.current?.focus(), 0);
    } finally {
      setLoading(false);
      abortControllerRef.current = null;
    }
  };
  const handleCancel = () => {
    abortControllerRef.current?.abort();
  };
  return (
    <div className="login-container">
      <form className="login-card" onSubmit={handleSubmit}>
        <h2>IndiaScreener Sign In</h2>
        {sessionChecked && (
          <p style={{ fontSize: '0.85rem', color: '#666' }}>
            Please log in to access the screener.
          </p>
        )}

        {error && <div className="error-banner">{error}</div>}

        <div className="form-group">
          <label htmlFor="username">Username</label>
          <input
            ref={usernameInputRef}
            id="username"
            type="text"
            placeholder="admin"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            disabled={loading}
          />
        </div>

        <div className="form-group">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            placeholder="Password123!"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={loading}
          />
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button type="submit" disabled={loading}>
            {loading ? 'Signing in...' : 'Log In'}
          </button>
          {loading && (
            <button
              type="button"
              onClick={handleCancel}
              style={{ backgroundColor: '#dc3545', color: '#fff' }}
            >
              Cancel
            </button>
          )}
        </div>
      </form >
    </div >
  );
}

function AuthenticatedApp() {
  const { userData, logout } = useAuth();

  return (
    <div className="app-shell">
      <header className="navbar">
        <div className="brand">
          <strong>IndiaScreener</strong> <span className="badge">NSE / BSE</span>
        </div>
        <div className="user-actions">
          <span>{userData.name} ({userData.role})</span>
          <button onClick={logout} className="logout-btn">Log Out</button>
        </div>
      </header>

      <main className="main-workspace">
        <ScreenerDashboard />
      </main>
    </div>
  );
}

function MainContent() {
  const { userData, checkingAuth } = useAuth();

  if (checkingAuth) {
    return (
      <div className="login-container">
        <div className="login-card">
          <p>Checking session...</p>
        </div>
      </div>
    );
  }

  return userData ? <AuthenticatedApp /> : <LoginForm />;
}

export default function App() {
  return (
    <AuthProvider>
      <MainContent />
    </AuthProvider>
  );
}
