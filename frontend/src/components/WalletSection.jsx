import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';

const UPI_REGEX = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/;

export function WalletSection({ onWalletUpdated, onToast }) {
  const [wallet, setWallet] = useState({
    availablePoints: 0,
    reservedPoints: 0,
    equivalentRupees: 0,
    pointsPerRupee: 100,
    minWithdrawalRupees: 50,
    totalPointsEarned: 0,
    totalPointsRedeemed: 0,
    pendingWithdrawalAmount: 0,
    totalSuccessfulWithdrawals: 0,
    verifiedWasteKg: 0,
    savedUpiId: '',
  });
  const [transactions, setTransactions] = useState([]);
  const [withdrawals, setWithdrawals] = useState([]);
  const [txSearch, setTxSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [upiId, setUpiId] = useState('');
  const [amount, setAmount] = useState('');
  const [confirmStep, setConfirmStep] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadWallet = useCallback((searchQuery = '') => {
    return api.getWallet(searchQuery)
      .then((res) => {
        if (res.wallet) {
          setWallet(res.wallet);
          setUpiId((prev) => prev || res.wallet.savedUpiId || '');
          if (onWalletUpdated) onWalletUpdated(res.wallet);
        }
        setTransactions(res.transactions || []);
        setWithdrawals(res.withdrawals || []);
      })
      .catch((error) => {
        if (onToast) onToast(error.message || 'Unable to load EcoGas Wallet.', 'error');
      })
      .finally(() => {
        setLoading(false);
      });
  }, [onToast, onWalletUpdated]);

  useEffect(() => {
    loadWallet(txSearch);
  }, [loadWallet, txSearch]);

  const numericAmount = Number(amount) || 0;
  const pointsRequired = Math.round(numericAmount * wallet.pointsPerRupee);

  const handlePreviewWithdrawal = (e) => {
    e.preventDefault();
    const cleanUpi = upiId.trim().toLowerCase();

    if (!UPI_REGEX.test(cleanUpi)) {
      if (onToast) onToast('Please enter a valid UPI ID (e.g. yourname@okicici).', 'error');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount < wallet.minWithdrawalRupees) {
      if (onToast) onToast(`Minimum withdrawal amount is ₹${wallet.minWithdrawalRupees}.`, 'error');
      return;
    }
    if (pointsRequired > wallet.availablePoints) {
      if (onToast) onToast(`Insufficient points. Need ${pointsRequired.toLocaleString()} pts, available ${wallet.availablePoints.toLocaleString()} pts.`, 'error');
      return;
    }
    setConfirmStep(true);
  };

  const handleConfirmWithdrawal = async () => {
    setIsSubmitting(true);
    try {
      const res = await api.requestWithdrawal({
        upiId: upiId.trim().toLowerCase(),
        amount: numericAmount,
        idempotencyKey: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      });
      setConfirmStep(false);
      setAmount('');
      if (onToast) onToast(res.message || 'Withdrawal request submitted!', 'success');
      await loadWallet(txSearch);
    } catch (error) {
      if (onToast) onToast(error.message || 'Withdrawal request failed.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const getBadgeClass = (st) => {
    if (st === 'Paid' || st === 'Completed' || st === 'Approved') return 'chip-green';
    if (st === 'Rejected' || st === 'Failed') return 'chip-red';
    if (st === 'Processing') return 'chip-blue';
    return 'chip-amber';
  };

  return (
    <div className="page-section">
      <div className="section-header-flex">
        <div>
          <h2>My EcoGas Wallet</h2>
          <p className="card-caption">
            Conversion Rate: <strong>{wallet.pointsPerRupee} Points = ₹1</strong> • Minimum Withdrawal: <strong>₹{wallet.minWithdrawalRupees}</strong>
          </p>
        </div>
        <span className="points-calc-pill">
          {wallet.availablePoints.toLocaleString()} pts = ₹{wallet.equivalentRupees.toLocaleString()}
        </span>
      </div>

      {/* Wallet KPI Cards */}
      <section className="stats-cards-grid-6">
        <div className="stat-card stat-card-emerald">
          <div className="stat-card-header"><span className="stat-card-title">Available Points</span></div>
          <div className="stat-card-body">
            <div className="stat-card-value">{wallet.availablePoints.toLocaleString()}</div>
            <div className="stat-card-subtitle">Reserved: {wallet.reservedPoints.toLocaleString()} pts</div>
          </div>
        </div>
        <div className="stat-card stat-card-cyan">
          <div className="stat-card-header"><span className="stat-card-title">Equivalent Rupee Balance</span></div>
          <div className="stat-card-body">
            <div className="stat-card-value">₹{wallet.equivalentRupees.toLocaleString()}</div>
            <div className="stat-card-subtitle">{wallet.pointsPerRupee} pts = ₹1</div>
          </div>
        </div>
        <div className="stat-card stat-card-blue">
          <div className="stat-card-header"><span className="stat-card-title">Total Points Earned</span></div>
          <div className="stat-card-body">
            <div className="stat-card-value">{wallet.totalPointsEarned.toLocaleString()}</div>
            <div className="stat-card-subtitle">Verified Waste: {wallet.verifiedWasteKg} kg</div>
          </div>
        </div>
        <div className="stat-card stat-card-purple">
          <div className="stat-card-header"><span className="stat-card-title">Total Points Redeemed</span></div>
          <div className="stat-card-body">
            <div className="stat-card-value">{wallet.totalPointsRedeemed.toLocaleString()}</div>
            <div className="stat-card-subtitle">Settled payouts</div>
          </div>
        </div>
        <div className="stat-card stat-card-amber">
          <div className="stat-card-header"><span className="stat-card-title">Pending Withdrawal</span></div>
          <div className="stat-card-body">
            <div className="stat-card-value">₹{wallet.pendingWithdrawalAmount.toLocaleString()}</div>
            <div className="stat-card-subtitle">Awaiting transfer</div>
          </div>
        </div>
        <div className="stat-card stat-card-rose">
          <div className="stat-card-header"><span className="stat-card-title">Successful Withdrawals</span></div>
          <div className="stat-card-body">
            <div className="stat-card-value">₹{wallet.totalSuccessfulWithdrawals.toLocaleString()}</div>
            <div className="stat-card-subtitle">Completed UPI payouts</div>
          </div>
        </div>
      </section>

      <div className="dashboard-columns-grid">
        {/* Request Withdrawal Form */}
        <div className="tracker-card">
          <div className="card-header-flex">
            <div>
              <h3>Request Withdrawal</h3>
              <p className="card-caption">
                Available: <strong>{wallet.availablePoints.toLocaleString()} pts (₹{wallet.equivalentRupees})</strong>
              </p>
            </div>
            <span className="points-calc-pill">Min ₹{wallet.minWithdrawalRupees}</span>
          </div>

          {!confirmStep ? (
            <form onSubmit={handlePreviewWithdrawal} className="add-waste-form">
              <div className="form-group-block">
                <label htmlFor="wallet-amount">Amount to Withdraw (₹)</label>
                <input
                  id="wallet-amount"
                  type="number"
                  min={wallet.minWithdrawalRupees}
                  step="1"
                  max={Math.floor(wallet.equivalentRupees) || undefined}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder={`Minimum ₹${wallet.minWithdrawalRupees}`}
                  required
                  className="custom-form-input"
                />
                {numericAmount > 0 && (
                  <span className="field-hint">
                    Points to reserve: <strong>{pointsRequired.toLocaleString()} pts</strong> (at {wallet.pointsPerRupee} pts = ₹1)
                  </span>
                )}
              </div>

              <div className="form-group-block">
                <label htmlFor="wallet-upi">Your UPI ID</label>
                <input
                  id="wallet-upi"
                  type="text"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="e.g. yourname@okicici"
                  required
                  className="custom-form-input"
                />
                <span className="field-hint">
                  EcoGas never asks for UPI PIN, OTP, or banking passwords.
                </span>
              </div>

              <button
                type="submit"
                className="add-waste-submit-btn"
                disabled={loading || wallet.equivalentRupees < wallet.minWithdrawalRupees}
              >
                <span>
                  {wallet.equivalentRupees < wallet.minWithdrawalRupees
                    ? `Need at least ₹${wallet.minWithdrawalRupees} (${(wallet.minWithdrawalRupees * wallet.pointsPerRupee).toLocaleString()} pts)`
                    : 'Review Withdrawal Request'}
                </span>
              </button>
            </form>
          ) : (
            <div className="confirm-withdrawal-box">
              <h4>Review &amp; Confirm Withdrawal</h4>
              <p className="card-caption">Points will be reserved until Admin manually completes your UPI transfer.</p>
              <div className="price-breakdown-box">
                <div className="price-line">
                  <span>UPI ID</span>
                  <strong>{upiId.trim().toLowerCase()}</strong>
                </div>
                <div className="price-line">
                  <span>Withdrawal Amount</span>
                  <strong>₹{numericAmount.toLocaleString()}</strong>
                </div>
                <div className="price-line">
                  <span>Points to Redeem</span>
                  <strong>{pointsRequired.toLocaleString()} pts</strong>
                </div>
                <div className="price-line">
                  <span>Conversion Rate Locked</span>
                  <strong>{wallet.pointsPerRupee} pts = ₹1</strong>
                </div>
                <div className="price-line">
                  <span>Remaining Available Points</span>
                  <strong>{(wallet.availablePoints - pointsRequired).toLocaleString()} pts</strong>
                </div>
              </div>
              <div className="action-buttons-row mt-12">
                <button
                  type="button"
                  className="tbl-btn approve"
                  onClick={handleConfirmWithdrawal}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? 'Submitting...' : 'Submit Withdrawal Request'}
                </button>
                <button
                  type="button"
                  className="tbl-btn reject"
                  onClick={() => setConfirmStep(false)}
                  disabled={isSubmitting}
                >
                  Back / Edit
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Withdrawal Requests Status */}
        <div className="tracker-card">
          <div className="card-header-flex">
            <div>
              <h3>My Withdrawal Requests</h3>
              <p className="card-caption">Statuses: Pending → Approved → Processing → Paid / Rejected</p>
            </div>
            <span className="count-tag">{withdrawals.length} Requests</span>
          </div>

          {withdrawals.length === 0 ? (
            <p className="timeline-empty">No withdrawal requests submitted yet.</p>
          ) : (
            <div className="table-responsive">
              <table className="custom-table">
                <thead>
                  <tr>
                    <th>ID / Date</th>
                    <th>UPI ID</th>
                    <th className="text-right">Points</th>
                    <th className="text-right">Amount</th>
                    <th>Status</th>
                    <th>Remarks / Ref</th>
                  </tr>
                </thead>
                <tbody>
                  {withdrawals.map((w) => (
                    <tr key={w.id}>
                      <td>
                        <span className="order-id-badge">{w.requestId}</span>
                        <div className="text-dim small-text">{new Date(w.createdAt).toLocaleDateString('en-GB')}</div>
                      </td>
                      <td>{w.upiId}</td>
                      <td className="text-right">{w.pointsRedeemed.toLocaleString()} pts</td>
                      <td className="text-right"><strong>₹{w.amount}</strong></td>
                      <td>
                        <span className={`status-badge-chip ${getBadgeClass(w.status)}`}>{w.status}</span>
                      </td>
                      <td className="small-text">
                        {w.transactionRef && <div>Ref: <strong>{w.transactionRef}</strong></div>}
                        {w.paymentCompletedAt && (
                          <div className="text-dim">
                            Paid: {new Date(w.paymentCompletedAt).toLocaleDateString('en-GB')}
                          </div>
                        )}
                        {(w.adminRemarks || w.rejectionReason) && (
                          <div className="text-dim">{w.rejectionReason || w.adminRemarks}</div>
                        )}
                        {!w.transactionRef && !w.adminRemarks && !w.rejectionReason && '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Searchable Complete Wallet Transaction History */}
      <div className="tracker-card">
        <div className="card-header-flex">
          <div>
            <h3>Complete Wallet Transaction History</h3>
            <p className="card-caption">Auditable ledger of earned rewards, reservations, payouts, and refunds</p>
          </div>
          <input
            type="search"
            value={txSearch}
            onChange={(e) => setTxSearch(e.target.value)}
            placeholder="Search TX ID, description, status..."
            className="custom-form-input compact-search"
          />
        </div>

        {transactions.length === 0 ? (
          <p className="timeline-empty">No matching wallet transactions found.</p>
        ) : (
          <div className="table-responsive">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Transaction ID</th>
                  <th>Date</th>
                  <th>Description</th>
                  <th className="text-right">Points</th>
                  <th className="text-right">Rupee Equivalent</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((tx) => {
                  const isCredit = tx.type === 'credit';
                  return (
                    <tr key={tx.id || tx.transactionId}>
                      <td><span className="order-id-badge">{tx.transactionId}</span></td>
                      <td>{tx.date}</td>
                      <td>{tx.description}</td>
                      <td className="text-right">
                        <span className={isCredit ? 'points-plus' : 'debit-text'}>{tx.points}</span>
                      </td>
                      <td className="text-right"><strong>₹{Number(tx.rupeeEquivalent || 0).toFixed(2)}</strong></td>
                      <td>
                        <span className={`status-badge-chip ${getBadgeClass(tx.status)}`}>{tx.status}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default WalletSection;
