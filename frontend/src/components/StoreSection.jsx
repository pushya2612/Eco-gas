import { useCallback, useEffect, useState } from 'react';
import { api, resolveImageUrl } from '../api.js';

export function StoreSection({
  storeMode = 'fertilizer', // 'biogas' | 'fertilizer'
  cart,
  setCart,
  defaultAddress = '',
  defaultPhone = '',
  onOrderPlaced,
  onToast,
}) {
  const isBiogas = storeMode === 'biogas';
  const [products, setProducts] = useState([]);
  const [deliveryCharge, setDeliveryCharge] = useState(isBiogas ? 0 : 40);
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [selectedProduct, setSelectedProduct] = useState(null);

  const [deliveryAddress, setDeliveryAddress] = useState(defaultAddress || 'Coimbatore, Tamil Nadu');
  const [contactPhone, setContactPhone] = useState(defaultPhone || '');
  const [paymentMethod, setPaymentMethod] = useState('Cash on Delivery');
  const [isCheckingOut, setIsCheckingOut] = useState(false);

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);

  const loadProducts = useCallback(() => {
    return api.getStoreProducts({ type: storeMode, all: false })
      .then((res) => {
        setProducts(res.products || []);
        setDeliveryCharge(isBiogas ? 0 : (res.deliveryCharge ?? 40));
      })
      .catch((error) => {
        if (onToast) onToast(error.message || 'Could not load store products.', 'error');
      })
      .finally(() => {
        setLoading(false);
      });
  }, [isBiogas, onToast, storeMode]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const categories = ['All', ...Array.from(new Set(products.map((p) => p.category).filter(Boolean)))];
  const visibleProducts =
    categoryFilter === 'All' ? products : products.filter((p) => p.category === categoryFilter);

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
          item.productId === product.id ? { ...item, quantity: item.quantity + 1 } : item,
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
      const res = await api.createOrder({
        items: cart.map((c) => ({ productId: c.productId, quantity: c.quantity })),
        deliveryAddress: deliveryAddress.trim(),
        contactPhone: contactPhone.trim(),
        paymentMethod,
        idempotencyKey: `${storeMode}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      });
      setCart([]);
      await loadProducts();
      if (onOrderPlaced) onOrderPlaced(res.order);
      if (onToast) onToast(res.message || 'Order placed successfully!', 'success');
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
          <h2>{isBiogas ? 'EcoGas Biogas Store' : 'EcoGas Organic Fertilizer Store'}</h2>
          <p className="card-caption">
            {isBiogas
              ? 'Order 96% pure clean bio-CNG cylinders & smart-meter top-ups with zero-emission delivery.'
              : 'Shop nutrient-rich organic composts, vermicompost, and bio-slurry produced from verified bio-waste.'}
          </p>
        </div>
        <div className="action-buttons-row">
          {categories.length > 2 && (
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="custom-form-select compact-select"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          )}
          <span className="points-calc-pill">
            Cart: {cart.reduce((s, i) => s + i.quantity, 0)} items (₹{orderTotal})
          </span>
        </div>
      </div>

      <div className="store-main-layout">
        <div>
          {loading ? (
            <div className="tracker-card"><p className="timeline-empty">Loading store catalog...</p></div>
          ) : visibleProducts.length === 0 ? (
            <div className="empty-state-box">
              <h3>No Products Found</h3>
              <p>No active products are currently available in this category.</p>
            </div>
          ) : (
            <div className="store-products-grid">
              {visibleProducts.map((product) => (
                <article key={product.id} className="store-product-card">
                  <div className="store-product-media">
                    {product.imageUrl ? (
                      <img src={resolveImageUrl(product.imageUrl)} alt={product.name} className="store-product-img" />
                    ) : (
                      <div className="store-product-placeholder">
                        <span>{isBiogas ? '🔥' : '🌱'}</span>
                        <small>{product.category}</small>
                      </div>
                    )}
                    <span className={`status-badge-chip ${product.stock > 0 ? 'chip-green' : 'chip-red'}`}>
                      {product.stock > 0 ? `${product.stock} ${product.unit} available` : 'Out of Stock'}
                    </span>
                  </div>

                  <div className="store-product-body">
                    <div className="store-title-row">
                      <div>
                        <span className="timeline-type-pill">{product.category}</span>
                        <h3>{product.name}</h3>
                      </div>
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

                    <div className="store-rating-row">
                      {product.reviewCount > 0 ? (
                        <span>★ {product.averageRating} ({product.reviewCount} verified review{product.reviewCount > 1 ? 's' : ''})</span>
                      ) : (
                        <span className="text-dim">No reviews yet</span>
                      )}
                      <button type="button" className="text-link" onClick={() => setSelectedProduct(product)}>
                        Reviews &amp; Details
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

          {selectedProduct && (
            <div className="tracker-card mt-20">
              <div className="card-header-flex">
                <div>
                  <h3>{selectedProduct.name} – Verified Reviews</h3>
                  <p className="card-caption">
                    {selectedProduct.reviewCount > 0
                      ? `Average rating: ★ ${selectedProduct.averageRating} (${selectedProduct.reviewCount} verified buyer reviews)`
                      : 'No customer reviews submitted yet.'}
                  </p>
                </div>
                <button type="button" className="tbl-btn reject" onClick={() => setSelectedProduct(null)}>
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
                      placeholder="Share your experience..."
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

        {/* Shopping Cart & Checkout */}
        <aside className="tracker-card store-cart-card">
          <div className="card-header-flex">
            <div>
              <h3>{isBiogas ? 'Biogas Cart' : 'Fertilizer Cart'}</h3>
              <p className="card-caption">Review items and checkout</p>
            </div>
            <span className="count-tag">{cart.length} Products</span>
          </div>

          {cart.length === 0 ? (
            <p className="timeline-empty">Your cart is empty. Add products to place an order.</p>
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
                  <strong>{effectiveDelivery === 0 ? 'FREE' : `₹${effectiveDelivery.toFixed(2)}`}</strong>
                </div>
                <div className="price-total-line">
                  <span>Order Total</span>
                  <span className="total-price">₹{orderTotal.toFixed(2)}</span>
                </div>
              </div>

              <form onSubmit={handleCheckout} className="add-waste-form mt-12">
                <div className="form-group-block">
                  <label htmlFor={`addr-${storeMode}`}>Delivery Address</label>
                  <input
                    id={`addr-${storeMode}`}
                    type="text"
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    required
                    className="custom-form-input"
                  />
                </div>
                <div className="form-group-block">
                  <label htmlFor={`phone-${storeMode}`}>Contact Phone</label>
                  <input
                    id={`phone-${storeMode}`}
                    type="tel"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    required
                    className="custom-form-input"
                  />
                </div>
                <div className="form-group-block">
                  <label htmlFor={`pay-${storeMode}`}>Payment Method</label>
                  <select
                    id={`pay-${storeMode}`}
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="custom-form-select"
                  >
                    <option value="Cash on Delivery">Cash on Delivery</option>
                    <option value="UPI on Delivery">UPI on Delivery</option>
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
