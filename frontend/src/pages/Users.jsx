import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import Sidebar from '../components/Sidebar.jsx';
import Topbar from '../components/Topbar.jsx';
import StatCard from '../components/StatCard.jsx';
import Tracker from '../components/Tracker.jsx';
import RewardCard from '../components/RewardCard.jsx';
import OrderCard from '../components/OrderCard.jsx';
import Notification from '../components/Notification.jsx';
import WalletSection from '../components/WalletSection.jsx';
import StoreSection from '../components/StoreSection.jsx';
import SupportSection from '../components/SupportSection.jsx';
import NotificationsPanel from '../components/NotificationsPanel.jsx';
import CollectionScheduleSection from '../components/CollectionScheduleSection.jsx';
import PurchasePage from './Purchase.jsx';
import {
  DEFAULT_WASTE_RATES,
  WASTE_CATEGORIES,
  initialUserData,
} from '../data/mockData.js';

const getTodayLocalStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export default function Users({ authUser, onLogout }) {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const [user, setUser] = useState(() => ({
    ...initialUserData,
    ...(authUser || {}),
  }));
  const [rewardRate, setRewardRate] = useState(150);
  const [pointsPerRupee, setPointsPerRupee] = useState(100);
  const [pricePerKg, setPricePerKg] = useState(80);
  const [wasteRates, setWasteRates] = useState(DEFAULT_WASTE_RATES);
  const [monthlyData, setMonthlyData] = useState([]);
  const [timeline, setTimeline] = useState([]);
  const [collections, setCollections] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [orders, setOrders] = useState([]);
  const [fertilizerOrders, setFertilizerOrders] = useState([]);
  const [cart, setCart] = useState([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [unreadSupport, setUnreadSupport] = useState(0);

  // Biowaste submission + schedule state
  const [wasteType, setWasteType] = useState(WASTE_CATEGORIES[0]);
  const [quantityKg, setQuantityKg] = useState('5');
  const [location, setLocation] = useState(authUser?.location || 'Coimbatore, Tamil Nadu');
  const [collectionDate, setCollectionDate] = useState(getTodayLocalStr);
  const [timeSlot, setTimeSlot] = useState('');
  const [wasteDescription, setWasteDescription] = useState('');
  const [wasteImageFile, setWasteImageFile] = useState(null);
  const [availability, setAvailability] = useState({ dateAvailable: true, reason: '', slots: [] });
  const [isSubmittingWaste, setIsSubmittingWaste] = useState(false);
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [cancellingOrderId, setCancellingOrderId] = useState('');

  // Profile edit form
  const [profFirstName, setProfFirstName] = useState(authUser?.firstName || authUser?.name || '');
  const [profOrg, setProfOrg] = useState(authUser?.organization || 'EcoGas Household');
  const [profLocation, setProfLocation] = useState(authUser?.location || 'Coimbatore, Tamil Nadu');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 4500);
  }, []);

  const handleWalletUpdated = useCallback((walletSummary) => {
    setUser((prev) => ({
      ...prev,
      walletBalance: walletSummary.availableBalance,
      totalEarnedAmount: walletSummary.totalEarnedAmount,
      totalPaidAmount: walletSummary.totalPaidAmount,
      pendingWithdrawalAmount: walletSummary.pendingWithdrawalAmount,
    }));
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const loadDashboardAndCollections = useCallback(() => {
    return Promise.all([
      api.getUserDashboard(),
      api.getMyCollections(),
      api.getMyFertilizerOrders(),
    ])
      .then(([dashboard, colRes, fertOrdersRes]) => {
        if (dashboard?.user) {
          setUser(dashboard.user);
          setProfFirstName(dashboard.user.firstName || dashboard.user.name || '');
          setProfOrg(dashboard.user.organization || 'EcoGas Household');
          setProfLocation(dashboard.user.location || 'Coimbatore, Tamil Nadu');
        }
        if (dashboard?.settings) {
          if (dashboard.settings.rewardRate) setRewardRate(dashboard.settings.rewardRate);
          if (dashboard.settings.pointsPerRupee) setPointsPerRupee(dashboard.settings.pointsPerRupee);
          if (dashboard.settings.pricePerKg) setPricePerKg(dashboard.settings.pricePerKg);
          if (dashboard.settings.wasteRates) setWasteRates(dashboard.settings.wasteRates);
        }
        if (Array.isArray(dashboard?.monthlyData)) setMonthlyData(dashboard.monthlyData);
        if (Array.isArray(dashboard?.timeline)) setTimeline(dashboard.timeline);
        if (Array.isArray(dashboard?.transactions)) setTransactions(dashboard.transactions);
        if (Array.isArray(dashboard?.orders)) setOrders(dashboard.orders);
        if (dashboard?.unreadNotifications !== undefined) setUnreadNotifications(dashboard.unreadNotifications);
        if (dashboard?.unreadSupport !== undefined) setUnreadSupport(dashboard.unreadSupport);
        if (Array.isArray(colRes?.collections)) setCollections(colRes.collections);
        if (Array.isArray(fertOrdersRes?.orders)) setFertilizerOrders(fertOrdersRes.orders);
      })
      .catch((error) => {
        if (error.status === 401 && onLogout) {
          onLogout();
          return;
        }
        showToast(error.message || 'Unable to load dashboard data from server.', 'error');
      });
  }, [onLogout, showToast]);

  useEffect(() => {
    loadDashboardAndCollections();
  }, [loadDashboardAndCollections]);

  const loadAvailabilityForDate = useCallback((dateStr) => {
    if (!dateStr) return Promise.resolve();
    return api.getCollectionAvailability(dateStr)
      .then((res) => {
        setAvailability({
          dateAvailable: res.dateAvailable,
          reason: res.reason || '',
          slots: res.slots || [],
        });
        const firstAvailable = (res.slots || []).find((s) => s.available);
        setTimeSlot((prev) =>
          prev && (res.slots || []).some((s) => s.slot === prev && s.available)
            ? prev
            : firstAvailable?.slot || '',
        );
      })
      .catch(() => {
        setAvailability({ dateAvailable: false, reason: 'Could not verify slot availability.', slots: [] });
      });
  }, []);

  useEffect(() => {
    loadAvailabilityForDate(collectionDate);
  }, [collectionDate, loadAvailabilityForDate]);

  const handleAddWaste = async (e) => {
    e.preventDefault();
    const qty = parseFloat(quantityKg);
    if (!qty || qty <= 0) {
      showToast('Please enter a valid estimated quantity in kilograms.', 'error');
      return;
    }
    if (!timeSlot) {
      showToast('Please choose an available collection date and time slot.', 'error');
      return;
    }

    setIsSubmittingWaste(true);
    try {
      const fd = new FormData();
      fd.append('wasteType', wasteType);
      fd.append('quantity', String(qty));
      fd.append('location', location.trim());
      fd.append('collectionDate', collectionDate);
      fd.append('timeSlot', timeSlot);
      fd.append('description', wasteDescription.trim());
      fd.append('idempotencyKey', `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
      if (wasteImageFile) fd.append('image', wasteImageFile);

      const result = await api.submitBiowaste(fd);
      showToast(
        result.message || 'Biowaste submission saved! Rewards will be credited after Admin weight verification.',
        'success',
      );
      setWasteDescription('');
      setWasteImageFile(null);
      await loadDashboardAndCollections();
      await loadAvailabilityForDate(collectionDate);
    } catch (error) {
      showToast(`Submission failed: ${error.message}`, 'error');
    } finally {
      setIsSubmittingWaste(false);
    }
  };

  const handlePurchaseSuccess = async (orderData) => {
    setIsSubmittingOrder(true);
    try {
      const result = await api.addOrder(orderData);
      if (result?.order) {
        setOrders((prev) => [result.order, ...prev]);
        setUser((prev) => ({
          ...prev,
          purchases: result.totalPurchases ?? prev.purchases + 1,
        }));
        showToast(
          `Order #${result.order.id} placed successfully! ${result.order.quantity} kg clean bio-CNG cylinder booked.`,
          'success',
        );
      }
    } catch (error) {
      showToast(`Order failed: ${error.message}`, 'error');
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  const handleRedeemPoints = async () => {
    if (user.points < 500) {
      showToast('Minimum 500 points required to redeem rewards.', 'error');
      return;
    }
    try {
      const result = await api.redeemPoints(500);
      setUser((prev) => ({
        ...prev,
        points: result.newPointsBalance,
      }));
      if (result.transaction) {
        setTransactions((prev) => [result.transaction, ...prev]);
      }
      showToast('500 Points redeemed! ₹500 discount voucher applied to your next refill.', 'success');
    } catch (error) {
      showToast(error.message || 'Could not redeem points.', 'error');
    }
  };

  const handleCancelFertilizerOrder = async (orderId) => {
    setCancellingOrderId(orderId);
    try {
      const res = await api.cancelFertilizerOrder(orderId);
      showToast(res.message || 'Fertilizer order cancelled.', 'success');
      await loadDashboardAndCollections();
    } catch (error) {
      showToast(error.message || 'Could not cancel order.', 'error');
    } finally {
      setCancellingOrderId('');
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setIsSavingProfile(true);
    try {
      const res = await api.updateProfile({
        firstName: profFirstName.trim(),
        organization: profOrg.trim(),
        location: profLocation.trim(),
      });
      if (res.user) setUser(res.user);
      showToast('Profile settings updated.', 'success');
    } catch (error) {
      showToast(error.message || 'Failed to update profile.', 'error');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const displayName = user.firstName || user.name || 'Member';
  const todayStr = getTodayLocalStr();
  const currentRatePerKg = wasteRates[wasteType] ?? 1;
  const estCashReward = +(Math.max(0, parseFloat(quantityKg) || 0) * currentRatePerKg).toFixed(2);

  const renderBiowasteForm = (prefix) => (
    <form onSubmit={handleAddWaste} className="add-waste-form">
      <div className="form-group-block">
        <label htmlFor={`${prefix}-waste-type`}>Waste Category</label>
        <select
          id={`${prefix}-waste-type`}
          value={wasteType}
          onChange={(e) => setWasteType(e.target.value)}
          className="custom-form-select"
        >
          {WASTE_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat} (₹{wasteRates[cat] ?? 1}/kg)
            </option>
          ))}
        </select>
      </div>

      <div className="form-row-2col">
        <div className="form-group-block">
          <div className="label-with-calc">
            <label htmlFor={`${prefix}-waste-qty`}>Estimated Quantity (kg)</label>
            <span className="live-points-preview">Est. ₹{estCashReward}</span>
          </div>
          <div className="input-with-suffix">
            <input
              id={`${prefix}-waste-qty`}
              type="number"
              min="0.1"
              step="0.1"
              placeholder="e.g. 5"
              value={quantityKg}
              onChange={(e) => setQuantityKg(e.target.value)}
              required
              className="custom-form-input"
            />
            <span className="input-suffix">kg</span>
          </div>
        </div>

        <div className="form-group-block">
          <label htmlFor={`${prefix}-sub-date`}>Submission Date</label>
          <input
            id={`${prefix}-sub-date`}
            type="date"
            value={todayStr}
            readOnly
            className="custom-form-input"
          />
        </div>
      </div>

      <div className="form-group-block">
        <label htmlFor={`${prefix}-waste-loc`}>Collection Location / Address</label>
        <input
          id={`${prefix}-waste-loc`}
          type="text"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="Full pickup address"
          required
          className="custom-form-input"
        />
      </div>

      <div className="form-row-2col">
        <div className="form-group-block">
          <label htmlFor={`${prefix}-col-date`}>Preferred Collection Date</label>
          <input
            id={`${prefix}-col-date`}
            type="date"
            min={todayStr}
            value={collectionDate}
            onChange={(e) => setCollectionDate(e.target.value)}
            required
            className="custom-form-input"
          />
          {!availability.dateAvailable && availability.reason && (
            <span className="field-hint text-error">{availability.reason}</span>
          )}
        </div>

        <div className="form-group-block">
          <label htmlFor={`${prefix}-col-slot`}>Preferred Time Slot</label>
          <select
            id={`${prefix}-col-slot`}
            value={timeSlot}
            onChange={(e) => setTimeSlot(e.target.value)}
            required
            className="custom-form-select"
          >
            {availability.slots.length === 0 && <option value="">No slots available</option>}
            {availability.slots.map((s) => (
              <option key={s.slot} value={s.slot} disabled={!s.available}>
                {s.slot} ({s.available ? `${s.remaining} slots left` : 'Full / Unavailable'})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="form-row-2col">
        <div className="form-group-block">
          <label htmlFor={`${prefix}-waste-img`}>Optional Waste Image (Max 5 MB)</label>
          <input
            id={`${prefix}-waste-img`}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={(e) => setWasteImageFile(e.target.files?.[0] || null)}
            className="custom-form-input file-input"
          />
        </div>
        <div className="form-group-block">
          <label htmlFor={`${prefix}-waste-desc`}>Collection Instructions (Optional)</label>
          <input
            id={`${prefix}-waste-desc`}
            type="text"
            value={wasteDescription}
            onChange={(e) => setWasteDescription(e.target.value)}
            placeholder="Gate code, bag count, landmark..."
            className="custom-form-input"
          />
        </div>
      </div>

      <button
        type="submit"
        className="add-waste-submit-btn"
        disabled={isSubmittingWaste || !availability.dateAvailable || !timeSlot}
      >
        <span>{isSubmittingWaste ? 'Scheduling & Submitting...' : 'Submit Biowaste & Schedule Pickup'}</span>
      </button>
    </form>
  );

  return (
    <div className="app-layout">
      {toast && <Notification message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      <Sidebar
        role="user"
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
        badges={{
          notifications: unreadNotifications,
          support: unreadSupport,
          cart: cart.reduce((s, i) => s + i.quantity, 0),
        }}
      />

      <div className="app-main-content">
        <Topbar
          role="user"
          userName={displayName}
          unreadNotifications={unreadNotifications}
          onOpenNotifications={() => setActiveTab('notifications')}
          onToggleMobile={() => setMobileOpen(!mobileOpen)}
          onLogout={onLogout}
        />

        <main className="page-body">
          {/* 1. Dashboard Overview */}
          {activeTab === 'dashboard' && (
            <div className="dashboard-content-flow">
              <section className="welcome-banner">
                <div className="welcome-text-wrap">
                  <h2>Welcome back, {displayName}! 🌱</h2>
                  <p>
                    Contributing from <strong>{user.organization}</strong> • Verified Biowaste & Circular Energy Portal
                  </p>
                </div>
                <div className="banner-quick-badge">
                  <span className="badge-pill">Wallet: ₹{(user.walletBalance || 0).toLocaleString()}</span>
                  <span className="badge-stat">Verified Waste: {user.verifiedWasteKg || 0} kg</span>
                </div>
              </section>

              <section className="stats-cards-grid">
                <StatCard
                  title="Verified Waste"
                  value={`${user.verifiedWasteKg || 0} kg`}
                  subtitle="Admin-verified bio-mass"
                  color="emerald"
                />
                <StatCard
                  title="Est. Biogas Yield"
                  value={`${user.biogasGenerated || 0} kg`}
                  subtitle="Estimated methane output"
                  color="cyan"
                />
                <StatCard
                  title="EcoGas Cash Wallet"
                  value={`₹${(user.walletBalance || 0).toLocaleString()}`}
                  subtitle={`Earned: ₹${(user.totalEarnedAmount || 0).toLocaleString()} • Points: ${(user.points || 0).toLocaleString()}`}
                  color="amber"
                />
                <StatCard
                  title="Total Orders"
                  value={(user.purchases || 0) + fertilizerOrders.length}
                  subtitle={`${fertilizerOrders.length} fertilizer • ${orders.length} biogas`}
                  color="blue"
                />
              </section>

              <div className="dashboard-columns-grid">
                <div className="tracker-card add-waste-card">
                  <div className="card-header-flex">
                    <div>
                      <h3>Submit Biowaste & Schedule Pickup</h3>
                      <p className="card-caption">Rewards are credited after Admin verifies actual collected weight</p>
                    </div>
                    <span className="points-calc-pill">Up to ₹{Math.max(...Object.values(wasteRates))}/kg</span>
                  </div>
                  {renderBiowasteForm('dash')}
                </div>

                <RewardCard
                  points={user.points}
                  rewardRate={rewardRate}
                  pointsPerRupee={pointsPerRupee}
                  transactions={transactions.slice(0, 4)}
                  onRedeem={handleRedeemPoints}
                />
              </div>

              <Tracker
                wasteAdded={user.wasteAdded}
                biogasGenerated={user.biogasGenerated}
                pointsEarned={user.points}
                pointsPerRupee={pointsPerRupee}
                timeline={timeline}
                monthlyData={monthlyData}
              />

              <div className="recent-orders-section">
                <div className="section-header-flex">
                  <div>
                    <h3>Recent Biogas Cylinder Orders</h3>
                    <p className="card-caption">Live tracking for clean bio-CNG orders</p>
                  </div>
                  <button type="button" className="view-all-btn" onClick={() => setActiveTab('orders')}>
                    View All Orders &rarr;
                  </button>
                </div>

                {orders.length === 0 ? (
                  <div className="empty-state-box">
                    <p>No biogas cylinder orders yet. Visit Purchase Biogas or EcoGas Organic Store.</p>
                  </div>
                ) : (
                  <div className="orders-list-grid">
                    {orders.slice(0, 2).map((order) => (
                      <OrderCard key={order.id} order={order} />
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 2. Submit Biowaste */}
          {activeTab === 'add-waste' && (
            <div className="page-section">
              <div className="section-header">
                <div>
                  <h2>Submit Biowaste & Schedule Collection</h2>
                  <p>Choose your waste category, upload an optional photo, and reserve an available pickup slot.</p>
                </div>
              </div>
              <div className="tracker-card add-waste-card max-w-700">
                {renderBiowasteForm('tab')}
              </div>
            </div>
          )}

          {/* 3. My Waste Submissions */}
          {activeTab === 'my-submissions' && (
            <CollectionScheduleSection
              mode="submissions"
              collections={collections}
              onRefresh={loadDashboardAndCollections}
              onToast={showToast}
            />
          )}

          {/* 4. My Collection Schedule */}
          {activeTab === 'schedule' && (
            <CollectionScheduleSection
              mode="schedule"
              collections={collections}
              onRefresh={loadDashboardAndCollections}
              onToast={showToast}
            />
          )}

          {/* 5, 6, 7. My EcoGas Wallet, UPI Withdrawals & Payment History */}
          {activeTab === 'wallet' && (
            <WalletSection
              onWalletUpdated={handleWalletUpdated}
              onToast={showToast}
            />
          )}

          {/* 8 & 9. EcoGas Organic Store & Shopping Cart */}
          {activeTab === 'store' && (
            <StoreSection
              cart={cart}
              setCart={setCart}
              defaultAddress={user.location}
              defaultPhone={user.phone}
              walletBalance={user.walletBalance || 0}
              onOrderPlaced={loadDashboardAndCollections}
              onToast={showToast}
            />
          )}

          {/* 10. My Orders (Fertilizer + Biogas Cylinder Orders) */}
          {activeTab === 'orders' && (
            <div className="page-section">
              <div className="section-header">
                <div>
                  <h2>My Orders</h2>
                  <p>Track fertilizer store orders and bio-CNG cylinder deliveries.</p>
                </div>
              </div>

              <div className="tracker-card mb-20">
                <div className="card-header-flex">
                  <h3>EcoGas Organic Store – Fertilizer Orders</h3>
                  <span className="count-tag">{fertilizerOrders.length} Orders</span>
                </div>
                {fertilizerOrders.length === 0 ? (
                  <p className="timeline-empty">No fertilizer orders yet. Visit EcoGas Organic Store to shop.</p>
                ) : (
                  <div className="table-responsive">
                    <table className="custom-table">
                      <thead>
                        <tr>
                          <th>Order ID</th>
                          <th>Items</th>
                          <th>Payment</th>
                          <th className="text-right">Total</th>
                          <th>Status</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {fertilizerOrders.map((o) => (
                          <tr key={o.id}>
                            <td>
                              <span className="order-id-badge">{o.orderId}</span>
                              <div className="text-dim small-text">{new Date(o.createdAt).toLocaleDateString('en-GB')}</div>
                            </td>
                            <td>
                              {o.items.map((it, idx) => (
                                <div key={idx} className="small-text">
                                  {it.name} × {it.quantity} {it.unit} (₹{it.lineTotal})
                                </div>
                              ))}
                              <div className="text-dim small-text">Ship to: {o.deliveryAddress}</div>
                            </td>
                            <td>
                              <div>{o.paymentMethod}</div>
                              <div className="text-dim small-text">{o.paymentStatus}</div>
                            </td>
                            <td className="text-right"><strong>₹{o.totalAmount}</strong></td>
                            <td>
                              <span
                                className={`status-badge-chip ${
                                  o.status === 'Delivered' || o.status === 'Confirmed'
                                    ? 'chip-green'
                                    : o.status === 'Cancelled'
                                      ? 'chip-red'
                                      : 'chip-amber'
                                }`}
                              >
                                {o.status}
                              </span>
                            </td>
                            <td>
                              {['Pending', 'Confirmed'].includes(o.status) && (
                                <button
                                  type="button"
                                  className="tbl-btn reject"
                                  disabled={cancellingOrderId === o.id}
                                  onClick={() => handleCancelFertilizerOrder(o.id)}
                                >
                                  {cancellingOrderId === o.id ? 'Cancelling...' : 'Cancel Order'}
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="section-header-flex">
                <h3>Bio-CNG Cylinder Orders</h3>
                <span className="count-tag">{orders.length} Orders</span>
              </div>
              {orders.length === 0 ? (
                <div className="empty-state-box">
                  <h3>No Cylinder Orders Found</h3>
                  <p>Visit Purchase Biogas to book clean bio-CNG cylinders.</p>
                </div>
              ) : (
                <div className="orders-list-grid">
                  {orders.map((order) => (
                    <OrderCard key={order.id} order={order} />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Purchase Biogas */}
          {activeTab === 'purchase' && (
            <PurchasePage
              key={`${user.location}-${user.phone}`}
              onPurchaseSuccess={handlePurchaseSuccess}
              defaultAddress={user.location}
              defaultPhone={user.phone}
              pricePerKg={pricePerKg}
              isSubmitting={isSubmittingOrder}
            />
          )}

          {/* Tracker */}
          {activeTab === 'tracker' && (
            <div className="page-section">
              <div className="section-header">
                <div>
                  <h2>Circular Waste & Biogas Tracker</h2>
                  <p>Verified organic waste conversion, estimated biogas yield, and timeline.</p>
                </div>
              </div>
              <Tracker
                wasteAdded={user.wasteAdded}
                biogasGenerated={user.biogasGenerated}
                pointsEarned={user.points}
                pointsPerRupee={pointsPerRupee}
                timeline={timeline}
                monthlyData={monthlyData}
              />
            </div>
          )}

          {/* 11. Customer Care */}
          {activeTab === 'support' && (
            <SupportSection
              role="user"
              onUnreadChange={setUnreadSupport}
              onToast={showToast}
            />
          )}

          {/* 12. Notifications */}
          {activeTab === 'notifications' && (
            <NotificationsPanel
              onUnreadChange={setUnreadNotifications}
              onToast={showToast}
            />
          )}

          {/* 13. Profile Settings */}
          {activeTab === 'profile' && (
            <div className="page-section">
              <div className="section-header">
                <div>
                  <h2>Profile Settings & Environmental Impact</h2>
                  <p>Manage your account details and review your verified bio-energy contribution.</p>
                </div>
              </div>

              <div className="profile-details-card mb-20">
                <div className="profile-header-banner">
                  <div className="profile-big-avatar">{displayName.charAt(0).toUpperCase()}</div>
                  <div>
                    <h3>{displayName}</h3>
                    <p>@{user.username} • {user.phone} • {user.organization}</p>
                    <span className="tier-tag">🌱 Verified Eco Partner</span>
                  </div>
                </div>

                <div className="profile-stats-row">
                  <div className="p-stat">
                    <span className="p-stat-lbl">Location</span>
                    <span className="p-stat-val">{user.location}</span>
                  </div>
                  <div className="p-stat">
                    <span className="p-stat-lbl">Verified Waste</span>
                    <span className="p-stat-val">{user.verifiedWasteKg || 0} kg</span>
                  </div>
                  <div className="p-stat">
                    <span className="p-stat-lbl">Est. Biogas Yield</span>
                    <span className="p-stat-val">{user.biogasGenerated || 0} kg</span>
                  </div>
                  <div className="p-stat">
                    <span className="p-stat-lbl">Total Earned</span>
                    <span className="p-stat-val text-emerald">₹{(user.totalEarnedAmount || 0).toLocaleString()}</span>
                  </div>
                </div>
              </div>

              <div className="tracker-card max-w-700">
                <div className="card-header-flex">
                  <h3>Update Profile Settings</h3>
                </div>
                <form onSubmit={handleSaveProfile} className="add-waste-form">
                  <div className="form-group-block">
                    <label htmlFor="prof-fn">First Name</label>
                    <input
                      id="prof-fn"
                      type="text"
                      value={profFirstName}
                      onChange={(e) => setProfFirstName(e.target.value)}
                      required
                      className="custom-form-input"
                    />
                  </div>
                  <div className="form-row-2col">
                    <div className="form-group-block">
                      <label htmlFor="prof-org">Organization / Household</label>
                      <input
                        id="prof-org"
                        type="text"
                        value={profOrg}
                        onChange={(e) => setProfOrg(e.target.value)}
                        className="custom-form-input"
                      />
                    </div>
                    <div className="form-group-block">
                      <label htmlFor="prof-loc">Default Collection Location</label>
                      <input
                        id="prof-loc"
                        type="text"
                        value={profLocation}
                        onChange={(e) => setProfLocation(e.target.value)}
                        className="custom-form-input"
                      />
                    </div>
                  </div>
                  <button type="submit" className="add-waste-submit-btn" disabled={isSavingProfile}>
                    <span>{isSavingProfile ? 'Saving...' : 'Save Profile Changes'}</span>
                  </button>
                </form>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
