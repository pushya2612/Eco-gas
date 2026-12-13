import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import Sidebar from '../components/Sidebar.jsx';
import Topbar from '../components/Topbar.jsx';
import StatCard from '../components/StatCard.jsx';
import Notification from '../components/Notification.jsx';
import AdminCollectionsPanel from '../components/AdminCollectionsPanel.jsx';
import AdminWithdrawalsPanel from '../components/AdminWithdrawalsPanel.jsx';
import AdminStorePanel from '../components/AdminStorePanel.jsx';
import SupportSection from '../components/SupportSection.jsx';
import NotificationsPanel from '../components/NotificationsPanel.jsx';
import {
  initialAdminStats,
  initialProductionMetrics,
  productionMonthlyData,
} from '../data/mockData.js';

export default function Admin({ authUser, onLogout }) {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const [stats, setStats] = useState(initialAdminStats);
  const [wasteByCategory, setWasteByCategory] = useState([]);
  const [productionMetrics, setProductionMetrics] = useState(initialProductionMetrics);
  const [dailyProduction, setDailyProduction] = useState([]);
  const [monthlyProduction, setMonthlyProduction] = useState(productionMonthlyData);
  const [settings, setSettings] = useState(null);
  const [deliveries, setDeliveries] = useState([]);
  const [users, setUsers] = useState([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [unreadSupport, setUnreadSupport] = useState(0);
  const [accessDenied, setAccessDenied] = useState(false);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 4000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const denyAdminAccess = () => setAccessDenied(true);
    window.addEventListener('ecogas:admin-forbidden', denyAdminAccess);
    return () => window.removeEventListener('ecogas:admin-forbidden', denyAdminAccess);
  }, []);

  const refreshDashboard = useCallback(() => {
    if (accessDenied) return Promise.resolve();
    return api.getAdminDashboard().then((dashboard) => {
      if (dashboard?.stats) {
        setStats((prev) => ({ ...prev, ...dashboard.stats }));
      }
      if (Array.isArray(dashboard?.wasteByCategory)) setWasteByCategory(dashboard.wasteByCategory);
      if (dashboard?.productionMetrics) setProductionMetrics(dashboard.productionMetrics);
      if (Array.isArray(dashboard?.dailyProduction)) setDailyProduction(dashboard.dailyProduction);
      if (Array.isArray(dashboard?.monthlyProduction)) setMonthlyProduction(dashboard.monthlyProduction);
      if (dashboard?.settings) setSettings(dashboard.settings);
      if (Array.isArray(dashboard?.deliveries)) setDeliveries(dashboard.deliveries);
      if (Array.isArray(dashboard?.users)) setUsers(dashboard.users);
      if (dashboard?.unreadNotifications !== undefined) setUnreadNotifications(dashboard.unreadNotifications);
      if (dashboard?.unreadSupport !== undefined) setUnreadSupport(dashboard.unreadSupport);
    }).catch((error) => {
      if (error.status === 401 && onLogout) {
        onLogout();
        return;
      }
      if (error.status === 403) return;
      showToast(error.message || 'Unable to load admin dashboard from server.', 'error');
    });
  }, [accessDenied, onLogout, showToast]);

  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') refreshDashboard();
    };

    refreshDashboard();
    window.addEventListener('focus', refreshDashboard);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      window.removeEventListener('focus', refreshDashboard);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [refreshDashboard]);

  const handleSaveLegacySettings = async (rate, pValue) => {
    await api.updateSettings({ rewardRate: rate, pointsPerRupee: pValue });
  };

  const handleDeliveryStatusChange = async (orderId, newStatus) => {
    try {
      await api.updateDelivery(orderId, newStatus);
      await refreshDashboard();
      showToast(`Order #${orderId} status changed to "${newStatus}"!`, 'success');
    } catch (error) {
      showToast(error.message || 'Could not update delivery status.', 'error');
    }
  };

  const handleToggleUserStatus = (userId) => {
    const target = users.find((u) => u.id === userId);
    if (!target) return;
    const nextStatus = target.status === 'Active' ? 'Suspended' : 'Active';

    api.updateUser(userId, nextStatus)
      .then(() => {
        setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, status: nextStatus } : u)));
        showToast(`User ${target.name} status updated to ${nextStatus}.`, 'success');
      })
      .catch((error) => showToast(error.message || 'Could not update user status.', 'error'));
  };

  const handleExportReport = () => {
    const report = {
      generatedAt: new Date().toISOString(),
      stats,
      wasteByCategory,
      productionEstimates: productionMetrics,
      assumptions: {
        biogasYieldFactorKgPerKg: settings?.biogasYieldFactor ?? 0.3,
        fertilizerYieldFactorKgPerKg: settings?.fertilizerYieldFactor ?? 0.45,
        note: 'Estimated figures derived exclusively from verified, suitable organic waste.',
      },
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ecogas-esg-report-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('ESG Compliance Report downloaded.', 'success');
  };

  const adminDisplayName = authUser?.firstName || authUser?.name || 'Admin';
  const maxMonthlyWaste = Math.max(100, ...monthlyProduction.map((d) => Number(d.waste || 0)));
  const maxMonthlyBiogas = Math.max(50, ...monthlyProduction.map((d) => Number(d.biogas || 0)));

  if (accessDenied) {
    return (
      <div className="login-wrapper">
        <div className="login-card">
          <h1>Access denied</h1>
          <p>Your account is no longer authorized to access administrator functions.</p>
          <button type="button" className="green-btn" onClick={onLogout}>Sign out</button>
        </div>
      </div>
    );
  }

  return (
    <div className="app-layout">
      {toast && <Notification message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      <Sidebar
        role="admin"
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
        badges={{
          notifications: unreadNotifications,
          support: unreadSupport,
        }}
      />

      <div className="app-main-content">
        <Topbar
          role="admin"
          userName={`${adminDisplayName} (Admin)`}
          unreadNotifications={unreadNotifications}
          onOpenNotifications={() => setActiveTab('notifications')}
          onToggleMobile={() => setMobileOpen(!mobileOpen)}
          onLogout={onLogout}
        />

        <main className="page-body">
          {/* 1. Analytics Dashboard */}
          {activeTab === 'dashboard' && (
            <div className="dashboard-content-flow">
              <section className="welcome-banner admin-theme">
                <div className="welcome-text-wrap">
                  <h2>EcoGas Central Management Console</h2>
                  <p>
                    Live Database Analytics • Yield Estimates: <strong>{settings?.biogasYieldFactor ?? 0.3} kg biogas</strong> &amp; <strong>{settings?.fertilizerYieldFactor ?? 0.45} kg fertilizer</strong> per kg verified waste
                  </p>
                </div>
                <div className="banner-quick-badge">
                  <span className="badge-pill admin">Admin Access</span>
                  <span className="badge-stat">Pending Pickups: {stats.pendingCollections}</span>
                </div>
              </section>

              {/* Comprehensive Analytics Cards */}
              <section className="stats-cards-grid-6">
                <StatCard title="Registered Users" value={stats.totalUsers} subtitle="Active user accounts" color="blue" />
                <StatCard title="Waste Submitted" value={`${stats.totalWasteSubmitted} kg`} subtitle="Estimated by users" color="cyan" />
                <StatCard title="Verified Waste" value={`${stats.totalWasteCollected} kg`} subtitle="Suitable verified input" color="emerald" />
                <StatCard title="Est. Biogas Output" value={`${stats.biogasProduced} kg`} subtitle="Estimated from verified waste" color="amber" />
                <StatCard title="Est. Fertilizer Output" value={`${stats.fertilizerProduced} kg`} subtitle="Estimated bio-manure" color="purple" />
                <StatCard title="Rewards Earned" value={`₹${stats.totalRewardsEarned}`} subtitle={`Paid: ₹${stats.totalPaymentsCompleted}`} color="rose" />
              </section>

              <section className="stats-cards-grid">
                <StatCard
                  title="Withdrawals Requested"
                  value={`₹${stats.totalWithdrawalsRequested}`}
                  subtitle={`Completed Payouts: ₹${stats.totalPaymentsCompleted}`}
                  color="amber"
                />
                <StatCard
                  title="Fertilizer Orders"
                  value={stats.totalFertilizerOrders}
                  subtitle="EcoGas Organic Store"
                  color="emerald"
                />
                <StatCard
                  title="Support Queries"
                  value={stats.totalSupportQueries}
                  subtitle={`Unresolved: ${stats.pendingSupportQueries}`}
                  color="blue"
                />
                <StatCard
                  title="Scheduled Collections"
                  value={stats.totalScheduledCollections}
                  subtitle={`Pending: ${stats.pendingCollections} • Done: ${stats.completedCollections} • Missed: ${stats.missedCollections}`}
                  color="cyan"
                />
              </section>

              {/* Waste by Category & Monthly Production */}
              <div className="dashboard-columns-grid">
                <div className="tracker-card">
                  <div className="card-header-flex">
                    <div>
                      <h3>Waste Collected by Category</h3>
                      <p className="card-caption">Submitted vs. Admin-verified weights</p>
                    </div>
                    <span className="count-tag">{wasteByCategory.length} Categories</span>
                  </div>
                  {wasteByCategory.length === 0 ? (
                    <p className="timeline-empty">No biowaste submissions recorded yet.</p>
                  ) : (
                    <div className="table-responsive">
                      <table className="custom-table">
                        <thead>
                          <tr>
                            <th>Category</th>
                            <th className="text-right">Submitted</th>
                            <th className="text-right">Verified</th>
                            <th className="text-right">Count</th>
                          </tr>
                        </thead>
                        <tbody>
                          {wasteByCategory.map((row) => (
                            <tr key={row.category}>
                              <td><strong>{row.category}</strong></td>
                              <td className="text-right">{row.submittedKg} kg</td>
                              <td className="text-right text-emerald"><strong>{row.verifiedKg} kg</strong></td>
                              <td className="text-right">{row.count}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="tracker-card production-snapshot-card">
                  <div className="card-header-flex">
                    <div>
                      <h3>Estimated Biogas &amp; Fertilizer Production</h3>
                      <p className="card-caption">Estimates from verified suitable organic waste only</p>
                    </div>
                    <span className="status-badge-chip chip-green">Est. Yield</span>
                  </div>

                  <div className="production-three-metrics">
                    <div className="prod-box">
                      <span className="prod-lbl">Verified Input</span>
                      <strong className="prod-val">{productionMetrics.wasteProcessed} kg</strong>
                    </div>
                    <div className="prod-box">
                      <span className="prod-lbl">Est. Biogas</span>
                      <strong className="prod-val text-cyan">{productionMetrics.biogasProduced} kg</strong>
                    </div>
                    <div className="prod-box">
                      <span className="prod-lbl">Est. Fertilizer</span>
                      <strong className="prod-val text-emerald">{productionMetrics.bioFertilizer} kg</strong>
                    </div>
                  </div>

                  <div className="admin-production-chart">
                    <span className="chart-subhead">Monthly Verified Waste vs. Est. Biogas (kg)</span>
                    <div className="production-bar-chart">
                      {monthlyProduction.map((d) => (
                        <div key={d.month} className="prod-bar-col">
                          <div className="bar-dual-bars">
                            <div
                              className="bar-waste"
                              style={{ height: `${Math.min(100, (d.waste / maxMonthlyWaste) * 100)}%` }}
                              title={`Verified Waste: ${d.waste} kg`}
                            ></div>
                            <div
                              className="bar-biogas"
                              style={{ height: `${Math.min(100, (d.biogas / maxMonthlyBiogas) * 100)}%` }}
                              title={`Est. Biogas: ${d.biogas} kg`}
                            ></div>
                          </div>
                          <span className="prod-month-label">{d.month}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. Waste Management */}
          {activeTab === 'waste-management' && (
            <AdminCollectionsPanel
              mode="waste"
              scheduleConfig={settings?.collectionScheduleConfig}
              onDashboardRefresh={refreshDashboard}
              onToast={showToast}
            />
          )}

          {/* 3. Collection Scheduling Management */}
          {activeTab === 'collection-scheduling' && (
            <AdminCollectionsPanel
              key={JSON.stringify(settings?.collectionScheduleConfig || {})}
              mode="scheduling"
              scheduleConfig={settings?.collectionScheduleConfig}
              onDashboardRefresh={refreshDashboard}
              onToast={showToast}
            />
          )}

          {/* 4. Reward Rates & UPI Withdrawals */}
          {activeTab === 'rewards-upi' && (
            <AdminWithdrawalsPanel
              key={JSON.stringify(settings || {})}
              settings={settings}
              onSaveLegacySettings={handleSaveLegacySettings}
              onDashboardRefresh={refreshDashboard}
              onToast={showToast}
            />
          )}

          {/* 5. Fertilizer Store & Orders */}
          {activeTab === 'store-management' && (
            <AdminStorePanel
              onDashboardRefresh={refreshDashboard}
              onToast={showToast}
            />
          )}

          {/* 6. Customer Support Portal */}
          {activeTab === 'customer-care' && (
            <SupportSection
              role="admin"
              onUnreadChange={setUnreadSupport}
              onToast={showToast}
            />
          )}

          {/* 7. Production Estimates */}
          {activeTab === 'production' && (
            <div className="page-section">
              <div className="section-header">
                <div>
                  <h2>Biogas &amp; Fertilizer Production Estimates</h2>
                  <p>
                    Estimated outputs computed from verified suitable organic waste using configurable rates (
                    {settings?.biogasYieldFactor ?? 0.3} kg biogas/kg, {settings?.fertilizerYieldFactor ?? 0.45} kg fertilizer/kg).
                  </p>
                </div>
              </div>

              <div className="production-three-metrics mb-24">
                <div className="prod-box">
                  <span className="prod-lbl">Total Verified Suitable Input</span>
                  <strong className="prod-val">{productionMetrics.wasteProcessed} kg</strong>
                </div>
                <div className="prod-box">
                  <span className="prod-lbl">Estimated Biogas Output</span>
                  <strong className="prod-val text-cyan">{productionMetrics.biogasProduced} kg</strong>
                </div>
                <div className="prod-box">
                  <span className="prod-lbl">Estimated Organic Fertilizer</span>
                  <strong className="prod-val text-emerald">{productionMetrics.bioFertilizer} kg</strong>
                </div>
              </div>

              <div className="dashboard-columns-grid">
                <div className="tracker-card">
                  <h4>Last 7 Days Estimated Production</h4>
                  <div className="table-responsive mt-12">
                    <table className="custom-table">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th className="text-right">Verified Waste</th>
                          <th className="text-right">Est. Biogas</th>
                          <th className="text-right">Est. Fertilizer</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dailyProduction.map((d) => (
                          <tr key={d.date}>
                            <td>{d.label}</td>
                            <td className="text-right">{d.waste} kg</td>
                            <td className="text-right text-cyan">{d.biogas} kg</td>
                            <td className="text-right text-emerald">{d.fertilizer} kg</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="tracker-card">
                  <h4>Monthly Estimated Production</h4>
                  <div className="table-responsive mt-12">
                    <table className="custom-table">
                      <thead>
                        <tr>
                          <th>Month</th>
                          <th className="text-right">Verified Waste</th>
                          <th className="text-right">Est. Biogas</th>
                          <th className="text-right">Est. Fertilizer</th>
                        </tr>
                      </thead>
                      <tbody>
                        {monthlyProduction.map((m) => (
                          <tr key={m.month}>
                            <td>{m.month}</td>
                            <td className="text-right">{m.waste} kg</td>
                            <td className="text-right text-cyan">{m.biogas} kg</td>
                            <td className="text-right text-emerald">{m.fertilizer} kg</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 8. Biogas Cylinder Deliveries */}
          {activeTab === 'deliveries' && (
            <div className="page-section">
              <div className="section-header">
                <div>
                  <h2>Bio-CNG Cylinder Delivery Management</h2>
                  <p>Update dispatch status for cylinder orders.</p>
                </div>
              </div>
              <div className="tracker-card">
                {deliveries.length === 0 ? (
                  <p className="timeline-empty">No cylinder orders yet.</p>
                ) : (
                  <div className="table-responsive">
                    <table className="custom-table">
                      <thead>
                        <tr>
                          <th>Order ID</th>
                          <th>User</th>
                          <th>Quantity</th>
                          <th>Amount</th>
                          <th>Destination</th>
                          <th>Update Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {deliveries.map((deliv) => (
                          <tr key={deliv.id}>
                            <td><strong>{deliv.id}</strong></td>
                            <td>{deliv.user}</td>
                            <td>{deliv.quantity} kg</td>
                            <td><strong>₹{deliv.amount}</strong></td>
                            <td>{deliv.destination}</td>
                            <td>
                              <select
                                value={deliv.status}
                                onChange={(e) => handleDeliveryStatusChange(deliv.id, e.target.value)}
                                className="status-select sel-green"
                              >
                                <option value="Order Placed">Order Placed</option>
                                <option value="Processing">Processing</option>
                                <option value="Dispatched">Dispatched</option>
                                <option value="Out for Delivery">Out for Delivery</option>
                                <option value="Delivered">Delivered</option>
                              </select>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 9. Users */}
          {activeTab === 'users' && (
            <div className="page-section">
              <div className="section-header">
                <div>
                  <h2>User Directory &amp; Accounts</h2>
                  <p>Manage registered users, verified waste volume, wallet balances, and account status.</p>
                </div>
              </div>
              <div className="tracker-card">
                <div className="table-responsive">
                  <table className="custom-table">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Username / Phone</th>
                        <th className="text-right">Verified Waste</th>
                        <th className="text-right">Wallet</th>
                        <th className="text-right">Points</th>
                        <th>Status</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {users.map((u) => (
                        <tr key={u.id}>
                          <td>
                            <strong>{u.name}</strong>
                            <div className="text-dim small-text">{u.role}</div>
                          </td>
                          <td>
                            <div>@{u.username}</div>
                            <div className="text-dim small-text">{u.phone}</div>
                          </td>
                          <td className="text-right"><strong>{u.verifiedWasteKg} kg</strong></td>
                          <td className="text-right"><strong>₹{u.walletBalance}</strong></td>
                          <td className="text-right"><span className="points-plus">{(u.points ?? 0).toLocaleString()}</span></td>
                          <td>
                            <span className={`status-badge-chip ${u.status === 'Active' ? 'chip-green' : 'chip-red'}`}>
                              {u.status}
                            </span>
                          </td>
                          <td>
                            {u.role !== 'admin' && (
                              <button
                                type="button"
                                className="tbl-btn toggle"
                                onClick={() => handleToggleUserStatus(u.id)}
                              >
                                {u.status === 'Active' ? 'Suspend' : 'Activate'}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 10. Notifications */}
          {activeTab === 'notifications' && (
            <NotificationsPanel
              onUnreadChange={setUnreadNotifications}
              onToast={showToast}
            />
          )}

          {/* 11. Reports */}
          {activeTab === 'reports' && (
            <div className="page-section">
              <div className="section-header">
                <div>
                  <h2>Reports &amp; Environmental Audits</h2>
                  <p>Export live sustainability compliance records computed from MongoDB.</p>
                </div>
              </div>
              <div className="tracker-card">
                <div className="reports-summary-box">
                  <h4>Environmental Audit Snapshot (Estimates from Verified Suitable Waste)</h4>
                  <ul className="reports-list">
                    <li>Total Verified Waste Processed: <strong>{stats.totalWasteCollected.toLocaleString()} kg</strong></li>
                    <li>Estimated Biogas Output: <strong>{stats.biogasProduced.toLocaleString()} kg</strong></li>
                    <li>Estimated Organic Fertilizer Output: <strong>{stats.fertilizerProduced.toLocaleString()} kg</strong></li>
                    <li>Total Methane Prevented (Est.): <strong>{(stats.totalWasteCollected * 0.65).toFixed(1)} m³</strong></li>
                    <li>Total Cash Rewards Credited: <strong>₹{stats.totalRewardsEarned.toLocaleString()}</strong></li>
                  </ul>
                  <button
                    type="button"
                    className="save-settings-btn mt-20"
                    onClick={handleExportReport}
                  >
                    <span>Export ESG Compliance Report (JSON)</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
