export function RewardCard({
  points = 0,
  rewardRate = 150,
  pointsPerRupee = 100,
  transactions = [],
  onRedeem,
}) {
  const equivalentValue = Math.round((points * pointsPerRupee) / 100);

  return (
    <div className="rewards-wallet-container">
      {/* Wallet Card */}
      <div className="wallet-card">
        <div className="wallet-glow-orb"></div>
        <div className="wallet-header">
          <div className="wallet-chip-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="2" y="5" width="20" height="14" rx="2" />
              <line x1="2" y1="10" x2="22" y2="10" />
            </svg>
            <span>EcoGas Green Wallet</span>
          </div>
          <span className="wallet-tier-badge">
            {points >= 5000 ? 'Gold Tier Contributor' : 'Green Partner'}
          </span>
        </div>

        <div className="wallet-balance-row">
          <div className="balance-item">
            <span className="wallet-label">Available Points</span>
            <div className="points-display">
              <span className="points-value">{points.toLocaleString()}</span>
              <span className="points-tag">PTS</span>
            </div>
          </div>

          <div className="balance-divider"></div>

          <div className="balance-item">
            <span className="wallet-label">Equivalent Value</span>
            <div className="value-display">
              <span className="currency-symbol">₹</span>
              <span className="currency-value">{equivalentValue.toLocaleString()}</span>
            </div>
          </div>
        </div>

        <div className="wallet-footer-actions">
          <button
            type="button"
            className="wallet-action-btn primary"
            onClick={onRedeem}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="20 6 9 17 4 12" />
            </svg>
            <span>Redeem for Biogas Cylinder</span>
          </button>
          <div className="wallet-rate-note">
            Rate: 1 kg Waste = {rewardRate} Points • 100 Points = ₹{pointsPerRupee}
          </div>
        </div>
      </div>

      {/* Transaction History Card */}
      <div className="tracker-card transactions-card">
        <div className="card-header-flex">
          <h4>Recent Transactions</h4>
          <span className="card-tag">Wallet Ledger</span>
        </div>

        <div className="transactions-list">
          {transactions.length === 0 ? (
            <p className="timeline-empty">No wallet transactions recorded yet.</p>
          ) : (
            transactions.map((tx) => {
              const isCredit = tx.type === 'credit' || (tx.points && tx.points.startsWith('+'));
              return (
                <div key={tx.id} className="tx-item">
                  <div className={`tx-icon ${isCredit ? 'credit' : 'debit'}`}>
                    {isCredit ? (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <line x1="12" y1="19" x2="12" y2="5" />
                        <polyline points="5 12 12 5 19 12" />
                      </svg>
                    ) : (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <line x1="12" y1="5" x2="12" y2="19" />
                        <polyline points="19 12 12 19 5 12" />
                      </svg>
                    )}
                  </div>
                  <div className="tx-details">
                    <span className="tx-desc">{tx.description}</span>
                    <span className="tx-date">{tx.date} • Ref #{tx.id}</span>
                  </div>
                  <div className={`tx-points ${isCredit ? 'credit-text' : 'debit-text'}`}>
                    {tx.points} pts
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

export default RewardCard;
