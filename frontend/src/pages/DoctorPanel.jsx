import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const NEXT_STATUS_LABEL = {
  booked: 'Check In Patient',
  'checked-in': 'Start Consultation',
  'in-consultation': 'Mark Completed',
};

export default function DoctorPanel() {
  const { role, token, logout } = useAuth();
  const navigate = useNavigate();

  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (role !== 'doctor' || !token) return;

    const loadDoctorWorkspace = async () => {
      setLoading(true);
      try {
        const [apptRes, docRes] = await Promise.all([
          fetch(`${API_URL}/api/v1/appointments`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${API_URL}/api/v1/doctors`),
        ]);

        if (apptRes.status === 401) {
          logout();
          navigate('/');
          return;
        }

        const apptData = await apptRes.json();
        const docData = await docRes.json();
        setAppointments(apptData.appointments || []);
        setDoctors(docData.doctors || []);
      } catch {
        setMessage('Failed to load clinic queue.');
      } finally {
        setLoading(false);
      }
    };

    loadDoctorWorkspace();
  }, [role, token, logout, navigate]);

  if (role !== 'doctor') {
    return <Navigate to="/my-appointments" replace />;
  }

  const handleAdvanceStatus = async (id) => {
    setMessage('');
    try {
      const res = await fetch(`${API_URL}/api/v1/appointments/${id}/status`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.message || 'Could not update status');
        return;
      }
      setAppointments((prev) => prev.map((a) => (a._id === id ? data.appointment : a)));
      setMessage(data.message);
    } catch {
      setMessage('Error updating appointment status.');
    }
  };

  const handleToggleAvailability = async (doctorId) => {
    setMessage('');
    try {
      const res = await fetch(`${API_URL}/api/v1/doctors/${doctorId}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.message || 'Failed to update doctor availability');
        return;
      }
      setDoctors((prev) => prev.map((d) => (d._id === doctorId ? data.doctor : d)));
      setMessage(data.message);
    } catch {
      setMessage('Error toggling doctor availability.');
    }
  };

  return (
    <div className="container">
      <div className="page-header">
        <h1 className="page-title">Doctor Panel — Visit Status Updates</h1>
      </div>

      {message && <div className="alert alert-success">{message}</div>}

      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <h2 style={{ marginTop: 0, fontSize: '1.15rem' }}>Doctor Availability Controls</h2>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
          {doctors.map((doc) => (
            <div
              key={doc._id}
              style={{
                border: '1px solid var(--border)',
                borderRadius: '8px',
                padding: '0.75rem 1rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
              }}
            >
              <div>
                <strong>{doc.name}</strong>
                <div style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>
                  {doc.specialization} · {doc.isAvailable ? 'Available' : 'Unavailable'}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => handleToggleAvailability(doc._id)}
              >
                Toggle
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0, fontSize: '1.15rem' }}>Patient Visit Queue</h2>
        {loading ? (
          <div className="loading-box">Loading clinic appointments...</div>
        ) : appointments.length === 0 ? (
          <p style={{ color: 'var(--muted)', marginBottom: 0 }}>
            Placeholder for status updates: no active patient appointments queued yet.
          </p>
        ) : (
          <div className="appointments-grid">
            {appointments.map((appt) => (
              <div key={appt._id} className="appt-card">
                <div className="appt-card-top">
                  <span className="appt-no">{appt.appointmentNo}</span>
                  <span className="pill-badge" style={{ backgroundColor: '#0f766e' }}>
                    {appt.status}
                  </span>
                </div>
                <p className="appt-doctor">{appt.patientId?.name || 'Patient'}</p>
                <div className="appt-meta">
                  <span>Doctor: {appt.doctorId?.name}</span>
                  <span>Slot: {appt.timeSlot}</span>
                  <span>Visit: {appt.visitType}</span>
                  <span>Fee: ₹{appt.fee}</span>
                </div>
                {NEXT_STATUS_LABEL[appt.status] && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => handleAdvanceStatus(appt._id)}
                  >
                    {NEXT_STATUS_LABEL[appt.status]}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
