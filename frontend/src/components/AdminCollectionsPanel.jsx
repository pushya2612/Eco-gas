import { useCallback, useEffect, useState } from 'react';
import { api, resolveImageUrl } from '../api.js';
import { WASTE_CATEGORIES } from '../data/mockData.js';

const ALL_CATEGORIES = [...WASTE_CATEGORIES, 'Contaminated Waste'];
const DAY_LIST = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function AdminCollectionsPanel({
  mode = 'waste', // 'waste' | 'scheduling'
  scheduleConfig,
  onDashboardRefresh,
  onToast,
}) {
  const [collections, setCollections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('table'); // 'table' | 'calendar'

  // Filters
  const [filterDate, setFilterDate] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterCategory, setFilterCategory] = useState('');

  // Selected submission for verification / scheduling action
  const [activeItem, setActiveItem] = useState(null);
  const [actualWeight, setActualWeight] = useState('');
  const [wasteCategory, setWasteCategory] = useState('');
  const [subStatus, setSubStatus] = useState('Approved');
  const [colStatus, setColStatus] = useState('Confirmed');
  const [assignedStaff, setAssignedStaff] = useState('');
  const [adminRemarks, setAdminRemarks] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Schedule availability settings form
  const [cfgDays, setCfgDays] = useState(scheduleConfig?.availableDays || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
  const [cfgDailyCap, setCfgDailyCap] = useState(scheduleConfig?.dailyCapacity || 20);
  const [cfgSlotCap, setCfgSlotCap] = useState(scheduleConfig?.maxPerSlot || 5);
  const [cfgSlotsText, setCfgSlotsText] = useState((scheduleConfig?.timeSlots || []).join('\n'));
  const [cfgUnavailableText, setCfgUnavailableText] = useState((scheduleConfig?.unavailableDates || []).join(', '));
  const [cfgCutoff, setCfgCutoff] = useState(scheduleConfig?.sameDayCutoffHour ?? 10);

  const loadCollections = useCallback(() => {
    return api.getAdminCollections({
      date: filterDate,
      category: filterCategory,
      ...(mode === 'waste' ? { status: filterStatus } : { collectionStatus: filterStatus }),
    })
      .then((res) => {
        setCollections(res.collections || []);
      })
      .catch((error) => {
        if (onToast) onToast(error.message || 'Could not load collections.', 'error');
      })
      .finally(() => {
        setLoading(false);
      });
  }, [filterCategory, filterDate, filterStatus, mode, onToast]);

  useEffect(() => {
    loadCollections();
  }, [loadCollections]);

  const openEditor = (item) => {
    setActiveItem(item);
    setActualWeight(item.actualQuantity != null ? String(item.actualQuantity) : String(item.quantity));
    setWasteCategory(item.wasteType);
    setSubStatus(item.status === 'Pending' ? 'Approved' : item.status);
    setColStatus(item.collectionStatus);
    setAssignedStaff(item.assignedStaff || '');
    setAdminRemarks(item.adminRemarks || '');
  };

  const handleSaveVerification = async (e) => {
    e.preventDefault();
    if (!activeItem) return;
    setIsSaving(true);
    try {
      const res = await api.verifyCollection(activeItem.id, {
        status: subStatus,
        collectionStatus: colStatus,
        actualQuantity: actualWeight === '' ? null : Number(actualWeight),
        wasteType: wasteCategory,
        assignedStaff,
        adminRemarks,
      });
      setActiveItem(null);
      await loadCollections();
      if (onDashboardRefresh) await onDashboardRefresh();
      if (onToast) onToast(res.message || 'Collection updated.', 'success');
    } catch (error) {
      if (onToast) onToast(error.message || 'Update failed.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleQuickAction = async (item, payload, label) => {
    setIsSaving(true);
    try {
      await api.verifyCollection(item.id, payload);
      await loadCollections();
      if (onDashboardRefresh) await onDashboardRefresh();
      if (onToast) onToast(`${item.submissionCode}: ${label}`, 'success');
    } catch (error) {
      if (onToast) onToast(error.message || 'Action failed.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleRescheduleDecision = async (item, decision) => {
    setIsSaving(true);
    try {
      const res = await api.decideReschedule(item.id, {
        decision,
        adminRemarks: decision === 'approve' ? 'Reschedule confirmed by Admin' : 'Slot unavailable',
      });
      await loadCollections();
      if (onDashboardRefresh) await onDashboardRefresh();
      if (onToast) onToast(res.message, 'success');
    } catch (error) {
      if (onToast) onToast(error.message || 'Could not process reschedule.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveScheduleConfig = async (e) => {
    e.preventDefault();
    const timeSlots = cfgSlotsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const unavailableDates = cfgUnavailableText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    setIsSaving(true);
    try {
      const res = await api.updateAdminConfig({
        collectionScheduleConfig: {
          availableDays: cfgDays,
          dailyCapacity: Number(cfgDailyCap),
          maxPerSlot: Number(cfgSlotCap),
          timeSlots,
          unavailableDates,
          sameDayCutoffHour: Number(cfgCutoff),
        },
      });
      if (onDashboardRefresh) await onDashboardRefresh();
      if (onToast) onToast(res.message || 'Schedule capacity & slots updated.', 'success');
    } catch (error) {
      if (onToast) onToast(error.message || 'Failed to save schedule settings.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const groupedByDate = collections.reduce((acc, item) => {
    const key = item.scheduledDateStr || 'Unscheduled';
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {});

  return (
    <div className="page-section">
      <div className="section-header-flex">
        <div>
          <h2>{mode === 'waste' ? 'Waste Submissions & Weight Verification' : 'Collection Scheduling Management'}</h2>
          <p className="card-caption">
            {mode === 'waste'
              ? 'Review submissions, verify actual collected weight, inspect photos, and approve or reject rewards.'
              : 'Confirm pickup dates/slots, process reschedules, assign staff, mark Collected/Missed, and configure slot capacity.'}
          </p>
        </div>
        {mode === 'scheduling' && (
          <div className="action-buttons-row">
            <button
              type="button"
              className={`tbl-btn ${viewMode === 'table' ? 'approve' : 'collect'}`}
              onClick={() => setViewMode('table')}
            >
              Table View
            </button>
            <button
              type="button"
              className={`tbl-btn ${viewMode === 'calendar' ? 'approve' : 'collect'}`}
              onClick={() => setViewMode('calendar')}
            >
              Calendar View
            </button>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="tracker-card mb-20">
        <div className="filters-row">
          <div className="form-group-block">
            <label htmlFor="flt-date">Filter by Date</label>
            <input
              id="flt-date"
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="custom-form-input"
            />
          </div>
          <div className="form-group-block">
            <label htmlFor="flt-cat">Filter by Category</label>
            <select
              id="flt-cat"
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="custom-form-select"
            >
              <option value="">All Categories</option>
              {ALL_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="form-group-block">
            <label htmlFor="flt-status">Filter by Status</label>
            <select
              id="flt-status"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="custom-form-select"
            >
              <option value="">All Statuses</option>
              {mode === 'waste' ? (
                <>
                  <option value="Pending">Pending</option>
                  <option value="Under Review">Under Review</option>
                  <option value="Approved">Approved</option>
                  <option value="Collected">Collected</option>
                  <option value="Rejected">Rejected</option>
                </>
              ) : (
                <>
                  <option value="Pending Confirmation">Pending Confirmation</option>
                  <option value="Confirmed">Confirmed</option>
                  <option value="Reschedule Requested">Reschedule Requested</option>
                  <option value="Rescheduled">Rescheduled</option>
                  <option value="Collection In Progress">Collection In Progress</option>
                  <option value="Collected">Collected</option>
                  <option value="Missed">Missed</option>
                  <option value="Cancelled">Cancelled</option>
                  <option value="Rejected">Rejected</option>
                </>
              )}
            </select>
          </div>
          <div className="form-group-block filter-clear-col">
            <button
              type="button"
              className="tbl-btn collect"
              onClick={() => {
                setFilterDate('');
                setFilterCategory('');
                setFilterStatus('');
              }}
            >
              Clear Filters
            </button>
          </div>
        </div>
      </div>

      {/* Verification & Scheduling Modal/Panel */}
      {activeItem && (
        <div className="tracker-card mb-20">
          <div className="card-header-flex">
            <div>
              <h3>Verify & Manage #{activeItem.submissionCode} ({activeItem.userName})</h3>
              <p className="card-caption">
                Submitted {activeItem.quantity} kg • Scheduled: {activeItem.scheduledDateStr} ({activeItem.timeSlot}) • Address: {activeItem.location}
              </p>
            </div>
            <button type="button" className="tbl-btn reject" onClick={() => setActiveItem(null)}>Close</button>
          </div>

          <div className="details-split-grid">
            <form onSubmit={handleSaveVerification} className="add-waste-form">
              <div className="form-row-2col">
                <div className="form-group-block">
                  <label htmlFor="adm-cat">Verified Waste Category</label>
                  <select
                    id="adm-cat"
                    value={wasteCategory}
                    onChange={(e) => setWasteCategory(e.target.value)}
                    className="custom-form-select"
                  >
                    {ALL_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="form-group-block">
                  <label htmlFor="adm-weight">Actual Collected Weight (kg)</label>
                  <input
                    id="adm-weight"
                    type="number"
                    min="0"
                    step="0.1"
                    value={actualWeight}
                    onChange={(e) => setActualWeight(e.target.value)}
                    placeholder="Verified kg"
                    className="custom-form-input"
                  />
                </div>
              </div>

              <div className="form-row-2col">
                <div className="form-group-block">
                  <label htmlFor="adm-sub-st">Submission Status</label>
                  <select
                    id="adm-sub-st"
                    value={subStatus}
                    onChange={(e) => setSubStatus(e.target.value)}
                    className="custom-form-select"
                  >
                    <option value="Pending">Pending</option>
                    <option value="Under Review">Under Review</option>
                    <option value="Approved">Approved</option>
                    <option value="Collected">Collected</option>
                    <option value="Rejected">Rejected</option>
                  </select>
                </div>
                <div className="form-group-block">
                  <label htmlFor="adm-col-st">Collection Schedule Status</label>
                  <select
                    id="adm-col-st"
                    value={colStatus}
                    onChange={(e) => setColStatus(e.target.value)}
                    className="custom-form-select"
                  >
                    <option value="Pending Confirmation">Pending Confirmation</option>
                    <option value="Scheduled">Scheduled</option>
                    <option value="Confirmed">Confirmed</option>
                    <option value="Rescheduled">Rescheduled</option>
                    <option value="Collection In Progress">Collection In Progress</option>
                    <option value="Collected">Collected</option>
                    <option value="Missed">Missed</option>
                    <option value="Rejected">Rejected</option>
                  </select>
                </div>
              </div>

              <div className="form-row-2col">
                <div className="form-group-block">
                  <label htmlFor="adm-staff">Assigned Staff (Optional)</label>
                  <input
                    id="adm-staff"
                    type="text"
                    value={assignedStaff}
                    onChange={(e) => setAssignedStaff(e.target.value)}
                    placeholder="Collection team or driver name"
                    className="custom-form-input"
                  />
                </div>
                <div className="form-group-block">
                  <label htmlFor="adm-rem">Admin Remarks</label>
                  <input
                    id="adm-rem"
                    type="text"
                    value={adminRemarks}
                    onChange={(e) => setAdminRemarks(e.target.value)}
                    placeholder="Verification notes or rejection reason"
                    className="custom-form-input"
                  />
                </div>
              </div>

              <button type="submit" className="add-waste-submit-btn" disabled={isSaving}>
                <span>{isSaving ? 'Saving...' : 'Save Verification & Calculate Eligible Reward'}</span>
              </button>
            </form>

            <div>
              <p><strong>User Phone:</strong> {activeItem.userPhone || 'N/A'}</p>
              <p><strong>Instructions:</strong> {activeItem.description || 'None'}</p>
              <p>
                <strong>Reward Status:</strong>{' '}
                {activeItem.rewardCredited
                  ? `Credited ₹${activeItem.cashRewardAmount} & +${activeItem.pointsEarned} pts`
                  : 'Not credited yet (credits once upon Approved/Collected with verified weight)'}
              </p>
              {activeItem.imageUrl ? (
                <div className="mt-12">
                  <img
                    src={resolveImageUrl(activeItem.imageUrl)}
                    alt="Submitted biowaste"
                    className="submission-preview-img"
                  />
                </div>
              ) : (
                <p className="timeline-empty">No waste image uploaded.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Calendar View (Scheduling Mode) */}
      {mode === 'scheduling' && viewMode === 'calendar' ? (
        <div className="calendar-grid">
          {Object.keys(groupedByDate).sort().map((dateKey) => (
            <div key={dateKey} className="tracker-card">
              <div className="card-header-flex">
                <h4>{dateKey}</h4>
                <span className="count-tag">{groupedByDate[dateKey].length} Pickups</span>
              </div>
              <div className="calendar-day-list">
                {groupedByDate[dateKey].map((item) => (
                  <div key={item.id} className="calendar-slot-item">
                    <div>
                      <strong>{item.timeSlot}</strong> • {item.userName} ({item.quantity} kg {item.wasteType})
                      <div className="text-dim small-text">{item.location} • Status: {item.collectionStatus}</div>
                    </div>
                    <button type="button" className="tbl-btn collect" onClick={() => openEditor(item)}>
                      Manage
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="tracker-card">
          {loading ? (
            <p className="timeline-empty">Loading collection records...</p>
          ) : collections.length === 0 ? (
            <p className="timeline-empty">No matching submissions found.</p>
          ) : (
            <div className="table-responsive">
              <table className="custom-table">
                <thead>
                  <tr>
                    <th>ID / User</th>
                    <th>Category & Location</th>
                    <th>Est. / Actual</th>
                    <th>Date & Time Slot</th>
                    <th>Statuses</th>
                    <th>Reward</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {collections.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <span className="order-id-badge">{item.submissionCode}</span>
                        <div><strong>{item.userName}</strong></div>
                        <div className="text-dim small-text">{item.userPhone}</div>
                      </td>
                      <td>
                        <strong>{item.wasteType}</strong>
                        <div className="text-dim small-text">{item.location}</div>
                        {item.rescheduleRequest?.requestedDate && (
                          <div className="small-text text-amber">
                            Reschedule requested: {item.rescheduleRequest.requestedDate} ({item.rescheduleRequest.requestedTimeSlot})
                          </div>
                        )}
                      </td>
                      <td>
                        <div>Est: {item.quantity} kg</div>
                        <div>Act: {item.actualQuantity != null ? `${item.actualQuantity} kg` : '—'}</div>
                      </td>
                      <td>
                        <div>{item.scheduledDateStr}</div>
                        <div className="text-dim small-text">{item.timeSlot}</div>
                      </td>
                      <td>
                        <div>Sub: <strong>{item.status}</strong></div>
                        <div className="small-text">Col: <strong>{item.collectionStatus}</strong></div>
                      </td>
                      <td>
                        {item.rewardCredited ? (
                          <span className="points-plus">₹{item.cashRewardAmount}</span>
                        ) : (
                          <span className="text-dim">Pending</span>
                        )}
                      </td>
                      <td>
                        <div className="action-buttons-row">
                          <button type="button" className="tbl-btn approve" onClick={() => openEditor(item)}>
                            Verify / Edit
                          </button>
                          {item.collectionStatus === 'Pending Confirmation' && (
                            <button
                              type="button"
                              className="tbl-btn collect"
                              disabled={isSaving}
                              onClick={() => handleQuickAction(item, { collectionStatus: 'Confirmed' }, 'Confirmed')}
                            >
                              Confirm Slot
                            </button>
                          )}
                          {item.collectionStatus === 'Reschedule Requested' && (
                            <>
                              <button
                                type="button"
                                className="tbl-btn approve"
                                disabled={isSaving}
                                onClick={() => handleRescheduleDecision(item, 'approve')}
                              >
                                Approve Reschedule
                              </button>
                              <button
                                type="button"
                                className="tbl-btn reject"
                                disabled={isSaving}
                                onClick={() => handleRescheduleDecision(item, 'reject')}
                              >
                                Decline Reschedule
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
      )}

      {/* Collection Capacity & Slot Configuration (Scheduling Mode) */}
      {mode === 'scheduling' && (
        <div className="tracker-card mt-20">
          <div className="card-header-flex">
            <div>
              <h3>Collection Capacity & Availability Settings</h3>
              <p className="card-caption">Configure operating days, daily/slot capacity, unavailable dates, and same-day cutoff hour.</p>
            </div>
          </div>
          <form onSubmit={handleSaveScheduleConfig} className="add-waste-form">
            <div className="form-group-block">
              <label>Available Collection Days</label>
              <div className="days-checkbox-row">
                {DAY_LIST.map((day) => {
                  const active = cfgDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      className={`tbl-btn ${active ? 'approve' : 'collect'}`}
                      onClick={() =>
                        setCfgDays((prev) =>
                          prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day],
                        )
                      }
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="form-row-3col">
              <div className="form-group-block">
                <label htmlFor="cfg-daily">Daily Collection Capacity</label>
                <input
                  id="cfg-daily"
                  type="number"
                  min="1"
                  value={cfgDailyCap}
                  onChange={(e) => setCfgDailyCap(e.target.value)}
                  className="custom-form-input"
                />
              </div>
              <div className="form-group-block">
                <label htmlFor="cfg-slot">Max Requests Per Time Slot</label>
                <input
                  id="cfg-slot"
                  type="number"
                  min="1"
                  value={cfgSlotCap}
                  onChange={(e) => setCfgSlotCap(e.target.value)}
                  className="custom-form-input"
                />
              </div>
              <div className="form-group-block">
                <label htmlFor="cfg-cutoff">Same-Day Cutoff Hour (0-23)</label>
                <input
                  id="cfg-cutoff"
                  type="number"
                  min="0"
                  max="23"
                  value={cfgCutoff}
                  onChange={(e) => setCfgCutoff(e.target.value)}
                  className="custom-form-input"
                />
              </div>
            </div>

            <div className="form-row-2col">
              <div className="form-group-block">
                <label htmlFor="cfg-slots">Available Time Slots (one per line)</label>
                <textarea
                  id="cfg-slots"
                  rows="5"
                  value={cfgSlotsText}
                  onChange={(e) => setCfgSlotsText(e.target.value)}
                  className="custom-form-input textarea-input"
                />
              </div>
              <div className="form-group-block">
                <label htmlFor="cfg-unavail">Unavailable Dates (comma-separated YYYY-MM-DD)</label>
                <textarea
                  id="cfg-unavail"
                  rows="5"
                  value={cfgUnavailableText}
                  onChange={(e) => setCfgUnavailableText(e.target.value)}
                  placeholder="2026-12-25, 2027-01-01"
                  className="custom-form-input textarea-input"
                />
              </div>
            </div>

            <button type="submit" className="save-settings-btn" disabled={isSaving}>
              <span>{isSaving ? 'Saving...' : 'Save Collection Availability Settings'}</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export default AdminCollectionsPanel;
