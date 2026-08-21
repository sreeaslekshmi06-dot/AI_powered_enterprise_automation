import React, { useState, useEffect } from 'react';
import { apiRequest } from '../utils/api';
import { Bookmark, Plus, Play, Trash2, Edit2, Loader2, Sparkles, Check, X } from 'lucide-react';

export default function SavedQueriesPage({ onRunQuery }) {
  const [savedQueries, setSavedQueries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState('add'); // 'add' or 'edit'
  const [editingId, setEditingId] = useState(null);
  const [titleInput, setTitleInput] = useState('');
  const [queryInput, setQueryInput] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchSavedQueries();
  }, []);

  const fetchSavedQueries = async () => {
    setLoading(true);
    const res = await apiRequest('/api/saved-queries');
    setLoading(false);
    if (res.success) setSavedQueries(res.data || []);
  };

  const handleOpenAddModal = () => {
    setModalMode('add');
    setEditingId(null);
    setTitleInput('');
    setQueryInput('');
    setShowModal(true);
  };

  const handleOpenEditModal = (item) => {
    setModalMode('edit');
    setEditingId(item.id);
    setTitleInput(item.title);
    setQueryInput(item.natural_query);
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this saved query?')) return;
    const res = await apiRequest(`/api/saved-queries/${id}`, 'DELETE');
    if (res.success) {
      fetchSavedQueries();
    } else {
      alert(res.error || 'Failed to delete query.');
    }
  };

  const handleSaveSubmit = async (e) => {
    e.preventDefault();
    if (!titleInput.trim() || !queryInput.trim()) return;

    setSaving(true);
    let res;
    if (modalMode === 'add') {
      res = await apiRequest('/api/saved-queries', 'POST', {
        title: titleInput,
        natural_query: queryInput
      });
    } else {
      res = await apiRequest(`/api/saved-queries/${editingId}`, 'PUT', {
        title: titleInput,
        natural_query: queryInput
      });
    }
    setSaving(false);

    if (res.success) {
      setShowModal(false);
      fetchSavedQueries();
    } else {
      alert(res.error || 'Failed to save query.');
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <Bookmark className="text-indigo-400" size={22} />
            <span>Saved Business Queries</span>
          </h2>
          <p className="text-slate-400 text-xs mt-1">
            Bookmark frequent questions and queries for one-click re-runs across executive presentations and reporting loops.
          </p>
        </div>

        <button
          onClick={handleOpenAddModal}
          className="bg-indigo-650 hover:bg-indigo-500 text-white font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 transition shadow-lg shadow-indigo-650/15"
        >
          <Plus size={14} />
          <span>Save New Query</span>
        </button>
      </div>

      {/* Queries Grid */}
      {loading && savedQueries.length === 0 ? (
        <div className="flex justify-center py-20">
          <Loader2 size={30} className="animate-spin text-indigo-500" />
        </div>
      ) : savedQueries.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-12 text-center text-slate-400 space-y-3">
          <Bookmark size={36} className="mx-auto text-slate-600" />
          <h4 className="font-bold text-slate-200 text-sm">No Saved Queries Yet</h4>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Save your favorite analytical queries to quickly re-run them anytime with fresh Firestore data.
          </p>
          <button
            onClick={handleOpenAddModal}
            className="mt-2 bg-indigo-650 hover:bg-indigo-500 text-white text-xs font-bold px-4 py-2 rounded-xl transition"
          >
            Create Your First Saved Query
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {savedQueries.map((item) => (
            <div key={item.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg flex flex-col justify-between space-y-4 hover:border-slate-700 transition">
              <div className="space-y-2">
                <div className="flex justify-between items-start gap-2">
                  <h3 className="font-bold text-slate-100 text-sm">{item.title}</h3>
                  <div className="flex gap-1">
                    <button
                      onClick={() => handleOpenEditModal(item)}
                      className="p-1.5 bg-slate-800 hover:bg-slate-750 text-slate-300 rounded-lg transition"
                      title="Edit Saved Query"
                    >
                      <Edit2 size={13} />
                    </button>
                    <button
                      onClick={() => handleDelete(item.id)}
                      className="p-1.5 bg-rose-950/20 hover:bg-rose-900/30 text-rose-400 rounded-lg transition"
                      title="Delete Saved Query"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
                <div className="bg-slate-950 p-3 rounded-xl border border-slate-850 text-xs text-slate-300 font-medium">
                  "{item.natural_query}"
                </div>
              </div>

              <div className="flex justify-between items-center pt-2 border-t border-slate-850">
                <span className="text-[10px] text-slate-500">
                  Created {new Date(item.created_at).toLocaleDateString()}
                </span>
                <button
                  onClick={() => onRunQuery(item.natural_query)}
                  className="bg-indigo-650 hover:bg-indigo-500 text-white text-xs font-bold px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition shadow-sm"
                >
                  <Play size={12} />
                  <span>Run Query</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Popup */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-md rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h3 className="font-bold text-slate-100 text-sm">
                {modalMode === 'add' ? 'Save New' : 'Edit'} Query
              </h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-200">
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-400">Query Title</label>
                <input
                  type="text"
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  placeholder="e.g. Monthly Sales Report"
                  required
                  className="w-full bg-slate-950 border border-slate-750 focus:border-indigo-500 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-400">Natural Language Prompt</label>
                <textarea
                  value={queryInput}
                  onChange={(e) => setQueryInput(e.target.value)}
                  placeholder="e.g. Show monthly sales revenue trend for 2025..."
                  rows={3}
                  required
                  className="w-full bg-slate-950 border border-slate-750 focus:border-indigo-500 rounded-xl p-3 text-xs text-slate-200 focus:outline-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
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
                  <span>Save</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
