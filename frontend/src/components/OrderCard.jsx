export function OrderCard({ order }) {
  const steps = [
    'Order Placed',
    'Processing',
    'Dispatched',
    'Out for Delivery',
    'Delivered',
  ];

  const getStepIndex = (status) => {
    switch (status) {
      case 'Order Placed':
        return 0;
      case 'Processing':
        return 1;
      case 'Dispatched':
        return 2;
      case 'Out for Delivery':
        return 3;
      case 'Delivered':
        return 4;
      case 'Cancelled':
        return -1;
      default:
        return 0;
    }
  };

  const currentStep = getStepIndex(order.status);
  const emissionsSaved = +(Number(order.quantity || 0) * 2.4).toFixed(1);

  return (
    <div className="order-card">
      <div className="order-card-top">
        <div className="order-info-group">
          <span className="order-id">Order #{order.id}</span>
          <span className="order-date">{order.date}</span>
        </div>
        <div className="order-price-group">
          <span className="order-qty-pill">{order.quantity} kg Clean Biogas</span>
          <span className="order-amount">₹{order.amount}</span>
        </div>
      </div>

      {/* Horizontal Delivery Step Timeline */}
      <div className="delivery-step-tracker">
        {steps.map((stepName, idx) => {
          const isDone = currentStep >= 0 && idx < currentStep;
          const isCurrent = currentStep >= 0 && idx === currentStep;
          const isUpcoming = currentStep < 0 || idx > currentStep;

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
            </div>
          );
        })}
      </div>

      <div className="order-card-footer">
        <div className="delivery-est">
          <span className="est-label">Current Status:</span>
          <strong className="status-highlight">{order.status}</strong>
        </div>
        <div className="carbon-credit-pill">
          🌱 Saves {emissionsSaved} kg fossil LPG emissions
        </div>
      </div>
    </div>
  );
}

export default OrderCard;
