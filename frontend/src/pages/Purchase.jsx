import { useState } from 'react';

export function PurchasePage({
  onPurchaseSuccess,
  defaultAddress = '',
  defaultPhone = '',
  pricePerKg = 80,
  isSubmitting = false,
}) {
  const [quantity, setQuantity] = useState(5);
  const [deliveryAddress, setDeliveryAddress] = useState(defaultAddress || 'Coimbatore, Tamil Nadu');
  const [contactPhone, setContactPhone] = useState(defaultPhone || '');
  const [cylinderType, setCylinderType] = useState('Smart Composite (100% Rust-free)');
  const totalAmount = quantity * pricePerKg;

  const handleDecrease = () => {
    if (quantity > 1) {
      setQuantity((prev) => prev - 1);
    }
  };

  const handleIncrease = () => {
    if (quantity < 50) {
      setQuantity((prev) => prev + 1);
    }
  };

  const handlePurchase = async (e) => {
    e.preventDefault();
    if (onPurchaseSuccess && !isSubmitting) {
      await onPurchaseSuccess({
        quantity,
        amount: totalAmount,
        cylinderType,
        address: deliveryAddress,
        phone: contactPhone,
      });
    }
  };

  return (
    <div className="page-section">
      <div className="section-header">
        <div>
          <h2>Purchase Refined Biogas</h2>
          <p>Order clean, odorized bio-methane cylinders delivered directly to your doorstep.</p>
        </div>
      </div>

      <div className="purchase-grid">
        {/* Main Purchase Card */}
        <div className="purchase-card">
          <div className="purchase-card-top">
            <span className="clean-badge">🌱 100% RECYCLED BIO-ENERGY</span>
            <h3>Select Cylinder Quantity</h3>
          </div>

          <form onSubmit={handlePurchase} className="purchase-form">
            {/* Quantity Selector */}
            <div className="quantity-selector-box">
              <span className="qty-heading">Biogas Quantity</span>
              <div className="qty-controls">
                <button
                  type="button"
                  className="qty-btn"
                  onClick={handleDecrease}
                  disabled={quantity <= 1 || isSubmitting}
                  aria-label="Decrease quantity"
                >
                  &minus;
                </button>
                <div className="qty-value-display">
                  <span className="qty-num">{quantity}</span>
                  <span className="qty-unit">kg</span>
                </div>
                <button
                  type="button"
                  className="qty-btn"
                  onClick={handleIncrease}
                  disabled={quantity >= 50 || isSubmitting}
                  aria-label="Increase quantity"
                >
                  &#43;
                </button>
              </div>
            </div>

            {/* Cylinder Options */}
            <div className="form-group-block">
              <label>Cylinder Specification</label>
              <div className="cylinder-options-grid">
                {[
                  'Smart Composite (100% Rust-free)',
                  'Standard Piped Smart-Meter Topup',
                  'Commercial Heavy-Duty (Steel)',
                ].map((type) => (
                  <button
                    key={type}
                    type="button"
                    className={`spec-option-btn ${cylinderType === type ? 'selected' : ''}`}
                    onClick={() => setCylinderType(type)}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            {/* Delivery Details */}
            <div className="form-group-block">
              <label htmlFor="deliv-addr">Delivery Address</label>
              <input
                id="deliv-addr"
                type="text"
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                required
                className="custom-form-input"
              />
            </div>

            <div className="form-group-block">
              <label htmlFor="deliv-phone">Contact Phone</label>
              <input
                id="deliv-phone"
                type="tel"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="Enter contact phone number"
                required
                className="custom-form-input"
              />
            </div>

            {/* Pricing Summary */}
            <div className="price-breakdown-box">
              <div className="price-line">
                <span>Price per kg</span>
                <strong>₹{pricePerKg}</strong>
              </div>
              <div className="price-line">
                <span>Selected Quantity</span>
                <strong>{quantity} kg</strong>
              </div>
              <div className="price-line">
                <span>Green Subsidy Benefit</span>
                <span className="discount-tag">FREE Zero-Emission Delivery</span>
              </div>
              <div className="price-total-line">
                <span>Total Payable</span>
                <span className="total-price">₹{totalAmount}</span>
              </div>
            </div>

            {/* Purchase Biogas Button */}
            <button type="submit" className="purchase-submit-btn" disabled={isSubmitting}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="btn-cart-icon">
                <circle cx="9" cy="21" r="1" />
                <circle cx="20" cy="21" r="1" />
                <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
              </svg>
              <span>{isSubmitting ? 'Placing Order...' : `Purchase Biogas (₹${totalAmount})`}</span>
            </button>
          </form>
        </div>

        {/* Benefits Sidebar Card */}
        <div className="purchase-info-side">
          <div className="info-side-card">
            <h4>Why EcoGas Biogas?</h4>
            <ul className="benefits-list">
              <li>
                <span className="check-icon">✓</span>
                <div>
                  <strong>Methane-Pure & High Calorific Value</strong>
                  <p>Filtered to 96% pure methane for higher burner thermal efficiency.</p>
                </div>
              </li>
              <li>
                <span className="check-icon">✓</span>
                <div>
                  <strong>Zero Carbon Tax</strong>
                  <p>100% biological origin — eligible for carbon mitigation certificates.</p>
                </div>
              </li>
              <li>
                <span className="check-icon">✓</span>
                <div>
                  <strong>Smart IoT Telemetry Cap</strong>
                  <p>Sends low-pressure alerts when only 15% cylinder gas remains.</p>
                </div>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

export default PurchasePage;
