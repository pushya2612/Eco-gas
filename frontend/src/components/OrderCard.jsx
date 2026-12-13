import { ORDER_TIMELINE_STEPS } from '../data/mockData.js';

export function OrderCard({ order, onCancelOrder, isCancelling = false }) {
  const status = order.deliveryStatus || order.status || 'Order Placed';
  const currentStep = status === 'Cancelled' ? -1 : Math.max(0, ORDER_TIMELINE_STEPS.indexOf(status));
  const formattedDate = order.createdAt
    ? new Date(order.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    : order.date || '';

  return (
    <div className="order-card">
      <div className="order-card-top">
        <div className="order-info-group">
          <span className="order-id">Order #{order.orderId || order.id}</span>
          <span className="order-date">
            {formattedDate} • {order.orderCategory || 'EcoGas'}
          </span>
        </div>
        <div className="order-price-group">
          <span className="order-qty-pill">{order.productSummary || order.item}</span>
          <span className="order-amount">₹{order.totalAmount ?? order.amount}</span>
        </div>
      </div>

      {/* 6-Step Horizontal Delivery Progress Timeline */}
      <div className="delivery-step-tracker">
        {ORDER_TIMELINE_STEPS.map((stepName, idx) => {
          const isDone = currentStep >= 0 && idx < currentStep;
          const isCurrent = currentStep >= 0 && idx === currentStep;
          const isUpcoming = currentStep < 0 || idx > currentStep;
          const stepEntry = (order.timeline || []).find((t) => t.step === stepName);

          return (
            <div
              key={stepName}
              className={`step-node ${isDone ? 'done' : ''} ${isCurrent ? 'current' : ''} ${isUpcoming ? 'upcoming' : ''}`}
            >
              <div className="step-marker">
                {isDone && (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className="step-icon">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                )}
                {isCurrent && <span className="step-pulse-dot"></span>}
                {isUpcoming && <span className="step-empty-dot"></span>}
              </div>
              <span className="step-label">{stepName}</span>
              {stepEntry?.timestamp && (
                <span className="step-time-sub">
                  {new Date(stepEntry.timestamp).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}
                </span>
              )}
            </div>
          );
        })}
      </div>

      <div className="order-card-footer">
        <div className="delivery-est">
          <span className="est-label">Delivery:</span>
          <strong className="status-highlight">{status}</strong>
          <span className="est-label">• Payment:</span>
          <strong>{order.paymentStatus || 'Pending'} ({order.paymentMethod || 'COD'})</strong>
        </div>
        {onCancelOrder && ['Order Placed', 'Order Confirmed'].includes(status) && (
          <button
            type="button"
            className="tbl-btn reject"
            disabled={isCancelling}
            onClick={() => onCancelOrder(order.id)}
          >
            {isCancelling ? 'Cancelling...' : 'Cancel Order'}
          </button>
        )}
      </div>
    </div>
  );
}

export default OrderCard;
