// ============================================================================
// SlotSync: Member D Admin API Service
// Connects to Member B's Express API (/api/admin/* & /api/venues/*)
// Falls back cleanly to mock data when backend server is offline.
// ============================================================================

import {
  MOCK_LIVE_AVAILABILITY,
  MOCK_PENDING_QUEUE,
  MOCK_VENUES,
  MOCK_AUDIT_LOGS,
  MOCK_VENUE_UTILIZATION,
  MOCK_DEPT_USAGE,
  MOCK_CLASHED_SLOTS,
} from '../data/adminMockData';

const API_BASE = import.meta.env?.VITE_API_URL || 'http://localhost:5000/api';

function getAuthHeaders() {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function fetchWithFallback(url, options = {}, fallbackData = null) {
  try {
    const res = await fetch(`${API_BASE}${url}`, {
      ...options,
      headers: {
        ...getAuthHeaders(),
        ...(options.headers || {}),
      },
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || `Request failed (${res.status})`);
    }
    return { data, isMock: false };
  } catch (err) {
    // If network/server is down and fallback is available, use mock data
    if (fallbackData !== null && (err.name === 'TypeError' || err.message.includes('Failed to fetch'))) {
      return { data: fallbackData, isMock: true };
    }
    throw err;
  }
}

export const adminApi = {
  // Dashboard & Live Availability (reads v_live_availability)
  getLiveAvailability: () =>
    fetchWithFallback('/venues/availability', {}, MOCK_LIVE_AVAILABILITY),

  // Ranked Pending Queue (reads v_pending_queue)
  getPendingQueue: () =>
    fetchWithFallback('/admin/queue', {}, MOCK_PENDING_QUEUE),

  // Approve Booking (calls DB function approve_booking)
  approveBooking: (bookingId, remarks = '', confirmPreemption = false) =>
    fetchWithFallback(
      `/admin/bookings/${bookingId}/approve`,
      {
        method: 'POST',
        body: JSON.stringify({ remarks, confirm_preemption: confirmPreemption }),
      },
      {
        success: true,
        message: confirmPreemption
          ? `Booking #${bookingId} approved via preemption. Affected user notified with alternatives.`
          : `Booking #${bookingId} approved successfully.`,
      }
    ),

  // Reject Booking (calls DB function reject_booking)
  rejectBooking: (bookingId, remarks = '') =>
    fetchWithFallback(
      `/admin/bookings/${bookingId}/reject`,
      {
        method: 'POST',
        body: JSON.stringify({ remarks }),
      },
      {
        success: true,
        message: `Booking #${bookingId} rejected.`,
      }
    ),

  // Venue Management
  getVenues: () => fetchWithFallback('/venues', {}, MOCK_VENUES),

  createVenue: (venuePayload) =>
    fetchWithFallback(
      '/venues',
      {
        method: 'POST',
        body: JSON.stringify(venuePayload),
      },
      { venue_id: Date.now(), ...venuePayload }
    ),

  updateVenue: (venueId, venuePayload) =>
    fetchWithFallback(
      `/venues/${venueId}`,
      {
        method: 'PUT',
        body: JSON.stringify(venuePayload),
      },
      { venue_id: venueId, ...venuePayload }
    ),

  toggleVenueMaintenance: (venueId, availability_status) =>
    fetchWithFallback(
      `/venues/${venueId}/maintenance`,
      {
        method: 'PATCH',
        body: JSON.stringify({ availability_status }),
      },
      { venue_id: venueId, availability_status }
    ),

  // Audit Log Viewer (reads audit_log)
  getAuditLogs: () => fetchWithFallback('/admin/audit-log', {}, MOCK_AUDIT_LOGS),

  // Reports (reads v_venue_utilization, v_dept_usage, and 4-table clash query)
  getReports: async () => {
    const [utilRes, deptRes, clashRes] = await Promise.all([
      fetchWithFallback('/admin/reports/utilization', {}, MOCK_VENUE_UTILIZATION),
      fetchWithFallback('/admin/reports/departments', {}, MOCK_DEPT_USAGE),
      fetchWithFallback('/admin/reports/clashes', {}, MOCK_CLASHED_SLOTS),
    ]);
    return {
      utilization: utilRes.data,
      departments: deptRes.data,
      clashes: clashRes.data,
      isMock: utilRes.isMock || deptRes.isMock || clashRes.isMock,
    };
  },
};