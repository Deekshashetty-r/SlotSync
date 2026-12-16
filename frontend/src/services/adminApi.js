// ============================================================================
// SlotSync: Admin API Service
// Connects to Express API (/api/admin/* & /api/venues/*) with JWT auth.
// ============================================================================

import { API_BASE } from './api';

function getAuthHeaders() {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function requestAdmin(url, options = {}, unwrapKey = null) {
  const res = await fetch(`${API_BASE}${url}`, {
    ...options,
    headers: {
      ...getAuthHeaders(),
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || data.message || `Request failed (${res.status})`);
  }
  const unwrapped = unwrapKey && data && data[unwrapKey] !== undefined ? data[unwrapKey] : data;
  return { data: unwrapped, isMock: false };
}

export const adminApi = {
  // Dashboard & Live Availability (reads v_live_availability)
  getLiveAvailability: () =>
    requestAdmin('/venues/availability', {}, 'availability'),

  // Ranked Pending Queue (reads v_pending_queue)
  getPendingQueue: () =>
    requestAdmin('/admin/queue', {}, 'queue'),

  // Approve Booking (calls DB function approve_booking)
  approveBooking: (bookingId, remarks = '', confirmPreemption = false) =>
    requestAdmin(`/admin/bookings/${bookingId}/approve`, {
      method: 'POST',
      body: JSON.stringify({ remarks, confirm_preemption: confirmPreemption }),
    }),

  // Reject Booking (calls DB function reject_booking)
  rejectBooking: (bookingId, remarks = '') =>
    requestAdmin(`/admin/bookings/${bookingId}/reject`, {
      method: 'POST',
      body: JSON.stringify({ remarks }),
    }),

  // Venue Management
  getVenues: () => requestAdmin('/venues', {}, 'venues'),

  getDepartments: () => requestAdmin('/users/departments', {}, 'departments'),

  createVenue: (venuePayload) =>
    requestAdmin(
      '/venues',
      {
        method: 'POST',
        body: JSON.stringify(venuePayload),
      },
      'venue'
    ),

  updateVenue: (venueId, venuePayload) =>
    requestAdmin(
      `/venues/${venueId}`,
      {
        method: 'PUT',
        body: JSON.stringify(venuePayload),
      },
      'venue'
    ),

  toggleVenueMaintenance: (venueId, availability_status) =>
    requestAdmin(
      `/venues/${venueId}/maintenance`,
      {
        method: 'PATCH',
        body: JSON.stringify({ availability_status }),
      },
      'venue'
    ),

  // Audit Log Viewer (reads audit_log)
  getAuditLogs: () => requestAdmin('/admin/audit-log', {}, 'audit_logs'),

  // Reports (reads v_venue_utilization, v_dept_usage, and 4-table clash query)
  getReports: async () => {
    const [utilRes, deptRes, clashRes] = await Promise.all([
      requestAdmin('/admin/reports/utilization', {}, 'utilization'),
      requestAdmin('/admin/reports/departments', {}, 'departments'),
      requestAdmin('/admin/reports/clashes', {}, 'clashes'),
    ]);
    return {
      utilization: utilRes.data,
      departments: deptRes.data,
      clashes: clashRes.data,
      isMock: false,
    };
  },
};
