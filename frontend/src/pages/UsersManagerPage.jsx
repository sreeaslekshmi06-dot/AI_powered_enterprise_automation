import React, { useState, useEffect } from 'react';
import { apiRequest } from '../utils/api';
import { Users, UserPlus, Trash2, Shield, Check, Loader2, AlertCircle, Search, Crown, UserCheck } from 'lucide-react';

export default function UsersManagerPage({ currentUser }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [roleInput, setRoleInput] = useState('employee');
  const [saving, setSaving] = useState(false);
  const [searchFilter, setSearchFilter] = useState('');
  const [error, setError] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    setLoading(true);
    const res = await apiRequest('/api/admin/users');
    setLoading(false);
    if (res.success) setUsers(res.data || []);
    else setError(res.error || 'Failed to load user registry.');
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    if (!emailInput.trim() || !passwordInput.trim()) return;

    setSaving(true);
    setError(null);
    const res = await apiRequest('/api/auth/register', 'POST', {
      email: emailInput.trim(),
      username: usernameInput.trim() || emailInput.trim().split('@')[0],
      password: passwordInput.trim(),
      role: roleInput
    });
    setSaving(false);

    if (res.success) {
      setShowModal(false);
      setEmailInput('');
      setUsernameInput('');
      setPasswordInput('');
      fetchUsers();
    } else {
      alert(res.error || 'Failed to register user.');
    }
  };

  const handleRoleChange = async (userId, newRole) => {
    setUpdatingId(userId);
    const res = await apiRequest(`/api/admin/users/${userId}/role`, 'PUT', { role: newRole });
    setUpdatingId(null);
    if (res.success) {
      fetchUsers();
    } else {
      alert(res.error || 'Failed to update user role.');
    }
  };

  const handleDeleteUser = async (userId, userIdentifier) => {
    if (!confirm(`Are you sure you want to delete user account '${userIdentifier}'?`)) return;
    const res = await apiRequest(`/api/admin/users/${userId}`, 'DELETE');
    if (res.success) {
      fetchUsers();
    } else {
      alert(res.error || 'Failed to delete user.');
    }
  };

  const filteredUsers = users.filter(u => {
    const q = searchFilter.toLowerCase();
    return (
      (u.email || '').toLowerCase().includes(q) ||
      (u.username || '').toLowerCase().includes(q) ||
      (u.display_name || '').toLowerCase().includes(q) ||
      (u.role || '').toLowerCase().includes(q)
    );
  });

  const getRoleBadge = (role) => {
    const r = (role || '').toLowerCase();
    if (r === 'admin') {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] uppercase font-bold tracking-wider px-2.5 py-1 rounded-full border bg-amber-950/70 text-amber-300 border-amber-900/50">
          <Crown size={11} className="text-amber-400" />
          Admin
        </span>
      );
    }
    if (r === 'manager') {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] uppercase font-bold tracking-wider px-2.5 py-1 rounded-full border bg-purple-950/70 text-purple-300 border-purple-900/50">
          <Shield size={11} className="text-purple-400" />
          Manager
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-[10px] uppercase font-bold tracking-wider px-2.5 py-1 rounded-full border bg-slate-800 text-slate-300 border-slate-700">
        <UserCheck size={11} className="text-slate-400" />
        Employee
      </span>
    );
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <Users className="text-indigo-400" size={22} />
            <span>User Account Management</span>
          </h2>
          <p className="text-slate-400 text-xs mt-1">
            Admin console for provisioning system user accounts, modifying RBAC roles (Admin, Manager, Employee), and managing access.
          </p>
        </div>

        <button
          onClick={() => setShowModal(true)}
          className="bg-indigo-650 hover:bg-indigo-500 text-white font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5 transition shadow-lg shadow-indigo-650/15"
        >
          <UserPlus size={14} />
          <span>Provision New User</span>
        </button>
      </div>

      {error && (
        <div className="bg-rose-950/20 border border-rose-900/30 text-rose-300 p-4 rounded-2xl flex items-center gap-2 text-xs">
          <AlertCircle size={16} className="text-rose-500" />
          <span>{error}</span>
        </div>
      )}

      {/* Search Bar */}
      <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-2xl flex items-center gap-2">
        <Search size={16} className="text-slate-500 ml-2" />
        <input
          type="text"
          value={searchFilter}
          onChange={(e) => setSearchFilter(e.target.value)}
          placeholder="Search by email, username, or role..."
          className="w-full bg-transparent text-xs text-slate-200 placeholder-slate-500 focus:outline-none"
        />
      </div>

      {/* Users Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl shadow-xl overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 size={30} className="animate-spin text-indigo-500" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-850/50 border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                  <th className="px-6 py-4">User ID</th>
                  <th className="px-6 py-4">User / Email</th>
                  <th className="px-6 py-4">Role Badge</th>
                  <th className="px-6 py-4">Change Role</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/40 text-slate-300 font-medium">
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-850/30 transition">
                    <td className="px-6 py-4 font-mono text-indigo-400 font-bold">#{u.id}</td>
                    <td className="px-6 py-4">
                      <div className="font-bold text-slate-100">{u.email}</div>
                      <div className="text-[11px] text-slate-500 font-mono">{u.username || u.display_name}</div>
                    </td>
                    <td className="px-6 py-4">
                      {getRoleBadge(u.role)}
                    </td>
                    <td className="px-6 py-4">
                      <select
                        value={u.role}
                        disabled={updatingId === u.id || (currentUser && u.id === currentUser.id)}
                        onChange={(e) => handleRoleChange(u.id, e.target.value)}
                        className="bg-slate-950 border border-slate-750 text-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold focus:outline-none focus:border-indigo-500"
                      >
                        <option value="admin">Admin</option>
                        <option value="manager">Manager</option>
                        <option value="employee">Employee</option>
                      </select>
                    </td>
                    <td className="px-6 py-4 text-right">
                      {currentUser && u.id !== currentUser.id ? (
                        <button
                          onClick={() => handleDeleteUser(u.id, u.email || u.username)}
                          className="p-2 bg-rose-950/20 hover:bg-rose-900/30 text-rose-400 rounded-xl transition border border-rose-900/30"
                          title="Delete User Account"
                        >
                          <Trash2 size={13} />
                        </button>
                      ) : (
                        <span className="text-[10px] text-slate-500 italic bg-slate-800 px-2 py-1 rounded-md">You (Active)</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-md rounded-3xl p-6 shadow-2xl space-y-4">
            <h3 className="font-bold text-slate-100 text-sm border-b border-slate-800 pb-3">Provision New System User</h3>
            
            <form onSubmit={handleCreateUser} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-400">Email Address</label>
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="e.g. user@company.com"
                  required
                  className="w-full bg-slate-950 border border-slate-750 focus:border-indigo-500 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-400">Username (Optional)</label>
                <input
                  type="text"
                  value={usernameInput}
                  onChange={(e) => setUsernameInput(e.target.value)}
                  placeholder="e.g. jsmith"
                  className="w-full bg-slate-950 border border-slate-750 focus:border-indigo-500 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-400">Password</label>
                <input
                  type="password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Enter strong password (min 8 chars)"
                  required
                  className="w-full bg-slate-950 border border-slate-750 focus:border-indigo-500 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-400">Role Authorization</label>
                <select
                  value={roleInput}
                  onChange={(e) => setRoleInput(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-750 focus:border-indigo-500 text-slate-200 rounded-xl px-4 py-2.5 text-xs focus:outline-none"
                >
                  <option value="admin">Admin (Full System, History, RBAC & User Management)</option>
                  <option value="manager">Manager (Full Sales, Customer & Analytics Data)</option>
                  <option value="employee">Employee (Restricted Products Access)</option>
                </select>
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-slate-850">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="bg-slate-800 text-slate-300 px-4 py-2 rounded-xl text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-indigo-650 hover:bg-indigo-500 text-white font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 transition"
                >
                  {saving ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                  <span>Register Account</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
