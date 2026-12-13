import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, setAuthSession } from './api.js';

const PHONE_REGEX = /^\+?\d{10,15}$/;
const USERNAME_REGEX = /^[a-zA-Z0-9_.-]{3,30}$/;

const normalizePhoneInput = (value) => value.trim().replace(/[\s\-()]/g, '');

export default function Login({ onAuthSuccess }) {
  const navigate = useNavigate();
  const [authMode, setAuthMode] = useState('signin'); // 'signin' | 'signup'

  // Sign In fields
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // Sign Up fields
  const [firstName, setFirstName] = useState('');
  const [username, setUsername] = useState('');
  const [phone, setPhone] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const switchMode = (mode) => {
    setAuthMode(mode);
    setErrorMsg('');
    setInfoMsg('');
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  const handleSignIn = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    if (!identifier.trim() || !password) {
      setErrorMsg('Please enter your username or phone number and password.');
      return;
    }

    setIsLoading(true);
    try {
      const result = await api.login({
        identifier: identifier.trim(),
        password,
      });

      setAuthSession(result.token, result.user);
      if (onAuthSuccess) {
        onAuthSuccess(result.user);
      }

      if (result.user?.role === 'admin') {
        navigate('/admin', { replace: true });
      } else {
        navigate('/users', { replace: true });
      }
    } catch (error) {
      setErrorMsg(error.message || 'Invalid username/phone number or password.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignUp = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    const cleanFirstName = firstName.trim();
    const cleanUsername = username.trim().toLowerCase();
    const cleanPhone = normalizePhoneInput(phone);

    if (!cleanFirstName || !cleanUsername || !cleanPhone || !password || !confirmPassword) {
      setErrorMsg('Please fill in all required fields.');
      return;
    }

    if (!USERNAME_REGEX.test(cleanUsername)) {
      setErrorMsg('Username must be 3-30 characters using only letters, numbers, underscores, dots, or hyphens.');
      return;
    }

    if (!PHONE_REGEX.test(cleanPhone)) {
      setErrorMsg('Please enter a valid 10 to 15 digit phone number.');
      return;
    }

    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg('Password and confirm password do not match.');
      return;
    }

    setIsLoading(true);
    try {
      const result = await api.register({
        firstName: cleanFirstName,
        username: cleanUsername,
        phone: cleanPhone,
        password,
        confirmPassword,
      });

      setAuthMode('signin');
      setIdentifier(result.user?.username || cleanUsername);
      setFirstName('');
      setUsername('');
      setPhone('');
      setPassword('');
      setConfirmPassword('');
      setInfoMsg(result.message || 'Account created successfully! Please sign in.');
    } catch (error) {
      setErrorMsg(error.message || 'Registration failed. Please check your details and try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const renderEyeIcon = (visible) =>
    visible ? (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="eye-svg">
        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
        <line x1="1" y1="1" x2="23" y2="23" />
      </svg>
    ) : (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="eye-svg">
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    );

  return (
    <div className="login-wrapper">
      <div className="ambient-glow glow-top"></div>
      <div className="ambient-glow glow-bottom"></div>

      <div className="login-card">
        {/* Brand Header */}
        <header className="brand-header">
          <div className="logo-badge">
            <svg
              className="brand-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
              <path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5" stroke="#34d399" strokeWidth="2.5" />
            </svg>
          </div>
          <h1 className="brand-title">Eco<span>Gas</span></h1>
          <p className="brand-tagline">Sustainable Clean Energy & Gas Utility Portal</p>
        </header>

        {/* Sign In / Sign Up Mode Switch */}
        <div className="auth-mode-tabs" role="tablist" aria-label="Authentication options">
          <button
            type="button"
            role="tab"
            aria-selected={authMode === 'signin'}
            className={`auth-tab-btn ${authMode === 'signin' ? 'active' : ''}`}
            onClick={() => switchMode('signin')}
            disabled={isLoading}
          >
            Sign In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={authMode === 'signup'}
            className={`auth-tab-btn ${authMode === 'signup' ? 'active' : ''}`}
            onClick={() => switchMode('signup')}
            disabled={isLoading}
          >
            Sign Up
          </button>
        </div>

        {/* Feedback Messages */}
        {errorMsg && (
          <div className="alert-box alert-error" role="alert">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="alert-icon">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            <span>{errorMsg}</span>
          </div>
        )}

        {infoMsg && (
          <div className="alert-box alert-success" role="status">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="alert-icon">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
            <span>{infoMsg}</span>
          </div>
        )}

        {authMode === 'signin' ? (
          <form onSubmit={handleSignIn} className="auth-form" noValidate>
            <div className="input-group">
              <label htmlFor="signin-identifier">Username or Phone Number</label>
              <div className="input-field-screenshot">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="field-icon-left">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
                <input
                  id="signin-identifier"
                  type="text"
                  placeholder="Enter username or phone number"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  autoComplete="username"
                  required
                />
              </div>
            </div>

            <div className="input-group">
              <label htmlFor="signin-password">Password</label>
              <div className="input-field-screenshot">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="field-icon-left">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                <input
                  id="signin-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="field-icon-right eye-btn"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  {renderEyeIcon(showPassword)}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="gradient-sign-in-btn green-btn"
              disabled={isLoading}
            >
              {isLoading ? <span className="btn-spinner"></span> : <span>Sign In</span>}
            </button>
          </form>
        ) : (
          <form onSubmit={handleSignUp} className="auth-form" noValidate>
            <div className="input-group">
              <label htmlFor="signup-firstName">First Name</label>
              <div className="input-field-screenshot">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="field-icon-left">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
                <input
                  id="signup-firstName"
                  type="text"
                  placeholder="Enter your first name"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  autoComplete="given-name"
                  required
                />
              </div>
            </div>

            <div className="input-group">
              <label htmlFor="signup-username">Username</label>
              <div className="input-field-screenshot">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="field-icon-left">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-3.92 7.94" />
                </svg>
                <input
                  id="signup-username"
                  type="text"
                  placeholder="Choose a unique username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  required
                />
              </div>
            </div>

            <div className="input-group">
              <label htmlFor="signup-phone">Phone Number</label>
              <div className="input-field-screenshot">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="field-icon-left">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                </svg>
                <input
                  id="signup-phone"
                  type="tel"
                  placeholder="Enter 10-digit phone number"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  autoComplete="tel"
                  required
                />
              </div>
            </div>

            <div className="input-group">
              <label htmlFor="signup-password">Password</label>
              <div className="input-field-screenshot">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="field-icon-left">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                <input
                  id="signup-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Create a password (min 6 chars)"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                  required
                />
                <button
                  type="button"
                  className="field-icon-right eye-btn"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  {renderEyeIcon(showPassword)}
                </button>
              </div>
            </div>

            <div className="input-group">
              <label htmlFor="signup-confirm-password">Confirm Password</label>
              <div className="input-field-screenshot">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="field-icon-left">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                <input
                  id="signup-confirm-password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  placeholder="Re-enter your password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  required
                />
                <button
                  type="button"
                  className="field-icon-right eye-btn"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                  title={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                >
                  {renderEyeIcon(showConfirmPassword)}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="gradient-sign-in-btn green-btn"
              disabled={isLoading}
            >
              {isLoading ? <span className="btn-spinner"></span> : <span>Sign Up</span>}
            </button>
          </form>
        )}

        <footer className="card-footer">
          {authMode === 'signin' ? (
            <p>
              New to EcoGas?{' '}
              <button
                type="button"
                className="text-link highlight"
                onClick={() => switchMode('signup')}
                disabled={isLoading}
              >
                Create an account
              </button>
            </p>
          ) : (
            <p>
              Already have an account?{' '}
              <button
                type="button"
                className="text-link highlight"
                onClick={() => switchMode('signin')}
                disabled={isLoading}
              >
                Sign In
              </button>
            </p>
          )}
        </footer>
      </div>
    </div>
  );
}

export { Login };
