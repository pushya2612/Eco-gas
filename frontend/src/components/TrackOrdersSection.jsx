import { useState } from 'react';
import { api } from '../api.js';
import OrderCard from './OrderCard.jsx';

export function TrackOrdersSection({ orders = [], onCancelOrder, cancellingOrderId = '', onToast }) {
  const [searchOrderId, setSearchOrderId] = useState('');
  const [trackedOrder, setTrackedOrder] = useState(null);
  const [isSearching, setIsSearching] = useState(false);

  const handleTrackSearch = async (e) => {
    e.preventDefault();
    const code = searchOrderId.trim();
    if (!code) return;
    setIsSearching(true);
    try {
      const res = await api.trackMyOrder(code);
      setTrackedOrder(res.order);
    } catch (error) {
      setTrackedOrder(null);
      if (onToast) onToast(error.message || 'Order not found.', 'error');
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <div className="page-section">
      <div className="section-header">
        <div>
          <h2>Track Orders</h2>
          <p>Search by Order ID or select any order below to inspect its 6-step delivery progress.</p>
        </div>
      </div>

      <div className="tracker-card mb-20">
        <form onSubmit={handleTrackSearch} className="support-reply-form">
          <input
            type="text"
            value={searchOrderId}
            onChange={(e) => setSearchOrderId(e.target.value)}
            placeholder="Enter your Order ID (e.g. ORD-123456)"
            required
            className="custom-form-input"
          />
          <button type="submit" className="tbl-btn approve" disabled={isSearching}>
            {isSearching ? 'Searching...' : 'Track Order'}
          </button>
        </form>
      </div>

      {trackedOrder && (
        <div className="mb-20">
          <OrderCard
            order={trackedOrder}
            onCancelOrder={onCancelOrder}
            isCancelling={cancellingOrderId === trackedOrder.id}
          />
        </div>
      )}

      {orders.length === 0 ? (
        <div className="empty-state-box">
          <h3>No Orders Found</h3>
          <p>Place an order in Biogas Store or Fertilizer Store to track deliveries here.</p>
        </div>
      ) : (
        <div className="orders-list-grid">
          {orders.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              onCancelOrder={onCancelOrder}
              isCancelling={cancellingOrderId === order.id}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default TrackOrdersSection;
