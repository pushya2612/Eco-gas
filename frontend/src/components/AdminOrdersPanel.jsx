import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { ORDER_TIMELINE_STEPS } from '../data/mockData.js';
import OrderCard from './OrderCard.jsx';

const ORDER_STATUS_OPTIONS = [...ORDER_TIMELINE_STEPS, 'Cancelled'];

export function AdminOrdersPanel({
  view = 'all', // 'all' | 'track' | 'biogas' | 'fertilizer'
  onDashboardRefresh,
  onToast,
}) {
  const [orders, setOrders] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(view !== 'track');

  // Filters, sorting, pagination
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);

  // Track Order page state
  const [trackOrderId, setTrackOrderId] = useState('');
  const [trackedOrder, setTrackedOrder] = useState(null);
  const [trackStatus, setTrackStatus] = useState('Order Placed');
  const [trackPaymentStatus, setTrackPaymentStatus] = useState('Pending');
  const [trackNotes, setTrackNotes] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);

  const effectiveCategory =
    view === 'biogas' ? 'Biogas' : view === 'fertilizer' ? 'Fertilizer' : categoryFilter;

  const loadOrders = useCallback(() => {
    if (view === 'track') {
      return Promise.resolve();
    }
    return api.adminGetOrders({
      category: effectiveCategory,
      status: statusFilter,
      search,
      sortBy,
      page,
      limit: 12,
    })
      .then((res) => {
        setOrders(res.orders || []);
        setTotalCount(res.totalCount || 0);
        setTotalPages(res.totalPages || 1);
      })
      .catch((error) => {
        if (onToast) onToast(error.message || 'Could not load orders.', 'error');
      })
      .finally(() => {
        setLoading(false);
      });
  }, [effectiveCategory, onToast, page, search, sortBy, statusFilter, view]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleStatusChange = async (orderId, deliveryStatus, paymentStatus) => {
    setIsUpdating(true);
    try {
      const res = await api.adminUpdateOrderStatus(orderId, {
        ...(deliveryStatus ? { deliveryStatus } : {}),
        ...(paymentStatus ? { paymentStatus } : {}),
      });
      if (onToast) onToast(res.message || 'Order updated.', 'success');
      await loadOrders();
      if (onDashboardRefresh) await onDashboardRefresh();
    } catch (error) {
      if (onToast) onToast(error.message || 'Could not update order.', 'error');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleTrackSearch = async (e) => {
    e.preventDefault();
    if (!trackOrderId.trim()) return;
    setIsUpdating(true);
    try {
      const res = await api.adminTrackOrder(trackOrderId.trim());
      if (res.order) {
        setTrackedOrder(res.order);
        setTrackStatus(res.order.deliveryStatus);
        setTrackPaymentStatus(res.order.paymentStatus);
        setTrackNotes(res.order.adminNotes || '');
      }
    } catch (error) {
      setTrackedOrder(null);
      if (onToast) onToast(error.message || 'Order not found.', 'error');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleUpdateTrackedOrder = async (e) => {
    e.preventDefault();
    if (!trackedOrder) return;
    setIsUpdating(true);
    try {
      const res = await api.adminUpdateOrderStatus(trackedOrder.id, {
        deliveryStatus: trackStatus,
        paymentStatus: trackPaymentStatus,
        adminNotes: trackNotes,
      });
      if (res.order) setTrackedOrder(res.order);
      if (onToast) onToast(res.message || 'Order tracking updated.', 'success');
      if (onDashboardRefresh) await onDashboardRefresh();
    } catch (error) {
      if (onToast) onToast(error.message || 'Update failed.', 'error');
    } finally {
      setIsUpdating(false);
    }
  };

  const getStatusClass = (st) => {
    if (st === 'Delivered' || st === 'Order Confirmed' || st === 'Paid') return 'chip-green';
    if (st === 'Cancelled' || st === 'Refunded') return 'chip-red';
    if (st === 'Dispatched' || st === 'Out for Delivery' || st === 'Processing') return 'chip-blue';
    return 'chip-amber';
  };

  // VIEW: Track Orders
  if (view === 'track') {
    return (
      <div className="page-section">
        <div className="section-header">
          <div>
            <h2>Track Orders</h2>
            <p>Search any customer order by Order ID, inspect items and payment details, and update delivery progress.</p>
          </div>
        </div>

        <div className="tracker-card mb-20">
          <form onSubmit={handleTrackSearch} className="support-reply-form">
            <input
              type="text"
              value={trackOrderId}
              onChange={(e) => setTrackOrderId(e.target.value)}
              placeholder="Search by Order ID (e.g. ORD-123456)"
              required
              className="custom-form-input"
            />
            <button type="submit" className="tbl-btn approve" disabled={isUpdating}>
              {isUpdating ? 'Searching...' : 'Search Order'}
            </button>
          </form>
        </div>

        {trackedOrder ? (
          <>
            <div className="mb-20">
              <OrderCard order={trackedOrder} />
            </div>

            <div className="dashboard-columns-grid">
              <div className="tracker-card">
                <h3>Customer &amp; Delivery Details</h3>
                <div className="price-breakdown-box mt-12">
                  <div className="price-line"><span>Customer Name</span><strong>{trackedOrder.customerName}</strong></div>
                  <div className="price-line"><span>Username</span><strong>@{trackedOrder.customerUsername}</strong></div>
                  <div className="price-line"><span>Contact Phone</span><strong>{trackedOrder.contactPhone}</strong></div>
                  <div className="price-line"><span>Delivery Address</span><strong>{trackedOrder.deliveryAddress}</strong></div>
                  <div className="price-line"><span>Payment Method</span><strong>{trackedOrder.paymentMethod}</strong></div>
                  <div className="price-line"><span>Payment Status</span><strong>{trackedOrder.paymentStatus}</strong></div>
                  <div className="price-total-line"><span>Order Total</span><span className="total-price">₹{trackedOrder.totalAmount}</span></div>
                </div>

                <h4 className="mt-20">Ordered Products</h4>
                <div className="table-responsive mt-12">
                  <table className="custom-table">
                    <thead>
                      <tr>
                        <th>Product</th>
                        <th>Category</th>
                        <th className="text-right">Qty</th>
                        <th className="text-right">Line Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {trackedOrder.items.map((it, idx) => (
                        <tr key={idx}>
                          <td><strong>{it.name}</strong></td>
                          <td>{it.productCategory}</td>
                          <td className="text-right">{it.quantity} {it.unit}</td>
                          <td className="text-right"><strong>₹{it.lineTotal}</strong></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="tracker-card">
                <h3>Update Order Progress</h3>
                <form onSubmit={handleUpdateTrackedOrder} className="add-waste-form mt-12">
                  <div className="form-group-block">
                    <label htmlFor="trk-deliv">Delivery Status</label>
                    <select
                      id="trk-deliv"
                      value={trackStatus}
                      onChange={(e) => setTrackStatus(e.target.value)}
                      className="custom-form-select"
                    >
                      {ORDER_STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group-block">
                    <label htmlFor="trk-pay">Payment Status</label>
                    <select
                      id="trk-pay"
                      value={trackPaymentStatus}
                      onChange={(e) => setTrackPaymentStatus(e.target.value)}
                      className="custom-form-select"
                    >
                      <option value="Pending">Pending</option>
                      <option value="Paid">Paid</option>
                      <option value="Refunded">Refunded</option>
                    </select>
                  </div>
                  <div className="form-group-block">
                    <label htmlFor="trk-notes">Delivery / Admin Notes</label>
                    <input
                      id="trk-notes"
                      type="text"
                      value={trackNotes}
                      onChange={(e) => setTrackNotes(e.target.value)}
                      placeholder="Courier info or dispatch note..."
                      className="custom-form-input"
                    />
                  </div>
                  <button type="submit" className="add-waste-submit-btn" disabled={isUpdating}>
                    <span>{isUpdating ? 'Updating...' : 'Save Order Status'}</span>
                  </button>
                </form>
              </div>
            </div>
          </>
        ) : (
          <div className="empty-state-box">
            <h3>Enter an Order ID Above</h3>
            <p>Search for an Order ID (such as ORD-102938) to inspect its 6-step timeline and update status.</p>
          </div>
        )}
      </div>
    );
  }

  // VIEWS: All Orders, Biogas Purchases, Fertilizer Purchases
  return (
    <div className="page-section">
      <div className="section-header-flex">
        <div>
          <h2>
            {view === 'all' && 'All Customer Orders'}
            {view === 'biogas' && 'Biogas Purchases'}
            {view === 'fertilizer' && 'Fertilizer Purchases'}
          </h2>
          <p className="card-caption">
            {view === 'all' && 'Unified order ledger across both Biogas Store and Fertilizer Store.'}
            {view === 'biogas' && 'Clean bio-CNG cylinder and smart-meter orders from the unified order database.'}
            {view === 'fertilizer' && 'Organic fertilizer & compost orders from the unified order database.'}
          </p>
        </div>
        <span className="count-tag">{totalCount} Orders</span>
      </div>

      {/* Search, Filter, Sort */}
      <div className="tracker-card mb-20">
        <div className="filters-row">
          <div className="form-group-block">
            <label htmlFor="ord-search">Search Orders</label>
            <input
              id="ord-search"
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Order ID, customer, product..."
              className="custom-form-input"
            />
          </div>
          {view === 'all' && (
            <div className="form-group-block">
              <label htmlFor="ord-cat">Category</label>
              <select
                id="ord-cat"
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setPage(1);
                }}
                className="custom-form-select"
              >
                <option value="All">All Categories</option>
                <option value="Biogas">Biogas</option>
                <option value="Fertilizer">Fertilizer</option>
              </select>
            </div>
          )}
          <div className="form-group-block">
            <label htmlFor="ord-stat">Delivery Status</label>
            <select
              id="ord-stat"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="custom-form-select"
            >
              <option value="All">All Statuses</option>
              {ORDER_STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
          </div>
          <div className="form-group-block">
            <label htmlFor="ord-sort">Sort By</label>
            <select
              id="ord-sort"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setPage(1);
              }}
              className="custom-form-select"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="amount_desc">Highest Amount</option>
              <option value="amount_asc">Lowest Amount</option>
            </select>
          </div>
        </div>
      </div>

      {/* Orders Table */}
      <div className="tracker-card">
        {loading ? (
          <p className="timeline-empty">Loading orders...</p>
        ) : orders.length === 0 ? (
          <p className="timeline-empty">No matching orders found.</p>
        ) : (
          <div className="table-responsive">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Order ID &amp; Date</th>
                  <th>Customer</th>
                  <th>Products &amp; Category</th>
                  <th className="text-right">Qty</th>
                  <th className="text-right">Amount</th>
                  <th>Payment Status</th>
                  <th>Delivery Status</th>
                  <th>Update Status</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <span className="order-id-badge">{o.orderId}</span>
                      <div className="text-dim small-text">{new Date(o.createdAt).toLocaleDateString('en-GB')}</div>
                    </td>
                    <td>
                      <strong>{o.customerName}</strong>
                      <div className="text-dim small-text">{o.contactPhone}</div>
                      <div className="text-dim small-text">{o.deliveryAddress}</div>
                    </td>
                    <td>
                      <span className="timeline-type-pill">{o.orderCategory}</span>
                      {o.items.map((it, idx) => (
                        <div key={idx} className="small-text">
                          <strong>{it.name}</strong> ({it.productCategory}) × {it.quantity} {it.unit}
                        </div>
                      ))}
                    </td>
                    <td className="text-right">{o.totalQuantity}</td>
                    <td className="text-right"><strong>₹{o.totalAmount}</strong></td>
                    <td>
                      <select
                        value={o.paymentStatus}
                        disabled={isUpdating}
                        onChange={(e) => handleStatusChange(o.id, null, e.target.value)}
                        className="status-select"
                      >
                        <option value="Pending">Pending</option>
                        <option value="Paid">Paid</option>
                        <option value="Refunded">Refunded</option>
                      </select>
                    </td>
                    <td>
                      <span className={`status-badge-chip ${getStatusClass(o.deliveryStatus)}`}>
                        {o.deliveryStatus}
                      </span>
                    </td>
                    <td>
                      <select
                        value={o.deliveryStatus}
                        disabled={isUpdating}
                        onChange={(e) => handleStatusChange(o.id, e.target.value, null)}
                        className="status-select sel-green"
                      >
                        {ORDER_STATUS_OPTIONS.map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="pagination-row mt-20">
            <button
              type="button"
              className="tbl-btn collect"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </button>
            <span className="small-text">Page {page} of {totalPages}</span>
            <button
              type="button"
              className="tbl-btn collect"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default AdminOrdersPanel;
