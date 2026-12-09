export function StatCard({ title, value, subtitle, icon, trend, color = 'emerald' }) {
  return (
    <div className={`stat-card stat-card-${color}`}>
      <div className="stat-card-header">
        <span className="stat-card-title">{title}</span>
        {icon && <div className="stat-card-icon">{icon}</div>}
      </div>
      <div className="stat-card-body">
        <div className="stat-card-value">{value}</div>
        {subtitle && <div className="stat-card-subtitle">{subtitle}</div>}
      </div>
      {trend && (
        <div className="stat-card-footer">
          <span className="stat-trend positive">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="trend-arrow">
              <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
              <polyline points="17 6 23 6 23 12" />
            </svg>
            {trend}
          </span>
          <span className="stat-period">vs last month</span>
        </div>
      )}
    </div>
  );
}

export default StatCard;
