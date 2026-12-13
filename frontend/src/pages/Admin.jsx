import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import Sidebar from '../components/Sidebar.jsx';
import Topbar from '../components/Topbar.jsx';
import StatCard from '../components/StatCard.jsx';
import Notification from '../components/Notification.jsx';
import AdminCollectionsPanel from '../components/AdminCollectionsPanel.jsx';
import AdminWithdrawalsPanel from '../components/AdminWithdrawalsPanel.jsx';
import AdminOrdersPanel from '../components/AdminOrdersPanel.jsx';
import AdminStorePanel from '../components/AdminStorePanel.jsx';
import SupportSection from '../components/SupportSection.jsx';
import NotificationsPanel from '../components/NotificationsPanel.jsx';
import {
  ORDER_TIMELINE_STEPS,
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
  const [userSearch, setUserSearch] = useState('');
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [unreadSupport, setUnreadSupport] = useState(0);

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

  const refreshDashboard = useCallback(() => {
    return api.getAdminDashboard().then((dashboard) => {
      if (dashboard?.stats) setStats((prev) => ({ ...prev, ...dashboard.stats }));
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
      showToast(error.message || 'Unable to load admin dashboard from server.', 'error');
    });
  }, [onLogout, showToast]);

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

  const handleDeliveryStatusChange = async (orderId, newStatus) => {
    try {
      await api.adminUpdateOrderStatus(orderId, { deliveryStatus: newStatus });
      await refreshDashboard();
      showToast(`Biogas delivery updated to "${newStatus}"!`, 'success');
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
        showToast(`Customer ${target.name} status updated to ${nextStatus}.`, 'success');
      })
      .catch((error) => showToast(error.message || 'Could not update customer status.', 'error'));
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
        pointsPerRupee: settings?.pointsPerRupee ?? 100,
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

  const filteredCustomers = users.filter((u) => {
    if (!userSearch.trim()) return true;
    const q = userSearch.trim().toLowerCase();
    return (
      (u.name || '').toLowerCase().includes(q) ||
      (u.username || '').toLowerCase().includes(q) ||
      (u.phone || '').toLowerCase().includes(q)
    );
  });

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
          {/* A1. Analytics Dashboard */}
          {activeTab === 'dashboard' && (
            <div className="dashboard-content-flow">
              <section className="welcome-banner admin-theme">
                <div className="welcome-text-wrap">
                  <h2>EcoGas Central Management Console</h2>
                  <p>
                    Conversion: <strong>{settings?.pointsPerRupee ?? 100} pts = ₹1</strong> • Yield Estimates: <strong>{settings?.biogasYieldFactor ?? 0.3} kg biogas</strong> &amp; <strong>{settings?.fertilizerYieldFactor ?? 0.45} kg fertilizer</strong> per kg verified waste
                  </p>
                </div>
                <div className="banner-quick-badge">
                  <span className="badge-pill admin">Admin Console</span>
                  <span className="badge-stat">Pending Pickups: {stats.pendingCollections}</span>
                </div>
              </section>

              <section className="stats-cards-grid-6">
                <StatCard title="Registered Customers" value={stats.totalUsers} subtitle="Excludes admin accounts" color="blue" />
                <StatCard title="Waste Submitted" value={`${stats.totalWasteSubmitted} kg`} subtitle="Estimated by customers" color="cyan" />
                <StatCard title="Verified Waste" value={`${stats.totalWasteCollected} kg`} subtitle="Suitable verified input" color="emerald" />
                <StatCard title="Est. Biogas Output" value={`${stats.biogasProduced} kg`} subtitle="Estimated from verified waste" color="amber" />
                <StatCard title="Est. Fertilizer Output" value={`${stats.fertilizerProduced} kg`} subtitle="Estimated bio-manure" color="purple" />
                <StatCard title="Points Distributed" value={stats.pointsDistributed.toLocaleString()} subtitle={`Outstanding: ₹${stats.totalOutstandingRewardValue}`} color="rose" />
              </section>

              <section className="stats-cards-grid">
                <StatCard
                  title="Withdrawals Requested"
                  value={`₹${stats.totalWithdrawalsRequested}`}
                  subtitle={`Completed Payouts: ₹${stats.totalPaymentsCompleted}`}
                  color="amber"
                />
                <StatCard
                  title="Total Orders"
                  value={stats.totalOrders}
                  subtitle={`Biogas: ${stats.totalBiogasOrders} • Fertilizer: ${stats.totalFertilizerOrders}`}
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

          {/* A2. Reports */}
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
                    <li>Total Points Issued: <strong>{stats.pointsDistributed.toLocaleString()} pts</strong></li>
                    <li>Total Completed UPI Payouts: <strong>₹{stats.totalPaymentsCompleted.toLocaleString()}</strong></li>
                  </ul>
                  <button type="button" className="save-settings-btn mt-20" onClick={handleExportReport}>
                    <span>Export ESG Compliance Report (JSON)</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* A3. Notifications */}
          {activeTab === 'notifications' && (
            <NotificationsPanel
              onUnreadChange={setUnreadNotifications}
              onToast={showToast}
            />
          )}

          {/* B. Combined Waste Management & Collection Scheduling (ONE dedicated page) */}
          {activeTab === 'waste-management' && (
            <AdminCollectionsPanel
              key={JSON.stringify(settings?.collectionScheduleConfig || {})}
              scheduleConfig={settings?.collectionScheduleConfig}
              onDashboardRefresh={refreshDashboard}
              onToast={showToast}
            />
          )}

          {/* C. Finance & Wallet (4 dedicated pages) */}
          {activeTab === 'wallet-overview' && (
            <AdminWithdrawalsPanel
              key="wallet-overview"
              view="overview"
              settings={settings}
              onDashboardRefresh={refreshDashboard}
              onToast={showToast}
            />
          )}
          {activeTab === 'withdrawal-requests' && (
            <AdminWithdrawalsPanel
              key="withdrawal-requests"
              view="requests"
              settings={settings}
              onDashboardRefresh={refreshDashboard}
              onToast={showToast}
            />
          )}
          {activeTab === 'payout-history' && (
            <AdminWithdrawalsPanel
              key="payout-history"
              view="history"
              settings={settings}
              onDashboardRefresh={refreshDashboard}
              onToast={showToast}
            />
          )}
          {activeTab === 'conversion-settings' && (
            <AdminWithdrawalsPanel
              key={`conv-${JSON.stringify(settings || {})}`}
              view="settings"
              settings={settings}
              onDashboardRefresh={refreshDashboard}
              onToast={showToast}
            />
          )}

          {/* D. Orders & Store (4 dedicated Order pages + Store Catalog) */}
          {activeTab === 'all-orders' && (
            <AdminOrdersPanel
              key="all-orders"
              view="all"
              onDashboardRefresh={refreshDashboard}
              onToast={showToast}
            />
          )}
          {activeTab === 'track-orders' && (
            <AdminOrdersPanel
              key="track-orders"
              view="track"
              onDashboardRefresh={refreshDashboard}
              onToast={showToast}
            />
          )}
          {activeTab === 'biogas-purchases' && (
            <AdminOrdersPanel
              key="biogas-purchases"
              view="biogas"
              onDashboardRefresh={refreshDashboard}
              onToast={showToast}
            />
          )}
          {activeTab === 'fertilizer-purchases' && (
            <AdminOrdersPanel
              key="fertilizer-purchases"
              view="fertilizer"
              onDashboardRefresh={refreshDashboard}
              onToast={showToast}
            />
          )}
          {activeTab === 'store-catalog' && (
            <AdminStorePanel onToast={showToast} />
          )}

          {/* E1. Users (Strictly Customers — Admin accounts excluded on backend & UI) */}
          {activeTab === 'users' && (
            <div className="page-section">
              <div className="section-header-flex">
                <div>
                  <h2>Customer Directory &amp; Accounts</h2>
                  <p className="card-caption">Registered customer accounts only (administrators excluded).</p>
                </div>
                <input
                  type="search"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search customer name, username, phone..."
                  className="custom-form-input compact-search"
                />
              </div>
              <div className="tracker-card">
                {filteredCustomers.length === 0 ? (
                  <p className="timeline-empty">No customer accounts found.</p>
                ) : (
                  <div className="table-responsive">
                    <table className="custom-table">
                      <thead>
                        <tr>
                          <th>Customer</th>
                          <th>Username / Phone</th>
                          <th className="text-right">Verified Waste</th>
                          <th className="text-right">Points (Rupee Eq.)</th>
                          <th>Status</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredCustomers.map((u) => (
                          <tr key={u.id}>
                            <td>
                              <strong>{u.name}</strong>
                              <div className="text-dim small-text">{u.location}</div>
                            </td>
                            <td>
                              <div>@{u.username}</div>
                              <div className="text-dim small-text">{u.phone}</div>
                            </td>
                            <td className="text-right"><strong>{u.verifiedWasteKg} kg</strong></td>
                            <td className="text-right">
                              <span className="points-plus">{(u.points ?? 0).toLocaleString()} pts</span>
                              <div className="text-dim small-text">₹{u.equivalentRupees ?? 0}</div>
                            </td>
                            <td>
                              <span className={`status-badge-chip ${u.status === 'Active' ? 'chip-green' : 'chip-red'}`}>
                                {u.status}
                              </span>
                            </td>
                            <td>
                              <button
                                type="button"
                                className="tbl-btn toggle"
                                onClick={() => handleToggleUserStatus(u.id)}
                              >
                                {u.status === 'Active' ? 'Suspend' : 'Activate'}
                              </button>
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

          {/* E2. Customer Care Portal */}
          {activeTab === 'customer-care' && (
            <SupportSection
              role="admin"
              onUnreadChange={setUnreadSupport}
              onToast={showToast}
            />
          )}

          {/* F1. Production Estimates */}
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

          {/* F2. Biogas Deliveries (Uses unified Order database) */}
          {activeTab === 'deliveries' && (
            <div className="page-section">
              <div className="section-header">
                <div>
                  <h2>Biogas Deliveries</h2>
                  <p>Dispatch &amp; delivery management for clean bio-CNG orders from the unified Order database.</p>
                </div>
              </div>
              <div className="tracker-card">
                {deliveries.length === 0 ? (
                  <p className="timeline-empty">No biogas orders placed yet.</p>
                ) : (
                  <div className="table-responsive">
                    <table className="custom-table">
                      <thead>
                        <tr>
                          <th>Order ID</th>
                          <th>Customer</th>
                          <th>Products</th>
                          <th>Amount</th>
                          <th>Destination</th>
                          <th>Update Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {deliveries.map((deliv) => (
                          <tr key={deliv.id}>
                            <td><strong>{deliv.orderId}</strong></td>
                            <td>{deliv.customerName}</td>
                            <td className="small-text">{deliv.productSummary}</td>
                            <td><strong>₹{deliv.totalAmount}</strong></td>
                            <td className="small-text">{deliv.deliveryAddress}</td>
                            <td>
                              <select
                                value={deliv.deliveryStatus}
                                onChange={(e) => handleDeliveryStatusChange(deliv.id, e.target.value)}
                                className="status-select sel-green"
                              >
                                {ORDER_TIMELINE_STEPS.map((st) => (
                                  <option key={st} value={st}>{st}</option>
                                ))}
                                <option value="Cancelled">Cancelled</option>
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
        </main>
      </div>
    </div>
  );
}
