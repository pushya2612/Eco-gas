import OrderCard from '../components/OrderCard.jsx';

export function OrdersPage({ orders = [] }) {
  return (
    <div className="page-section">
      <div className="section-header">
        <div>
          <h2>Order Tracker & Delivery Status</h2>
          <p>Track your bio-CNG cylinder orders, dispatch schedules, and delivery pipelines.</p>
        </div>
      </div>

      {orders.length === 0 ? (
        <div className="empty-state-box">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="empty-icon">
            <rect x="1" y="3" width="15" height="13" />
            <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
            <circle cx="5.5" cy="18.5" r="2.5" />
            <circle cx="18.5" cy="18.5" r="2.5" />
          </svg>
          <h3>No Orders Found</h3>
          <p>You haven't placed any biogas cylinder purchases yet. Visit the Purchase section to order!</p>
        </div>
      ) : (
        <div className="orders-list-grid">
          {orders.map((order) => (
            <OrderCard key={order.id} order={order} />
          ))}
        </div>
      )}
    </div>
  );
}

export default OrdersPage;
