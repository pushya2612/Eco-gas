import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';

export function NotificationsPanel({ onUnreadChange, onToast }) {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadNotifications = useCallback(async () => {
    try {
      const res = await api.getNotifications();
      setNotifications(res.notifications || []);
      onUnreadChange?.(res.unreadCount || 0);
    } catch (error) {
      onToast?.(error.message || 'Unable to load notifications.', 'error');
    }
  }, [onToast, onUnreadChange]);

  useEffect(() => {
    let active = true;
    api.getNotifications()
      .then((res) => {
        if (!active) return;
        setNotifications(res.notifications || []);
        onUnreadChange?.(res.unreadCount || 0);
      })
      .catch((error) => {
        if (active) onToast?.(error.message || 'Unable to load notifications.', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [onToast, onUnreadChange]);

  const handleMarkRead = async (id) => {
    try {
      await api.markNotificationRead(id);
      const updated = notifications.map((n) => (n.id === id ? { ...n, read: true } : n));
      setNotifications(updated);
      onUnreadChange?.(updated.filter((n) => !n.read).length);
    } catch (error) {
      onToast?.(error.message, 'error');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      onUnreadChange?.(0);
      onToast?.('All notifications marked as read.', 'success');
    } catch (error) {
      onToast?.(error.message, 'error');
    }
  };

  const unreadCount = notifications.filter((n) => !n.read).length;
  const handleRefresh = () => {
    setLoading(true);
    loadNotifications().finally(() => setLoading(false));
  };

  return (
    <div className="page-section">
      <div className="section-header-flex">
        <div>
          <h2>Notifications</h2>
          <p className="card-caption">Real-time alerts for waste verifications, collection schedules, payouts, orders, and support replies.</p>
        </div>
        <div className="action-buttons-row">
          <button type="button" className="tbl-btn collect" onClick={handleRefresh}>Refresh</button>
          {unreadCount > 0 && (
            <button type="button" className="tbl-btn approve" onClick={handleMarkAllRead}>
              Mark All Read ({unreadCount})
            </button>
          )}
        </div>
      </div>

      <div className="tracker-card">
        {loading ? (
          <p className="timeline-empty">Loading notifications...</p>
        ) : notifications.length === 0 ? (
          <div className="empty-state-box">
            <h3>No Notifications Yet</h3>
            <p>Activity updates will appear here automatically.</p>
          </div>
        ) : (
          <div className="notif-list">
            {notifications.map((n) => (
              <div key={n.id} className={`notif-row ${n.read ? 'read' : 'unread'}`}>
                <div className="notif-body">
                  <div className="notif-title-row">
                    <strong>{n.title}</strong>
                    {!n.read && <span className="status-badge-chip chip-green">New</span>}
                    <span className="notif-time">
                      {new Date(n.createdAt).toLocaleString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p>{n.message}</p>
                </div>
                {!n.read && (
                  <button
                    type="button"
                    className="tbl-btn collect"
                    onClick={() => handleMarkRead(n.id)}
                  >
                    Mark Read
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default NotificationsPanel;
