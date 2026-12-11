import RewardCard from '../components/RewardCard.jsx';

export function RewardsPage({ points, transactions, onRedeem }) {
  return (
    <div className="page-section">
      <div className="section-header">
        <div>
          <h2>Rewards Wallet & Green Credits</h2>
          <p>Earn 150 points for every 1 kg of bio-waste contributed. Redeem for discounted biogas refills!</p>
        </div>
      </div>
      <RewardCard points={points} transactions={transactions} onRedeem={onRedeem} />
    </div>
  );
}

export default RewardsPage;
