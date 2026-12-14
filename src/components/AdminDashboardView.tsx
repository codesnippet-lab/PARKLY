import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Search, ShieldAlert, XCircle } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type { ParkingListing, ParklyUser, PlatformConfig } from '../types/parkly.ts';
import { formatDateTime, formatInr } from '../utils/format.ts';

interface AdminDashboardViewProps {
  user: ParklyUser | null;
  onConfigUpdated: (next: PlatformConfig) => void;
  onListingsMutated: () => void;
}

interface AdminOverviewData {
  settings: {
    commissionPercent: number;
    taxPercent: number;
    referralBonusInr: number;
  };
  metrics: {
    totalUsers: number;
    registeredOwners: number;
    activeListings: number;
    pendingListings: number;
    totalBookings: number;
    completedBookings: number;
    grossBookingValue: number;
    platformRevenue: number;
    ownerEarningsTotal: number;
    refundsTotal: number;
  };
  users: {
    id: number;
    email: string;
    fullName: string;
    phone: string;
    role: string;
    status: string;
    createdAt: string;
  }[];
  listings: (ParkingListing & { ownerEmail?: string })[];
  transactions: {
    id: number;
    type: string;
    amount: number;
    referenceCode: string;
    status: string;
    notes: string;
    userName: string;
    bookingCode: string;
    createdAt: string;
  }[];
  disputes: {
    id: number;
    bookingId: number;
    bookingCode: string;
    totalAmount: number;
    reporterName: string;
    reason: string;
    description: string;
    status: string;
    resolutionNotes: string;
    createdAt: string;
  }[];
}

export function AdminDashboardView({
  user,
  onConfigUpdated,
  onListingsMutated,
}: AdminDashboardViewProps) {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [tab, setTab] = useState<'listings' | 'users' | 'transactions' | 'disputes'>('listings');
  const [searchQuery, setSearchQuery] = useState('');
  const [commissionInput, setCommissionInput] = useState(15);
  const [taxInput, setTaxInput] = useState(18);
  const [referralInput, setReferralInput] = useState(100);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadAdmin = useCallback(async () => {
    if (!user || user.role !== 'admin') return;
    const res = await authFetch('/api/admin/overview');
    if (res.ok) {
      const json = (await res.json()) as AdminOverviewData;
      setData(json);
      setCommissionInput(json.settings.commissionPercent);
      setTaxInput(json.settings.taxPercent);
      setReferralInput(json.settings.referralBonusInr);
    }
  }, [user]);

  useEffect(() => {
    void loadAdmin();
  }, [loadAdmin]);

  if (!user || user.role !== 'admin') {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <ShieldAlert className="w-10 h-10 text-amber-500 mx-auto" />
        <h2 className="text-2xl font-bold text-[#0F172A] mt-3">Admin Access Required</h2>
        <p className="text-sm text-slate-600 mt-1">
          Sign in with an Administrator account or use the Demo Admin switcher in Sign In.
        </p>
      </div>
    );
  }

  const handleSaveSettings = async () => {
    setFeedback(null);
    const res = await authFetch('/api/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify({
        commissionPercent: commissionInput,
        taxPercent: taxInput,
        referralBonusInr: referralInput,
      }),
    });
    if (res.ok) {
      onConfigUpdated({
        commissionPercent: commissionInput,
        taxPercent: taxInput,
        referralBonusInr: referralInput,
      });
      setFeedback(`Updated platform commission to ${commissionInput}% across marketplace.`);
      await loadAdmin();
    }
  };

  const handleListingStatus = async (id: number, status: 'approved' | 'rejected' | 'paused') => {
    const res = await authFetch(`/api/admin/listings/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      await loadAdmin();
      onListingsMutated();
    }
  };

  const handleUserStatus = async (id: number, status: 'active' | 'suspended') => {
    const res = await authFetch(`/api/admin/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      await loadAdmin();
    }
  };

  const handleResolveDispute = async (id: number, issueRefund: boolean) => {
    const res = await authFetch(`/api/admin/disputes/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        status: issueRefund ? 'refunded' : 'resolved',
        issueRefund,
        resolutionNotes: issueRefund
          ? 'Full simulated refund issued by Admin.'
          : 'Resolved after host verification.',
      }),
    });
    if (res.ok) {
      await loadAdmin();
    }
  };

  if (!data) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="h-64 rounded-2xl bg-white border border-slate-200 animate-pulse" />
      </div>
    );
  }

  const q = searchQuery.trim().toLowerCase();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 pb-24 md:pb-12 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#059669] uppercase tracking-wider">
            Marketplace Operations
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] mt-1">
            PARKLY Admin Console
          </h1>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter users, spots, or codes..."
            className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 bg-white text-xs"
          />
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-medium text-[#059669]">
          {feedback}
        </div>
      )}

      {/* Platform KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs text-slate-500">Gross Booking Value</p>
          <p className="text-2xl font-bold text-[#0F172A] tabular-nums mt-1">
            {formatInr(data.metrics.grossBookingValue)}
          </p>
          <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
            {data.metrics.totalBookings} total · {data.metrics.completedBookings} completed
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs text-slate-500">Platform Commission Revenue</p>
          <p className="text-2xl font-bold text-[#059669] tabular-nums mt-1">
            {formatInr(data.metrics.platformRevenue)}
          </p>
          <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
            Owner payouts: {formatInr(data.metrics.ownerEarningsTotal)}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs text-slate-500">Users & Owners</p>
          <p className="text-2xl font-bold text-[#0F172A] tabular-nums mt-1">
            {data.metrics.totalUsers}
          </p>
          <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
            {data.metrics.registeredOwners} registered space owners
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs text-slate-500">Active Listings & Refunds</p>
          <p className="text-2xl font-bold text-[#0F172A] tabular-nums mt-1">
            {data.metrics.activeListings} live
          </p>
          <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
            {data.metrics.pendingListings} pending · Refunds {formatInr(data.metrics.refundsTotal)}
          </p>
        </div>
      </div>

      {/* Commission Configurator & Revenue Split */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h2 className="text-base font-bold text-[#0F172A]">Commission & Fee Configuration</h2>
          <p className="text-xs text-slate-500">
            Adjusting marketplace commission updates owner payout estimates and driver checkout fees
            immediately.
          </p>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Commission (%)
              </label>
              <input
                type="number"
                min={0}
                max={45}
                value={commissionInput}
                onChange={(e) => setCommissionInput(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                GST on Fee (%)
              </label>
              <input
                type="number"
                min={0}
                max={30}
                value={taxInput}
                onChange={(e) => setTaxInput(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Referral Bonus (₹)
              </label>
              <input
                type="number"
                min={0}
                value={referralInput}
                onChange={(e) => setReferralInput(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm tabular-nums"
              />
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleSaveSettings()}
            className="h-10 px-5 rounded-xl bg-[#0F172A] text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
          >
            Save Commission Rules
          </button>
        </div>

        {/* Example Split Visualizer */}
        <div className="lg:col-span-6 bg-[#0F172A] text-white rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">
              Live Split Simulation (₹200 Base Booking)
            </p>
            <div className="mt-4 grid grid-cols-3 gap-4 text-xs">
              <div>
                <p className="text-slate-400">Owner Earnings</p>
                <p className="text-xl font-bold text-emerald-400 tabular-nums mt-1">
                  {formatInr(Math.round(200 * (1 - commissionInput / 100)))}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Platform Revenue</p>
                <p className="text-xl font-bold text-white tabular-nums mt-1">
                  {formatInr(Math.round((200 * commissionInput) / 100))}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Commission Rate</p>
                <p className="text-xl font-bold text-white tabular-nums mt-1">{commissionInput}%</p>
              </div>
            </div>
          </div>
          <div className="mt-6">
            <div className="h-3 rounded-full bg-white/10 overflow-hidden flex">
              <div
                style={{ width: `${100 - commissionInput}%` }}
                className="bg-[#10B981] h-full"
              />
              <div style={{ width: `${commissionInput}%` }} className="bg-amber-400 h-full" />
            </div>
            <div className="flex justify-between text-[11px] text-slate-400 mt-1.5">
              <span>Owner share ({100 - commissionInput}%)</span>
              <span>Platform commission ({commissionInput}%)</span>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 p-1 bg-slate-200/70 rounded-xl w-fit">
        {[
          { id: 'listings', label: `Listings (${data.listings.length})` },
          { id: 'users', label: `Accounts (${data.users.length})` },
          { id: 'transactions', label: `Ledger (${data.transactions.length})` },
          { id: 'disputes', label: `Disputes (${data.disputes.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === t.id ? 'bg-white text-[#0F172A] shadow-sm' : 'text-slate-600'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Listings Table */}
      {tab === 'listings' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-3 px-4 font-semibold">Space</th>
                <th className="py-3 px-4 font-semibold">Owner</th>
                <th className="py-3 px-4 font-semibold text-right">Hourly</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Moderation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.listings
                .filter(
                  (l) =>
                    !q ||
                    l.title.toLowerCase().includes(q) ||
                    l.city.toLowerCase().includes(q) ||
                    (l.ownerName ?? '').toLowerCase().includes(q),
                )
                .map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50/60">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#0F172A]">{l.title}</p>
                      <p className="text-slate-500">
                        {l.neighborhood}, {l.city}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-slate-600">{l.ownerName}</td>
                    <td className="py-3 px-4 text-right font-semibold tabular-nums">
                      {formatInr(l.hourlyPrice)}
                    </td>
                    <td className="py-3 px-4 capitalize font-semibold">
                      <span
                        className={
                          l.status === 'approved'
                            ? 'text-[#059669]'
                            : l.status === 'pending'
                              ? 'text-amber-600'
                              : 'text-rose-600'
                        }
                      >
                        {l.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex gap-2">
                        {l.status !== 'approved' && (
                          <button
                            type="button"
                            onClick={() => void handleListingStatus(l.id, 'approved')}
                            className="h-7 px-2.5 rounded-lg bg-[#10B981] text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Approve</span>
                          </button>
                        )}
                        {l.status !== 'rejected' && (
                          <button
                            type="button"
                            onClick={() => void handleListingStatus(l.id, 'rejected')}
                            className="h-7 px-2.5 rounded-lg border border-rose-200 text-rose-600 font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <XCircle className="w-3 h-3" />
                            <span>Reject</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Accounts Table */}
      {tab === 'users' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-3 px-4 font-semibold">Name</th>
                <th className="py-3 px-4 font-semibold">Email</th>
                <th className="py-3 px-4 font-semibold">Role</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.users
                .filter(
                  (u) =>
                    !q ||
                    u.fullName.toLowerCase().includes(q) ||
                    u.email.toLowerCase().includes(q),
                )
                .map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 px-4 font-semibold text-[#0F172A]">{u.fullName}</td>
                    <td className="py-3 px-4 text-slate-600">{u.email}</td>
                    <td className="py-3 px-4 capitalize text-slate-700">{u.role}</td>
                    <td className="py-3 px-4 capitalize font-semibold">
                      <span className={u.status === 'active' ? 'text-[#059669]' : 'text-rose-600'}>
                        {u.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {u.role !== 'admin' && (
                        <button
                          type="button"
                          onClick={() =>
                            void handleUserStatus(
                              u.id,
                              u.status === 'active' ? 'suspended' : 'active',
                            )
                          }
                          className={`h-7 px-3 rounded-lg font-semibold cursor-pointer ${
                            u.status === 'active'
                              ? 'border border-rose-200 text-rose-600'
                              : 'bg-[#10B981] text-white'
                          }`}
                        >
                          {u.status === 'active' ? 'Suspend' : 'Activate'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Transactions Table */}
      {tab === 'transactions' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-3 px-4 font-semibold">Ref</th>
                <th className="py-3 px-4 font-semibold">Booking</th>
                <th className="py-3 px-4 font-semibold">User</th>
                <th className="py-3 px-4 font-semibold">Type</th>
                <th className="py-3 px-4 font-semibold text-right">Amount</th>
                <th className="py-3 px-4 font-semibold">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.transactions.map((t) => (
                <tr key={t.id}>
                  <td className="py-3 px-4 font-mono text-slate-600">{t.referenceCode}</td>
                  <td className="py-3 px-4 font-mono font-semibold text-[#0F172A]">
                    {t.bookingCode}
                  </td>
                  <td className="py-3 px-4 text-slate-700">{t.userName}</td>
                  <td className="py-3 px-4 capitalize font-medium">{t.type}</td>
                  <td className="py-3 px-4 text-right font-bold tabular-nums">
                    {formatInr(t.amount)}
                  </td>
                  <td className="py-3 px-4 text-slate-500 tabular-nums">
                    {formatDateTime(t.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Disputes Table */}
      {tab === 'disputes' && (
        <div className="space-y-3">
          {data.disputes.map((d) => (
            <div
              key={d.id}
              className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-4"
            >
              <div>
                <p className="text-xs text-slate-500">
                  {d.bookingCode} · {d.reporterName} ·{' '}
                  <span className="font-semibold capitalize text-[#0F172A]">{d.status}</span>
                </p>
                <h4 className="text-sm font-bold text-[#0F172A] mt-0.5">{d.reason}</h4>
                <p className="text-xs text-slate-600 mt-1">{d.description}</p>
              </div>
              {d.status === 'open' || d.status === 'investigating' ? (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void handleResolveDispute(d.id, false)}
                    className="h-9 px-3.5 rounded-xl border border-slate-200 text-xs font-semibold cursor-pointer"
                  >
                    Mark Resolved
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleResolveDispute(d.id, true)}
                    className="h-9 px-3.5 rounded-xl bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    Issue Refund ({formatInr(d.totalAmount)})
                  </button>
                </div>
              ) : (
                <span className="text-xs text-slate-500">{d.resolutionNotes}</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
