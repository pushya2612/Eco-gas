import { useEffect, useState } from 'react';
import { api } from '../api.js';
import Sidebar from '../components/Sidebar.jsx';
import Topbar from '../components/Topbar.jsx';
import StatCard from '../components/StatCard.jsx';
import Tracker from '../components/Tracker.jsx';
import RewardCard from '../components/RewardCard.jsx';
import OrderCard from '../components/OrderCard.jsx';
import Notification from '../components/Notification.jsx';
import PurchasePage from './Purchase.jsx';
import {
  initialUserData,
  initialActivityTimeline,
  initialTransactions,
  initialOrders,
} from '../data/mockData.js';

export default function Users() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [toast, setToast] = useState(null);

  // User State
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('ecoGasUser');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return {
          ...initialUserData,
          name: parsed.name || initialUserData.name,
          email: parsed.email || initialUserData.email,
        };
      } catch {
        return initialUserData;
      }
    }
    return initialUserData;
  });

  // State for Add Bio-Waste form
  const [wasteType, setWasteType] = useState('Food Waste');
  const [quantityKg, setQuantityKg] = useState('10');
  const [location, setLocation] = useState('Coimbatore');
  const [collectionDate, setCollectionDate] = useState('2026-09-06');

  // Timeline, Transactions & Orders state
  const [timeline, setTimeline] = useState(initialActivityTimeline);
  const [transactions, setTransactions] = useState(initialTransactions);
  const [orders, setOrders] = useState(initialOrders);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 4500);
  };

  useEffect(() => {
    let active = true;
    api.getUserDashboard(user.email).then((dashboard) => {
      if (!active) return;
      setUser(dashboard.user);
      setTimeline(dashboard.timeline);
      setTransactions(dashboard.transactions);
      setOrders((currentOrders) => dashboard.orders.length ? dashboard.orders : currentOrders);
    }).catch(() => {
      showToast('Backend unavailable. Showing saved local user data.', 'error');
    });
    return () => { active = false; };
  }, [user.email]);

  // Add Bio-Waste Submission Handler
  const handleAddWaste = (e) => {
    e.preventDefault();
    const qty = parseFloat(quantityKg);
    if (!qty || qty <= 0) {
      showToast('Please enter a valid waste quantity in kilograms.', 'error');
      return;
    }

    // 1 kg = 150 points
    const earnedPoints = Math.round(qty * 150);
    const estBiogas = +(qty * 0.3).toFixed(1); // ~0.3 kg biogas yield per kg organic waste

    api.addContribution(user.email, {
      waste: wasteType,
      quantity: qty,
      location,
      collection_date: collectionDate,
    }).catch(() => {
      showToast('Waste saved locally, but the backend could not be reached.', 'error');
    });

    // Update User State
    setUser((prev) => ({
      ...prev,
      wasteAdded: prev.wasteAdded + qty,
      points: prev.points + earnedPoints,
      biogasGenerated: +(prev.biogasGenerated + estBiogas).toFixed(1),
    }));

    // Add to activity timeline
    const formattedDate = new Date(collectionDate || Date.now()).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    const newActivity = {
      id: Date.now(),
      date: formattedDate,
      type: wasteType,
      action: 'Waste Added',
      quantity: qty,
      status: 'Scheduled for Collection',
    };
    setTimeline([newActivity, ...timeline]);

    // Add to rewards transaction ledger
    const newTx = {
      id: `TX-${Math.floor(100 + Math.random() * 900)}`,
      date: formattedDate,
      description: `${wasteType} Contribution (${qty} kg)`,
      points: `+${earnedPoints.toLocaleString()}`,
      type: 'credit',
    };
    setTransactions([newTx, ...transactions]);

    showToast(
      `Waste logged! +${qty} kg added. You earned +${earnedPoints.toLocaleString()} reward points!`,
      'success'
    );

    // Reset quantity
    setQuantityKg('');
  };

  // Purchase Biogas Handler
  const handlePurchaseSuccess = (orderData) => {
    const newOrderId = `ECO-${Math.floor(1000 + Math.random() * 9000)}`;
    const newOrder = {
      id: newOrderId,
      user: user.name,
      item: `${orderData.quantity} kg Biogas Cylinder`,
      quantity: orderData.quantity,
      amount: orderData.amount,
      date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      status: 'Order Placed',
      timeline: [
        { step: 'Order Placed', done: true, time: 'Just now' },
        { step: 'Processing', done: false, time: 'Pending' },
        { step: 'Dispatched', done: false, time: 'Pending' },
        { step: 'Out for Delivery', done: false, time: 'Pending' },
        { step: 'Delivered', done: false, time: 'Pending' },
      ],
    };

    setOrders([newOrder, ...orders]);
    setUser((prev) => ({
      ...prev,
      purchases: prev.purchases + 1,
    }));

    api.addOrder(user.email, { quantity: orderData.quantity, amount: orderData.amount }).catch(() => {
      showToast('Order saved locally, but the backend could not be reached.', 'error');
    });

    showToast(`Order #${newOrderId} placed successfully! 5 kg clean bio-CNG cylinder dispatched.`, 'success');
  };

  const handleRedeemPoints = () => {
    if (user.points < 500) {
      showToast('Minimum 500 points required to redeem rewards.', 'error');
      return;
    }
    setUser((prev) => ({
      ...prev,
      points: prev.points - 500,
    }));
    const newTx = {
      id: `TX-${Math.floor(100 + Math.random() * 900)}`,
      date: 'Just now',
      description: 'Biogas Refill Discount Redemption',
      points: '-500',
      type: 'debit',
    };
    setTransactions([newTx, ...transactions]);
    showToast('500 Points redeemed! ₹500 discount voucher applied to your next refill.', 'success');
  };

  return (
    <div className="app-layout">
      {toast && <Notification message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      <Sidebar
        role="user"
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />

      <div className="app-main-content">
        <Topbar
          role="user"
          userName={user.name}
          onToggleMobile={() => setMobileOpen(!mobileOpen)}
        />

        <main className="page-body">
          {/* Dashboard View */}
          {activeTab === 'dashboard' && (
            <div className="dashboard-content-flow">
              {/* Header Greeting Banner */}
              <section className="welcome-banner">
                <div className="welcome-text-wrap">
                  <h2>Welcome back, {user.name}! 🌱</h2>
                  <p>
                    Contributing from <strong>{user.organization}</strong> • Circular Bio-Economy Contributor
                  </p>
                </div>
                <div className="banner-quick-badge">
                  <span className="badge-pill">🌱 Zero Landfill Mission</span>
                  <span className="badge-stat">1 kg Waste = 150 Reward Pts</span>
                </div>
              </section>

              {/* 4 Stat Cards */}
              <section className="stats-cards-grid">
                <StatCard
                  title="Total Waste Added"
                  value={`${user.wasteAdded} kg`}
                  subtitle="Organic bio-mass diverted"
                  trend="+18%"
                  color="emerald"
                  icon={
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="23 4 23 10 17 10" />
                      <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
                    </svg>
                  }
                />
                <StatCard
                  title="Total Biogas"
                  value={`${user.biogasGenerated} kg`}
                  subtitle="Clean methane produced"
                  trend="+12%"
                  color="cyan"
                  icon={
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
                    </svg>
                  }
                />
                <StatCard
                  title="Reward Points"
                  value={user.points.toLocaleString()}
                  subtitle={`Equivalent to ₹${user.points.toLocaleString()}`}
                  trend="+24%"
                  color="amber"
                  icon={
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <circle cx="12" cy="8" r="7" />
                      <polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88" />
                    </svg>
                  }
                />
                <StatCard
                  title="Total Purchases"
                  value={user.purchases}
                  subtitle="Biogas refills ordered"
                  trend="+2 this month"
                  color="blue"
                  icon={
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <circle cx="9" cy="21" r="1" />
                      <circle cx="20" cy="21" r="1" />
                      <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                    </svg>
                  }
                />
              </section>

              {/* Main 2-Column Section: Add Bio-Waste & Quick Tracker */}
              <div className="dashboard-columns-grid">
                {/* Add Bio-Waste Card */}
                <div className="tracker-card add-waste-card">
                  <div className="card-header-flex">
                    <div>
                      <h3>Add Bio-Waste</h3>
                      <p className="card-caption">Log organic waste contribution to earn green rewards</p>
                    </div>
                    <span className="points-calc-pill">1 kg = 150 Pts</span>
                  </div>

                  <form onSubmit={handleAddWaste} className="add-waste-form">
                    <div className="form-group-block">
                      <label htmlFor="waste-type">Waste Type</label>
                      <select
                        id="waste-type"
                        value={wasteType}
                        onChange={(e) => setWasteType(e.target.value)}
                        className="custom-form-select"
                      >
                        <option value="Food Waste">Food Waste (Cooked & Raw)</option>
                        <option value="Vegetable Waste">Vegetable Waste & Fruit Peels</option>
                        <option value="Canteen Scraps">Canteen & Dining Scraps</option>
                        <option value="Agri-Biomass">Horticulture & Farm Biomass</option>
                        <option value="Brewery / Spent Grain">Spent Brewery Grain / Bagasse</option>
                      </select>
                    </div>

                    <div className="form-group-block">
                      <div className="label-with-calc">
                        <label htmlFor="waste-qty">Quantity (kg)</label>
                        {quantityKg && !isNaN(quantityKg) && (
                          <span className="live-points-preview">
                            = +{Math.round(parseFloat(quantityKg) * 150).toLocaleString()} Points
                          </span>
                        )}
                      </div>
                      <div className="input-with-suffix">
                        <input
                          id="waste-qty"
                          type="number"
                          min="0.5"
                          step="0.5"
                          placeholder="e.g. 10"
                          value={quantityKg}
                          onChange={(e) => setQuantityKg(e.target.value)}
                          required
                          className="custom-form-input"
                        />
                        <span className="input-suffix">kg</span>
                      </div>
                    </div>

                    <div className="form-row-2col">
                      <div className="form-group-block">
                        <label htmlFor="waste-loc">Collection Location</label>
                        <input
                          id="waste-loc"
                          type="text"
                          value={location}
                          onChange={(e) => setLocation(e.target.value)}
                          placeholder="e.g. Coimbatore"
                          required
                          className="custom-form-input"
                        />
                      </div>

                      <div className="form-group-block">
                        <label htmlFor="waste-date">Date</label>
                        <input
                          id="waste-date"
                          type="date"
                          value={collectionDate}
                          onChange={(e) => setCollectionDate(e.target.value)}
                          required
                          className="custom-form-input"
                        />
                      </div>
                    </div>

                    <button type="submit" className="add-waste-submit-btn">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="btn-leaf-icon">
                        <path d="M12 5v14M5 12h14" />
                      </svg>
                      <span>Add Waste & Claim Points</span>
                    </button>
                  </form>
                </div>

                {/* Rewards Wallet Preview */}
                <RewardCard
                  points={user.points}
                  transactions={transactions.slice(0, 3)}
                  onRedeem={handleRedeemPoints}
                />
              </div>

              {/* Full Tracker Section */}
              <Tracker
                wasteAdded={user.wasteAdded}
                biogasGenerated={user.biogasGenerated}
                pointsEarned={user.points}
                timeline={timeline}
              />

              {/* Recent Orders Section */}
              <div className="recent-orders-section">
                <div className="section-header-flex">
                  <div>
                    <h3>Active Orders & Deliveries</h3>
                    <p className="card-caption">Live tracking for dispatched clean biogas cylinders</p>
                  </div>
                  <button
                    type="button"
                    className="view-all-btn"
                    onClick={() => setActiveTab('orders')}
                  >
                    View All Orders &rarr;
                  </button>
                </div>

                <div className="orders-list-grid">
                  {orders.slice(0, 2).map((order) => (
                    <OrderCard key={order.id} order={order} />
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Dedicated Tab Views */}
          {activeTab === 'add-waste' && (
            <div className="page-section">
              <div className="section-header">
                <div>
                  <h2>Add Bio-Waste Contribution</h2>
                  <p>Register organic waste for zero-emission collection and earn instant wallet credits.</p>
                </div>
              </div>

              <div className="tracker-card add-waste-card max-w-700">
                <form onSubmit={handleAddWaste} className="add-waste-form">
                  <div className="form-group-block">
                    <label htmlFor="tab-waste-type">Waste Type</label>
                    <select
                      id="tab-waste-type"
                      value={wasteType}
                      onChange={(e) => setWasteType(e.target.value)}
                      className="custom-form-select"
                    >
                      <option value="Food Waste">Food Waste (Cooked & Raw)</option>
                      <option value="Vegetable Waste">Vegetable Waste & Fruit Peels</option>
                      <option value="Canteen Scraps">Canteen & Dining Scraps</option>
                      <option value="Agri-Biomass">Horticulture & Farm Biomass</option>
                    </select>
                  </div>

                  <div className="form-group-block">
                    <div className="label-with-calc">
                      <label htmlFor="tab-waste-qty">Quantity (kg)</label>
                      {quantityKg && !isNaN(quantityKg) && (
                        <span className="live-points-preview">
                          = +{Math.round(parseFloat(quantityKg) * 150).toLocaleString()} Points
                        </span>
                      )}
                    </div>
                    <div className="input-with-suffix">
                      <input
                        id="tab-waste-qty"
                        type="number"
                        min="0.5"
                        step="0.5"
                        placeholder="e.g. 10"
                        value={quantityKg}
                        onChange={(e) => setQuantityKg(e.target.value)}
                        required
                        className="custom-form-input"
                      />
                      <span className="input-suffix">kg</span>
                    </div>
                  </div>

                  <div className="form-row-2col">
                    <div className="form-group-block">
                      <label htmlFor="tab-waste-loc">Collection Location</label>
                      <input
                        id="tab-waste-loc"
                        type="text"
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        placeholder="Coimbatore"
                        required
                        className="custom-form-input"
                      />
                    </div>

                    <div className="form-group-block">
                      <label htmlFor="tab-waste-date">Date</label>
                      <input
                        id="tab-waste-date"
                        type="date"
                        value={collectionDate}
                        onChange={(e) => setCollectionDate(e.target.value)}
                        required
                        className="custom-form-input"
                      />
                    </div>
                  </div>

                  <button type="submit" className="add-waste-submit-btn">
                    <span>Add Waste</span>
                  </button>
                </form>
              </div>
            </div>
          )}

          {activeTab === 'tracker' && (
            <div className="page-section">
              <div className="section-header">
                <div>
                  <h2>Circular Waste & Biogas Tracker</h2>
                  <p>Real-time analytics on your waste recycled and methane gas yield.</p>
                </div>
              </div>
              <Tracker
                wasteAdded={user.wasteAdded}
                biogasGenerated={user.biogasGenerated}
                pointsEarned={user.points}
                timeline={timeline}
              />
            </div>
          )}

          {activeTab === 'rewards' && (
            <div className="page-section">
              <div className="section-header">
                <div>
                  <h2>Green Rewards Wallet</h2>
                  <p>Check your balance, redeem for clean biogas refills, and view transaction history.</p>
                </div>
              </div>
              <RewardCard
                points={user.points}
                transactions={transactions}
                onRedeem={handleRedeemPoints}
              />
            </div>
          )}

          {activeTab === 'purchase' && (
            <PurchasePage onPurchaseSuccess={handlePurchaseSuccess} />
          )}

          {activeTab === 'orders' && (
            <div className="page-section">
              <div className="section-header">
                <div>
                  <h2>Order Tracker</h2>
                  <p>Track your previous and active bio-CNG cylinder orders.</p>
                </div>
              </div>
              <div className="orders-list-grid">
                {orders.map((order) => (
                  <OrderCard key={order.id} order={order} />
                ))}
              </div>
            </div>
          )}

          {activeTab === 'profile' && (
            <div className="page-section">
              <div className="section-header">
                <div>
                  <h2>User Profile & Sustainability Badge</h2>
                  <p>Your institutional credentials and cumulative environmental impact.</p>
                </div>
              </div>

              <div className="profile-details-card">
                <div className="profile-header-banner">
                  <div className="profile-big-avatar">{user.name.charAt(0)}</div>
                  <div>
                    <h3>{user.name}</h3>
                    <p>{user.email} • {user.organization}</p>
                    <span className="tier-tag">🌱 Verified Eco Partner</span>
                  </div>
                </div>

                <div className="profile-stats-row">
                  <div className="p-stat">
                    <span className="p-stat-lbl">Location</span>
                    <span className="p-stat-val">{user.location}</span>
                  </div>
                  <div className="p-stat">
                    <span className="p-stat-lbl">Lifetime Waste Diverted</span>
                    <span className="p-stat-val">{user.wasteAdded} kg</span>
                  </div>
                  <div className="p-stat">
                    <span className="p-stat-lbl">Methane Harvested</span>
                    <span className="p-stat-val">{user.biogasGenerated} kg</span>
                  </div>
                  <div className="p-stat">
                    <span className="p-stat-lbl">Estimated CO₂ Avoided</span>
                    <span className="p-stat-val text-emerald">{(user.wasteAdded * 2.5).toFixed(0)} kg CO₂e</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
