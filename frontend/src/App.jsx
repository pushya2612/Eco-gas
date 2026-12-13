import { useEffect, useState } from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { api, clearAuthSession, getAuthToken, getStoredUser, setAuthSession } from './api.js';
import Login from './Login.jsx';
import Admin from './pages/Admin.jsx';
import Users from './pages/Users.jsx';

export default function App() {
  const navigate = useNavigate();
  const [authUser, setAuthUser] = useState(() => (getAuthToken() ? getStoredUser() : null));
  const [isCheckingAuth, setIsCheckingAuth] = useState(() => Boolean(getAuthToken()));

  useEffect(() => {
    const handleSessionExpired = () => {
      clearAuthSession();
      setAuthUser(null);
      setIsCheckingAuth(false);
    };
    window.addEventListener('ecogas:session-expired', handleSessionExpired);
    return () => window.removeEventListener('ecogas:session-expired', handleSessionExpired);
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      return;
    }

    let active = true;
    api
      .getMe()
      .then((res) => {
        if (!active) return;
        if (res?.user) {
          setAuthSession(token, res.user);
          setAuthUser(res.user);
        } else {
          clearAuthSession();
          setAuthUser(null);
        }
      })
      .catch(() => {
        if (!active) return;
        clearAuthSession();
        setAuthUser(null);
      })
      .finally(() => {
        if (active) setIsCheckingAuth(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleAuthSuccess = (user) => {
    setAuthUser(user);
  };

  const handleLogout = async () => {
    try {
      if (getAuthToken()) {
        await api.logout();
      }
    } catch {
      // Ignore network errors during sign-out cleanup
    } finally {
      clearAuthSession();
      setAuthUser(null);
    }
  };

  if (isCheckingAuth) {
    return (
      <div className="auth-loading-screen">
        <div className="btn-spinner"></div>
        <span>Verifying session...</span>
      </div>
    );
  }

  const defaultDashboardPath = authUser?.role === 'admin' ? '/admin' : '/users';

  return (
    <Routes>
      <Route
        path="/"
        element={
          authUser ? (
            <Navigate to={defaultDashboardPath} replace />
          ) : (
            <Login onAuthSuccess={handleAuthSuccess} />
          )
        }
      />
      <Route
        path="/login"
        element={
          authUser ? (
            <Navigate to={defaultDashboardPath} replace />
          ) : (
            <Login onAuthSuccess={handleAuthSuccess} />
          )
        }
      />
      <Route
        path="/admin"
        element={
          !authUser ? (
            <Navigate to="/" replace />
          ) : authUser.role !== 'admin' ? (
            <div className="login-wrapper">
              <div className="login-card">
                <h1>Access denied</h1>
                <p>This account does not have administrator access.</p>
                <button type="button" className="green-btn" onClick={() => navigate('/users')}>
                  Go to customer dashboard
                </button>
              </div>
            </div>
          ) : (
            <Admin authUser={authUser} onLogout={handleLogout} />
          )
        }
      />
      <Route
        path="/users"
        element={
          !authUser ? (
            <Navigate to="/" replace />
          ) : authUser.role === 'admin' ? (
            <Navigate to="/admin" replace />
          ) : (
            <Users authUser={authUser} onLogout={handleLogout} />
          )
        }
      />
      <Route path="*" element={<Navigate to={authUser ? defaultDashboardPath : '/'} replace />} />
    </Routes>
  );
}
