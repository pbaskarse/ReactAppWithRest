import { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import './App.css';

function LoginForm() {
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!username || !password) {
      setError('Please enter both username and password.');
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
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <form className="login-card" onSubmit={handleSubmit}>
        <h2>Sign In</h2>

        {error && <div className="error-banner">{error}</div>}

        <div className="form-group">
          <label htmlFor="username">Username</label>
          <input
            id="username"
            type="text"
            placeholder="username"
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
            placeholder="password"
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

function ProfileView() {
  const { userData, logout } = useAuth();

  return (
    <div className="login-container">
      <div className="login-card">
        {/* Matches C# `Name = name` returned by /api/auth/profile */}
        <h2>Welcome back, {userData.name}!</h2>
        <p><strong>User ID:</strong> {userData.id}</p>
        <p><strong>Role:</strong> {userData.role}</p>
        <button onClick={logout}>Log Out</button>
      </div>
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

  return userData ? <ProfileView /> : <LoginForm />;
}

export default function App() {
  return (
    <AuthProvider>
      <MainContent />
    </AuthProvider>
  );
}
