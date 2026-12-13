import TrackerComponent from '../components/Tracker.jsx';

export function TrackerPage({ wasteAdded, biogasGenerated, points, timeline }) {
  return (
    <div className="page-section">
      <div className="section-header">
        <div>
          <h2>Bio-Waste & Biogas Tracker</h2>
          <p>Monitor your circular bio-mass conversion, methane yield, and carbon offset in real-time.</p>
        </div>
      </div>
      <TrackerComponent
        wasteAdded={wasteAdded}
        biogasGenerated={biogasGenerated}
        pointsEarned={points}
        timeline={timeline}
      />
    </div>
  );
}

export default TrackerPage;
