import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { SUPPORT_CATEGORIES } from '../data/mockData.js';

export function SupportSection({ role = 'user', onUnreadChange, onToast }) {
  const isAdmin = role === 'admin';
  const [conversations, setConversations] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('All');

  // New conversation form (user only)
  const [showNewForm, setShowNewForm] = useState(false);
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState(SUPPORT_CATEGORIES[0]);
  const [initialMessage, setInitialMessage] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  // Reply input
  const [replyText, setReplyText] = useState('');
  const [isSending, setIsSending] = useState(false);

  const loadConversations = useCallback(() => {
    const req = isAdmin
      ? api.adminGetSupportConversations()
      : api.getMySupportConversations();
    return req
      .then((res) => {
        const list = res.conversations || [];
        setConversations(list);
        if (onUnreadChange) {
          const unread = list.reduce(
            (sum, c) => sum + (isAdmin ? c.unreadByAdmin || 0 : c.unreadByUser || 0),
            0,
          );
          onUnreadChange(unread);
        }
        setSelectedId((prev) => (prev && list.some((c) => c.id === prev) ? prev : list[0]?.id || ''));
      })
      .catch((error) => {
        if (onToast) onToast(error.message || 'Could not load support tickets.', 'error');
      })
      .finally(() => {
        setLoading(false);
      });
  }, [isAdmin, onToast, onUnreadChange]);

  useEffect(() => {
    loadConversations();
    const interval = setInterval(() => loadConversations(), 10000);
    return () => clearInterval(interval);
  }, [loadConversations]);

  const selected = conversations.find((c) => c.id === selectedId) || null;

  const handleSelectConversation = async (conv) => {
    setSelectedId(conv.id);
    const hasUnread = isAdmin ? conv.unreadByAdmin > 0 : conv.unreadByUser > 0;
    if (hasUnread) {
      try {
        await api.markSupportRead(conv.id);
        loadConversations(true);
      } catch {
        // Ignore non-blocking read sync failure
      }
    }
  };

  const handleCreateTicket = async (e) => {
    e.preventDefault();
    if (!subject.trim() || !initialMessage.trim()) {
      if (onToast) onToast('Please enter a subject and message.', 'error');
      return;
    }
    setIsCreating(true);
    try {
      const res = await api.createSupportConversation({
        subject: subject.trim(),
        category,
        message: initialMessage.trim(),
      });
      setSubject('');
      setInitialMessage('');
      setShowNewForm(false);
      await loadConversations(true);
      if (res.conversation?.id) setSelectedId(res.conversation.id);
      if (onToast) onToast(res.message || 'Support conversation started.', 'success');
    } catch (error) {
      if (onToast) onToast(error.message || 'Failed to send message.', 'error');
    } finally {
      setIsCreating(false);
    }
  };

  const handleSendReply = async (e) => {
    e.preventDefault();
    if (!selected || !replyText.trim()) return;
    setIsSending(true);
    try {
      const res = await api.replySupportConversation(selected.id, replyText.trim());
      setReplyText('');
      if (res.conversation) {
        setConversations((prev) =>
          prev.map((c) => (c.id === res.conversation.id ? res.conversation : c)),
        );
      }
      await loadConversations(true);
    } catch (error) {
      if (onToast) onToast(error.message || 'Failed to send reply.', 'error');
    } finally {
      setIsSending(false);
    }
  };

  const handleStatusChange = async (newStatus) => {
    if (!selected || !isAdmin) return;
    try {
      const res = await api.adminUpdateSupportStatus(selected.id, newStatus);
      if (res.conversation) {
        setConversations((prev) =>
          prev.map((c) => (c.id === res.conversation.id ? res.conversation : c)),
        );
      }
      if (onToast) onToast(`Ticket #${selected.ticketId} marked as ${newStatus}.`, 'success');
    } catch (error) {
      if (onToast) onToast(error.message || 'Could not update ticket status.', 'error');
    }
  };

  const filteredConversations =
    statusFilter === 'All'
      ? conversations
      : conversations.filter((c) => c.status === statusFilter);

  return (
    <div className="page-section">
      <div className="section-header-flex">
        <div>
          <h2>{isAdmin ? 'Customer Support Management' : 'Customer Care & Support'}</h2>
          <p className="card-caption">
            {isAdmin
              ? 'View customer queries, reply directly, and resolve or reopen support tickets.'
              : 'Message the EcoGas Admin team for help with collections, UPI payouts, orders, or your account.'}
          </p>
        </div>
        <div className="card-header-actions">
          {isAdmin && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="custom-form-select compact-select"
            >
              <option value="All">All Statuses</option>
              <option value="Open">Open</option>
              <option value="In Progress">In Progress</option>
              <option value="Resolved">Resolved</option>
            </select>
          )}
          {!isAdmin && (
            <button
              type="button"
              className="tbl-btn approve"
              onClick={() => setShowNewForm(!showNewForm)}
            >
              {showNewForm ? 'Close Form' : '+ New Support Query'}
            </button>
          )}
        </div>
      </div>

      {!isAdmin && showNewForm && (
        <div className="tracker-card mb-20">
          <div className="card-header-flex">
            <h4>Start a New Support Conversation</h4>
          </div>
          <form onSubmit={handleCreateTicket} className="add-waste-form">
            <div className="form-row-2col">
              <div className="form-group-block">
                <label htmlFor="sup-subject">Subject</label>
                <input
                  id="sup-subject"
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Brief summary of your issue"
                  required
                  className="custom-form-input"
                />
              </div>
              <div className="form-group-block">
                <label htmlFor="sup-category">Query Category</label>
                <select
                  id="sup-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="custom-form-select"
                >
                  {SUPPORT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="form-group-block">
              <label htmlFor="sup-msg">Message</label>
              <textarea
                id="sup-msg"
                rows="3"
                value={initialMessage}
                onChange={(e) => setInitialMessage(e.target.value)}
                placeholder="Describe your question or problem..."
                required
                className="custom-form-input textarea-input"
              />
            </div>
            <button type="submit" className="add-waste-submit-btn" disabled={isCreating}>
              <span>{isCreating ? 'Sending...' : 'Send Message to EcoGas Support'}</span>
            </button>
          </form>
        </div>
      )}

      <div className="support-layout">
        {/* Conversation List */}
        <div className="tracker-card support-list-card">
          <h4>{isAdmin ? 'All Customer Queries' : 'My Conversations'}</h4>
          {loading ? (
            <p className="timeline-empty">Loading conversations...</p>
          ) : filteredConversations.length === 0 ? (
            <p className="timeline-empty">
              {isAdmin ? 'No customer queries found.' : 'No support conversations yet. Click "+ New Support Query" to start one.'}
            </p>
          ) : (
            <div className="support-ticket-list">
              {filteredConversations.map((c) => {
                const unread = isAdmin ? c.unreadByAdmin : c.unreadByUser;
                const active = selected?.id === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleSelectConversation(c)}
                    className={`support-ticket-item ${active ? 'active' : ''}`}
                  >
                    <div className="support-ticket-top">
                      <span className="order-id-badge">{c.ticketId}</span>
                      <span
                        className={`status-badge-chip ${
                          c.status === 'Resolved'
                            ? 'chip-green'
                            : c.status === 'In Progress'
                              ? 'chip-blue'
                              : 'chip-amber'
                        }`}
                      >
                        {c.status}
                      </span>
                    </div>
                    <strong className="support-subject">{c.subject}</strong>
                    <div className="support-meta">
                      <span>{isAdmin ? `${c.userName} (${c.category})` : c.category}</span>
                      {unread > 0 && <span className="unread-pill">{unread} new</span>}
                    </div>
                    <p className="support-preview">{c.lastMessagePreview}</p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Message Thread */}
        <div className="tracker-card support-thread-card">
          {!selected ? (
            <div className="empty-state-box">
              <h3>Select a Conversation</h3>
              <p>Choose a support ticket from the left to view the message history.</p>
            </div>
          ) : (
            <>
              <div className="support-thread-header">
                <div>
                  <div className="support-thread-title-row">
                    <span className="order-id-badge">{selected.ticketId}</span>
                    <h3>{selected.subject}</h3>
                  </div>
                  <p className="card-caption">
                    Category: <strong>{selected.category}</strong>
                    {isAdmin && ` • User: ${selected.userName} (${selected.userPhone || selected.userId})`}
                  </p>
                </div>
                <div className="card-header-actions">
                  <span
                    className={`status-badge-chip ${
                      selected.status === 'Resolved'
                        ? 'chip-green'
                        : selected.status === 'In Progress'
                          ? 'chip-blue'
                          : 'chip-amber'
                    }`}
                  >
                    {selected.status}
                  </span>
                  {isAdmin && (
                    <select
                      value={selected.status}
                      onChange={(e) => handleStatusChange(e.target.value)}
                      className="custom-form-select compact-select"
                    >
                      <option value="Open">Open</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Resolved">Resolved</option>
                    </select>
                  )}
                </div>
              </div>

              <div className="support-messages-box">
                {(selected.messages || []).map((msg) => {
                  const mine = isAdmin ? msg.senderRole === 'admin' : msg.senderRole === 'user';
                  return (
                    <div key={msg.id} className={`chat-bubble ${mine ? 'mine' : 'theirs'}`}>
                      <div className="chat-bubble-meta">
                        <strong>{msg.senderName}</strong>
                        <span>
                          {new Date(msg.timestamp).toLocaleString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <p>{msg.body}</p>
                    </div>
                  );
                })}
              </div>

              <form onSubmit={handleSendReply} className="support-reply-form">
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder={
                    selected.status === 'Resolved' && !isAdmin
                      ? 'Reply to reopen this conversation...'
                      : 'Type your reply...'
                  }
                  required
                  className="custom-form-input"
                />
                <button type="submit" className="tbl-btn approve" disabled={isSending}>
                  {isSending ? 'Sending...' : 'Send Reply'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default SupportSection;
