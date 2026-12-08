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

  useEffect(() => {
    usernameInputRef.current?.focus();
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

    setLoading(true);
    try {
      await login(username, password);
    } catch (err) {
      setError(err.message || 'Unable to connect to the server.');
      usernameInputRef.current?.focus();
    } finally {
      setLoading(false);
    }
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

        <button type="submit" disabled={loading}>
          {loading ? 'Signing in...' : 'Log In'}
        </button>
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

  return userData ? <AuthenticatedApp /> : <LoginForm />;
}

export default function App() {
  return (
    <AuthProvider>
      <MainContent />
    </AuthProvider>
  );
}
