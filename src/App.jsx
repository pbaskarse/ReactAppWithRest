import { useState, useRef, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import ScreenerDashboard from './components/ScreenerDashboard';
import './App.css';

function AuthForm() {
  const { login, signup, sessionChecked } = useAuth();
  const [isSignUp, setIsSignUp] = useState(false);
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const usernameInputRef = useRef(null);
  const abortControllerRef = useRef(null);

  useEffect(() => {
    usernameInputRef.current?.focus();
    // Cancel any active auth request if AuthForm unmounts
    return () => {
      abortControllerRef.current?.abort();
    };
  }, [isSignUp]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!username.trim() || !password) {
      setError('Please enter both username and password.');
      usernameInputRef.current?.focus();
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    if (isSignUp && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    // Create a fresh AbortController for this request
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setLoading(true);
    try {
      if (isSignUp) {
        await signup(username.trim(), fullName.trim(), password, controller.signal);
      } else {
        await login(username.trim(), password, controller.signal);
      }
    } catch (err) {
      if (err.name === 'AbortError') {
        setError(isSignUp ? 'Sign up request was canceled.' : 'Login request was canceled.');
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

  const toggleMode = () => {
    setIsSignUp((prev) => !prev);
    setError('');
    setConfirmPassword('');
  };

  return (
    <div className="login-container">
      <form className="login-card" onSubmit={handleSubmit}>
        <h2>{isSignUp ? 'IndiaScreener Sign Up' : 'IndiaScreener Sign In'}</h2>
        {sessionChecked && (
          <p style={{ fontSize: '0.85rem', color: '#666' }}>
            {isSignUp
              ? 'Create an account to access the screener.'
              : 'Please log in to access the screener.'}
          </p>
        )}

        {error && <div className="error-banner">{error}</div>}

        <div className="form-group">
          <label htmlFor="username">Username</label>
          <input
            ref={usernameInputRef}
            id="username"
            type="text"
            placeholder="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            disabled={loading}
          />
        </div>

        {isSignUp && (
          <div className="form-group">
            <label htmlFor="fullName">Full Name</label>
            <input
              id="fullName"
              type="text"
              placeholder="Baskar"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              disabled={loading}
            />
          </div>
        )}

        <div className="form-group">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={loading}
          />
        </div>

        {isSignUp && (
          <div className="form-group">
            <label htmlFor="confirmPassword">Confirm Password</label>
            <input
              id="confirmPassword"
              type="password"
              placeholder="Retype Password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              disabled={loading}
            />
          </div>
        )}

        <div style={{ display: 'flex', gap: '10px' }}>
          <button type="submit" disabled={loading}>
            {loading
              ? isSignUp
                ? 'Creating account...'
                : 'Signing in...'
              : isSignUp
                ? 'Sign Up'
                : 'Log In'}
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

        <p style={{ marginTop: '14px', fontSize: '0.85rem', color: '#555' }}>
          {isSignUp ? 'Already have an account? ' : "Don't have an account? "}
          <button
            type="button"
            className="toggle-link-btn"
            onClick={toggleMode}
            disabled={loading}
            style={{
              background: 'none',
              border: 'none',
              color: '#1d5bbf',
              fontWeight: 600,
              cursor: 'pointer',
              padding: 0,
              width: 'auto',
              textDecoration: 'underline',
            }}
          >
            {isSignUp ? 'Log In' : 'Sign Up'}
          </button>
        </p>
      </form>
    </div>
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

  return userData ? <AuthenticatedApp /> : <AuthForm />;
}

export default function App() {
  return (
    <AuthProvider>
      <MainContent />
    </AuthProvider>
  );
}
