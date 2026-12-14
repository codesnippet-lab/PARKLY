import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  PauseCircle,
  PlayCircle,
  Plus,
  QrCode,
  Star,
  XCircle,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type {
  BookingRecord,
  ParkingListing,
  ParklyUser,
  PlatformConfig,
  ReviewItem,
} from '../types/parkly.ts';
import { CITY_COORDINATES, formatDateTime, formatInr } from '../utils/format.ts';

interface OwnerDashboardViewProps {
  user: ParklyUser | null;
  config: PlatformConfig;
  onOpenAuth: () => void;
  onListingsMutated: () => void;
}

interface OwnerOverviewPayload {
  metrics: {
    totalEarnings: number;
    availableSpaces: number;
    activeBookings: number;
    completedBookings: number;
    monthlyRevenue: number;
    occupancyRate: number;
  };
  listings: ParkingListing[];
  bookings: BookingRecord[];
  reviews: ReviewItem[];
  monthlySeries: { month: string; earnings: number }[];
}

const PHOTO_PRESETS = [
  { label: 'Villa Driveway', url: '/src/assets/images/spot_driveway_villa_1796970808386.jpg' },
  { label: 'Covered Basement', url: '/src/assets/images/spot_covered_basement_1796970804327.jpg' },
  { label: 'EV Charging Bay', url: '/src/assets/images/spot_ev_charging_bay_1796970807038.jpg' },
  { label: 'Commercial Tower', url: '/src/assets/images/spot_commercial_hub_1796970804825.jpg' },
  { label: 'Gated Society', url: '/src/assets/images/spot_gated_society_1796970809026.jpg' },
];

export function OwnerDashboardView({
  user,
  config,
  onOpenAuth,
  onListingsMutated,
}: OwnerDashboardViewProps) {
  const [data, setData] = useState<OwnerOverviewPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'listings' | 'bookings' | 'new'>('overview');
  const [qrInput, setQrInput] = useState('');
  const [qrResult, setQrResult] = useState<string | null>(null);
  const [editingListing, setEditingListing] = useState<ParkingListing | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Guided New Listing Form State
  const [formTitle, setFormTitle] = useState('');
  const [formAddress, setFormAddress] = useState('');
  const [formCity, setFormCity] = useState('Bengaluru');
  const [formNeighborhood, setFormNeighborhood] = useState('');
  const [formLat, setFormLat] = useState(12.9718);
  const [formLng, setFormLng] = useState(77.6412);
  const [formType, setFormType] = useState('driveway');
  const [formDimensions, setFormDimensions] = useState('18 ft × 9 ft');
  const [formHourly, setFormHourly] = useState(75);
  const [formDaily, setFormDaily] = useState(480);
  const [formMonthly, setFormMonthly] = useState(5800);
  const [formCovered, setFormCovered] = useState(true);
  const [formEv, setFormEv] = useState(false);
  const [formCctv, setFormCctv] = useState(true);
  const [formGuard, setFormGuard] = useState(false);
  const [form24x7, setForm24x7] = useState(true);
  const [formInstant, setFormInstant] = useState(true);
  const [formVehicles, setFormVehicles] = useState<string[]>(['car', 'suv', 'bike']);
  const [formDays, setFormDays] = useState<string[]>(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
  const [formInstructions, setFormInstructions] = useState('');
  const [formPhoto, setFormPhoto] = useState(PHOTO_PRESETS[0].url);
  const [formDescription, setFormDescription] = useState('');

  const loadOverview = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await authFetch('/api/owner/overview');
      if (res.ok) {
        const json = (await res.json()) as OwnerOverviewPayload;
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  if (!user) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <p className="text-xs font-semibold text-[#059669] uppercase tracking-wider">
          PARKING SPACE OWNER PORTAL
        </p>
        <h1 className="text-3xl font-extrabold text-[#0F172A] mt-2">
          Your Empty Parking Space Could Be Earning.
        </h1>
        <p className="text-sm text-slate-600 mt-2 max-w-lg mx-auto">
          Sign in or switch into the Demo Owner account to list spaces, set hourly/daily/monthly
          rates, verify QR arrivals, and track payouts.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="mt-6 h-11 px-6 rounded-xl bg-[#10B981] text-white text-sm font-semibold cursor-pointer"
        >
          Sign In to Owner Studio
        </button>
      </div>
    );
  }

  const handlePublishListing = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!formTitle.trim() || !formAddress.trim() || !formNeighborhood.trim()) {
      setFeedback('Please enter a property title, neighborhood, and full street address.');
      return;
    }

    const res = await authFetch('/api/listings', {
      method: 'POST',
      body: JSON.stringify({
        title: formTitle.trim(),
        description:
          formDescription.trim() ||
          `Private ${formType} parking space in ${formNeighborhood}, ${formCity}.`,
        address: formAddress.trim(),
        city: formCity,
        neighborhood: formNeighborhood.trim(),
        latitude: formLat,
        longitude: formLng,
        parkingType: formType,
        vehicleCompatibility: formVehicles,
        isCovered: formCovered,
        hasEvCharging: formEv,
        hasCctv: formCctv,
        hasSecurityGuard: formGuard,
        is24x7: form24x7,
        instantBook: formInstant,
        dimensions: formDimensions,
        entryInstructions:
          formInstructions.trim() || 'Scan PARKLY Digital Pass QR at main gate.',
        hourlyPrice: formHourly,
        dailyPrice: formDaily,
        monthlyPrice: formMonthly,
        photos: [formPhoto],
        availabilityDays: formDays,
      }),
    });

    if (res.ok) {
      setFeedback('Listing published live to PARKLY marketplace!');
      setFormTitle('');
      setFormAddress('');
      setFormNeighborhood('');
      setActiveTab('listings');
      await loadOverview();
      onListingsMutated();
    } else {
      const err = (await res.json()) as { error?: string };
      setFeedback(err.error || 'Could not publish listing.');
    }
  };

  const handleTogglePause = async (listing: ParkingListing) => {
    const nextStatus = listing.status === 'paused' ? 'approved' : 'paused';
    const res = await authFetch(`/api/listings/${listing.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      await loadOverview();
      onListingsMutated();
    }
  };

  const handleSaveEdit = async () => {
    if (!editingListing) return;
    const res = await authFetch(`/api/listings/${editingListing.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        title: editingListing.title,
        hourlyPrice: Number(editingListing.hourlyPrice),
        dailyPrice: Number(editingListing.dailyPrice),
        monthlyPrice: Number(editingListing.monthlyPrice),
        entryInstructions: editingListing.entryInstructions,
      }),
    });
    if (res.ok) {
      setEditingListing(null);
      setFeedback('Listing updated.');
      await loadOverview();
      onListingsMutated();
    }
  };

  const handleBookingAction = async (
    id: number,
    action: 'accept' | 'reject' | 'complete',
  ) => {
    const res = await authFetch(`/api/bookings/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ action }),
    });
    if (res.ok) {
      await loadOverview();
    }
  };

  const handleVerifyQr = async () => {
    setQrResult(null);
    if (!qrInput.trim()) return;
    const res = await authFetch('/api/owner/verify-qr', {
      method: 'POST',
      body: JSON.stringify({ bookingCode: qrInput.trim() }),
    });
    const json = (await res.json()) as {
      verified?: boolean;
      driverName?: string;
      listingTitle?: string;
      error?: string;
    };
    if (res.ok && json.verified) {
      setQrResult(`Verified arrival for ${json.driverName} at ${json.listingTitle}.`);
      setQrInput('');
      await loadOverview();
    } else {
      setQrResult(json.error || 'Verification failed.');
    }
  };

  const maxChartVal = Math.max(1, ...(data?.monthlySeries.map((m) => m.earnings) ?? [1]));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 pb-24 md:pb-12 space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#059669] uppercase tracking-wider">
            Owner Studio · Commission {config.commissionPercent}%
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] mt-1">
            Your Empty Parking Space Could Be Earning.
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setActiveTab('new')}
          className="h-11 px-5 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>List Parking Space</span>
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-1 p-1 bg-slate-200/70 rounded-xl w-fit">
        {[
          { id: 'overview', label: 'Earnings & Overview' },
          { id: 'listings', label: `My Spaces (${data?.listings.length ?? 0})` },
          { id: 'bookings', label: `Bookings (${data?.bookings.length ?? 0})` },
          { id: 'new', label: 'Add New Spot' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id as typeof activeTab)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              activeTab === t.id ? 'bg-white text-[#0F172A] shadow-sm' : 'text-slate-600'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {feedback && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-medium text-[#059669]">
          {feedback}
        </div>
      )}

      {/* KPI Strip */}
      {data && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-xs text-slate-500">Total Net Earnings</p>
            <p className="text-2xl font-bold text-[#0F172A] tabular-nums mt-1">
              {formatInr(data.metrics.totalEarnings)}
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-xs text-slate-500">Available Spaces</p>
            <p className="text-2xl font-bold text-[#0F172A] tabular-nums mt-1">
              {data.metrics.availableSpaces}
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-xs text-slate-500">Active Bookings</p>
            <p className="text-2xl font-bold text-[#059669] tabular-nums mt-1">
              {data.metrics.activeBookings}
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-xs text-slate-500">Monthly Revenue</p>
            <p className="text-2xl font-bold text-[#0F172A] tabular-nums mt-1">
              {formatInr(data.metrics.monthlyRevenue)}
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4 col-span-2 lg:col-span-1">
            <p className="text-xs text-slate-500">Occupancy Rate</p>
            <p className="text-2xl font-bold text-[#0F172A] tabular-nums mt-1">
              {data.metrics.occupancyRate}%
            </p>
          </div>
        </div>
      )}

      {loading && !data && (
        <div className="h-48 rounded-2xl bg-white border border-slate-200 animate-pulse" />
      )}

      {/* TAB 1: Overview Chart + QR Check-in + Reviews */}
      {activeTab === 'overview' && data && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-base font-bold text-[#0F172A]">Monthly Payout Trend</h2>
                <p className="text-xs text-slate-500">
                  Net earnings after {config.commissionPercent}% PARKLY commission
                </p>
              </div>
              <span className="text-xs font-mono text-[#059669] font-semibold">INR</span>
            </div>

            <div className="h-52 flex items-end gap-4 pt-4">
              {data.monthlySeries.map((pt) => {
                const heightPct = Math.max(12, Math.round((pt.earnings / maxChartVal) * 100));
                return (
                  <div key={pt.month} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                    <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                      {formatInr(pt.earnings)}
                    </span>
                    <div
                      style={{ height: `${heightPct}%` }}
                      className="w-full max-w-[44px] rounded-t-xl bg-[#10B981] hover:bg-[#059669] transition-colors"
                    />
                    <span className="text-xs font-semibold text-slate-600">{pt.month}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-6">
            {/* QR Arrival Verifier */}
            <div className="bg-[#0F172A] text-white rounded-2xl p-6">
              <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold">
                <QrCode className="w-4 h-4" />
                <span>QR Gate Check-In Verification</span>
              </div>
              <p className="text-xs text-slate-300 mt-1.5">
                Enter or scan the driver’s Booking ID (e.g. PKL-91204) to verify entry.
              </p>
              <div className="mt-4 flex gap-2">
                <input
                  type="text"
                  value={qrInput}
                  onChange={(e) => setQrInput(e.target.value.toUpperCase())}
                  placeholder="PKL-91204"
                  className="flex-1 h-10 px-3 rounded-xl bg-white/10 border border-white/20 text-sm font-mono text-white placeholder:text-slate-400"
                />
                <button
                  type="button"
                  onClick={() => void handleVerifyQr()}
                  className="h-10 px-4 rounded-xl bg-[#10B981] text-white text-xs font-semibold cursor-pointer"
                >
                  Verify
                </button>
              </div>
              {qrResult && <p className="mt-2.5 text-xs text-emerald-300">{qrResult}</p>}
            </div>

            {/* Recent Reviews */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <h3 className="text-sm font-bold text-[#0F172A]">Customer Reviews</h3>
              <div className="mt-3 space-y-3 max-h-52 overflow-y-auto">
                {data.reviews.length === 0 ? (
                  <p className="text-xs text-slate-500">No reviews yet on your spaces.</p>
                ) : (
                  data.reviews.map((rev) => (
                    <div key={rev.id} className="pb-3 border-b border-slate-100 last:border-0">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#0F172A]">{rev.authorName}</span>
                        <span className="inline-flex items-center gap-1 tabular-nums font-semibold">
                          <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                          {rev.rating}.0
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400">{rev.listingTitle}</p>
                      <p className="text-xs text-slate-600 mt-1">{rev.comment}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Owner Listings Manager */}
      {activeTab === 'listings' && data && (
        <div className="grid md:grid-cols-2 gap-5">
          {data.listings.length === 0 ? (
            <div className="md:col-span-2 bg-white rounded-2xl border border-slate-200 p-10 text-center">
              <p className="text-base font-bold text-[#0F172A]">No spaces listed yet</p>
              <button
                type="button"
                onClick={() => setActiveTab('new')}
                className="mt-4 h-10 px-5 rounded-xl bg-[#10B981] text-white text-xs font-semibold cursor-pointer"
              >
                Create Your First Listing
              </button>
            </div>
          ) : (
            data.listings.map((item) => (
              <div key={item.id} className="bg-white rounded-2xl border border-slate-200 p-4 flex gap-4">
                <img
                  src={item.photos[0] || PHOTO_PRESETS[0].url}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  className="w-28 h-24 rounded-xl object-cover shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-slate-500">
                      {item.neighborhood} · {item.city}
                    </span>
                    <span
                      className={`font-semibold capitalize ${
                        item.status === 'approved' ? 'text-[#059669]' : 'text-amber-600'
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-[#0F172A] mt-1 truncate">{item.title}</h3>
                  <p className="text-xs text-slate-600 mt-1 tabular-nums">
                    {formatInr(item.hourlyPrice)}/hr · {formatInr(item.dailyPrice)}/day ·{' '}
                    {formatInr(item.monthlyPrice)}/mo
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingListing(item)}
                      className="h-8 px-3 rounded-lg border border-slate-200 text-xs font-medium inline-flex items-center gap-1 cursor-pointer hover:bg-slate-50"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleTogglePause(item)}
                      className="h-8 px-3 rounded-lg border border-slate-200 text-xs font-medium inline-flex items-center gap-1 cursor-pointer hover:bg-slate-50"
                    >
                      {item.status === 'paused' ? (
                        <>
                          <PlayCircle className="w-3.5 h-3.5 text-[#059669]" />
                          <span>Resume</span>
                        </>
                      ) : (
                        <>
                          <PauseCircle className="w-3.5 h-3.5 text-amber-600" />
                          <span>Pause</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 3: Incoming & Active Bookings */}
      {activeTab === 'bookings' && data && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-3 px-4 font-semibold">Code</th>
                  <th className="py-3 px-4 font-semibold">Space & Driver</th>
                  <th className="py-3 px-4 font-semibold">Window</th>
                  <th className="py-3 px-4 font-semibold text-right">Your Payout</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.bookings.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      No bookings received yet.
                    </td>
                  </tr>
                ) : (
                  data.bookings.map((bk) => (
                    <tr key={bk.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono font-bold text-[#0F172A]">
                        {bk.bookingCode}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[#0F172A]">{bk.listingTitle}</p>
                        <p className="text-slate-500">
                          {bk.driverName} · {bk.vehiclePlate}
                        </p>
                      </td>
                      <td className="py-3 px-4 tabular-nums text-slate-600">
                        {formatDateTime(bk.startTime)} ({bk.durationHours}h)
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-[#059669] tabular-nums">
                        {formatInr(bk.ownerEarnings)}
                      </td>
                      <td className="py-3 px-4 capitalize font-medium text-slate-700">
                        {bk.status.replace('_', ' ')}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex gap-2">
                          {bk.status === 'pending_owner' && (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleBookingAction(bk.id, 'accept')}
                                className="h-7 px-2.5 rounded-lg bg-[#10B981] text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                <span>Accept</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleBookingAction(bk.id, 'reject')}
                                className="h-7 px-2.5 rounded-lg border border-rose-200 text-rose-600 font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <XCircle className="w-3 h-3" />
                                <span>Decline</span>
                              </button>
                            </>
                          )}
                          {(bk.status === 'confirmed' || bk.status === 'checked_in') && (
                            <button
                              type="button"
                              onClick={() => void handleBookingAction(bk.id, 'complete')}
                              className="h-7 px-2.5 rounded-lg bg-[#0F172A] text-white font-semibold cursor-pointer"
                            >
                              Mark Completed
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: Guided List Your Parking Space Form */}
      {activeTab === 'new' && (
        <form
          onSubmit={(e) => void handlePublishListing(e)}
          className="bg-white rounded-2xl border border-slate-200 p-6 space-y-6 max-w-4xl"
        >
          <div>
            <h2 className="text-lg font-bold text-[#0F172A]">Publish a New Parking Space</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Earn {100 - config.commissionPercent}% of every completed booking fare.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                Property Name
              </label>
              <input
                type="text"
                required
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="e.g. Indiranagar 12th Main Villa Carport"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">City</label>
              <select
                value={formCity}
                onChange={(e) => {
                  const c = e.target.value;
                  setFormCity(c);
                  const coords = CITY_COORDINATES[c] ?? CITY_COORDINATES.Bengaluru;
                  setFormLat(coords.lat);
                  setFormLng(coords.lng);
                }}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
              >
                <option value="Bengaluru">Bengaluru</option>
                <option value="Mumbai">Mumbai</option>
                <option value="Delhi NCR">Delhi NCR</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                Neighborhood / Locality
              </label>
              <input
                type="text"
                required
                value={formNeighborhood}
                onChange={(e) => setFormNeighborhood(e.target.value)}
                placeholder="e.g. Koramangala 4th Block"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                Parking Type
              </label>
              <select
                value={formType}
                onChange={(e) => setFormType(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
              >
                <option value="driveway">Private Driveway</option>
                <option value="basement">Apartment Basement</option>
                <option value="society">Gated Society Bay</option>
                <option value="commercial">Commercial Garage</option>
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                Full Address (hidden until booking confirmation)
              </label>
              <input
                type="text"
                required
                value={formAddress}
                onChange={(e) => setFormAddress(e.target.value)}
                placeholder="House / Tower, Street, Landmark, PIN"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                Dimensions
              </label>
              <input
                type="text"
                value={formDimensions}
                onChange={(e) => setFormDimensions(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          {/* Coordinates */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                Map Latitude
              </label>
              <input
                type="number"
                step="0.0001"
                value={formLat}
                onChange={(e) => setFormLat(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                Map Longitude
              </label>
              <input
                type="number"
                step="0.0001"
                value={formLng}
                onChange={(e) => setFormLng(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm tabular-nums"
              />
            </div>
          </div>

          {/* Pricing */}
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                Hourly Price (₹)
              </label>
              <input
                type="number"
                min={20}
                value={formHourly}
                onChange={(e) => setFormHourly(Number(e.target.value))}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                Daily Price (₹)
              </label>
              <input
                type="number"
                min={100}
                value={formDaily}
                onChange={(e) => setFormDaily(Number(e.target.value))}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                Monthly Subscription (₹)
              </label>
              <input
                type="number"
                min={1000}
                value={formMonthly}
                onChange={(e) => setFormMonthly(Number(e.target.value))}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm tabular-nums"
              />
            </div>
          </div>

          {/* Features & Compatibility */}
          <div className="grid sm:grid-cols-2 gap-6">
            <div>
              <p className="text-xs font-semibold text-[#0F172A] mb-2">Vehicle Compatibility</p>
              <div className="flex flex-wrap gap-2">
                {['car', 'suv', 'ev', 'bike'].map((v) => {
                  const active = formVehicles.includes(v);
                  return (
                    <button
                      key={v}
                      type="button"
                      onClick={() =>
                        setFormVehicles(
                          active ? formVehicles.filter((x) => x !== v) : [...formVehicles, v],
                        )
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold uppercase border cursor-pointer ${
                        active
                          ? 'bg-[#0F172A] text-white border-[#0F172A]'
                          : 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}
                    >
                      {v}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#0F172A] mb-2">Availability Days</p>
              <div className="flex flex-wrap gap-1.5">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => {
                  const active = formDays.includes(d);
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() =>
                        setFormDays(active ? formDays.filter((x) => x !== d) : [...formDays, d])
                      }
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                        active
                          ? 'bg-[#10B981] text-white border-[#10B981]'
                          : 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}
                    >
                      {d}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            {[
              { label: 'Covered Parking', val: formCovered, set: setFormCovered },
              { label: 'EV Charger Available', val: formEv, set: setFormEv },
              { label: 'CCTV Surveillance', val: formCctv, set: setFormCctv },
              { label: '24/7 Security Guard', val: formGuard, set: setFormGuard },
              { label: 'Open 24/7', val: form24x7, set: setForm24x7 },
              { label: 'Instant Booking', val: formInstant, set: setFormInstant },
            ].map((f) => (
              <label key={f.label} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={f.val}
                  onChange={(e) => f.set(e.target.checked)}
                  className="w-4 h-4 accent-[#10B981]"
                />
                <span className="text-slate-700 font-medium">{f.label}</span>
              </label>
            ))}
          </div>

          {/* Photo Preset Picker */}
          <div>
            <p className="text-xs font-semibold text-[#0F172A] mb-2">Select Space Photo</p>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {PHOTO_PRESETS.map((p) => (
                <button
                  key={p.url}
                  type="button"
                  onClick={() => setFormPhoto(p.url)}
                  className={`rounded-xl overflow-hidden border-2 text-left cursor-pointer ${
                    formPhoto === p.url ? 'border-[#10B981]' : 'border-slate-200'
                  }`}
                >
                  <img src={p.url} alt={p.label} referrerPolicy="no-referrer" className="w-full h-16 object-cover" />
                  <p className="p-1.5 text-[11px] font-medium text-[#0F172A] truncate">{p.label}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                Entry Instructions
              </label>
              <textarea
                rows={2}
                value={formInstructions}
                onChange={(e) => setFormInstructions(e.target.value)}
                placeholder="Gate keypad PIN, watchman note, or bay number..."
                className="w-full p-3 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                Description
              </label>
              <textarea
                rows={2}
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                placeholder="Highlight walking distance to metro, tech park, or cafes..."
                className="w-full p-3 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            className="h-11 px-6 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-sm font-semibold cursor-pointer"
          >
            Publish Listing to Marketplace
          </button>
        </form>
      )}

      {/* Edit Listing Modal */}
      {editingListing && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h3 className="text-base font-bold text-[#0F172A]">Edit Parking Space</h3>
            <div>
              <label className="block text-xs font-semibold mb-1">Title</label>
              <input
                type="text"
                value={editingListing.title}
                onChange={(e) =>
                  setEditingListing({ ...editingListing, title: e.target.value })
                }
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs font-semibold mb-1">Hourly (₹)</label>
                <input
                  type="number"
                  value={editingListing.hourlyPrice}
                  onChange={(e) =>
                    setEditingListing({
                      ...editingListing,
                      hourlyPrice: Number(e.target.value),
                    })
                  }
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Daily (₹)</label>
                <input
                  type="number"
                  value={editingListing.dailyPrice}
                  onChange={(e) =>
                    setEditingListing({
                      ...editingListing,
                      dailyPrice: Number(e.target.value),
                    })
                  }
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Monthly (₹)</label>
                <input
                  type="number"
                  value={editingListing.monthlyPrice}
                  onChange={(e) =>
                    setEditingListing({
                      ...editingListing,
                      monthlyPrice: Number(e.target.value),
                    })
                  }
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm tabular-nums"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Entry Instructions</label>
              <textarea
                rows={2}
                value={editingListing.entryInstructions}
                onChange={(e) =>
                  setEditingListing({ ...editingListing, entryInstructions: e.target.value })
                }
                className="w-full p-3 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingListing(null)}
                className="h-9 px-4 rounded-xl border border-slate-200 text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleSaveEdit()}
                className="h-9 px-4 rounded-xl bg-[#10B981] text-white text-xs font-semibold cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
