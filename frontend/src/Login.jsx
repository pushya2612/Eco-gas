import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

const GOOGLE_CLIENT_ID =
  import.meta.env.VITE_GOOGLE_CLIENT_ID ||
  '913701246095-b7vth0c6376l4viqvhh3he1oeqk4rj2o.apps.googleusercontent.com';

export default function Login() {
  const navigate = useNavigate();
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'forgot'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [showGoogleModal, setShowGoogleModal] = useState(false);

  // Preload Google Identity Services
  useEffect(() => {
    if (!window.google?.accounts?.oauth2) {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
  }, []);

  // Get role based on email
  const getUserRole = (userEmail) => {
    const cleanEmail = (userEmail || '').toLowerCase().trim();
    if (cleanEmail === 'pushya.indian@gmail.com') {
      return 'admin';
    }
    return 'users';
  };

  // Route user to appropriate dashboard based on role
  const routeUser = (userProfile) => {
    const role = getUserRole(userProfile.email);
    const userData = {
      ...userProfile,
      role: role,
    };
    localStorage.setItem('ecoGasUser', JSON.stringify(userData));

    if (role === 'admin') {
      navigate('/admin');
    } else {
      navigate('/users');
    }
  };

  // Normal Email Login
  const handleSubmit = (e) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    if (authMode === 'forgot') {
      if (!email.trim()) {
        setErrorMsg('Please enter your registered email address.');
        return;
      }
      setIsLoading(true);
      setTimeout(() => {
        setIsLoading(false);
        setInfoMsg(`Password reset instructions sent to ${email}`);
      }, 700);
      return;
    }

    // Login validation
    if (!email.trim()) {
      setErrorMsg('Please enter your email.');
      return;
    }
    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }

    setIsLoading(true);
    setTimeout(() => {
      setIsLoading(false);
      routeUser({
        name: email.includes('@') ? email.split('@')[0].replace('.', ' ') : 'EcoGas Member',
        email: email,
        authProvider: 'email',
      });
    }, 600);
  };

  // Trigger Google Sign In
  const handleGoogleSignIn = () => {
    setErrorMsg('');
    setInfoMsg('');
    setIsLoading(true);

    const startOAuth = () => {
      try {
        if (!window.google?.accounts?.oauth2) {
          setIsLoading(false);
          setShowGoogleModal(true);
          return;
        }

        const tokenClient = window.google.accounts.oauth2.initTokenClient({
          client_id: GOOGLE_CLIENT_ID,
          scope: 'email profile openid',
          prompt: 'select_account',
          callback: async (tokenResponse) => {
            if (tokenResponse && tokenResponse.access_token) {
              try {
                const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                  headers: { Authorization: `Bearer ${tokenResponse.access_token}` },
                });
                const profile = await res.json();
                setIsLoading(false);
                routeUser({
                  name: profile.name || profile.email.split('@')[0],
                  email: profile.email,
                  picture: profile.picture,
                  authProvider: 'google',
                });
              } catch {
                setIsLoading(false);
                setErrorMsg('Could not fetch Google profile details. Please try again.');
              }
            } else {
              setIsLoading(false);
              if (tokenResponse?.error) {
                setShowGoogleModal(true);
              }
            }
          },
          error_callback: () => {
            setIsLoading(false);
            setShowGoogleModal(true);
          },
        });

        tokenClient.requestAccessToken({ prompt: 'select_account' });
      } catch {
        setIsLoading(false);
        setShowGoogleModal(true);
      }
    };

    if (window.google?.accounts?.oauth2) {
      startOAuth();
    } else {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = startOAuth;
      script.onerror = () => {
        setIsLoading(false);
        setShowGoogleModal(true);
      };
      document.head.appendChild(script);
    }
  };

  // Fallback Google account selection
  const handleFallbackGoogleLogin = (chosenAccount) => {
    setIsLoading(true);
    setShowGoogleModal(false);
    setTimeout(() => {
      setIsLoading(false);
      routeUser(chosenAccount);
    }, 400);
  };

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

        {/* Heading only for Forgot Password mode */}
        {authMode === 'forgot' && (
          <div className="card-heading">
            <h2>Reset Account Password</h2>
            <p>Enter your email to receive recovery instructions</p>
          </div>
        )}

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

        {/* Main Form */}
        <form onSubmit={handleSubmit} className="auth-form" noValidate>
          {/* Email field */}
          <div className="input-group">
            <label htmlFor="email">Email</label>
            <div className="input-field-screenshot">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="field-icon-left">
                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                <polyline points="22,6 12,13 2,6" />
              </svg>
              <input
                id="email"
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </div>
          </div>

          {/* Password field */}
          {authMode !== 'forgot' && (
            <div className="input-group">
              <label htmlFor="password">Password</label>
              <div className="input-field-screenshot">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="field-icon-left">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                <input
                  id="password"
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
                  {showPassword ? (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="eye-svg">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="eye-svg">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>

              {/* Forgot password link */}
              {authMode === 'login' && (
                <div className="forgot-password-row">
                  <button
                    type="button"
                    className="forgot-link"
                    onClick={() => {
                      setAuthMode('forgot');
                      setErrorMsg('');
                      setInfoMsg('');
                    }}
                  >
                    Forgot password?
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Sign In Button with Green Gradient */}
          <button
            type="submit"
            className="w-full h-[43px] sm:h-[45px] md:h-[48px] mt-[14px] sm:mt-[16px] md:mt-[18px] rounded-full text-white text-[15px] sm:text-[16px] md:text-[17px] font-medium tracking-wide shadow-[0_5px_14px_rgba(5,150,105,0.35)] hover:opacity-95 active:scale-[0.99] transition flex items-center justify-center gradient-sign-in-btn green-btn"
            disabled={isLoading}
          >
            {isLoading ? (
              <span className="btn-spinner"></span>
            ) : (
              <span>{authMode === 'login' ? 'Sign In' : 'Send Recovery Link'}</span>
            )}
          </button>
        </form>

        {/* Divider */}
        {authMode === 'login' && (
          <div className="divider-or">
            <span className="divider-line"></span>
            <span className="divider-text">OR</span>
            <span className="divider-line"></span>
          </div>
        )}

        {/* Sign in with Google Button */}
        {authMode === 'login' && (
          <button
            type="button"
            className="google-sign-in-btn"
            onClick={handleGoogleSignIn}
            disabled={isLoading}
          >
            <svg className="google-icon" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.99 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
              />
            </svg>
            <span>Sign in with Google</span>
          </button>
        )}

        {/* Footer Navigation (only for forgot password recovery) */}
        {authMode === 'forgot' && (
          <footer className="card-footer">
            <p>
              Remembered your password?{' '}
              <button
                type="button"
                className="text-link highlight"
                onClick={() => {
                  setAuthMode('login');
                  setErrorMsg('');
                  setInfoMsg('');
                }}
              >
                Back to Sign in
              </button>
            </p>
          </footer>
        )}
      </div>

      {/* Google Account Selection Modal */}
      {showGoogleModal && (
        <div className="google-modal-overlay" onClick={() => setShowGoogleModal(false)}>
          <div className="google-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="google-modal-header">
              <svg className="google-icon-md" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.99 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
                />
              </svg>
              <h3>Select Google Account</h3>
              <p>Choose an account to sign in to EcoGas</p>
            </div>

            <div className="google-accounts-list">
              <button
                type="button"
                className="google-account-item"
                onClick={() =>
                  handleFallbackGoogleLogin({
                    name: 'Pushya (Admin)',
                    email: 'pushya.indian@gmail.com',
                  })
                }
              >
                <div className="google-avatar admin-avatar">P</div>
                <div className="google-account-details">
                  <div className="account-name-row">
                    <span className="account-name">Pushya</span>
                    <span className="role-chip admin-chip">Admin</span>
                  </div>
                  <span className="account-email">pushya.indian@gmail.com</span>
                </div>
              </button>

              <button
                type="button"
                className="google-account-item"
                onClick={() =>
                  handleFallbackGoogleLogin({
                    name: 'EcoGas Consumer',
                    email: 'consumer.ecogas@gmail.com',
                  })
                }
              >
                <div className="google-avatar user-avatar">E</div>
                <div className="google-account-details">
                  <div className="account-name-row">
                    <span className="account-name">EcoGas Consumer</span>
                    <span className="role-chip user-chip">User</span>
                  </div>
                  <span className="account-email">consumer.ecogas@gmail.com</span>
                </div>
              </button>
            </div>

            <div className="google-modal-footer">
              <button
                type="button"
                className="google-cancel-btn"
                onClick={() => setShowGoogleModal(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export { Login };
