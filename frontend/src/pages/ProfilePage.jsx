import React, { useState, useEffect } from 'react';
import { User, Mail, Building2, Shield, Clock, Edit2, Save, X, CheckCircle, AlertCircle, Lock } from 'lucide-react';
import { apiRequest } from '../utils/api';

export default function ProfilePage({ user: initialUser }) {
  const [user, setUser] = useState(initialUser || JSON.parse(localStorage.getItem('user') || '{}'));
  const [editing, setEditing] = useState(false);
  const [firstName, setFirstName] = useState(user.first_name || '');
  const [lastName, setLastName] = useState(user.last_name || '');
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Refresh profile from server
  useEffect(() => {
    apiRequest('/api/auth/me', 'GET').then(res => {
      if (res.success && res.user) {
        setUser(res.user);
        setFirstName(res.user.first_name || '');
        setLastName(res.user.last_name || '');
        localStorage.setItem('user', JSON.stringify(res.user));
      }
    });
  }, []);

  const handleSave = async () => {
    setLoading(true);
    setError('');
    const res = await apiRequest('/api/auth/me', 'PUT', { first_name: firstName, last_name: lastName });
    setLoading(false);
    if (res.success) {
      setUser(res.user);
      localStorage.setItem('user', JSON.stringify(res.user));
      setSuccess('Profile updated successfully.');
      setEditing(false);
      setTimeout(() => setSuccess(''), 3000);
    } else {
      setError(res.error || 'Update failed.');
    }
  };

  const roleBadge = {
    admin:    'bg-purple-500/10 text-purple-400 border-purple-500/30',
    manager:  'bg-blue-500/10 text-blue-400 border-blue-500/30',
    employee: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
  }[user.role] || 'bg-slate-500/10 text-slate-400 border-slate-500/30';

  return (
    <div className="flex-1 overflow-y-auto bg-slate-950 p-6">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Header card */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-8">
          <div className="flex items-start gap-5">
            {/* Avatar */}
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white text-3xl font-extrabold shadow-xl flex-shrink-0">
              {(user.first_name?.[0] || user.email?.[0] || 'U').toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="text-2xl font-extrabold text-white">
                  {user.display_name || user.first_name || user.username || user.email?.split('@')[0] || 'User'}
                </h1>
                <span className={`text-xs font-bold px-3 py-1 rounded-full border capitalize ${roleBadge}`}>
                  {user.role}
                </span>
              </div>
              <p className="text-slate-400 text-sm mt-1 flex items-center gap-1.5">
                <Mail size={13} className="text-slate-600" />
                {user.email}
              </p>
              {user.company_name && (
                <p className="text-slate-400 text-sm mt-0.5 flex items-center gap-1.5">
                  <Building2 size={13} className="text-slate-600" />
                  {user.company_name}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Alert messages */}
        {success && (
          <div className="bg-emerald-950/30 border border-emerald-900/50 p-4 rounded-2xl text-emerald-300 text-sm flex items-center gap-2.5">
            <CheckCircle size={16} /> {success}
          </div>
        )}
        {error && (
          <div className="bg-rose-950/30 border border-rose-900/50 p-4 rounded-2xl text-rose-300 text-sm flex items-center gap-2.5">
            <AlertCircle size={16} /> {error}
          </div>
        )}

        {/* Profile details */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-base font-bold text-white">Profile Information</h2>
            {!editing ? (
              <button onClick={() => setEditing(true)}
                className="flex items-center gap-2 text-xs font-bold text-indigo-400 hover:text-indigo-300 bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/20 px-3 py-2 rounded-xl transition">
                <Edit2 size={13} /> Edit
              </button>
            ) : (
              <div className="flex gap-2">
                <button onClick={() => setEditing(false)}
                  className="flex items-center gap-1.5 text-xs font-bold text-slate-400 hover:text-white bg-slate-800 px-3 py-2 rounded-xl transition">
                  <X size={13} /> Cancel
                </button>
                <button onClick={handleSave} disabled={loading}
                  className="flex items-center gap-1.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 px-3 py-2 rounded-xl transition disabled:opacity-50">
                  <Save size={13} /> {loading ? 'Saving...' : 'Save'}
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            {editing ? (
              <>
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1.5">First Name</label>
                  <input value={firstName} onChange={e => setFirstName(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-950/60 border border-slate-700 rounded-xl text-slate-200 text-sm focus:outline-none focus:border-indigo-500" />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1.5">Last Name</label>
                  <input value={lastName} onChange={e => setLastName(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-950/60 border border-slate-700 rounded-xl text-slate-200 text-sm focus:outline-none focus:border-indigo-500" />
                </div>
              </>
            ) : (
              <>
                <InfoRow label="First Name" value={user.first_name || '—'} icon={User} />
                <InfoRow label="Last Name" value={user.last_name || '—'} icon={User} />
              </>
            )}
            <InfoRow label="Email" value={user.email} icon={Mail} />
            <InfoRow label="Company" value={user.company_name || '—'} icon={Building2} />
            <InfoRow label="Role" value={user.role} icon={Shield} />
            <InfoRow label="Auth Method" value={user.auth_provider || 'local'} icon={Lock} />
            <InfoRow label="Status" value={user.is_active !== false ? '✅ Active' : '❌ Inactive'} icon={Shield} />
            <InfoRow label="Last Login"
              value={user.last_login ? new Date(user.last_login).toLocaleString() : 'Just now'} icon={Clock} />
            <InfoRow label="Member Since"
              value={user.created_at ? new Date(user.created_at).toLocaleDateString() : '—'} icon={Clock} />
          </div>
        </div>

        {/* Permissions card */}
        {user.permissions && (
          <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6">
            <h2 className="text-base font-bold text-white mb-5">Data Access Permissions</h2>
            <div className="grid grid-cols-2 gap-3">
              {Object.entries(user.permissions)
                .filter(([k]) => k !== 'user_id')
                .map(([key, val]) => (
                  <div key={key} className={`flex items-center gap-2.5 p-3 rounded-xl border ${val
                    ? 'bg-emerald-500/5 border-emerald-500/20 text-emerald-400'
                    : 'bg-rose-500/5 border-rose-500/20 text-slate-500'}`}>
                    <span className={`w-2 h-2 rounded-full flex-shrink-0 ${val ? 'bg-emerald-400' : 'bg-slate-600'}`} />
                    <span className="text-xs font-semibold capitalize">
                      {key.replace('can_access_', '').replace(/_/g, ' ')}
                    </span>
                    <span className="ml-auto text-xs font-bold">{val ? 'YES' : 'NO'}</span>
                  </div>
                ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function InfoRow({ label, value, icon: Icon }) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
        {Icon && <Icon size={11} />} {label}
      </p>
      <p className="text-sm text-slate-200 font-medium">{value}</p>
    </div>
  );
}
