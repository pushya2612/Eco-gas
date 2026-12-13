import { useState } from 'react';

export function Sidebar({
  role = 'user',
  activeTab,
  setActiveTab,
  mobileOpen,
  setMobileOpen,
  badges = {},
}) {
  const [openGroups, setOpenGroups] = useState({
    dashboard: true,
    waste: true,
    finance: true,
    orders: true,
    customers: true,
    production: true,
  });

  const toggleGroup = (key) => {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const userNavItems = [
    { id: 'dashboard', label: 'Dashboard Overview', icon: 'grid' },
    { id: 'add-waste', label: 'Submit Biowaste', icon: 'plus' },
    { id: 'my-submissions', label: 'My Waste Submissions', icon: 'check' },
    { id: 'schedule', label: 'My Collection Schedule', icon: 'calendar' },
    { id: 'wallet', label: 'My EcoGas Wallet', icon: 'wallet' },
    { id: 'biogas-store', label: 'Biogas Store', icon: 'flame', badge: badges.biogasCart || 0 },
    { id: 'fertilizer-store', label: 'Fertilizer Store', icon: 'bag', badge: badges.fertilizerCart || 0 },
    { id: 'orders', label: 'My Orders', icon: 'truck' },
    { id: 'track-orders', label: 'Track Orders', icon: 'search' },
    { id: 'tracker', label: 'Biogas Tracker', icon: 'chart' },
    { id: 'support', label: 'Customer Care', icon: 'chat', badge: badges.support || 0 },
    { id: 'notifications', label: 'Notifications', icon: 'bell', badge: badges.notifications || 0 },
    { id: 'profile', label: 'Profile Settings', icon: 'user' },
  ];

  const adminNavGroups = [
    {
      key: 'dashboard',
      label: 'A. Dashboard',
      items: [
        { id: 'dashboard', label: 'Analytics Dashboard', icon: 'grid' },
        { id: 'reports', label: 'Reports', icon: 'doc' },
        { id: 'notifications', label: 'Notifications', icon: 'bell', badge: badges.notifications || 0 },
      ],
    },
    {
      key: 'waste',
      label: 'B. Waste Management',
      items: [
        { id: 'waste-management', label: 'Waste & Collection Scheduling', icon: 'recycle' },
      ],
    },
    {
      key: 'finance',
      label: 'C. Finance & Wallet',
      items: [
        { id: 'wallet-overview', label: 'Wallet Overview', icon: 'wallet' },
        { id: 'withdrawal-requests', label: 'Withdrawal Requests', icon: 'cash', badge: badges.withdrawals || 0 },
        { id: 'payout-history', label: 'Payout History', icon: 'doc' },
        { id: 'conversion-settings', label: 'Conversion Settings', icon: 'sliders' },
      ],
    },
    {
      key: 'orders',
      label: 'D. Orders & Store',
      items: [
        { id: 'all-orders', label: 'All Orders', icon: 'bag' },
        { id: 'track-orders', label: 'Track Orders', icon: 'search' },
        { id: 'biogas-purchases', label: 'Biogas Purchases', icon: 'flame' },
        { id: 'fertilizer-purchases', label: 'Fertilizer Purchases', icon: 'leaf' },
        { id: 'store-catalog', label: 'Store Catalog', icon: 'plus' },
      ],
    },
    {
      key: 'customers',
      label: 'E. Customer Management',
      items: [
        { id: 'users', label: 'Users', icon: 'users' },
        { id: 'customer-care', label: 'Customer Care Portal', icon: 'chat', badge: badges.support || 0 },
      ],
    },
    {
      key: 'production',
      label: 'F. Production & Logistics',
      items: [
        { id: 'production', label: 'Production Estimates', icon: 'chart' },
        { id: 'deliveries', label: 'Biogas Deliveries', icon: 'truck' },
      ],
    },
  ];

  const renderIcon = (name) => {
    switch (name) {
      case 'grid':
        return (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="3" width="7" height="7" rx="1" />
            <rect x="14" y="3" width="7" height="7" rx="1" />
            <rect x="14" y="14" width="7" height="7" rx="1" />
            <rect x="3" y="14" width="7" height="7" rx="1" />
          </svg>
        );
      case 'plus':
        return (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 5v14M5 12h14" />
          </svg>
        );
      case 'check':
        return (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M9 11l3 3L22 4" />
            <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
          </svg>
        );
      case 'calendar':
        return (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="4" width="18" height="18" rx="2" />
            <line x1="16" y1="2" x2="16" y2="6" />
            <line x1="8" y1="2" x2="8" y2="6" />
            <line x1="3" y1="10" x2="21" y2="10" />
          </svg>
        );
      case 'wallet':
      case 'cash':
        return (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="2" y="5" width="20" height="14" rx="2" />
            <line x1="2" y1="10" x2="22" y2="10" />
          </svg>
        );
      case 'bag':
      case 'leaf':
        return (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
            <line x1="3" y1="6" x2="21" y2="6" />
            <path d="M16 10a4 4 0 0 1-8 0" />
          </svg>
        );
      case 'flame':
        return (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
          </svg>
        );
      case 'truck':
        return (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="1" y="3" width="15" height="13" />
            <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
            <circle cx="5.5" cy="18.5" r="2.5" />
            <circle cx="18.5" cy="18.5" r="2.5" />
          </svg>
        );
      case 'search':
        return (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
        );
      case 'chart':
        return (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="18" y1="20" x2="18" y2="10" />
            <line x1="12" y1="20" x2="12" y2="4" />
            <line x1="6" y1="20" x2="6" y2="14" />
          </svg>
        );
      case 'chat':
        return (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
        );
      case 'bell':
        return (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
            <path d="M13.73 21a2 2 0 0 1-3.46 0" />
          </svg>
        );
      case 'users':
        return (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
        );
      case 'recycle':
        return (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="23 4 23 10 17 10" />
            <polyline points="1 20 1 14 7 14" />
            <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
          </svg>
        );
      case 'sliders':
        return (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        );
      case 'doc':
        return (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="16" y1="13" x2="8" y2="13" />
            <line x1="16" y1="17" x2="8" y2="17" />
          </svg>
        );
      default:
        return (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
        );
    }
  };

  const handleSelectItem = (id) => {
    setActiveTab(id);
    if (setMobileOpen) setMobileOpen(false);
  };

  return (
    <>
      {mobileOpen && (
        <div className="sidebar-backdrop" onClick={() => setMobileOpen(false)}></div>
      )}
      <aside className={`app-sidebar ${mobileOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="logo-badge sm">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="brand-icon">
              <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
              <path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5" stroke="#34d399" strokeWidth="2.5" />
            </svg>
          </div>
          <div className="brand-text">
            <span className="brand-name">Eco<span>Gas</span></span>
            <span className={`brand-role-badge ${role === 'admin' ? 'admin' : 'user'}`}>
              {role === 'admin' ? 'ADMIN CONSOLE' : 'CIRCULAR PORTAL'}
            </span>
          </div>
        </div>

        <nav className="sidebar-nav">
          {role === 'admin' ? (
            adminNavGroups.map((group) => {
              const isOpen = openGroups[group.key];
              const hasActiveChild = group.items.some((i) => i.id === activeTab);
              return (
                <div key={group.key} className="sidebar-nav-group">
                  <button
                    type="button"
                    className={`sidebar-group-toggle ${hasActiveChild ? 'has-active' : ''}`}
                    onClick={() => toggleGroup(group.key)}
                    aria-expanded={isOpen}
                  >
                    <span>{group.label}</span>
                    <span className={`group-chevron ${isOpen ? 'open' : ''}`}>▸</span>
                  </button>
                  {isOpen && (
                    <div className="sidebar-group-items">
                      {group.items.map((item) => {
                        const isActive = activeTab === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            className={`sidebar-nav-item ${isActive ? 'active' : ''}`}
                            onClick={() => handleSelectItem(item.id)}
                          >
                            <span className="nav-item-icon">{renderIcon(item.icon)}</span>
                            <span className="nav-item-label">{item.label}</span>
                            {item.badge > 0 && <span className="nav-count-badge">{item.badge}</span>}
                            {isActive && <span className="nav-active-pip"></span>}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          ) : (
            <>
              <div className="nav-group-label">NAVIGATION</div>
              {userNavItems.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`sidebar-nav-item ${isActive ? 'active' : ''}`}
                    onClick={() => handleSelectItem(item.id)}
                  >
                    <span className="nav-item-icon">{renderIcon(item.icon)}</span>
                    <span className="nav-item-label">{item.label}</span>
                    {item.badge > 0 && <span className="nav-count-badge">{item.badge}</span>}
                    {isActive && <span className="nav-active-pip"></span>}
                  </button>
                );
              })}
            </>
          )}
        </nav>

        <div className="sidebar-tip-card">
          <div className="tip-header">
            <span className="tip-badge">🌱 IMPACT TIP</span>
          </div>
          <p className="tip-text">
            Verified organic waste earns reward points redeemable for UPI payouts while powering clean bio-CNG &amp; organic manure.
          </p>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;
