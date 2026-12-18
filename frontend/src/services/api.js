export const API_BASE = import.meta.env?.VITE_API_URL || 'http://localhost:5000/api';

function getAuthHeaders(extraHeaders = {}) {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extraHeaders,
  };
}

export async function apiRequest(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: getAuthHeaders(options.headers),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || data.message || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  login: (email, password) =>
    apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  register: (payload) =>
    apiRequest('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getMe: () => apiRequest('/users/me'),

  getDepartments: () => apiRequest('/users/departments'),

  getVenues: (filters = {}) => {
    const params = new URLSearchParams();
    if (filters.date) params.set('date', filters.date);
    if (filters.start_time) params.set('start_time', filters.start_time);
    if (filters.end_time) params.set('end_time', filters.end_time);
    const qs = params.toString();
    return apiRequest(qs ? `/venues?${qs}` : '/venues');
  },

  getVenueAlternatives: (venueId, startTs, endTs, attendees) => {
    const params = new URLSearchParams({
      start_ts: startTs,
      end_ts: endTs,
      expected_attendees: String(attendees),
    });
    return apiRequest(`/venues/${venueId}/alternatives?${params.toString()}`);
  },

  getPriorities: () => apiRequest('/events/priorities'),

  getBookings: (mine = false, filters = {}) => {
    const params = new URLSearchParams();
    if (mine) params.set('mine', 'true');
    if (filters.venue_id) params.set('venue_id', String(filters.venue_id));
    if (filters.status) params.set('status', filters.status);
    const query = params.toString();
    return apiRequest(query ? `/bookings?${query}` : '/bookings');
  },

  createBooking: (payload) =>
    apiRequest('/bookings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  cancelBooking: (bookingId) =>
    apiRequest(`/bookings/${bookingId}/cancel`, {
      method: 'POST',
    }),

  getNotifications: () => apiRequest('/notifications'),

  markNotificationRead: (notificationId) =>
    apiRequest(`/notifications/${notificationId}/read`, {
      method: 'PATCH',
    }),

  markAllNotificationsRead: () =>
    apiRequest('/notifications/read-all', {
      method: 'PATCH',
    }),
};
