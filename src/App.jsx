import { useState, useEffect } from 'react';
import './App.css';

const API_BASE_URL = import.meta.env.PROD
  ? 'https://crud-rest-api-ou0z.onrender.com'
  : '';

function App() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [userData, setUserData] = useState(null);

  // Reusable function to fetch profile using the HttpOnly cookie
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
    } catch (err) {
      setUserData(null);
    } finally {
      setCheckingAuth(false);
    }
  };

  // 1. Check if user is already logged in when the app loads/refreshes
  useEffect(() => {
    fetchProfile();
  }, []);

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
      const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || 'Invalid username or password.');
      }

      // 2. Fetch the profile data using the newly saved cookie
      await fetchProfile();
    } catch (err) {
      setError(err.message || 'Unable to connect to the server.');
    } finally {
      setLoading(false);
    }
  };

  // 3. Call backend to delete the HttpOnly cookie
  const handleLogout = async () => {
    try {
      await fetch(`${API_BASE_URL}/api/auth/logout`, {
        method: 'POST',
        credentials: 'include',
      });
    } finally {
      setUserData(null);
      setUsername('');
      setPassword('');
    }
  };

  // Show a brief loading state while checking existing cookie on page refresh
  if (checkingAuth) {
    return (
      <div className="login-container">
        <div className="login-card">
          <p>Checking session...</p>
        </div>
      </div>
    );
  }

  // Logged-in Profile View
  if (userData) {
    return (
      <div className="login-container">
        <div className="login-card">
          <h2>Welcome back, {userData.username}!</h2>
          <p><strong>User ID:</strong> {userData.id}</p>
          <p><strong>Role:</strong> {userData.role}</p>
          <button onClick={handleLogout}>Log Out</button>
        </div>
      </div>
    );
  }

  // Login Form View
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

export default App;
