const buildEmptyMonthlySeries = () => {
  const now = new Date();
  const months = [];
  for (let offset = 5; offset >= 0; offset -= 1) {
    const dt = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    months.push({
      month: dt.toLocaleDateString('en-US', { month: 'short' }),
      waste: 0,
    });
  }
  return months;
};

export function Tracker({
  wasteAdded = 0,
  biogasGenerated = 0,
  pointsEarned = 0,
  pointsPerRupee = 100,
  timeline = [],
  monthlyData = [],
}) {
  const targetWaste = 150;
  const wastePercent = Math.min(100, Math.round((wasteAdded / targetWaste) * 100));

  const targetBiogas = 50;
  const biogasPercent = Math.min(100, Math.round((biogasGenerated / targetBiogas) * 100));

  const targetPoints = 5000;
  const pointsPercent = pointsEarned > 0 ? Math.min(100, Math.max(4, Math.round((pointsEarned / targetPoints) * 100))) : 0;
  const equivalentRupees = Math.round((pointsEarned * pointsPerRupee) / 100);

  // Circular progress math (radius = 42, circumference = 2 * PI * 42 = ~263.89)
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (wastePercent / 100) * circumference;

  const series = monthlyData.length ? monthlyData : buildEmptyMonthlySeries();
  const maxWaste = Math.max(150, ...series.map((d) => Number(d.waste || 0)));

  return (
    <div className="tracker-component">
      {/* 3 Metric Summary Cards */}
      <div className="tracker-metrics-grid">
        {/* Waste Collection */}
        <div className="tracker-stat-box">
          <div className="stat-badge green-badge">Bio-Waste</div>
          <div className="stat-big-num">{wasteAdded} <span className="stat-unit">kg</span></div>
          <div className="stat-sub-label">Total Waste Added</div>
          <div className="mini-progress-bar">
            <div className="mini-progress-fill" style={{ width: `${wastePercent}%` }}></div>
          </div>
          <div className="mini-progress-label">{wastePercent}% of monthly goal ({targetWaste} kg)</div>
        </div>

        {/* Biogas Production */}
        <div className="tracker-stat-box">
          <div className="stat-badge cyan-badge">Clean Biogas</div>
          <div className="stat-big-num">{biogasGenerated} <span className="stat-unit">kg</span></div>
          <div className="stat-sub-label">Biogas Generated</div>
          <div className="mini-progress-bar">
            <div className="mini-progress-fill cyan-fill" style={{ width: `${biogasPercent}%` }}></div>
          </div>
          <div className="mini-progress-label">{biogasPercent}% conversion yield achieved</div>
        </div>

        {/* Rewards */}
        <div className="tracker-stat-box">
          <div className="stat-badge amber-badge">Rewards</div>
          <div className="stat-big-num">{pointsEarned.toLocaleString()} <span className="stat-unit">pts</span></div>
          <div className="stat-sub-label">Points Earned</div>
          <div className="mini-progress-bar">
            <div className="mini-progress-fill amber-fill" style={{ width: `${pointsPercent}%` }}></div>
          </div>
          <div className="mini-progress-label">Equivalent value: ₹{equivalentRupees.toLocaleString()}</div>
        </div>
      </div>

      {/* Visual Charts & Circular Progress Row */}
      <div className="tracker-visuals-grid">
        {/* Circular Efficiency Gauge */}
        <div className="tracker-card circular-gauge-card">
          <h4>Conversion Efficiency</h4>
          <p className="card-caption">Organic waste to methane yield ratio</p>

          <div className="circle-gauge-wrap">
            <svg className="circle-gauge-svg" viewBox="0 0 100 100">
              <circle
                className="circle-gauge-bg"
                cx="50"
                cy="50"
                r={radius}
                strokeWidth="9"
              />
              <circle
                className="circle-gauge-progress"
                cx="50"
                cy="50"
                r={radius}
                strokeWidth="9"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
              />
            </svg>
            <div className="circle-gauge-center">
              <span className="gauge-center-val">{wastePercent}%</span>
              <span className="gauge-center-lbl">Efficiency</span>
            </div>
          </div>

          <div className="gauge-footnote">
            <span className="indicator-dot green"></span> Bio-digester operating at peak thermophilic condition
          </div>
        </div>

        {/* Simple Bar Chart */}
        <div className="tracker-card bar-chart-card">
          <h4>Monthly Waste Contribution (kg)</h4>
          <p className="card-caption">Last 6 months collection trend</p>

          <div className="css-bar-chart">
            {series.map((d) => {
              const barPct = d.waste > 0 ? Math.max(12, Math.min(100, Math.round((d.waste / maxWaste) * 100))) : 4;
              return (
                <div key={d.month} className="bar-col">
                  <div className="bar-tooltip">{d.waste} kg</div>
                  <div className="bar-track">
                    <div
                      className="bar-fill"
                      style={{ height: `${barPct}%` }}
                    ></div>
                  </div>
                  <span className="bar-label">{d.month}</span>
                </div>
              );
            })}
          </div>

          <div className="chart-legend">
            <span className="legend-item"><span className="legend-box"></span> Monthly Bio-waste submitted (kg)</span>
          </div>
        </div>
      </div>

      {/* Recent Collection Timeline */}
      <div className="tracker-card timeline-card">
        <div className="card-header-flex">
          <h4>Recent Collection Timeline</h4>
          <span className="card-tag">Live Activity</span>
        </div>

        <div className="collection-timeline">
          {timeline.length === 0 ? (
            <p className="timeline-empty">No collection activities logged yet.</p>
          ) : (
            timeline.map((item, idx) => (
              <div key={item.id || idx} className="timeline-item">
                <div className="timeline-dot-connector">
                  <span className="timeline-dot"></span>
                  {idx < timeline.length - 1 && <span className="timeline-line"></span>}
                </div>
                <div className="timeline-date">{item.date}</div>
                <div className="timeline-info">
                  <div className="timeline-action">
                    <strong>{item.action}</strong>
                    {item.type && <span className="timeline-type-pill">{item.type}</span>}
                  </div>
                  {item.status && <div className="timeline-status">{item.status}</div>}
                </div>
                <div className="timeline-qty">
                  <span>+{item.quantity} kg</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export default Tracker;
