import React, { useState, useEffect } from 'react';
import { apiRequest } from '../utils/api';
import {
  Database,
  Server,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  RefreshCw,
  Lock,
  Eye,
  EyeOff,
  Table,
  Columns,
  Layers,
  Sparkles,
  Info,
  ArrowRight,
  Activity
} from 'lucide-react';

const DB_TYPES = [
  {
    id: 'firebase',
    name: 'Firebase / Firestore (Default)',
    tagline: 'Standard built-in demo database with local dataset fallback',
    port: 5432,
    badge: 'Default Demo Engine',
    color: 'from-amber-500/20 to-orange-500/20 border-orange-500/30 text-orange-400',
    iconColor: 'text-amber-400'
  },
  {
    id: 'postgresql',
    name: 'PostgreSQL',
    tagline: 'Enterprise relational database with full SQL & schema discovery',
    port: 5432,
    badge: 'Production Ready',
    color: 'from-sky-500/20 to-blue-500/20 border-sky-500/30 text-sky-400',
    iconColor: 'text-sky-400'
  },
  {
    id: 'mysql',
    name: 'MySQL / MariaDB',
    tagline: 'High-throughput enterprise relational database engine',
    port: 3306,
    badge: 'Production Ready',
    color: 'from-blue-500/20 to-indigo-500/20 border-blue-500/30 text-blue-400',
    iconColor: 'text-blue-400'
  },
  {
    id: 'sqlserver',
    name: 'Microsoft SQL Server',
    tagline: 'T-SQL enterprise corporate backend & Azure SQL database',
    port: 1433,
    badge: 'Enterprise T-SQL',
    color: 'from-red-500/20 to-rose-500/20 border-red-500/30 text-rose-400',
    iconColor: 'text-rose-400'
  },
  {
    id: 'oracle',
    name: 'Oracle Database',
    tagline: 'High-availability mission-critical enterprise database',
    port: 1521,
    badge: 'Enterprise Engine',
    color: 'from-red-600/20 to-amber-600/20 border-red-600/30 text-red-400',
    iconColor: 'text-red-400'
  },
  {
    id: 'sqlite',
    name: 'Safe Test DB (ABC Retail)',
    tagline: 'Dedicated test company instance (products, sales, inventory, regions)',
    port: null,
    badge: 'Demo & Showcase',
    color: 'from-emerald-500/20 to-teal-500/20 border-emerald-500/30 text-emerald-400',
    iconColor: 'text-emerald-400'
  }
];

export default function DatabaseConnectionsPage({ currentUser }) {
  const [currentConn, setCurrentConn] = useState(null);
  const [loading, setLoading] = useState(true);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [statusMessage, setStatusMessage] = useState(null);
  const [discoveredSchema, setDiscoveredSchema] = useState(null);
  const [loadingSchema, setLoadingSchema] = useState(false);
  const [selectedTable, setSelectedTable] = useState(null);
  const [showPassword, setShowPassword] = useState(false);

  // Form State
  const [dbType, setDbType] = useState('firebase');
  const [connectionName, setConnectionName] = useState('Company Production Database');
  const [host, setHost] = useState('');
  const [port, setPort] = useState('5432');
  const [databaseName, setDatabaseName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [sslEnabled, setSslEnabled] = useState(false);

  useEffect(() => {
    fetchCurrentConnection();
  }, []);

  const fetchCurrentConnection = async () => {
    setLoading(true);
    const res = await apiRequest('/api/admin/connections');
    setLoading(false);
    if (res.success && res.data) {
      const data = res.data;
      setCurrentConn(data);
      setDbType(data.db_type || 'firebase');
      setConnectionName(data.connection_name || 'Company Production Database');
      setHost(data.host || '');
      setPort(data.port ? String(data.port) : '5432');
      setDatabaseName(data.database_name || '');
      setUsername(data.username || '');
      setSslEnabled(Boolean(data.ssl_enabled));
      if (data.schema_summary) {
        setDiscoveredSchema(data.schema_summary);
      } else {
        fetchSchema();
      }
    }
  };

  const fetchSchema = async () => {
    setLoadingSchema(true);
    const res = await apiRequest('/api/admin/connections/schema');
    setLoadingSchema(false);
    if (res.success && res.data?.schema) {
      setDiscoveredSchema(res.data.schema);
      const tables = Object.keys(res.data.schema.tables || {});
      if (tables.length > 0 && !selectedTable) {
        setSelectedTable(tables[0]);
      }
    }
  };

  const handleDbTypeChange = (typeId) => {
    setDbType(typeId);
    setTestResult(null);
    setStatusMessage(null);
    const meta = DB_TYPES.find((t) => t.id === typeId);
    if (meta) {
      if (meta.port) setPort(String(meta.port));
      if (typeId === 'sqlite') {
        setConnectionName('ABC Retail Dedicated Database');
        setDatabaseName('abc_retail.db');
        setHost('localhost');
      } else if (typeId === 'firebase') {
        setConnectionName('InquireAI Default Firestore');
        setHost('');
        setDatabaseName('');
        setUsername('');
      } else if (typeId === 'postgresql') {
        setConnectionName('Enterprise PostgreSQL Database');
        setDatabaseName('enterprise_db');
      } else if (typeId === 'mysql') {
        setConnectionName('Enterprise MySQL Database');
        setDatabaseName('company_sales');
      } else if (typeId === 'sqlserver') {
        setConnectionName('Enterprise SQL Server');
        setDatabaseName('CompanyERP');
      } else if (typeId === 'oracle') {
        setConnectionName('Enterprise Oracle Database');
        setDatabaseName('ORCL');
      }
    }
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);
    setStatusMessage(null);

    const payload = {
      db_type: dbType,
      connection_name: connectionName,
      host: host.trim(),
      port: port ? parseInt(port) : null,
      database_name: databaseName.trim(),
      username: username.trim(),
      password: password,
      ssl_enabled: sslEnabled
    };

    const res = await apiRequest('/api/admin/connections/test', 'POST', payload);
    setTesting(false);

    if (res.success && res.data) {
      setTestResult({
        success: true,
        message: res.data.message || 'Connection test successful!',
        latency: res.data.latency_ms,
        details: res.data.details
      });
    } else {
      setTestResult({
        success: false,
        message: res.error || 'Connection failed to reach the database server.',
        latency: res.data?.latency_ms || 0,
        details: res.data?.details
      });
    }
  };

  const handleSaveConnection = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatusMessage(null);

    const payload = {
      db_type: dbType,
      connection_name: connectionName.trim(),
      host: host.trim(),
      port: port ? parseInt(port) : null,
      database_name: databaseName.trim(),
      username: username.trim(),
      password: password,
      ssl_enabled: sslEnabled
    };

    const res = await apiRequest('/api/admin/connections', 'POST', payload);
    setSaving(false);

    if (res.success) {
      setStatusMessage({
        type: 'success',
        text: res.data?.message || 'Database connection saved and activated successfully.'
      });
      fetchCurrentConnection();
      fetchSchema();
    } else {
      setStatusMessage({
        type: 'error',
        text: res.error || 'Failed to save database connection.'
      });
    }
  };

  const handleResetToDefault = async () => {
    if (!window.confirm('Revert back to default InquireAI Firebase/Firestore database?')) return;
    setSaving(true);
    const res = await apiRequest('/api/admin/connections/reset', 'POST');
    setSaving(false);
    if (res.success) {
      setStatusMessage({ type: 'success', text: 'Reverted to default Firebase database.' });
      fetchCurrentConnection();
      fetchSchema();
    }
  };

  const currentTables = discoveredSchema?.tables ? Object.keys(discoveredSchema.tables) : [];
  const selectedTableMeta = discoveredSchema?.tables && selectedTable ? discoveredSchema.tables[selectedTable] : null;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 animate-fade-in text-slate-100">
      {/* ─── Header ─── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900/60 p-6 rounded-2xl border border-slate-800 backdrop-blur-md">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="p-2.5 rounded-xl bg-gradient-to-br from-indigo-500/20 to-blue-600/20 border border-indigo-500/30 text-indigo-400">
              <Database className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              Enterprise Company Database Connector
              <span className="text-xs px-2.5 py-0.5 rounded-full font-medium bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                Admin Exclusive
              </span>
            </h1>
          </div>
          <p className="text-sm text-slate-400">
            Connect an external relational database (MySQL, PostgreSQL, SQL Server, Oracle) or use the safe Demo Database.
            Employees in your company will query this live database using natural language.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchCurrentConnection}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 text-sm font-medium border border-slate-700 transition"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          {currentConn?.db_type !== 'firebase' && (
            <button
              onClick={handleResetToDefault}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 text-sm font-medium border border-amber-500/30 transition"
            >
              Reset to Default
            </button>
          )}
        </div>
      </div>

      {/* ─── Active Connection Status Bar ─── */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-slate-900/60 p-5 rounded-xl border border-slate-800/80 flex items-center gap-4">
          <div className="p-3 rounded-xl bg-slate-800 text-slate-300">
            <Server className="w-6 h-6 text-indigo-400" />
          </div>
          <div>
            <div className="text-xs text-slate-400 font-medium">Active Database</div>
            <div className="text-base font-semibold text-white capitalize">
              {currentConn?.db_type === 'sqlite' ? 'Safe Test DB (ABC Retail)' : currentConn?.db_type || 'Firebase (Default)'}
            </div>
          </div>
        </div>

        <div className="bg-slate-900/60 p-5 rounded-xl border border-slate-800/80 flex items-center gap-4">
          <div className="p-3 rounded-xl bg-slate-800 text-slate-300">
            <Activity className="w-6 h-6 text-emerald-400" />
          </div>
          <div>
            <div className="text-xs text-slate-400 font-medium">Connection Status</div>
            <div className="flex items-center gap-1.5 mt-0.5">
              {currentConn?.last_status === 'connected' ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Connected
                </span>
              ) : currentConn?.last_status === 'failed' ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/20">
                  <XCircle className="w-3.5 h-3.5" /> Connection Failed
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700">
                  Default Demo DB
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="bg-slate-900/60 p-5 rounded-xl border border-slate-800/80 flex items-center gap-4">
          <div className="p-3 rounded-xl bg-slate-800 text-slate-300">
            <Layers className="w-6 h-6 text-cyan-400" />
          </div>
          <div>
            <div className="text-xs text-slate-400 font-medium">Discovered Tables</div>
            <div className="text-base font-semibold text-white">
              {currentTables.length > 0 ? `${currentTables.length} Tables Active` : 'Standard Schema (3 Tables)'}
            </div>
          </div>
        </div>

        <div className="bg-slate-900/60 p-5 rounded-xl border border-slate-800/80 flex items-center gap-4">
          <div className="p-3 rounded-xl bg-slate-800 text-slate-300">
            <ShieldCheck className="w-6 h-6 text-amber-400" />
          </div>
          <div>
            <div className="text-xs text-slate-400 font-medium">Security & AST</div>
            <div className="text-xs font-medium text-emerald-400">Strict Read-Only (SELECT)</div>
          </div>
        </div>
      </div>

      {/* ─── Feedback Alert ─── */}
      {statusMessage && (
        <div
          className={`p-4 rounded-xl border flex items-center gap-3 text-sm ${
            statusMessage.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 shrink-0" />
          ) : (
            <AlertTriangle className="w-5 h-5 shrink-0" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* ─── Main Configuration Section ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Configuration Form (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-slate-900/60 p-6 rounded-2xl border border-slate-800 backdrop-blur-md">
            <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
              <Server className="w-5 h-5 text-indigo-400" />
              Select Database Engine
            </h2>

            {/* DB Type Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-6">
              {DB_TYPES.map((type) => {
                const isSelected = dbType === type.id;
                return (
                  <button
                    key={type.id}
                    type="button"
                    onClick={() => handleDbTypeChange(type.id)}
                    className={`text-left p-3.5 rounded-xl border transition-all duration-200 ${
                      isSelected
                        ? `bg-slate-800/90 border-indigo-500 shadow-lg shadow-indigo-500/10 ring-1 ring-indigo-500/40`
                        : 'bg-slate-950/40 border-slate-800/80 hover:bg-slate-850 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <div className="font-semibold text-sm text-white flex items-center gap-1.5">
                        <Database className={`w-4 h-4 ${type.iconColor}`} />
                        {type.name}
                      </div>
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${type.color}`}>
                        {type.badge}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 leading-snug">{type.tagline}</p>
                  </button>
                );
              })}
            </div>

            {/* Connection Credentials Form */}
            <form onSubmit={handleSaveConnection} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Connection Name
                </label>
                <input
                  type="text"
                  value={connectionName}
                  onChange={(e) => setConnectionName(e.target.value)}
                  placeholder="e.g. ABC Retail Production Cluster"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/60 border border-slate-800 text-white text-sm focus:outline-none focus:border-indigo-500 transition"
                  required
                />
              </div>

              {dbType !== 'firebase' && dbType !== 'sqlite' && (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="md:col-span-2">
                      <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                        Host / Server Address
                      </label>
                      <input
                        type="text"
                        value={host}
                        onChange={(e) => setHost(e.target.value)}
                        placeholder="db.company.com or 10.0.0.1"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/60 border border-slate-800 text-white text-sm focus:outline-none focus:border-indigo-500 transition"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                        Port
                      </label>
                      <input
                        type="number"
                        value={port}
                        onChange={(e) => setPort(e.target.value)}
                        placeholder="5432"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/60 border border-slate-800 text-white text-sm focus:outline-none focus:border-indigo-500 transition"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                      Database / Service Name
                    </label>
                    <input
                      type="text"
                      value={databaseName}
                      onChange={(e) => setDatabaseName(e.target.value)}
                      placeholder="e.g. enterprise_production"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/60 border border-slate-800 text-white text-sm focus:outline-none focus:border-indigo-500 transition"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                        Username
                      </label>
                      <input
                        type="text"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="db_read_user"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/60 border border-slate-800 text-white text-sm focus:outline-none focus:border-indigo-500 transition"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5 flex justify-between">
                        <span>Password</span>
                        {currentConn?.has_password && !password && (
                          <span className="text-[10px] text-emerald-400 font-normal">● Saved on Server</span>
                        )}
                      </label>
                      <div className="relative">
                        <input
                          type={showPassword ? 'text' : 'password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder={currentConn?.has_password ? '•••••••• (Leave blank to keep existing)' : 'Enter database password'}
                          className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-slate-950/60 border border-slate-800 text-white text-sm focus:outline-none focus:border-indigo-500 transition"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-3 top-3 text-slate-500 hover:text-slate-300 transition"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950/40 border border-slate-800/80">
                    <div className="flex items-center gap-2.5">
                      <Lock className="w-4 h-4 text-cyan-400" />
                      <div>
                        <div className="text-xs font-semibold text-white">Require SSL / TLS Encryption</div>
                        <div className="text-[11px] text-slate-400">Enforce encrypted transport stream</div>
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={sslEnabled}
                        onChange={(e) => setSslEnabled(e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-600"></div>
                    </label>
                  </div>
                </>
              )}

              {dbType === 'sqlite' && (
                <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-300 space-y-1.5">
                  <div className="font-semibold flex items-center gap-1.5 text-sm text-emerald-200">
                    <Sparkles className="w-4 h-4" /> ABC Retail Company Database Active
                  </div>
                  <p className="text-slate-300">
                    This connects to the dedicated <code className="bg-slate-900 px-1.5 py-0.5 rounded text-emerald-300">abc_retail.db</code> database
                    containing enterprise tables: <span className="font-medium text-white">products, sales, inventory, regions, customers</span>.
                  </p>
                </div>
              )}

              {dbType === 'firebase' && (
                <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300 space-y-1.5">
                  <div className="font-semibold flex items-center gap-1.5 text-sm text-amber-200">
                    <Info className="w-4 h-4" /> InquireAI Default Engine Active
                  </div>
                  <p className="text-slate-300">
                    Standard built-in demo environment with live Firestore collections and offline backup storage.
                  </p>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleTestConnection}
                  disabled={testing}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold border border-slate-700 transition disabled:opacity-50"
                >
                  <Activity className={`w-4 h-4 ${testing ? 'animate-spin' : 'text-cyan-400'}`} />
                  {testing ? 'Testing Live Handshake...' : 'Test Connection'}
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white text-sm font-semibold shadow-lg shadow-indigo-500/20 transition disabled:opacity-50"
                >
                  <ShieldCheck className="w-4 h-4" />
                  {saving ? 'Saving & Discovering Schema...' : 'Save & Connect'}
                </button>
              </div>
            </form>

            {/* Test Result Card */}
            {testResult && (
              <div
                className={`mt-4 p-4 rounded-xl border text-xs animate-fade-in ${
                  testResult.success
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                }`}
              >
                <div className="flex items-center justify-between font-semibold text-sm mb-1">
                  <span className="flex items-center gap-1.5">
                    {testResult.success ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                    {testResult.success ? 'Connection Succeeded' : 'Connection Failed'}
                  </span>
                  {testResult.latency > 0 && <span>Latency: {testResult.latency} ms</span>}
                </div>
                <p className="text-slate-300 mt-1">{testResult.message}</p>
                {testResult.details && (
                  <pre className="mt-2 p-2 rounded bg-slate-950 text-[11px] text-slate-400 overflow-x-auto">
                    {JSON.stringify(testResult.details, null, 2)}
                  </pre>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right: Discovered Schema Inspector (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-slate-900/60 p-6 rounded-2xl border border-slate-800 backdrop-blur-md flex flex-col h-full">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Table className="w-5 h-5 text-cyan-400" />
                Live Schema Discovery
              </h2>
              <button
                type="button"
                onClick={fetchSchema}
                className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1 font-medium"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingSchema ? 'animate-spin' : ''}`} />
                Re-discover
              </button>
            </div>

            <p className="text-xs text-slate-400 mb-4">
              Dynamic schema reflection from the connected enterprise database.
              AI queries will automatically utilize these tables and columns.
            </p>

            {/* Table Selection Tabs */}
            <div className="flex flex-wrap gap-1.5 mb-4">
              {currentTables.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setSelectedTable(t)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                    selectedTable === t
                      ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
                      : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <Table className="w-3.5 h-3.5 opacity-70" />
                  {t}
                </button>
              ))}
            </div>

            {/* Columns Details */}
            {selectedTableMeta ? (
              <div className="flex-1 bg-slate-950/60 rounded-xl p-4 border border-slate-800/80 overflow-y-auto max-h-[380px]">
                <div className="mb-3">
                  <div className="text-sm font-bold text-white flex items-center gap-2">
                    <Columns className="w-4 h-4 text-indigo-400" />
                    Table: <span className="text-indigo-300">{selectedTable}</span>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">{selectedTableMeta.description}</p>
                </div>

                <div className="divide-y divide-slate-800/60 text-xs">
                  {selectedTableMeta.columns?.map((col, idx) => (
                    <div key={idx} className="py-2 flex items-center justify-between gap-2">
                      <div>
                        <span className="font-semibold text-slate-200">{col.name}</span>
                        {col.key && (
                          <span className="ml-2 text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">
                            {col.key}
                          </span>
                        )}
                        <div className="text-[11px] text-slate-400">{col.description}</div>
                      </div>
                      <span className="font-mono text-[11px] text-cyan-300 px-2 py-0.5 rounded bg-slate-900 border border-slate-800 shrink-0">
                        {col.type}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-500 bg-slate-950/40 rounded-xl border border-slate-800/60">
                <Database className="w-8 h-8 mb-2 opacity-40" />
                <span className="text-xs">No active schema tables loaded yet.</span>
              </div>
            )}

            {/* Quick Demo Questions based on connected DB */}
            <div className="mt-4 pt-4 border-t border-slate-800/80">
              <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                Natural Language Questions You Can Ask:
              </div>
              <ul className="text-xs text-slate-300 space-y-1.5">
                <li className="flex items-center gap-1.5 hover:text-indigo-300 cursor-default">
                  <ArrowRight className="w-3 h-3 text-indigo-400 shrink-0" />
                  "Show the top 5 selling products this month"
                </li>
                {currentTables.includes('inventory') && (
                  <li className="flex items-center gap-1.5 hover:text-indigo-300 cursor-default">
                    <ArrowRight className="w-3 h-3 text-indigo-400 shrink-0" />
                    "Which products in inventory are below reorder level?"
                  </li>
                )}
                <li className="flex items-center gap-1.5 hover:text-indigo-300 cursor-default">
                  <ArrowRight className="w-3 h-3 text-indigo-400 shrink-0" />
                  "Total revenue and average order volume by region"
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
