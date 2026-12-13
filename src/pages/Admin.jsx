import { useEffect, useState } from 'react';
import { api } from '../api.js';
import Sidebar from '../components/Sidebar.jsx';
import Topbar from '../components/Topbar.jsx';
import StatCard from '../components/StatCard.jsx';
import Notification from '../components/Notification.jsx';
import {
  initialAdminStats,
  initialAdminWasteContributions,
  initialProductionMetrics,
  productionMonthlyData,
  initialDeliveries,
  initialAdminUsers,
} from '../data/mockData.js';

const readAdminValue = (key, fallback) => {
  try {
    const storedValue = localStorage.getItem(`ecoGasAdmin.${key}`);
    return storedValue === null ? fallback : JSON.parse(storedValue);
  } catch {
    return fallback;
  }
};

const writeAdminValue = (key, value) => {
  localStorage.setItem(`ecoGasAdmin.${key}`, JSON.stringify(value));
};

export default function Admin() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [toast, setToast] = useState(null);

  // Admin Stats State
  const [stats, setStats] = useState(initialAdminStats);

  // Reward Settings State (editable)
  const [rewardRate, setRewardRate] = useState(() => readAdminValue('rewardRate', 150)); // Points / Kg
  const [pointsPerRupee, setPointsPerRupee] = useState(() => readAdminValue('pointsPerRupee', 100)); // 100 points = ₹100
  const [editRateInput, setEditRateInput] = useState('150');
  const [editPointValueInput, setEditPointValueInput] = useState('100');

  // Waste Contributions State
  const [contributions, setContributions] = useState(() => readAdminValue('contributions', initialAdminWasteContributions));

  // Biogas Production Metrics
  const [productionMetrics] = useState(initialProductionMetrics);

  // Delivery Management State
  const [deliveries, setDeliveries] = useState(() => readAdminValue('deliveries', initialDeliveries));

  // User Management State
  const [users, setUsers] = useState(() => readAdminValue('users', initialAdminUsers));

  useEffect(() => {
    writeAdminValue('rewardRate', rewardRate);
    writeAdminValue('pointsPerRupee', pointsPerRupee);
    writeAdminValue('contributions', contributions);
    writeAdminValue('deliveries', deliveries);
    writeAdminValue('users', users);
  }, [rewardRate, pointsPerRupee, contributions, deliveries, users]);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    let active = true;
    api.getAdminDashboard().then((dashboard) => {
      if (!active) return;
      setStats(dashboard.stats);
      setRewardRate(dashboard.settings.rewardRate);
      setPointsPerRupee(dashboard.settings.pointsPerRupee);
      setEditRateInput(String(dashboard.settings.rewardRate));
      setEditPointValueInput(String(dashboard.settings.pointsPerRupee));
      setContributions(dashboard.contributions);
      setDeliveries(dashboard.deliveries);
      setUsers(dashboard.users);
    }).catch(() => {
      showToast('Backend unavailable. Showing saved local admin data.', 'error');
    });
    return () => { active = false; };
  }, []);

  // Handle Reward Settings Update
  const handleSaveRewardSettings = (e) => {
    e.preventDefault();
    const rate = parseInt(editRateInput, 10);
    const pValue = parseInt(editPointValueInput, 10);

    if (!Number.isFinite(rate) || rate <= 0) {
      showToast('Please enter a valid reward rate.', 'error');
      return;
    }

    if (!Number.isFinite(pValue) || pValue <= 0) {
      showToast('Please enter a valid point value.', 'error');
      return;
    }

    setRewardRate(rate);
    setPointsPerRupee(pValue);
    api.updateSettings({ rewardRate: rate, pointsPerRupee: pValue })
      .then(() => showToast(`Reward settings updated! Rate: ${rate} Pts/kg, Value: ${pValue} Pts = ₹${pValue}`, 'success'))
      .catch(() => showToast('Settings saved locally, but the backend could not be reached.', 'error'));
  };

  // Update Contribution Status
  const handleUpdateContributionStatus = (id, newStatus) => {
    setContributions((prev) =>
      prev.map((c) => (c.id === id ? { ...c, status: newStatus } : c))
    );
    api.updateContribution(id, newStatus)
      .then(() => showToast(`Contribution #${id} marked as ${newStatus}!`, 'success'))
      .catch(() => showToast('Contribution changed locally, but the backend could not be reached.', 'error'));
  };

  // Update Delivery Status
  const handleDeliveryStatusChange = (orderId, newStatus) => {
    setDeliveries((prev) =>
      prev.map((d) => (d.id === orderId ? { ...d, status: newStatus } : d))
    );
    api.updateDelivery(orderId, newStatus)
      .then(() => showToast(`Order #${orderId} status changed to "${newStatus}"!`, 'success'))
      .catch(() => showToast('Delivery changed locally, but the backend could not be reached.', 'error'));
  };

  // Toggle User Status
  const handleToggleUserStatus = (userId) => {
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id === userId) {
          const nextStatus = u.status === 'Active' ? 'Suspended' : 'Active';
          api.updateUser(userId, nextStatus)
            .then(() => showToast(`User ${u.name} status updated to ${nextStatus}.`, 'success'))
            .catch(() => showToast('User changed locally, but the backend could not be reached.', 'error'));
          return { ...u, status: nextStatus };
        }
        return u;
      })
    );
  };

  return (
    <div className="app-layout">
      {toast && <Notification message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      <Sidebar
        role="admin"
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />

      <div className="app-main-content">
        <Topbar
          role="admin"
          userName="Pushya (Admin)"
          onToggleMobile={() => setMobileOpen(!mobileOpen)}
        />

        <main className="page-body">
          {/* Main Dashboard Overview */}
          {activeTab === 'dashboard' && (
            <div className="dashboard-content-flow">
              {/* Admin Banner */}
              <section className="welcome-banner admin-theme">
                <div className="welcome-text-wrap">
                  <h2>EcoGas Central Management Console 🛠️</h2>
                  <p>
                    Bio-methane Grid Monitoring • Operational Reward Rate: <strong>{rewardRate} Pts/kg</strong>
                  </p>
                </div>
                <div className="banner-quick-badge">
                  <span className="badge-pill admin">⚡ Super Admin Privileges</span>
                  <span className="badge-stat">Zero-Waste Grid Live</span>
                </div>
              </section>

              {/* 6 Admin Stats */}
              <section className="stats-cards-grid-6">
                <StatCard
                  title="Total Users"
                  value={stats.totalUsers}
                  subtitle="Verified producers & buyers"
                  trend="+14%"
                  color="blue"
                  icon={
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                      <circle cx="9" cy="7" r="4" />
                    </svg>
                  }
                />
                <StatCard
                  title="Total Waste Collected"
                  value={`${stats.totalWasteCollected.toLocaleString()} kg`}
                  subtitle="Aggregate feedstock"
                  trend="+22%"
                  color="emerald"
                  icon={
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="23 4 23 10 17 10" />
                      <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
                    </svg>
                  }
                />
                <StatCard
                  title="Biogas Produced"
                  value={`${stats.biogasProduced.toLocaleString()} kg`}
                  subtitle="Compressed clean fuel"
                  trend="+19%"
                  color="cyan"
                  icon={
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
                    </svg>
                  }
                />
                <StatCard
                  title="Points Distributed"
                  value={stats.pointsDistributed.toLocaleString()}
                  subtitle="Green incentive credits"
                  trend="+35%"
                  color="amber"
                  icon={
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <circle cx="12" cy="8" r="7" />
                      <polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88" />
                    </svg>
                  }
                />
                <StatCard
                  title="Total Orders"
                  value={stats.totalOrders}
                  subtitle="Cylinder bookings completed"
                  trend="+8 this week"
                  color="purple"
                  icon={
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <circle cx="9" cy="21" r="1" />
                      <circle cx="20" cy="21" r="1" />
                      <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                    </svg>
                  }
                />
                <StatCard
                  title="Pending Deliveries"
                  value={stats.pendingDeliveries}
                  subtitle="Requires dispatch dispatching"
                  trend="Requires action"
                  color="rose"
                  icon={
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="1" y="3" width="15" height="13" />
                      <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
                      <circle cx="5.5" cy="18.5" r="2.5" />
                      <circle cx="18.5" cy="18.5" r="2.5" />
                    </svg>
                  }
                />
              </section>

              {/* 2-Column: Reward Settings Card & Biogas Production Snapshot */}
              <div className="dashboard-columns-grid">
                {/* Reward Settings Card */}
                <div className="tracker-card reward-settings-card">
                  <div className="card-header-flex">
                    <div>
                      <h3>⭐ Reward Settings</h3>
                      <p className="card-caption">Configure dynamic green reward points and redemption values</p>
                    </div>
                    <span className="live-pill">Active Rate</span>
                  </div>

                  <form onSubmit={handleSaveRewardSettings} className="reward-settings-form">
                    <div className="form-group-block">
                      <label htmlFor="adm-reward-rate">Reward Rate</label>
                      <div className="input-with-suffix">
                        <input
                          id="adm-reward-rate"
                          type="number"
                          value={editRateInput}
                          onChange={(e) => setEditRateInput(e.target.value)}
                          required
                          className="custom-form-input"
                        />
                        <span className="input-suffix">Points / Kg</span>
                      </div>
                      <span className="field-hint">
                        Current: <strong>{rewardRate} Points per 1 kg bio-waste</strong>
                      </span>
                    </div>

                    <div className="form-group-block">
                      <label htmlFor="adm-point-val">Point Value</label>
                      <div className="input-with-suffix">
                        <input
                          id="adm-point-val"
                          type="number"
                          value={editPointValueInput}
                          onChange={(e) => setEditPointValueInput(e.target.value)}
                          required
                          className="custom-form-input"
                        />
                        <span className="input-suffix">Pts = ₹{pointsPerRupee}</span>
                      </div>
                      <span className="field-hint">
                        Current: <strong>{pointsPerRupee} Points = ₹{pointsPerRupee}</strong>
                      </span>
                    </div>

                    <button type="submit" className="save-settings-btn">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                        <polyline points="17 21 17 13 7 13 7 21" />
                        <polyline points="7 3 7 8 15 8" />
                      </svg>
                      <span>Update Reward Settings</span>
                    </button>
                  </form>
                </div>

                {/* Biogas Production Snapshot */}
                <div className="tracker-card production-snapshot-card">
                  <div className="card-header-flex">
                    <div>
                      <h3>🔥 Biogas Production</h3>
                      <p className="card-caption">Digester yields & bio-fertilizer output</p>
                    </div>
                    <span className="status-badge-chip chip-green">Optimal 55°C</span>
                  </div>

                  <div className="production-three-metrics">
                    <div className="prod-box">
                      <span className="prod-lbl">Waste Processed</span>
                      <strong className="prod-val">{productionMetrics.wasteProcessed.toLocaleString()} kg</strong>
                    </div>
                    <div className="prod-box">
                      <span className="prod-lbl">Biogas Produced</span>
                      <strong className="prod-val text-cyan">{productionMetrics.biogasProduced.toLocaleString()} kg</strong>
                    </div>
                    <div className="prod-box">
                      <span className="prod-lbl">Bio-Fertilizer</span>
                      <strong className="prod-val text-emerald">{productionMetrics.bioFertilizer.toLocaleString()} kg</strong>
                    </div>
                  </div>

                  {/* Monthly Production Chart */}
                  <div className="admin-production-chart">
                    <span className="chart-subhead">Monthly Bio-waste vs. Biogas Output</span>
                    <div className="production-bar-chart">
                      {productionMonthlyData.map((d) => (
                        <div key={d.month} className="prod-bar-col">
                          <div className="bar-dual-bars">
                            <div
                              className="bar-waste"
                              style={{ height: `${(d.waste / 1300) * 100}%` }}
                              title={`Waste: ${d.waste} kg`}
                            ></div>
                            <div
                              className="bar-biogas"
                              style={{ height: `${(d.biogas / 500) * 100}%` }}
                              title={`Biogas: ${d.biogas} kg`}
                            ></div>
                          </div>
                          <span className="prod-month-label">{d.month}</span>
                        </div>
                      ))}
                    </div>
                    <div className="chart-dual-legend">
                      <span className="legend-entry"><span className="legend-box waste-box"></span> Waste (kg)</span>
                      <span className="legend-entry"><span className="legend-box biogas-box"></span> Biogas (kg)</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Waste Contributions Table */}
              <div className="tracker-card">
                <div className="card-header-flex">
                  <div>
                    <h3>♻️ Waste Contributions Management</h3>
                    <p className="card-caption">Review user submissions, verify weights, and credit points</p>
                  </div>
                  <span className="count-tag">{contributions.length} Submissions</span>
                </div>

                <div className="table-responsive">
                  <table className="custom-table">
                    <thead>
                      <tr>
                        <th>User</th>
                        <th>Waste Type</th>
                        <th className="text-right">Quantity</th>
                        <th className="text-right">Points</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {contributions.map((row) => (
                        <tr key={row.id}>
                          <td>
                            <div className="user-cell">
                              <div className="user-avatar-sm">{row.user.charAt(0)}</div>
                              <strong>{row.user}</strong>
                            </div>
                          </td>
                          <td>{row.waste}</td>
                          <td className="text-right">
                            <strong>{row.quantity} kg</strong>
                          </td>
                          <td className="text-right">
                            <span className="points-plus">+{row.points}</span>
                          </td>
                          <td>
                            <span
                              className={`status-badge-chip ${
                                row.status === 'Approved'
                                  ? 'chip-green'
                                  : row.status === 'Collected'
                                  ? 'chip-blue'
                                  : row.status === 'Rejected'
                                  ? 'chip-red'
                                  : 'chip-amber'
                              }`}
                            >
                              {row.status}
                            </span>
                          </td>
                          <td>
                            <div className="action-buttons-row">
                              {row.status !== 'Approved' && (
                                <button
                                  type="button"
                                  className="tbl-btn approve"
                                  onClick={() => handleUpdateContributionStatus(row.id, 'Approved')}
                                  title="Approve Submission"
                                >
                                  Approve
                                </button>
                              )}
                              {row.status !== 'Collected' && (
                                <button
                                  type="button"
                                  className="tbl-btn collect"
                                  onClick={() => handleUpdateContributionStatus(row.id, 'Collected')}
                                  title="Mark as Collected"
                                >
                                  Mark Collected
                                </button>
                              )}
                              {row.status !== 'Rejected' && (
                                <button
                                  type="button"
                                  className="tbl-btn reject"
                                  onClick={() => handleUpdateContributionStatus(row.id, 'Rejected')}
                                  title="Reject Submission"
                                >
                                  Reject
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Delivery Management Table */}
              <div className="tracker-card">
                <div className="card-header-flex">
                  <div>
                    <h3>🚚 Delivery Management</h3>
                    <p className="card-caption">Manage cylinder dispatch stages and delivery logistics</p>
                  </div>
                  <div className="card-header-actions">
                    <span className="count-tag">{deliveries.length} Shipments</span>
                    <button
                      type="button"
                      className="view-all-btn"
                      onClick={() => setActiveTab('deliveries')}
                    >
                      View All Orders &rarr;
                    </button>
                  </div>
                </div>

                <div className="table-responsive">
                  <table className="custom-table">
                    <thead>
                      <tr>
                        <th>Order ID</th>
                        <th>User</th>
                        <th>Quantity</th>
                        <th>Amount</th>
                        <th>Destination</th>
                        <th>Status Dropdown</th>
                      </tr>
                    </thead>
                    <tbody>
                      {deliveries.map((deliv) => (
                        <tr key={deliv.id}>
                          <td>
                            <span className="order-id-badge">{deliv.id}</span>
                          </td>
                          <td>
                            <strong>{deliv.user}</strong>
                          </td>
                          <td>{deliv.quantity}</td>
                          <td>
                            <strong>{deliv.amount}</strong>
                          </td>
                          <td className="text-dim">{deliv.destination}</td>
                          <td>
                            <select
                              value={deliv.status}
                              onChange={(e) => handleDeliveryStatusChange(deliv.id, e.target.value)}
                              className={`status-select ${
                                deliv.status === 'Delivered'
                                  ? 'sel-green'
                                  : deliv.status === 'Dispatched'
                                  ? 'sel-blue'
                                  : deliv.status === 'Out for Delivery'
                                  ? 'sel-purple'
                                  : 'sel-amber'
                              }`}
                            >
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
              </div>

              {/* User Management Table */}
              <div className="tracker-card">
                <div className="card-header-flex">
                  <div>
                    <h3>👥 User Management</h3>
                    <p className="card-caption">Registered bio-waste contributor institutions and entities</p>
                  </div>
                  <span className="count-tag">{users.length} Enrolled Entities</span>
                </div>

                <div className="table-responsive">
                  <table className="custom-table">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Organization</th>
                        <th className="text-right">Total Waste</th>
                        <th className="text-right">Points</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {users.map((u) => (
                        <tr key={u.id}>
                          <td>
                            <div className="user-cell">
                              <div className="user-avatar-sm">{u.name.charAt(0)}</div>
                              <strong>{u.name}</strong>
                            </div>
                          </td>
                          <td>{u.organization}</td>
                          <td className="text-right">
                            <strong>{u.waste} kg</strong>
                          </td>
                          <td className="text-right">
                            <span className="points-plus">{u.points.toLocaleString()} pts</span>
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
              </div>
            </div>
          )}

          {/* Sub-Tab Views for Admin */}
          {activeTab === 'users' && (
            <div className="page-section">
              <div className="section-header">
                <div>
                  <h2>👥 User Directory & Accounts</h2>
                  <p>Manage all registered consumers, institutions, and waste contribution volume.</p>
                </div>
              </div>
              <div className="tracker-card">
                <div className="table-responsive">
                  <table className="custom-table">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Organization</th>
                        <th className="text-right">Waste (kg)</th>
                        <th className="text-right">Points</th>
                        <th>Status</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {users.map((u) => (
                        <tr key={u.id}>
                          <td><strong>{u.name}</strong></td>
                          <td>{u.organization}</td>
                          <td className="text-right"><strong>{u.waste} kg</strong></td>
                          <td className="text-right"><span className="points-plus">{u.points.toLocaleString()}</span></td>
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
                              {u.status === 'Active' ? 'Deactivate' : 'Activate'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'contributions' && (
            <div className="page-section">
              <div className="section-header">
                <div>
                  <h2>♻️ Waste Contributions Review</h2>
                  <p>Approve or mark organic waste contributions collected from clients.</p>
                </div>
              </div>
              <div className="tracker-card">
                <div className="table-responsive">
                  <table className="custom-table">
                    <thead>
                      <tr>
                        <th>User</th>
                        <th>Waste</th>
                        <th className="text-right">Quantity</th>
                        <th className="text-right">Points</th>
                        <th>Status</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {contributions.map((c) => (
                        <tr key={c.id}>
                          <td><strong>{c.user}</strong></td>
                          <td>{c.waste}</td>
                          <td className="text-right"><strong>{c.quantity} kg</strong></td>
                          <td className="text-right"><span className="points-plus">+{c.points}</span></td>
                          <td>
                            <span className={`status-badge-chip ${c.status === 'Approved' ? 'chip-green' : c.status === 'Collected' ? 'chip-blue' : 'chip-amber'}`}>
                              {c.status}
                            </span>
                          </td>
                          <td>
                            <div className="action-buttons-row">
                              <button type="button" className="tbl-btn approve" onClick={() => handleUpdateContributionStatus(c.id, 'Approved')}>Approve</button>
                              <button type="button" className="tbl-btn collect" onClick={() => handleUpdateContributionStatus(c.id, 'Collected')}>Mark Collected</button>
                              <button type="button" className="tbl-btn reject" onClick={() => handleUpdateContributionStatus(c.id, 'Rejected')}>Reject</button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'reward-settings' && (
            <div className="page-section">
              <div className="section-header">
                <div>
                  <h2>⭐ Reward Rate & Redemption Settings</h2>
                  <p>Modify points allocated per kilogram of bio-waste submitted.</p>
                </div>
              </div>
              <div className="tracker-card reward-settings-card max-w-700">
                <form onSubmit={handleSaveRewardSettings} className="reward-settings-form">
                  <div className="form-group-block">
                    <label htmlFor="pg-adm-rate">Reward Rate (Points / Kg)</label>
                    <input
                      id="pg-adm-rate"
                      type="number"
                      value={editRateInput}
                      onChange={(e) => setEditRateInput(e.target.value)}
                      className="custom-form-input"
                    />
                  </div>
                  <div className="form-group-block">
                    <label htmlFor="pg-adm-pts">Point Redemption (100 Pts = ₹X)</label>
                    <input
                      id="pg-adm-pts"
                      type="number"
                      value={editPointValueInput}
                      onChange={(e) => setEditPointValueInput(e.target.value)}
                      className="custom-form-input"
                    />
                  </div>
                  <button type="submit" className="save-settings-btn">
                    <span>Save Reward Settings</span>
                  </button>
                </form>
              </div>
            </div>
          )}

          {activeTab === 'production' && (
            <div className="page-section">
              <div className="section-header">
                <div>
                  <h2>🔥 Biogas Production Analytics</h2>
                  <p>Digester performance, biomass throughput, and refined methane production.</p>
                </div>
              </div>

              <div className="production-three-metrics mb-24">
                <div className="prod-box">
                  <span className="prod-lbl">Waste Processed</span>
                  <strong className="prod-val">{productionMetrics.wasteProcessed.toLocaleString()} kg</strong>
                </div>
                <div className="prod-box">
                  <span className="prod-lbl">Biogas Produced</span>
                  <strong className="prod-val text-cyan">{productionMetrics.biogasProduced.toLocaleString()} kg</strong>
                </div>
                <div className="prod-box">
                  <span className="prod-lbl">Bio-Fertilizer</span>
                  <strong className="prod-val text-emerald">{productionMetrics.bioFertilizer.toLocaleString()} kg</strong>
                </div>
              </div>

              <div className="tracker-card">
                <h4>Monthly Production Trend</h4>
                <div className="production-bar-chart mt-20">
                  {productionMonthlyData.map((d) => (
                    <div key={d.month} className="prod-bar-col">
                      <div className="bar-dual-bars">
                        <div className="bar-waste" style={{ height: `${(d.waste / 1300) * 100}%` }}></div>
                        <div className="bar-biogas" style={{ height: `${(d.biogas / 500) * 100}%` }}></div>
                      </div>
                      <span className="prod-month-label">{d.month}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {(activeTab === 'deliveries' || activeTab === 'orders') && (
            <div className="page-section">
              <div className="section-header">
                <div>
                  <h2>🚚 Cylinder Delivery Management</h2>
                  <p>Update dispatch status for all orders in transit.</p>
                </div>
              </div>
              <div className="tracker-card">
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
                          <td>{deliv.quantity}</td>
                          <td><strong>{deliv.amount}</strong></td>
                          <td>{deliv.destination}</td>
                          <td>
                            <select
                              value={deliv.status}
                              onChange={(e) => handleDeliveryStatusChange(deliv.id, e.target.value)}
                              className="status-select sel-green"
                            >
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
              </div>
            </div>
          )}

          {activeTab === 'reports' && (
            <div className="page-section">
              <div className="section-header">
                <div>
                  <h2>📊 Reports & Environmental Audits</h2>
                  <p>Generate sustainability compliance reports and municipal waste diversion records.</p>
                </div>
              </div>
              <div className="tracker-card">
                <div className="reports-summary-box">
                  <h4>2026 Environmental Audit Snapshot</h4>
                  <ul className="reports-list">
                    <li>Total Methane Prevented from Atmosphere: <strong>12,480 m³</strong></li>
                    <li>Equivalent Fossil LPG Displaced: <strong>1,620 kg</strong></li>
                    <li>Landfill Space Saved: <strong>48.5 metric tons</strong></li>
                    <li>Municipal Subsidy Credit Entitlement: <strong>₹ 2,42,500</strong></li>
                  </ul>
                  <button
                    type="button"
                    className="save-settings-btn mt-20"
                    onClick={() => showToast('ESG Compliance Report exported as PDF.', 'success')}
                  >
                    <span>Export ESG Compliance Report</span>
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
