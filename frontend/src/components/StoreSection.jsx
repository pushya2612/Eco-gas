import { useCallback, useEffect, useState } from 'react';
import { api, resolveImageUrl } from '../api.js';

export function StoreSection({
  cart,
  setCart,
  defaultAddress = '',
  defaultPhone = '',
  walletBalance = 0,
  onOrderPlaced,
  onToast,
}) {
  const [products, setProducts] = useState([]);
  const [deliveryCharge, setDeliveryCharge] = useState(40);
  const [loading, setLoading] = useState(true);
  const [selectedProduct, setSelectedProduct] = useState(null);

  // Checkout state
  const [deliveryAddress, setDeliveryAddress] = useState(defaultAddress || 'Coimbatore, Tamil Nadu');
  const [contactPhone, setContactPhone] = useState(defaultPhone || '');
  const [paymentMethod, setPaymentMethod] = useState('Cash on Delivery');
  const [isCheckingOut, setIsCheckingOut] = useState(false);

  // Review state
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);

  const loadProducts = useCallback(() => {
    return api.getStoreProducts(false)
      .then((res) => {
        setProducts(res.products || []);
        if (res.deliveryCharge !== undefined) setDeliveryCharge(res.deliveryCharge);
      })
      .catch((error) => {
        if (onToast) onToast(error.message || 'Could not load EcoGas Organic Store.', 'error');
      })
      .finally(() => {
        setLoading(false);
      });
  }, [onToast]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const addToCart = (product) => {
    if (product.stock < 1) {
      if (onToast) onToast(`${product.name} is currently out of stock.`, 'error');
      return;
    }
    setCart((prev) => {
      const existing = prev.find((item) => item.productId === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) {
          if (onToast) onToast(`Maximum available stock (${product.stock} ${product.unit}) reached.`, 'error');
          return prev;
        }
        return prev.map((item) =>
          item.productId === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item,
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          unit: product.unit,
          pricePerUnit: product.pricePerUnit,
          stock: product.stock,
          quantity: 1,
        },
      ];
    });
    if (onToast) onToast(`Added ${product.name} to cart.`, 'success');
  };

  const updateCartQty = (productId, delta) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.productId !== productId) return item;
          const next = item.quantity + delta;
          if (next <= 0) return null;
          if (next > item.stock) {
            if (onToast) onToast(`Only ${item.stock} ${item.unit} available in stock.`, 'error');
            return item;
          }
          return { ...item, quantity: next };
        })
        .filter(Boolean),
    );
  };

  const removeFromCart = (productId) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  };

  const subtotal = cart.reduce((sum, item) => sum + item.pricePerUnit * item.quantity, 0);
  const effectiveDelivery = cart.length > 0 ? deliveryCharge : 0;
  const orderTotal = +(subtotal + effectiveDelivery).toFixed(2);

  const handleCheckout = async (e) => {
    e.preventDefault();
    if (cart.length === 0) return;
    if (!deliveryAddress.trim() || !contactPhone.trim()) {
      if (onToast) onToast('Please provide delivery address and contact phone.', 'error');
      return;
    }

    setIsCheckingOut(true);
    try {
      const res = await api.createFertilizerOrder({
        items: cart.map((c) => ({ productId: c.productId, quantity: c.quantity })),
        deliveryAddress: deliveryAddress.trim(),
        contactPhone: contactPhone.trim(),
        paymentMethod,
        idempotencyKey: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      });
      setCart([]);
      await loadProducts();
      if (onOrderPlaced) onOrderPlaced(res.order);
      if (onToast) onToast(res.message || 'Fertilizer order placed!', 'success');
    } catch (error) {
      if (onToast) onToast(error.message || 'Checkout failed.', 'error');
    } finally {
      setIsCheckingOut(false);
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!selectedProduct || !reviewComment.trim()) return;
    setIsSubmittingReview(true);
    try {
      const res = await api.addProductReview(selectedProduct.id, {
        rating: reviewRating,
        comment: reviewComment.trim(),
      });
      setReviewComment('');
      if (res.product) {
        setSelectedProduct(res.product);
        setProducts((prev) => prev.map((p) => (p.id === res.product.id ? res.product : p)));
      }
      if (onToast) onToast(res.message || 'Review added!', 'success');
    } catch (error) {
      if (onToast) onToast(error.message || 'Could not submit review.', 'error');
    } finally {
      setIsSubmittingReview(false);
    }
  };

  return (
    <div className="page-section">
      <div className="section-header-flex">
        <div>
          <h2>EcoGas Organic Store</h2>
          <p className="card-caption">Bio-digested organic fertilizers and composts produced from verified circular bio-waste.</p>
        </div>
        <span className="points-calc-pill">Cart: {cart.reduce((s, i) => s + i.quantity, 0)} items (₹{orderTotal})</span>
      </div>

      <div className="store-main-layout">
        {/* Product Grid */}
        <div>
          {loading ? (
            <div className="tracker-card"><p className="timeline-empty">Loading EcoGas Organic Store...</p></div>
          ) : products.length === 0 ? (
            <div className="empty-state-box">
              <h3>Store Catalog Empty</h3>
              <p>No active fertilizer products are currently available.</p>
            </div>
          ) : (
            <div className="store-products-grid">
              {products.map((product) => (
                <article key={product.id} className="store-product-card">
                  <div className="store-product-media">
                    {product.imageUrl ? (
                      <img src={resolveImageUrl(product.imageUrl)} alt={product.name} className="store-product-img" />
                    ) : (
                      <div className="store-product-placeholder">
                        <span>🌱</span>
                        <small>{product.unit === 'litre' ? 'Liquid Bio-Nutrients' : 'Organic Solid Manure'}</small>
                      </div>
                    )}
                    <span className={`status-badge-chip ${product.stock > 0 ? 'chip-green' : 'chip-red'}`}>
                      {product.stock > 0 ? `${product.stock} ${product.unit} in stock` : 'Out of Stock'}
                    </span>
                  </div>

                  <div className="store-product-body">
                    <div className="store-title-row">
                      <h3>{product.name}</h3>
                      <strong className="store-price">₹{product.pricePerUnit}/{product.unit}</strong>
                    </div>

                    <p className="store-desc">{product.description}</p>

                    {product.benefits?.length > 0 && (
                      <div className="store-tags-block">
                        <span className="store-sub-lbl">Benefits:</span>
                        <ul>
                          {product.benefits.slice(0, 3).map((b, idx) => (
                            <li key={idx}>✓ {b}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {product.applications?.length > 0 && (
                      <div className="store-chips-row">
                        {product.applications.slice(0, 3).map((app, idx) => (
                          <span key={idx} className="timeline-type-pill">{app}</span>
                        ))}
                      </div>
                    )}

                    <div className="store-rating-row">
                      {product.reviewCount > 0 ? (
                        <span>★ {product.averageRating} ({product.reviewCount} verified review{product.reviewCount > 1 ? 's' : ''})</span>
                      ) : (
                        <span className="text-dim">No reviews yet</span>
                      )}
                      <button
                        type="button"
                        className="text-link"
                        onClick={() => setSelectedProduct(product)}
                      >
                        Reviews & Details
                      </button>
                    </div>

                    <button
                      type="button"
                      className="add-waste-submit-btn"
                      disabled={product.stock < 1}
                      onClick={() => addToCart(product)}
                    >
                      <span>{product.stock > 0 ? 'Add to Cart' : 'Out of Stock'}</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}

          {/* Selected Product Reviews Drawer/Panel */}
          {selectedProduct && (
            <div className="tracker-card mt-20">
              <div className="card-header-flex">
                <div>
                  <h3>{selectedProduct.name} – Customer Reviews</h3>
                  <p className="card-caption">
                    {selectedProduct.reviewCount > 0
                      ? `Average rating: ★ ${selectedProduct.averageRating} (${selectedProduct.reviewCount} verified buyer reviews)`
                      : 'No customer reviews submitted yet.'}
                  </p>
                </div>
                <button
                  type="button"
                  className="tbl-btn reject"
                  onClick={() => setSelectedProduct(null)}
                >
                  Close
                </button>
              </div>

              <div className="reviews-list mb-20">
                {selectedProduct.reviews?.length ? (
                  selectedProduct.reviews.map((rev) => (
                    <div key={rev.id} className="review-item">
                      <div className="review-head">
                        <strong>{rev.userName}</strong>
                        <span className="points-plus">{'★'.repeat(rev.rating)}</span>
                        <span className="notif-time">{new Date(rev.createdAt).toLocaleDateString('en-GB')}</span>
                      </div>
                      <p>{rev.comment}</p>
                    </div>
                  ))
                ) : (
                  <p className="timeline-empty">Be the first verified buyer to review {selectedProduct.name}.</p>
                )}
              </div>

              <form onSubmit={handleReviewSubmit} className="add-waste-form">
                <div className="form-row-2col">
                  <div className="form-group-block">
                    <label htmlFor="rev-rating">Rating</label>
                    <select
                      id="rev-rating"
                      value={reviewRating}
                      onChange={(e) => setReviewRating(Number(e.target.value))}
                      className="custom-form-select"
                    >
                      <option value={5}>5 Stars – Excellent</option>
                      <option value={4}>4 Stars – Good</option>
                      <option value={3}>3 Stars – Average</option>
                      <option value={2}>2 Stars – Fair</option>
                      <option value={1}>1 Star – Poor</option>
                    </select>
                  </div>
                  <div className="form-group-block">
                    <label htmlFor="rev-comment">Your Review (Verified Buyers)</label>
                    <input
                      id="rev-comment"
                      type="text"
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="Share how this fertilizer performed on your crops..."
                      required
                      className="custom-form-input"
                    />
                  </div>
                </div>
                <button type="submit" className="tbl-btn approve" disabled={isSubmittingReview}>
                  {isSubmittingReview ? 'Submitting...' : 'Submit Review'}
                </button>
              </form>
            </div>
          )}
        </div>

        {/* Shopping Cart & Checkout Sidebar */}
        <aside className="tracker-card store-cart-card">
          <div className="card-header-flex">
            <div>
              <h3>Shopping Cart</h3>
              <p className="card-caption">Review items and checkout</p>
            </div>
            <span className="count-tag">{cart.length} Products</span>
          </div>

          {cart.length === 0 ? (
            <p className="timeline-empty">Your cart is empty. Add organic fertilizers from the store.</p>
          ) : (
            <>
              <div className="cart-items-list">
                {cart.map((item) => (
                  <div key={item.productId} className="cart-item-row">
                    <div className="cart-item-info">
                      <strong>{item.name}</strong>
                      <span>₹{item.pricePerUnit}/{item.unit}</span>
                    </div>
                    <div className="cart-qty-controls">
                      <button type="button" className="qty-btn-sm" onClick={() => updateCartQty(item.productId, -1)}>-</button>
                      <span>{item.quantity}</span>
                      <button type="button" className="qty-btn-sm" onClick={() => updateCartQty(item.productId, 1)}>+</button>
                      <button type="button" className="tbl-btn reject" onClick={() => removeFromCart(item.productId)}>×</button>
                    </div>
                    <div className="cart-line-total">₹{(item.pricePerUnit * item.quantity).toFixed(2)}</div>
                  </div>
                ))}
              </div>

              <div className="price-breakdown-box">
                <div className="price-line">
                  <span>Cart Subtotal</span>
                  <strong>₹{subtotal.toFixed(2)}</strong>
                </div>
                <div className="price-line">
                  <span>Delivery Charges</span>
                  <strong>₹{effectiveDelivery.toFixed(2)}</strong>
                </div>
                <div className="price-total-line">
                  <span>Order Total</span>
                  <span className="total-price">₹{orderTotal.toFixed(2)}</span>
                </div>
              </div>

              <form onSubmit={handleCheckout} className="add-waste-form mt-12">
                <div className="form-group-block">
                  <label htmlFor="store-addr">Delivery Address</label>
                  <input
                    id="store-addr"
                    type="text"
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    required
                    className="custom-form-input"
                  />
                </div>
                <div className="form-group-block">
                  <label htmlFor="store-phone">Contact Phone</label>
                  <input
                    id="store-phone"
                    type="tel"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    required
                    className="custom-form-input"
                  />
                </div>
                <div className="form-group-block">
                  <label htmlFor="store-pay">Payment Method</label>
                  <select
                    id="store-pay"
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="custom-form-select"
                  >
                    <option value="Cash on Delivery">Cash on Delivery</option>
                    <option value="UPI on Delivery">UPI on Delivery</option>
                    <option value="EcoGas Wallet">
                      EcoGas Wallet (Bal: ₹{walletBalance.toFixed(2)})
                    </option>
                  </select>
                </div>
                <button type="submit" className="purchase-submit-btn" disabled={isCheckingOut}>
                  <span>{isCheckingOut ? 'Confirming Order...' : `Checkout (₹${orderTotal.toFixed(2)})`}</span>
                </button>
              </form>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}

export default StoreSection;
