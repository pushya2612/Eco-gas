import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';

const UPI_REGEX = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/;

export function WalletSection({ onWalletUpdated, onToast }) {
  const [wallet, setWallet] = useState({
    verifiedWasteKg: 0,
    totalEarnedAmount: 0,
    pendingWithdrawalAmount: 0,
    totalPaidAmount: 0,
    availableBalance: 0,
    savedUpiId: '',
    currentPaymentStatus: 'Not Requested',
  });
  const [paymentHistory, setPaymentHistory] = useState([]);
  const [withdrawals, setWithdrawals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);

  const [upiId, setUpiId] = useState('');
  const [amount, setAmount] = useState('');
  const [confirmStep, setConfirmStep] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadWallet = useCallback(() => {
    return api.getWallet()
      .then((res) => {
        if (res.wallet) {
          setWallet(res.wallet);
          setUpiId((prev) => prev || res.wallet.savedUpiId || '');
          if (onWalletUpdated) onWalletUpdated(res.wallet);
        }
        setPaymentHistory(res.paymentHistory || []);
        setWithdrawals(res.withdrawals || []);
      })
      .catch((error) => {
        if (error.status === 403) {
          setAccessDenied(true);
          onToast?.('This wallet is available only to customer accounts.', 'error');
          return;
        }
        onToast?.(error.message || 'Unable to load EcoGas Wallet.', 'error');
      })
      .finally(() => {
        setLoading(false);
      });
  }, [onToast, onWalletUpdated]);

  useEffect(() => {
    loadWallet();
  }, [loadWallet]);

  const handlePreviewWithdrawal = (e) => {
    e.preventDefault();
    const cleanUpi = upiId.trim().toLowerCase();
    const numAmount = Number(amount);

    if (!UPI_REGEX.test(cleanUpi)) {
      if (onToast) onToast('Please enter a valid UPI ID (e.g. yourname@okicici).', 'error');
      return;
    }
    if (!Number.isFinite(numAmount) || numAmount < 10) {
      if (onToast) onToast('Minimum withdrawal amount is ₹10.', 'error');
      return;
    }
    if (numAmount > wallet.availableBalance) {
      if (onToast) onToast('Withdrawal amount cannot exceed your available wallet balance.', 'error');
      return;
    }
    setConfirmStep(true);
  };

  const handleConfirmWithdrawal = async () => {
    setIsSubmitting(true);
    try {
      const res = await api.requestWithdrawal({
        upiId: upiId.trim().toLowerCase(),
        amount: Number(amount),
      });
      setConfirmStep(false);
      setAmount('');
      if (onToast) onToast(res.message || 'Withdrawal request submitted!', 'success');
      await loadWallet();
    } catch (error) {
      if (onToast) onToast(error.message || 'Withdrawal request failed.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="page-section">
      <div className="section-header">
        <div>
          <h2>My EcoGas Wallet & UPI Payouts</h2>
          <p>Track verified biowaste earnings, available balance, payment history, and UPI withdrawal requests.</p>
        </div>
      </div>

      {accessDenied && (
        <div className="tracker-card" role="alert">
          <h3>Access denied</h3>
          <p>Your current account is not authorized to view customer wallet information.</p>
        </div>
      )}
      <div hidden={accessDenied}>
      {/* Wallet KPI Summary Cards */}
      <section className="stats-cards-grid">
        <div className="stat-card stat-card-emerald">
          <div className="stat-card-header"><span className="stat-card-title">Total Verified Waste</span></div>
          <div className="stat-card-body">
            <div className="stat-card-value">{wallet.verifiedWasteKg} kg</div>
            <div className="stat-card-subtitle">Verified by EcoGas Admin</div>
          </div>
        </div>
        <div className="stat-card stat-card-cyan">
          <div className="stat-card-header"><span className="stat-card-title">Total Earned Amount</span></div>
          <div className="stat-card-body">
            <div className="stat-card-value">₹{wallet.totalEarnedAmount.toLocaleString()}</div>
            <div className="stat-card-subtitle">Lifetime verified cash rewards</div>
          </div>
        </div>
        <div className="stat-card stat-card-amber">
          <div className="stat-card-header"><span className="stat-card-title">Pending Payment</span></div>
          <div className="stat-card-body">
            <div className="stat-card-value">₹{wallet.pendingWithdrawalAmount.toLocaleString()}</div>
            <div className="stat-card-subtitle">Latest status: {wallet.currentPaymentStatus}</div>
          </div>
        </div>
        <div className="stat-card stat-card-blue">
          <div className="stat-card-header"><span className="stat-card-title">Available Reward Balance</span></div>
          <div className="stat-card-body">
            <div className="stat-card-value">₹{wallet.availableBalance.toLocaleString()}</div>
            <div className="stat-card-subtitle">Total Paid: ₹{wallet.totalPaidAmount.toLocaleString()}</div>
          </div>
        </div>
      </section>

      <div className="dashboard-columns-grid">
        {/* UPI Withdrawal Request Card */}
        <div className="tracker-card">
          <div className="card-header-flex">
            <div>
              <h3>Request UPI Withdrawal</h3>
              <p className="card-caption">Available Balance: <strong>₹{wallet.availableBalance.toLocaleString()}</strong></p>
            </div>
            <span className="points-calc-pill">No PIN/OTP Required</span>
          </div>

          {!confirmStep ? (
            <form onSubmit={handlePreviewWithdrawal} className="add-waste-form">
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
                  Enter only your public UPI ID. EcoGas never asks for UPI PIN, OTP, or banking passwords.
                </span>
              </div>

              <div className="form-group-block">
                <label htmlFor="wallet-amount">Withdrawal Amount (₹)</label>
                <input
                  id="wallet-amount"
                  type="number"
                  min="10"
                  step="0.5"
                  max={wallet.availableBalance || undefined}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="Minimum ₹10"
                  required
                  className="custom-form-input"
                />
              </div>

              <button
                type="submit"
                className="add-waste-submit-btn"
                disabled={loading || wallet.availableBalance < 10}
              >
                <span>
                  {wallet.availableBalance < 10
                    ? 'Minimum ₹10 Balance Needed'
                    : 'Review Withdrawal Request'}
                </span>
              </button>
            </form>
          ) : (
            <div className="confirm-withdrawal-box">
              <h4>Confirm Withdrawal Request</h4>
              <p className="card-caption">Please review your payout details before submitting:</p>
              <div className="price-breakdown-box">
                <div className="price-line">
                  <span>UPI ID</span>
                  <strong>{upiId.trim().toLowerCase()}</strong>
                </div>
                <div className="price-line">
                  <span>Withdrawal Amount</span>
                  <strong>₹{Number(amount).toLocaleString()}</strong>
                </div>
                <div className="price-line">
                  <span>Remaining Available Balance</span>
                  <strong>₹{(wallet.availableBalance - Number(amount)).toFixed(2)}</strong>
                </div>
              </div>
              <p className="field-hint mb-12">
                Note: Admin will verify and complete the UPI transfer manually before marking the status Paid.
              </p>
              <div className="action-buttons-row">
                <button
                  type="button"
                  className="tbl-btn approve"
                  onClick={handleConfirmWithdrawal}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? 'Submitting...' : 'Confirm & Submit Request'}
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

        {/* Payment History */}
        <div className="tracker-card">
          <div className="card-header-flex">
            <div>
              <h3>Payment History</h3>
              <p className="card-caption">Verified waste rewards, payouts, and refunds</p>
            </div>
            <span className="count-tag">{paymentHistory.length} Entries</span>
          </div>
          {paymentHistory.length === 0 ? (
            <p className="timeline-empty">No cash reward or payout transactions yet.</p>
          ) : (
            <div className="transactions-list">
              {paymentHistory.map((tx) => {
                const isCredit = tx.category === 'cash_reward' || tx.category === 'refund';
                return (
                  <div key={tx.id} className="tx-item">
                    <div className={`tx-icon ${isCredit ? 'credit' : 'debit'}`}>
                      <span>{isCredit ? '+' : '-'}</span>
                    </div>
                    <div className="tx-details">
                      <span className="tx-desc">{tx.description}</span>
                      <span className="tx-date">{tx.date} • Ref #{tx.id}</span>
                    </div>
                    <div className={`tx-points ${isCredit ? 'credit-text' : 'debit-text'}`}>
                      {isCredit ? '+' : '-'}₹{tx.currencyAmount}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Withdrawal History Table */}
      <div className="tracker-card">
        <div className="card-header-flex">
          <div>
            <h3>Withdrawal History</h3>
            <p className="card-caption">Track Admin verification and UPI payout reference numbers</p>
          </div>
          <span className="count-tag">{withdrawals.length} Requests</span>
        </div>

        {withdrawals.length === 0 ? (
          <p className="timeline-empty">You have not requested any UPI withdrawals yet.</p>
        ) : (
          <div className="table-responsive">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Request ID</th>
                  <th>UPI ID</th>
                  <th className="text-right">Amount</th>
                  <th>Status</th>
                  <th>Reference / Notes</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {withdrawals.map((w) => (
                  <tr key={w.id}>
                    <td><span className="order-id-badge">{w.requestId}</span></td>
                    <td>{w.upiId}</td>
                    <td className="text-right"><strong>₹{w.amount}</strong></td>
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
                    <td>
                      {w.status === 'Paid' && w.transactionRef
                        ? `UPI Ref: ${w.transactionRef}`
                        : w.status === 'Rejected' && w.rejectionReason
                          ? w.rejectionReason
                          : 'Awaiting Admin review'}
                    </td>
                    <td>{new Date(w.createdAt).toLocaleDateString('en-GB')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      </div>
    </div>
  );
}

export default WalletSection;
