import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { DEFAULT_WASTE_RATES } from '../data/mockData.js';

export function AdminWithdrawalsPanel({
  settings,
  onSaveLegacySettings,
  onDashboardRefresh,
  onToast,
}) {
  const [withdrawals, setWithdrawals] = useState([]);
  const [userWallets, setUserWallets] = useState([]);
  const [loading, setLoading] = useState(true);

  // Action modal inputs
  const [selectedId, setSelectedId] = useState('');
  const [actionType, setActionType] = useState(''); // 'mark_paid' | 'reject'
  const [txRef, setTxRef] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  // Rates & yield assumptions form
  const [wasteRates, setWasteRates] = useState(settings?.wasteRates || DEFAULT_WASTE_RATES);
  const [biogasFactor, setBiogasFactor] = useState(settings?.biogasYieldFactor ?? 0.3);
  const [fertFactor, setFertFactor] = useState(settings?.fertilizerYieldFactor ?? 0.45);
  const [deliveryCharge, setDeliveryCharge] = useState(settings?.deliveryCharge ?? 40);
  const [rewardRate, setRewardRate] = useState(settings?.rewardRate ?? 150);
  const [pointsPerRupee, setPointsPerRupee] = useState(settings?.pointsPerRupee ?? 100);

  const loadWithdrawals = useCallback(() => {
    return api.getAdminWithdrawals()
      .then((res) => {
        setWithdrawals(res.withdrawals || []);
        setUserWallets(res.userWallets || []);
      })
      .catch((error) => {
        if (onToast) onToast(error.message || 'Could not load withdrawal requests.', 'error');
      })
      .finally(() => {
        setLoading(false);
      });
  }, [onToast]);

  useEffect(() => {
    loadWithdrawals();
  }, [loadWithdrawals]);

  const handleApprove = async (id) => {
    setIsProcessing(true);
    try {
      const res = await api.processWithdrawal(id, { action: 'approve' });
      if (onToast) onToast(res.message, 'success');
      await loadWithdrawals();
      if (onDashboardRefresh) await onDashboardRefresh();
    } catch (error) {
      if (onToast) onToast(error.message, 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSubmitAction = async (e) => {
    e.preventDefault();
    if (!selectedId || !actionType) return;
    setIsProcessing(true);
    try {
      const payload =
        actionType === 'mark_paid'
          ? { action: 'mark_paid', transactionRef: txRef.trim() }
          : { action: 'reject', rejectionReason: rejectReason.trim() };
      const res = await api.processWithdrawal(selectedId, payload);
      setSelectedId('');
      setActionType('');
      setTxRef('');
      setRejectReason('');
      if (onToast) onToast(res.message, 'success');
      await loadWithdrawals();
      if (onDashboardRefresh) await onDashboardRefresh();
    } catch (error) {
      if (onToast) onToast(error.message, 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSaveRates = async (e) => {
    e.preventDefault();
    setIsProcessing(true);
    try {
      await api.updateAdminConfig({
        wasteRates,
        biogasYieldFactor: Number(biogasFactor),
        fertilizerYieldFactor: Number(fertFactor),
        deliveryCharge: Number(deliveryCharge),
      });
      if (onSaveLegacySettings) {
        await onSaveLegacySettings(Number(rewardRate), Number(pointsPerRupee));
      }
      if (onDashboardRefresh) await onDashboardRefresh();
      if (onToast) onToast('Payment rates and conversion assumptions saved.', 'success');
    } catch (error) {
      if (onToast) onToast(error.message || 'Could not update rates.', 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="page-section">
      <div className="section-header">
        <div>
          <h2>Reward Rates & UPI Payout Management</h2>
          <p>Configure category ₹/kg cash rates, conversion yield estimates, and process verified UPI withdrawals.</p>
        </div>
      </div>

      {/* Action Dialog for Mark Paid / Reject */}
      {selectedId && (
        <div className="tracker-card mb-20">
          <div className="card-header-flex">
            <h3>{actionType === 'mark_paid' ? 'Verify UPI Transfer & Mark Paid' : 'Reject Withdrawal Request'}</h3>
            <button type="button" className="tbl-btn reject" onClick={() => setSelectedId('')}>Cancel</button>
          </div>
          <form onSubmit={handleSubmitAction} className="add-waste-form">
            {actionType === 'mark_paid' ? (
              <div className="form-group-block">
                <label htmlFor="wd-ref">UPI Payment Reference / UTR Number</label>
                <input
                  id="wd-ref"
                  type="text"
                  value={txRef}
                  onChange={(e) => setTxRef(e.target.value)}
                  placeholder="Enter verified UPI UTR / Transaction ID"
                  required
                  className="custom-form-input"
                />
              </div>
            ) : (
              <div className="form-group-block">
                <label htmlFor="wd-reason">Rejection Reason (Refunds Balance to Wallet)</label>
                <input
                  id="wd-reason"
                  type="text"
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="e.g. Invalid UPI ID or name mismatch"
                  required
                  className="custom-form-input"
                />
              </div>
            )}
            <button type="submit" className="tbl-btn approve" disabled={isProcessing}>
              {isProcessing ? 'Processing...' : actionType === 'mark_paid' ? 'Confirm & Mark Paid' : 'Reject & Refund Balance'}
            </button>
          </form>
        </div>
      )}

      {/* Withdrawal Requests Table */}
      <div className="tracker-card mb-20">
        <div className="card-header-flex">
          <div>
            <h3>UPI Withdrawal Requests</h3>
            <p className="card-caption">Verify manual UPI transfer before marking any payout as Paid</p>
          </div>
          <span className="count-tag">{withdrawals.length} Requests</span>
        </div>

        {loading ? (
          <p className="timeline-empty">Loading withdrawal requests...</p>
        ) : withdrawals.length === 0 ? (
          <p className="timeline-empty">No withdrawal requests submitted yet.</p>
        ) : (
          <div className="table-responsive">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Request / User</th>
                  <th>UPI ID</th>
                  <th className="text-right">Amount</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th>Ref / Reason</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {withdrawals.map((w) => (
                  <tr key={w.id}>
                    <td>
                      <span className="order-id-badge">{w.requestId}</span>
                      <div><strong>{w.userName}</strong></div>
                      <div className="text-dim small-text">ID: {w.userId}</div>
                    </td>
                    <td><strong>{w.upiId}</strong></td>
                    <td className="text-right"><strong>₹{w.amount}</strong></td>
                    <td>{new Date(w.createdAt).toLocaleDateString('en-GB')}</td>
                    <td>
                      <span
                        className={`status-badge-chip ${
                          w.status === 'Paid'
                            ? 'chip-green'
                            : w.status === 'Rejected'
                              ? 'chip-red'
                              : 'chip-amber'
                        }`}
                      >
                        {w.status}
                      </span>
                    </td>
                    <td>{w.transactionRef || w.rejectionReason || '—'}</td>
                    <td>
                      <div className="action-buttons-row">
                        {w.status === 'Withdrawal Requested' && (
                          <button
                            type="button"
                            className="tbl-btn collect"
                            disabled={isProcessing}
                            onClick={() => handleApprove(w.id)}
                          >
                            Approve
                          </button>
                        )}
                        {(w.status === 'Withdrawal Requested' || w.status === 'Payment Pending') && (
                          <>
                            <button
                              type="button"
                              className="tbl-btn approve"
                              disabled={isProcessing}
                              onClick={() => {
                                setSelectedId(w.id);
                                setActionType('mark_paid');
                              }}
                            >
                              Mark Paid
                            </button>
                            <button
                              type="button"
                              className="tbl-btn reject"
                              disabled={isProcessing}
                              onClick={() => {
                                setSelectedId(w.id);
                                setActionType('reject');
                              }}
                            >
                              Reject
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="dashboard-columns-grid">
        {/* Waste Cash Rates & Yield Configuration */}
        <div className="tracker-card">
          <div className="card-header-flex">
            <div>
              <h3>Configurable Waste Rates & Yield Factors</h3>
              <p className="card-caption">Applied automatically when verifying actual collected weight</p>
            </div>
          </div>
          <form onSubmit={handleSaveRates} className="add-waste-form">
            <div className="rates-grid">
              {Object.keys(DEFAULT_WASTE_RATES).map((cat) => (
                <div key={cat} className="form-group-block">
                  <label htmlFor={`rate-${cat}`}>{cat} (₹/kg)</label>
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

            <div className="form-row-2col">
              <div className="form-group-block">
                <label htmlFor="cfg-bio-factor">Est. Biogas Yield (kg per kg waste)</label>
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
                <label htmlFor="cfg-fert-factor">Est. Fertilizer Yield (kg per kg waste)</label>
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
            </div>

            <div className="form-row-3col">
              <div className="form-group-block">
                <label htmlFor="cfg-pts-rate">EcoPoints / kg</label>
                <input
                  id="cfg-pts-rate"
                  type="number"
                  min="1"
                  value={rewardRate}
                  onChange={(e) => setRewardRate(e.target.value)}
                  className="custom-form-input"
                />
              </div>
              <div className="form-group-block">
                <label htmlFor="cfg-pts-val">100 Pts = ₹X</label>
                <input
                  id="cfg-pts-val"
                  type="number"
                  min="1"
                  value={pointsPerRupee}
                  onChange={(e) => setPointsPerRupee(e.target.value)}
                  className="custom-form-input"
                />
              </div>
              <div className="form-group-block">
                <label htmlFor="cfg-deliv-fee">Store Delivery Fee (₹)</label>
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
              <span>{isProcessing ? 'Saving...' : 'Save Rates & Conversion Settings'}</span>
            </button>
          </form>
        </div>

        {/* User Wallet Balances */}
        <div className="tracker-card">
          <div className="card-header-flex">
            <div>
              <h3>User Reward Balances</h3>
              <p className="card-caption">Live wallet balances across registered users</p>
            </div>
            <span className="count-tag">{userWallets.length} Users</span>
          </div>
          <div className="table-responsive">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th className="text-right">Verified</th>
                  <th className="text-right">Earned</th>
                  <th className="text-right">Pending</th>
                  <th className="text-right">Paid</th>
                  <th className="text-right">Available</th>
                </tr>
              </thead>
              <tbody>
                {userWallets.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <strong>{u.name}</strong>
                      <div className="text-dim small-text">@{u.username}</div>
                    </td>
                    <td className="text-right">{u.verifiedWasteKg} kg</td>
                    <td className="text-right">₹{u.totalEarnedAmount}</td>
                    <td className="text-right">₹{u.pendingWithdrawalAmount}</td>
                    <td className="text-right">₹{u.totalPaidAmount}</td>
                    <td className="text-right"><strong className="points-plus">₹{u.availableBalance}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AdminWithdrawalsPanel;
