export function ContributionsPage({ timeline = [] }) {
  return (
    <div className="page-section">
      <div className="section-header">
        <div>
          <h2>Bio-Waste Contribution History</h2>
          <p>Complete ledger of organic waste handovers, logistics checkpoints, and verified points credited.</p>
        </div>
      </div>

      <div className="tracker-card">
        <div className="table-responsive">
          <table className="custom-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Waste Category</th>
                <th>Quantity</th>
                <th>Reward Credited</th>
                <th>Pickup Status</th>
              </tr>
            </thead>
            <tbody>
              {timeline.map((item, idx) => (
                <tr key={item.id || idx}>
                  <td><strong>{item.date}</strong></td>
                  <td>
                    <span className="waste-type-tag">{item.type || 'General Organic'}</span>
                  </td>
                  <td><strong>{item.quantity} kg</strong></td>
                  <td>
                    <span className="points-plus">+{item.quantity * 150} pts</span>
                  </td>
                  <td>
                    <span className={`status-badge-chip ${item.status === 'Processed' ? 'chip-green' : 'chip-amber'}`}>
                      {item.status || 'Verified'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default ContributionsPage;
