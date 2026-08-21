import React from 'react';
import { Lock, Shield, CheckCircle, XCircle, AlertTriangle, Key } from 'lucide-react';

export default function AccessControlPage({ user }) {
  const permissionsMatrix = [
    {
      resource: 'Products Catalog (products)',
      employee: true,
      manager: true,
      admin: true,
      description: 'Public catalog data: Product names, categories, pricing, stock levels.'
    },
    {
      resource: 'Customer Accounts (customers)',
      employee: false,
      manager: true,
      admin: true,
      description: 'Confidential client accounts: Company names, segments, registration dates.'
    },
    {
      resource: 'Sales Transactions (sales)',
      employee: false,
      manager: true,
      admin: true,
      description: 'Sensitive transactional data: Order receipts, gross revenue, sales regions.'
    },
    {
      resource: 'Executive Analytics & Summary',
      employee: false,
      manager: true,
      admin: true,
      description: 'Aggregated company KPIs, total revenue trends, regional market shares.'
    },
    {
      resource: 'User Management & Role Changes',
      employee: false,
      manager: false,
      admin: true,
      description: 'Provisioning accounts, registering users, role elevation (Admin, Manager, Employee), account deletion.'
    },
    {
      resource: 'System Audit & Activity Logs',
      employee: false,
      manager: false,
      admin: true,
      description: 'Audit trail of user logins, CRUD actions, and search query surveillance across all roles.'
    }
  ];

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
          <Lock className="text-indigo-400" size={22} />
          <span>Role-Based Access Control (RBAC) Inspector</span>
        </h2>
        <p className="text-slate-400 text-xs mt-1">
          Security architecture details enforcing multi-tenant collection permissions in the Flask backend and AST validator.
        </p>
      </div>

      {/* Active User Badge */}
      <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-indigo-500/10 border border-indigo-500/20 rounded-xl text-indigo-400">
            <Key size={20} />
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Current Session Role</span>
            <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2 mt-0.5">
              <span>{user.role}</span>
              <span className="text-[10px] font-semibold text-emerald-400 bg-emerald-950/60 border border-emerald-900/40 px-2 py-0.5 rounded-full">
                Active Authorization Token
              </span>
            </h3>
          </div>
        </div>

        <div className="text-right font-mono text-xs">
          <span className="text-slate-400 block text-[10px]">AUTH CLAIMS</span>
          <span className="text-indigo-300 font-bold">sub={user.id} | role={user.role}</span>
        </div>
      </div>

      {/* Permissions Matrix */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl shadow-xl overflow-hidden space-y-4 p-6">
        <h3 className="text-sm font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
          <Shield size={16} className="text-indigo-400" />
          Authorization Matrix
        </h3>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                <th className="px-5 py-3.5">Resource / Table</th>
                <th className="px-5 py-3.5 text-center">Employee</th>
                <th className="px-5 py-3.5 text-center">Manager</th>
                <th className="px-5 py-3.5 text-center">Admin</th>
                <th className="px-5 py-3.5">Security Rationale</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/40 text-slate-300">
              {permissionsMatrix.map((item, idx) => (
                <tr key={idx} className="hover:bg-slate-850/30 transition">
                  <td className="px-5 py-3.5 font-bold font-mono text-indigo-300">{item.resource}</td>
                  <td className="px-5 py-3.5 text-center">
                    {item.employee ? (
                      <CheckCircle size={16} className="text-emerald-400 mx-auto" />
                    ) : (
                      <XCircle size={16} className="text-rose-500 mx-auto" />
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-center">
                    {item.manager ? (
                      <CheckCircle size={16} className="text-emerald-400 mx-auto" />
                    ) : (
                      <XCircle size={16} className="text-rose-500 mx-auto" />
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-center">
                    {item.admin ? (
                      <CheckCircle size={16} className="text-emerald-400 mx-auto" />
                    ) : (
                      <XCircle size={16} className="text-rose-500 mx-auto" />
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-slate-400">{item.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Enforcement Architecture Note */}
      <div className="bg-slate-900 border border-slate-800 p-6 rounded-3xl space-y-3">
        <h4 className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-2">
          <AlertTriangle size={15} />
          Multi-Layer Security Enforcement Architecture
        </h4>
        <p className="text-xs text-slate-400 leading-relaxed font-medium">
          Access rules are enforced at **3 distinct architectural layers**:
        </p>
        <ol className="list-decimal pl-5 text-xs text-slate-350 space-y-1.5 font-medium">
          <li><strong>AST Security Validator:</strong> Rejects any query containing forbidden tables (`sales`, `customers`) at the SQLGlot AST parsing stage if the user's JWT token role is `employee`.</li>
          <li><strong>Backend Endpoint Guards:</strong> `@role_required(['manager'])` decorators reject unauthorized REST API requests with HTTP 403 Forbidden status.</li>
          <li><strong>Firestore Collection Rules:</strong> Document queries are scoped by service level security rules.</li>
        </ol>
      </div>
    </div>
  );
}
