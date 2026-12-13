export function Notification({ message, type = 'success', onClose }) {
  if (!message) return null;

  return (
    <div className={`toast-notification toast-${type}`}>
      <div className="toast-icon">
        {type === 'success' ? (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
            <polyline points="22 4 12 14.01 9 11.01" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
        )}
      </div>
      <div className="toast-content">
        <span className="toast-title">{type === 'success' ? 'Success' : 'Notice'}</span>
        <span className="toast-msg">{message}</span>
      </div>
      {onClose && (
        <button type="button" className="toast-close" onClick={onClose} aria-label="Close notification">
          &times;
        </button>
      )}
    </div>
  );
}

export default Notification;
