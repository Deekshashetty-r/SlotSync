import React, { useEffect, useState } from 'react';
import { adminApi } from '../../services/adminApi';

const EMPTY_FORM = {
  venue_name: '',
  venue_type: 'CLASSROOM',
  capacity: 60,
  location: '',
  availability_status: 'AVAILABLE',
  managed_by_dept_id: 1,
};

export default function VenueManagement() {
  const [venues, setVenues] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadVenues() {
      try {
        const [venuesRes, deptsRes] = await Promise.all([
          adminApi.getVenues(),
          adminApi.getDepartments(),
        ]);
        const loadedDepts = deptsRes.data || [];
        setVenues(venuesRes.data || []);
        setDepartments(loadedDepts);
        if (loadedDepts.length > 0) {
          setForm((prev) => ({
            ...prev,
            managed_by_dept_id: loadedDepts[0].dept_id,
          }));
        }
      } catch (err) {
        setFeedback({ type: 'error', text: err.message });
      } finally {
        setLoading(false);
      }
    }
    loadVenues();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);
    const payload = {
      ...form,
      capacity: Number(form.capacity),
      managed_by_dept_id: Number(form.managed_by_dept_id),
    };

    try {
      if (editingId) {
        const res = await adminApi.updateVenue(editingId, payload);
        const updated = res.data || payload;
        setVenues((prev) =>
          prev.map((v) => (v.venue_id === editingId ? { ...v, ...updated } : v))
        );
        setFeedback({ type: 'success', text: `Updated "${payload.venue_name}".` });
        setEditingId(null);
      } else {
        const res = await adminApi.createVenue(payload);
        const created = res.data || {};
        setVenues((prev) => [
          ...prev,
          { ...payload, ...created, venue_id: created.venue_id || Date.now() },
        ]);
        setFeedback({ type: 'success', text: `Added new venue "${payload.venue_name}".` });
      }
      setForm({
        ...EMPTY_FORM,
        managed_by_dept_id: departments[0]?.dept_id || EMPTY_FORM.managed_by_dept_id,
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  const handleEdit = (venue) => {
    setEditingId(venue.venue_id);
    setForm({
      venue_name: venue.venue_name,
      venue_type: venue.venue_type,
      capacity: venue.capacity,
      location: venue.location,
      availability_status: venue.availability_status,
      managed_by_dept_id: venue.managed_by_dept_id || 1,
    });
  };

  const handleToggleMaintenance = async (venue) => {
    const nextStatus =
      venue.availability_status === 'AVAILABLE' ? 'UNDER_MAINTENANCE' : 'AVAILABLE';
    try {
      await adminApi.toggleVenueMaintenance(venue.venue_id, nextStatus);
      setVenues((prev) =>
        prev.map((v) =>
          v.venue_id === venue.venue_id ? { ...v, availability_status: nextStatus } : v
        )
      );
      setFeedback({
        type: 'success',
        text: `${venue.venue_name} marked as ${nextStatus.replace('_', ' ')}.`,
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Venue Management</h1>
        <p className="text-sm text-slate-500">
          Add venues, update seating capacity, or toggle <code>UNDER_MAINTENANCE</code> status.
        </p>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Add / Edit Venue Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">
            {editingId ? `Edit Venue #${editingId}` : 'Add New Venue'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(EMPTY_FORM);
              }}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <input
            required
            type="text"
            placeholder="Venue Name (e.g., CSBS Lab 2)"
            value={form.venue_name}
            onChange={(e) => setForm({ ...form, venue_name: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            value={form.venue_type}
            onChange={(e) => setForm({ ...form, venue_type: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="CLASSROOM">CLASSROOM</option>
            <option value="SEMINAR_HALL">SEMINAR_HALL</option>
            <option value="LAB">LAB</option>
            <option value="AUDITORIUM">AUDITORIUM</option>
          </select>
          <input
            required
            type="number"
            min="1"
            placeholder="Capacity"
            value={form.capacity}
            onChange={(e) => setForm({ ...form, capacity: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            required
            type="text"
            placeholder="Location (e.g., 3rd Block)"
            value={form.location}
            onChange={(e) => setForm({ ...form, location: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            value={form.managed_by_dept_id}
            onChange={(e) => setForm({ ...form, managed_by_dept_id: Number(e.target.value) })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            {departments.map((d) => (
              <option key={d.dept_id} value={d.dept_id}>
                {d.name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            {editingId ? 'Save Changes' : '+ Add Venue'}
          </button>
        </div>
      </form>

      {/* Venues Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-x-auto">
        {loading ? (
          <div className="p-8 text-slate-500">Loading venues...</div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Venue</th>
                <th className="px-5 py-3">Type</th>
                <th className="px-5 py-3">Capacity</th>
                <th className="px-5 py-3">Location</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {venues.map((v) => (
                <tr key={v.venue_id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3.5 font-semibold text-slate-900">{v.venue_name}</td>
                  <td className="px-5 py-3.5 text-slate-600">{v.venue_type}</td>
                  <td className="px-5 py-3.5 text-slate-700 font-medium">{v.capacity}</td>
                  <td className="px-5 py-3.5 text-slate-600">{v.location}</td>
                  <td className="px-5 py-3.5">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        v.availability_status === 'AVAILABLE'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {v.availability_status}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => handleEdit(v)}
                      className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleMaintenance(v)}
                      className={`rounded-lg px-3 py-1 text-xs font-semibold text-white ${
                        v.availability_status === 'AVAILABLE'
                          ? 'bg-amber-600 hover:bg-amber-700'
                          : 'bg-emerald-600 hover:bg-emerald-700'
                      }`}
                    >
                      {v.availability_status === 'AVAILABLE'
                        ? 'Mark Maintenance'
                        : 'Set Available'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}