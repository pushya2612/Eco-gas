import { useNavigate } from 'react-router-dom';

export function Topbar({ role = 'user', userName = 'Arun', onToggleMobile }) {
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem('ecoGasUser');
    navigate('/');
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
