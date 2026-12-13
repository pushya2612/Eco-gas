import { useNavigate } from 'react-router-dom';
import { api, clearAuthSession } from '../api.js';

export function Topbar({
  role = 'user',
  userName = 'Member',
  unreadNotifications = 0,
  onOpenNotifications,
  onToggleMobile,
  onLogout,
}) {
  const navigate = useNavigate();

  const handleLogout = async () => {
    if (onLogout) {
      await onLogout();
    } else {
      try {
        await api.logout();
      } catch {
        // Ignore network errors during logout
      }
      clearAuthSession();
    }
    navigate('/', { replace: true });
  };

  return (
    <header className="app-topbar">
      <div className="topbar-left">
        {/* Mobile Hamburger */}
        <button
          type="button"
          className="topbar-menu-btn"
          onClick={onToggleMobile}
          aria-label="Toggle navigation menu"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="3" y1="12" x2="21" y2="12" />
            <line x1="3" y1="6" x2="21" y2="6" />
            <line x1="3" y1="18" x2="21" y2="18" />
          </svg>
        </button>

        <div className="topbar-title-area">
          <span className="live-status-pill">
            <span className="live-status-dot"></span> System Live
          </span>
        </div>
      </div>

      <div className="topbar-right">
        {onOpenNotifications && (
          <button
            type="button"
            className="topbar-notif-btn"
            onClick={onOpenNotifications}
            aria-label="View notifications"
            title="Notifications"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.73 21a2 2 0 0 1-3.46 0" />
            </svg>
            {unreadNotifications > 0 && (
              <span className="topbar-notif-count">{unreadNotifications}</span>
            )}
          </button>
        )}

        {/* Profile Chip */}
        <div className="topbar-profile-chip">
          <div className={`avatar-circle ${role === 'admin' ? 'admin-avatar' : ''}`}>
            {userName ? userName.charAt(0).toUpperCase() : 'U'}
          </div>
          <div className="profile-info-text">
            <span className="profile-name">{userName}</span>
            <span className={`profile-role ${role === 'admin' ? 'text-amber' : 'text-emerald'}`}>
              {role === 'admin' ? 'Administrator' : 'Bio-Waste Producer'}
            </span>
          </div>
        </div>

        {/* Logout Button */}
        <button
          type="button"
          className="topbar-logout-btn"
          onClick={handleLogout}
          title="Sign Out"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="nav-icon">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" y1="12" x2="9" y2="12" />
          </svg>
          <span className="logout-text">Sign Out</span>
        </button>
      </div>
    </header>
  );
}

export default Topbar;
