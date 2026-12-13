import { useCallback, useEffect, useState } from 'react';
import { api, resolveImageUrl } from '../api.js';

const getTodayLocalStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function CollectionScheduleSection({
  mode = 'schedule', // 'submissions' | 'schedule'
  collections = [],
  onRefresh,
  onToast,
}) {
  const [selectedItem, setSelectedItem] = useState(null);
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [newDate, setNewDate] = useState(getTodayLocalStr);
  const [newSlot, setNewSlot] = useState('');
  const [reason, setReason] = useState('');
  const [slots, setSlots] = useState([]);
  const [dateReason, setDateReason] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);

  const fetchSlots = useCallback((dateStr) => {
    return api.getCollectionAvailability(dateStr)
      .then((res) => {
        setSlots(res.slots || []);
        setDateReason(res.dateAvailable ? '' : res.reason || 'Date unavailable.');
        const firstAvail = (res.slots || []).find((s) => s.available);
        setNewSlot(firstAvail ? firstAvail.slot : '');
      })
      .catch(() => {
        setSlots([]);
      });
  }, []);

  useEffect(() => {
    if (rescheduleTarget && newDate) {
      fetchSlots(newDate);
    }
  }, [rescheduleTarget, newDate, fetchSlots]);

  const handleRequestReschedule = async (e) => {
    e.preventDefault();
    if (!rescheduleTarget || !newDate || !newSlot) {
      if (onToast) onToast('Please choose an available future date and time slot.', 'error');
      return;
    }
    setIsUpdating(true);
    try {
      const res = await api.requestReschedule(rescheduleTarget.id, {
        requestedDate: newDate,
        requestedTimeSlot: newSlot,
        reason: reason.trim(),
      });
      setRescheduleTarget(null);
      setReason('');
      if (onToast) onToast(res.message || 'Reschedule request submitted!', 'success');
      if (onRefresh) await onRefresh();
    } catch (error) {
      if (onToast) onToast(error.message || 'Could not request reschedule.', 'error');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleCancel = async (item) => {
    setIsUpdating(true);
    try {
      const res = await api.cancelCollection(item.id);
      if (onToast) onToast(res.message || 'Collection cancelled.', 'success');
      if (onRefresh) await onRefresh();
    } catch (error) {
      if (onToast) onToast(error.message || 'Could not cancel collection.', 'error');
    } finally {
      setIsUpdating(false);
    }
  };

  const getBadgeClass = (st) => {
    if (['Approved', 'Collected', 'Confirmed', 'Rescheduled'].includes(st)) return 'chip-green';
    if (['Rejected', 'Cancelled', 'Missed'].includes(st)) return 'chip-red';
    if (['Under Review', 'Collection In Progress', 'Reschedule Requested'].includes(st)) return 'chip-blue';
    return 'chip-amber';
  };

  const canModify = (item) =>
    !['Collected', 'Collection In Progress', 'Cancelled', 'Rejected'].includes(item.collectionStatus) &&
    !item.rewardCredited;

  return (
    <div className="page-section">
      <div className="section-header-flex">
        <div>
          <h2>{mode === 'submissions' ? 'My Waste Submissions' : 'My Collection Schedule'}</h2>
          <p className="card-caption">
            {mode === 'submissions'
              ? 'Track verification status, actual verified collected weight, and earned cash rewards.'
              : 'View scheduled collection slots, request rescheduling for eligible dates, or cancel requests.'}
          </p>
        </div>
        <span className="count-tag">{collections.length} Records</span>
      </div>

      {rescheduleTarget && (
        <div className="tracker-card mb-20">
          <div className="card-header-flex">
            <div>
              <h3>Request Reschedule – #{rescheduleTarget.submissionCode}</h3>
              <p className="card-caption">
                Current slot: {rescheduleTarget.scheduledDateStr} ({rescheduleTarget.timeSlot}). Rescheduling requires Admin confirmation.
              </p>
            </div>
            <button type="button" className="tbl-btn reject" onClick={() => setRescheduleTarget(null)}>Close</button>
          </div>
          <form onSubmit={handleRequestReschedule} className="add-waste-form">
            <div className="form-row-2col">
              <div className="form-group-block">
                <label htmlFor="resched-date">New Preferred Date</label>
                <input
                  id="resched-date"
                  type="date"
                  min={getTodayLocalStr()}
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  required
                  className="custom-form-input"
                />
                {dateReason && <span className="field-hint text-error">{dateReason}</span>}
              </div>
              <div className="form-group-block">
                <label htmlFor="resched-slot">Available Time Slot</label>
                <select
                  id="resched-slot"
                  value={newSlot}
                  onChange={(e) => setNewSlot(e.target.value)}
                  required
                  className="custom-form-select"
                >
                  {slots.length === 0 && <option value="">No slots loaded</option>}
                  {slots.map((s) => (
                    <option key={s.slot} value={s.slot} disabled={!s.available}>
                      {s.slot} ({s.available ? `${s.remaining} left` : 'Unavailable'})
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="form-group-block">
              <label htmlFor="resched-reason">Reason (Optional)</label>
              <input
                id="resched-reason"
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Reason for changing collection slot..."
                className="custom-form-input"
              />
            </div>
            <button type="submit" className="tbl-btn approve" disabled={isUpdating || !newSlot}>
              {isUpdating ? 'Sending Request...' : 'Submit Reschedule Request'}
            </button>
          </form>
        </div>
      )}

      {collections.length === 0 ? (
        <div className="empty-state-box">
          <h3>No Waste Submissions Yet</h3>
          <p>Submit biowaste from the Submit Biowaste tab to schedule a pickup and earn rewards.</p>
        </div>
      ) : (
        <div className="tracker-card">
          <div className="table-responsive">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Category</th>
                  <th>Est. / Verified Weight</th>
                  <th>Schedule</th>
                  <th>Submission Status</th>
                  <th>Collection Status</th>
                  <th>Reward</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {collections.map((item) => (
                  <tr key={item.id}>
                    <td><span className="order-id-badge">{item.submissionCode}</span></td>
                    <td>
                      <strong>{item.wasteType}</strong>
                      <div className="text-dim small-text">{item.location}</div>
                    </td>
                    <td>
                      <div>Est: {item.quantity} kg</div>
                      <div className="text-emerald">
                        Verified: {item.actualQuantity != null ? `${item.actualQuantity} kg` : 'Pending'}
                      </div>
                    </td>
                    <td>
                      <div>{item.scheduledDateStr}</div>
                      <div className="text-dim small-text">{item.timeSlot}</div>
                    </td>
                    <td>
                      <span className={`status-badge-chip ${getBadgeClass(item.status)}`}>{item.status}</span>
                    </td>
                    <td>
                      <span className={`status-badge-chip ${getBadgeClass(item.collectionStatus)}`}>{item.collectionStatus}</span>
                      {item.adminRemarks && <div className="text-dim small-text">Note: {item.adminRemarks}</div>}
                    </td>
                    <td>
                      {item.rewardCredited ? (
                        <div>
                          <strong className="points-plus">₹{item.cashRewardAmount}</strong>
                          <div className="text-dim small-text">+{item.pointsEarned} pts</div>
                        </div>
                      ) : (
                        <span className="text-dim">Awaiting verification</span>
                      )}
                    </td>
                    <td>
                      <div className="action-buttons-row">
                        <button
                          type="button"
                          className="tbl-btn collect"
                          onClick={() => setSelectedItem(item)}
                        >
                          Details
                        </button>
                        {canModify(item) && (
                          <>
                            <button
                              type="button"
                              className="tbl-btn approve"
                              onClick={() => {
                                setRescheduleTarget(item);
                                setNewDate(item.scheduledDateStr >= getTodayLocalStr() ? item.scheduledDateStr : getTodayLocalStr());
                              }}
                            >
                              Reschedule
                            </button>
                            <button
                              type="button"
                              className="tbl-btn reject"
                              disabled={isUpdating}
                              onClick={() => handleCancel(item)}
                            >
                              Cancel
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
        </div>
      )}

      {selectedItem && (
        <div className="tracker-card mt-20">
          <div className="card-header-flex">
            <div>
              <h3>Collection Details – #{selectedItem.submissionCode}</h3>
              <p className="card-caption">{selectedItem.wasteType} • {selectedItem.location}</p>
            </div>
            <button type="button" className="tbl-btn reject" onClick={() => setSelectedItem(null)}>Close</button>
          </div>
          <div className="details-split-grid">
            <div>
              <p><strong>Submitted On:</strong> {new Date(selectedItem.submissionDate).toLocaleString('en-IN')}</p>
              <p><strong>Scheduled Slot:</strong> {selectedItem.scheduledDateStr} ({selectedItem.timeSlot})</p>
              <p><strong>Estimated Weight:</strong> {selectedItem.quantity} kg</p>
              <p><strong>Verified Collected Weight:</strong> {selectedItem.actualQuantity != null ? `${selectedItem.actualQuantity} kg` : 'Not yet verified'}</p>
              <p><strong>Assigned Staff:</strong> {selectedItem.assignedStaff || 'Unassigned'}</p>
              <p><strong>Instructions:</strong> {selectedItem.description || 'None'}</p>
              <p><strong>Admin Remarks:</strong> {selectedItem.adminRemarks || 'None'}</p>
              {selectedItem.imageUrl && (
                <div className="mt-12">
                  <img
                    src={resolveImageUrl(selectedItem.imageUrl)}
                    alt="Waste submission"
                    className="submission-preview-img"
                  />
                </div>
              )}
            </div>
            <div>
              <h4>Status History</h4>
              <div className="history-list">
                {(selectedItem.statusHistory || []).map((h, idx) => (
                  <div key={idx} className="history-entry">
                    <strong>{h.collectionStatus || h.status}</strong>
                    <span>{new Date(h.timestamp).toLocaleString('en-IN')}</span>
                    <p>{h.note}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default CollectionScheduleSection;
