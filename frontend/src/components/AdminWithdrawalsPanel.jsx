import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { DEFAULT_WASTE_RATES } from '../data/mockData.js';

export function AdminWithdrawalsPanel({
  view = 'overview', // 'overview' | 'requests' | 'history' | 'settings'
  settings,
  onDashboardRefresh,
  onToast,
}) {
  const [withdrawals, setWithdrawals] = useState([]);
  const [userWallets, setUserWallets] = useState([]);
  const [financeStats, setFinanceStats] = useState({
    totalPointsIssued: 0,
    totalOutstandingRewardValue: 0,
    pendingWithdrawals: { count: 0, amount: 0 },
    approvedWithdrawals: { count: 0, amount: 0 },
    completedPayouts: { count: 0, amount: 0 },
    rejectedWithdrawals: { count: 0, amount: 0 },
  });
  const [loading, setLoading] = useState(true);
  const [customerSearch, setCustomerSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  // Action dialog inputs
  const [selectedWithdrawal, setSelectedWithdrawal] = useState(null);
  const [actionType, setActionType] = useState(''); // 'approve' | 'processing' | 'mark_paid' | 'reject'
  const [txRef, setTxRef] = useState('');
  const [remarks, setRemarks] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  // Conversion & rate settings form
  const [pointsPerRupee, setPointsPerRupee] = useState(settings?.pointsPerRupee ?? 100);
  const [minWithdrawalRupees, setMinWithdrawalRupees] = useState(settings?.minWithdrawalRupees ?? 50);
  const [wasteRates, setWasteRates] = useState(settings?.wasteRates || DEFAULT_WASTE_RATES);
  const [biogasFactor, setBiogasFactor] = useState(settings?.biogasYieldFactor ?? 0.3);
  const [fertFactor, setFertFactor] = useState(settings?.fertilizerYieldFactor ?? 0.45);
  const [deliveryCharge, setDeliveryCharge] = useState(settings?.deliveryCharge ?? 40);

  const loadFinance = useCallback(() => {
    return api.getAdminWithdrawals({
      search: customerSearch,
      status: statusFilter,
    })
      .then((res) => {
        setWithdrawals(res.withdrawals || []);
        setUserWallets(res.userWallets || []);
        if (res.stats) setFinanceStats(res.stats);
      })
      .catch((error) => {
        if (onToast) onToast(error.message || 'Could not load finance & wallet data.', 'error');
      })
      .finally(() => {
        setLoading(false);
      });
  }, [customerSearch, onToast, statusFilter]);

  useEffect(() => {
    loadFinance();
  }, [loadFinance]);

  const handleSubmitAction = async (e) => {
    e.preventDefault();
    if (!selectedWithdrawal || !actionType) return;
    setIsProcessing(true);
    try {
      const res = await api.processWithdrawal(selectedWithdrawal.id, {
        action: actionType,
        transactionRef: txRef.trim(),
        rejectionReason: actionType === 'reject' ? remarks.trim() : '',
        adminRemarks: remarks.trim(),
      });
      setSelectedWithdrawal(null);
      setActionType('');
      setTxRef('');
      setRemarks('');
      if (onToast) onToast(res.message, 'success');
      await loadFinance();
      if (onDashboardRefresh) await onDashboardRefresh();
    } catch (error) {
      if (onToast) onToast(error.message || 'Action failed.', 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSaveConversionSettings = async (e) => {
    e.preventDefault();
    setIsProcessing(true);
    try {
      const res = await api.updateAdminConfig({
        pointsPerRupee: Number(pointsPerRupee),
        minWithdrawalRupees: Number(minWithdrawalRupees),
        wasteRates,
        biogasYieldFactor: Number(biogasFactor),
        fertilizerYieldFactor: Number(fertFactor),
        deliveryCharge: Number(deliveryCharge),
      });
      if (onDashboardRefresh) await onDashboardRefresh();
      await loadFinance();
      if (onToast) onToast(res.message || 'Conversion & rate settings updated.', 'success');
    } catch (error) {
      if (onToast) onToast(error.message || 'Could not save conversion settings.', 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const getBadgeClass = (st) => {
    if (st === 'Paid' || st === 'Approved') return 'chip-green';
    if (st === 'Rejected') return 'chip-red';
    if (st === 'Processing') return 'chip-blue';
    return 'chip-amber';
  };

  const payoutHistoryList = withdrawals.filter((w) => ['Paid', 'Rejected'].includes(w.status));

  return (
    <div className="page-section">
      {/* Page Header */}
      <div className="section-header">
        <div>
          <h2>
            {view === 'overview' && 'Finance & Wallet Overview'}
            {view === 'requests' && 'Withdrawal Requests Management'}
            {view === 'history' && 'Payout History & Audit Trail'}
            {view === 'settings' && 'Points Conversion & Rate Settings'}
          </h2>
          <p>
            {view === 'overview' && 'Monitor customer reward points, rupee liabilities, and payout metrics across all registered customers.'}
            {view === 'requests' && 'Verify customer UPI IDs, approve or reject withdrawal requests, and record manual UPI transfer references.'}
            {view === 'history' && 'Complete historical ledger of completed UPI payouts and rejected/refunded requests.'}
            {view === 'settings' && 'Configure points-to-rupee conversion rate, minimum withdrawal threshold, waste rates, and yield assumptions.'}
          </p>
        </div>
      </div>

      {/* Finance KPI Stats (Overview & Requests) */}
      {(view === 'overview' || view === 'requests') && (
        <section className="stats-cards-grid-6 mb-20">
          <div className="stat-card stat-card-emerald">
            <div className="stat-card-header"><span className="stat-card-title">Total Points Issued</span></div>
            <div className="stat-card-body">
              <div className="stat-card-value">{financeStats.totalPointsIssued.toLocaleString()}</div>
              <div className="stat-card-subtitle">Across verified customers</div>
            </div>
          </div>
          <div className="stat-card stat-card-cyan">
            <div className="stat-card-header"><span className="stat-card-title">Outstanding Reward Value</span></div>
            <div className="stat-card-body">
              <div className="stat-card-value">₹{financeStats.totalOutstandingRewardValue.toLocaleString()}</div>
              <div className="stat-card-subtitle">Dynamic @ {pointsPerRupee} pts = ₹1</div>
            </div>
          </div>
          <div className="stat-card stat-card-amber">
            <div className="stat-card-header"><span className="stat-card-title">Pending Withdrawals</span></div>
            <div className="stat-card-body">
              <div className="stat-card-value">₹{financeStats.pendingWithdrawals.amount.toLocaleString()}</div>
              <div className="stat-card-subtitle">{financeStats.pendingWithdrawals.count} requests</div>
            </div>
          </div>
          <div className="stat-card stat-card-blue">
            <div className="stat-card-header"><span className="stat-card-title">Approved / Processing</span></div>
            <div className="stat-card-body">
              <div className="stat-card-value">₹{financeStats.approvedWithdrawals.amount.toLocaleString()}</div>
              <div className="stat-card-subtitle">{financeStats.approvedWithdrawals.count} queued</div>
            </div>
          </div>
          <div className="stat-card stat-card-purple">
            <div className="stat-card-header"><span className="stat-card-title">Completed Payouts</span></div>
            <div className="stat-card-body">
              <div className="stat-card-value">₹{financeStats.completedPayouts.amount.toLocaleString()}</div>
              <div className="stat-card-subtitle">{financeStats.completedPayouts.count} paid</div>
            </div>
          </div>
          <div className="stat-card stat-card-rose">
            <div className="stat-card-header"><span className="stat-card-title">Rejected Withdrawals</span></div>
            <div className="stat-card-body">
              <div className="stat-card-value">₹{financeStats.rejectedWithdrawals.amount.toLocaleString()}</div>
              <div className="stat-card-subtitle">{financeStats.rejectedWithdrawals.count} refunded</div>
            </div>
          </div>
        </section>
      )}

      {/* Action Modal/Panel */}
      {selectedWithdrawal && (
        <div className="tracker-card mb-20">
          <div className="card-header-flex">
            <div>
              <h3>
                {actionType === 'approve' && `Approve Withdrawal #${selectedWithdrawal.requestId}`}
                {actionType === 'processing' && `Mark Processing #${selectedWithdrawal.requestId}`}
                {actionType === 'mark_paid' && `Verify Manual UPI Transfer & Mark Paid #${selectedWithdrawal.requestId}`}
                {actionType === 'reject' && `Reject Withdrawal & Refund Points #${selectedWithdrawal.requestId}`}
              </h3>
              <p className="card-caption">
                Customer: <strong>{selectedWithdrawal.userName}</strong> • UPI: <strong>{selectedWithdrawal.upiId}</strong> • Amount: <strong>₹{selectedWithdrawal.amount}</strong> ({selectedWithdrawal.pointsRedeemed.toLocaleString()} pts)
              </p>
            </div>
            <button type="button" className="tbl-btn reject" onClick={() => setSelectedWithdrawal(null)}>Cancel</button>
          </div>

          <form onSubmit={handleSubmitAction} className="add-waste-form">
            {actionType === 'mark_paid' && (
              <div className="form-group-block">
                <label htmlFor="wd-ref">Verified UPI Payment Reference / UTR ID</label>
                <input
                  id="wd-ref"
                  type="text"
                  value={txRef}
                  onChange={(e) => setTxRef(e.target.value)}
                  placeholder="Enter bank/UPI UTR reference ID"
                  required
                  className="custom-form-input"
                />
              </div>
            )}

            <div className="form-group-block">
              <label htmlFor="wd-rem">
                {actionType === 'reject' ? 'Rejection Reason / Admin Remarks (Required)' : 'Admin Remarks (Optional)'}
              </label>
              <input
                id="wd-rem"
                type="text"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder={actionType === 'reject' ? 'Reason for rejection (points will be refunded)' : 'Notes for audit log...'}
                required={actionType === 'reject'}
                className="custom-form-input"
              />
            </div>

            <button type="submit" className="tbl-btn approve" disabled={isProcessing}>
              {isProcessing ? 'Processing...' : 'Confirm Action'}
            </button>
          </form>
        </div>
      )}

      {/* VIEW 1: Wallet Overview (Customer Wallets) */}
      {view === 'overview' && (
        <div className="tracker-card">
          <div className="card-header-flex">
            <div>
              <h3>Customer Wallet Balances</h3>
              <p className="card-caption">Showing registered customer accounts only (administrators excluded)</p>
            </div>
            <input
              type="search"
              value={customerSearch}
              onChange={(e) => setCustomerSearch(e.target.value)}
              placeholder="Search customer name, username, phone..."
              className="custom-form-input compact-search"
            />
          </div>
          {loading ? (
            <p className="timeline-empty">Loading customer wallets...</p>
          ) : userWallets.length === 0 ? (
            <p className="timeline-empty">No customer accounts found.</p>
          ) : (
            <div className="table-responsive">
              <table className="custom-table">
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th className="text-right">Verified Waste</th>
                    <th className="text-right">Available Points</th>
                    <th className="text-right">Reserved Points</th>
                    <th className="text-right">Rupee Balance</th>
                    <th className="text-right">Pending Payout</th>
                    <th className="text-right">Paid Total</th>
                  </tr>
                </thead>
                <tbody>
                  {userWallets.map((u) => (
                    <tr key={u.id}>
                      <td>
                        <strong>{u.name}</strong>
                        <div className="text-dim small-text">@{u.username} • {u.phone}</div>
                      </td>
                      <td className="text-right">{u.verifiedWasteKg} kg</td>
                      <td className="text-right"><strong>{u.availablePoints.toLocaleString()}</strong></td>
                      <td className="text-right">{u.reservedPoints.toLocaleString()}</td>
                      <td className="text-right"><strong className="points-plus">₹{u.equivalentRupees}</strong></td>
                      <td className="text-right">₹{u.pendingWithdrawalAmount}</td>
                      <td className="text-right">₹{u.totalPaidAmount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: Withdrawal Requests */}
      {view === 'requests' && (
        <div className="tracker-card">
          <div className="card-header-flex">
            <div>
              <h3>Withdrawal Requests</h3>
              <p className="card-caption">Manual UPI transfer verification required before marking Paid</p>
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="custom-form-select compact-select"
            >
              <option value="All">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Approved">Approved</option>
              <option value="Processing">Processing</option>
              <option value="Paid">Paid</option>
              <option value="Rejected">Rejected</option>
            </select>
          </div>
          {loading ? (
            <p className="timeline-empty">Loading withdrawal requests...</p>
          ) : withdrawals.length === 0 ? (
            <p className="timeline-empty">No withdrawal requests match the selected filter.</p>
          ) : (
            <div className="table-responsive">
              <table className="custom-table">
                <thead>
                  <tr>
                    <th>Request / Customer</th>
                    <th>UPI ID</th>
                    <th className="text-right">Points (Rate)</th>
                    <th className="text-right">Amount</th>
                    <th>Status</th>
                    <th>Remarks / Ref</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {withdrawals.map((w) => {
                    const isOpen = ['Pending', 'Approved', 'Processing'].includes(w.status);
                    return (
                      <tr key={w.id}>
                        <td>
                          <span className="order-id-badge">{w.requestId}</span>
                          <div><strong>{w.userName}</strong></div>
                          <div className="text-dim small-text">
                            @{w.userUsername} • {new Date(w.createdAt).toLocaleDateString('en-GB')}
                          </div>
                        </td>
                        <td><strong>{w.upiId}</strong></td>
                        <td className="text-right">
                          <div>{w.pointsRedeemed.toLocaleString()} pts</div>
                          <div className="text-dim small-text">{w.conversionRateUsed} pts/₹1</div>
                        </td>
                        <td className="text-right"><strong>₹{w.amount}</strong></td>
                        <td>
                          <span className={`status-badge-chip ${getBadgeClass(w.status)}`}>{w.status}</span>
                        </td>
                        <td className="small-text">
                          {w.transactionRef && <div>Ref: <strong>{w.transactionRef}</strong></div>}
                          {(w.rejectionReason || w.adminRemarks) && (
                            <div className="text-dim">{w.rejectionReason || w.adminRemarks}</div>
                          )}
                          {!w.transactionRef && !w.rejectionReason && !w.adminRemarks && '—'}
                        </td>
                        <td>
                          {isOpen ? (
                            <div className="action-buttons-row">
                              {w.status === 'Pending' && (
                                <button
                                  type="button"
                                  className="tbl-btn collect"
                                  onClick={() => {
                                    setSelectedWithdrawal(w);
                                    setActionType('approve');
                                  }}
                                >
                                  Approve
                                </button>
                              )}
                              {(w.status === 'Pending' || w.status === 'Approved') && (
                                <button
                                  type="button"
                                  className="tbl-btn toggle"
                                  onClick={() => {
                                    setSelectedWithdrawal(w);
                                    setActionType('processing');
                                  }}
                                >
                                  Processing
                                </button>
                              )}
                              <button
                                type="button"
                                className="tbl-btn approve"
                                onClick={() => {
                                  setSelectedWithdrawal(w);
                                  setActionType('mark_paid');
                                }}
                              >
                                Mark Paid
                              </button>
                              <button
                                type="button"
                                className="tbl-btn reject"
                                onClick={() => {
                                  setSelectedWithdrawal(w);
                                  setActionType('reject');
                                }}
                              >
                                Reject
                              </button>
                            </div>
                          ) : (
                            <span className="text-dim small-text">Finalized</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* VIEW 3: Payout History */}
      {view === 'history' && (
        <div className="tracker-card">
          <div className="card-header-flex">
            <div>
              <h3>Completed &amp; Rejected Payout History</h3>
              <p className="card-caption">Full financial audit trail with payment references and completion dates</p>
            </div>
            <span className="count-tag">{payoutHistoryList.length} Records</span>
          </div>
          {payoutHistoryList.length === 0 ? (
            <p className="timeline-empty">No completed or rejected payouts recorded yet.</p>
          ) : (
            <div className="table-responsive">
              <table className="custom-table">
                <thead>
                  <tr>
                    <th>Request ID</th>
                    <th>Customer</th>
                    <th>UPI ID</th>
                    <th className="text-right">Points</th>
                    <th className="text-right">Amount</th>
                    <th>Status</th>
                    <th>Payment Ref / Remarks</th>
                    <th>Completed Date</th>
                  </tr>
                </thead>
                <tbody>
                  {payoutHistoryList.map((w) => (
                    <tr key={w.id}>
                      <td><span className="order-id-badge">{w.requestId}</span></td>
                      <td><strong>{w.userName}</strong></td>
                      <td>{w.upiId}</td>
                      <td className="text-right">{w.pointsRedeemed.toLocaleString()}</td>
                      <td className="text-right"><strong>₹{w.amount}</strong></td>
                      <td>
                        <span className={`status-badge-chip ${getBadgeClass(w.status)}`}>{w.status}</span>
                      </td>
                      <td className="small-text">
                        {w.transactionRef ? `Ref: ${w.transactionRef}` : w.rejectionReason || w.adminRemarks || '—'}
                      </td>
                      <td>
                        {w.paymentCompletedAt || w.processedAt
                          ? new Date(w.paymentCompletedAt || w.processedAt).toLocaleString('en-IN')
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* VIEW 4: Conversion Settings */}
      {view === 'settings' && (
        <div className="tracker-card max-w-700">
          <div className="card-header-flex">
            <div>
              <h3>Points Conversion &amp; Waste Rate Settings</h3>
              <p className="card-caption">
                Changing conversion rate updates customer rupee balances dynamically while preserving locked rates on submitted withdrawals.
              </p>
            </div>
          </div>
          <form onSubmit={handleSaveConversionSettings} className="add-waste-form">
            <div className="form-row-2col">
              <div className="form-group-block">
                <label htmlFor="cfg-ppr">Points Conversion Rate (Points = ₹1)</label>
                <input
                  id="cfg-ppr"
                  type="number"
                  min="1"
                  value={pointsPerRupee}
                  onChange={(e) => setPointsPerRupee(e.target.value)}
                  required
                  className="custom-form-input"
                />
                <span className="field-hint">
                  Example: 100 means 100 points = ₹1 (15,000 pts = ₹150)
                </span>
              </div>
              <div className="form-group-block">
                <label htmlFor="cfg-minwd">Minimum Withdrawal Amount (₹)</label>
                <input
                  id="cfg-minwd"
                  type="number"
                  min="50"
                  value={minWithdrawalRupees}
                  onChange={(e) => setMinWithdrawalRupees(e.target.value)}
                  required
                  className="custom-form-input"
                />
              </div>
            </div>

            <div className="rates-grid">
              {Object.keys(DEFAULT_WASTE_RATES).map((cat) => (
                <div key={cat} className="form-group-block">
                  <label htmlFor={`rate-${cat}`}>{cat} (₹/kg equiv.)</label>
                  <input
                    id={`rate-${cat}`}
                    type="number"
                    min="0"
                    step="0.25"
                    value={wasteRates[cat] ?? DEFAULT_WASTE_RATES[cat]}
                    onChange={(e) => setWasteRates((prev) => ({ ...prev, [cat]: Number(e.target.value) }))}
                    className="custom-form-input"
                  />
                </div>
              ))}
            </div>

            <div className="form-row-3col">
              <div className="form-group-block">
                <label htmlFor="cfg-bio-factor">Est. Biogas Yield (kg/kg)</label>
                <input
                  id="cfg-bio-factor"
                  type="number"
                  min="0"
                  max="2"
                  step="0.05"
                  value={biogasFactor}
                  onChange={(e) => setBiogasFactor(e.target.value)}
                  className="custom-form-input"
                />
              </div>
              <div className="form-group-block">
                <label htmlFor="cfg-fert-factor">Est. Fertilizer Yield (kg/kg)</label>
                <input
                  id="cfg-fert-factor"
                  type="number"
                  min="0"
                  max="2"
                  step="0.05"
                  value={fertFactor}
                  onChange={(e) => setFertFactor(e.target.value)}
                  className="custom-form-input"
                />
              </div>
              <div className="form-group-block">
                <label htmlFor="cfg-deliv-fee">Fertilizer Delivery Fee (₹)</label>
                <input
                  id="cfg-deliv-fee"
                  type="number"
                  min="0"
                  value={deliveryCharge}
                  onChange={(e) => setDeliveryCharge(e.target.value)}
                  className="custom-form-input"
                />
              </div>
            </div>

            <button type="submit" className="save-settings-btn" disabled={isProcessing}>
              <span>{isProcessing ? 'Saving...' : 'Save Conversion & Rate Settings'}</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export default AdminWithdrawalsPanel;
