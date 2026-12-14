import { useState } from 'react';
import { Car, Copy, Gift, Heart, LogOut, ShieldCheck, Trash2 } from 'lucide-react';
import { authFetch, logOutAll } from '../lib/firebase.ts';
import type { AppView, ParkingListing, ParklyUser, Vehicle } from '../types/parkly.ts';
import { formatInr } from '../utils/format.ts';

interface AccountViewProps {
  user: ParklyUser | null;
  vehicles: Vehicle[];
  savedListings: ParkingListing[];
  onUserUpdated: (user: ParklyUser) => void;
  onRefreshVehicles: () => void;
  onLoggedOut: () => void;
  onOpenAuth: () => void;
  onNavigate: (view: AppView) => void;
  onSelectSpot: (listing: ParkingListing) => void;
}

export function AccountView({
  user,
  vehicles,
  savedListings,
  onUserUpdated,
  onRefreshVehicles,
  onLoggedOut,
  onOpenAuth,
  onNavigate,
  onSelectSpot,
}: AccountViewProps) {
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [photoUrl, setPhotoUrl] = useState(user?.photoUrl ?? '');
  const [newVehicleModel, setNewVehicleModel] = useState('');
  const [newVehiclePlate, setNewVehiclePlate] = useState('');
  const [newVehicleType, setNewVehicleType] = useState('car');
  const [referralInput, setReferralInput] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h2 className="text-2xl font-bold text-[#0F172A]">Account & Profile</h2>
        <p className="text-sm text-slate-600 mt-2">
          Sign in to manage your vehicles, saved spots, referral wallet, and driver/owner mode.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="mt-6 h-11 px-6 rounded-xl bg-[#0F172A] text-white text-sm font-semibold cursor-pointer"
        >
          Sign In
        </button>
      </div>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const res = await authFetch('/api/me', {
      method: 'PATCH',
      body: JSON.stringify({ fullName, phone, photoUrl }),
    });
    if (res.ok) {
      const json = (await res.json()) as { user: ParklyUser };
      onUserUpdated(json.user);
      setFeedback('Profile updated.');
    }
  };

  const handleSwitchMode = async (mode: 'seeker' | 'owner') => {
    const res = await authFetch('/api/me', {
      method: 'PATCH',
      body: JSON.stringify({ activeMode: mode }),
    });
    if (res.ok) {
      const json = (await res.json()) as { user: ParklyUser };
      onUserUpdated(json.user);
      if (mode === 'owner') onNavigate('owner');
    }
  };

  const handleAddVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newVehicleModel.trim() || !newVehiclePlate.trim()) return;
    const res = await authFetch('/api/vehicles', {
      method: 'POST',
      body: JSON.stringify({
        vehicleType: newVehicleType,
        makeModel: newVehicleModel,
        plateNumber: newVehiclePlate,
      }),
    });
    if (res.ok) {
      setNewVehicleModel('');
      setNewVehiclePlate('');
      onRefreshVehicles();
    }
  };

  const handleDeleteVehicle = async (id: number) => {
    const res = await authFetch(`/api/vehicles/${id}`, { method: 'DELETE' });
    if (res.ok) onRefreshVehicles();
  };

  const handleApplyReferral = async () => {
    if (!referralInput.trim()) return;
    setFeedback(null);
    const res = await authFetch('/api/me', {
      method: 'PATCH',
      body: JSON.stringify({ applyReferralCode: referralInput.trim() }),
    });
    const json = (await res.json()) as { user?: ParklyUser; error?: string };
    if (res.ok && json.user) {
      onUserUpdated(json.user);
      setReferralInput('');
      setFeedback('Referral bonus credited to your wallet!');
    } else {
      setFeedback(json.error || 'Could not apply referral code.');
    }
  };

  const handleSignOut = async () => {
    await logOutAll();
    onLoggedOut();
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 pb-24 md:pb-12 space-y-8">
      {/* Top Role Switcher & Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-[#0F172A] text-white flex items-center justify-center text-lg font-bold overflow-hidden">
            {user.photoUrl ? (
              <img
                src={user.photoUrl}
                alt={user.fullName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              user.fullName.charAt(0).toUpperCase()
            )}
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#0F172A]">{user.fullName}</h1>
            <p className="text-xs text-slate-500">
              {user.email} · Role: <span className="capitalize font-semibold">{user.role}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => void handleSwitchMode('seeker')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                user.activeMode === 'seeker' ? 'bg-white text-[#0F172A] shadow-sm' : 'text-slate-600'
              }`}
            >
              Driver Mode
            </button>
            <button
              type="button"
              onClick={() => void handleSwitchMode('owner')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                user.activeMode === 'owner' ? 'bg-white text-[#0F172A] shadow-sm' : 'text-slate-600'
              }`}
            >
              Space Owner Mode
            </button>
          </div>

          {user.role === 'admin' && (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="h-9 px-3.5 rounded-xl bg-emerald-50 text-[#059669] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Admin Console</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="h-9 px-3.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-600 hover:text-rose-600 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-medium text-[#059669]">
          {feedback}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Profile Form */}
        <form
          onSubmit={(e) => void handleSaveProfile(e)}
          className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
        >
          <h2 className="text-base font-bold text-[#0F172A]">Profile Details</h2>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98450 00000"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Profile Photo URL (optional)
            </label>
            <input
              type="url"
              value={photoUrl}
              onChange={(e) => setPhotoUrl(e.target.value)}
              placeholder="https://..."
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <button
            type="submit"
            className="h-10 px-5 rounded-xl bg-[#0F172A] text-white text-xs font-semibold cursor-pointer"
          >
            Save Profile
          </button>
        </form>

        {/* Referral Wallet */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#0F172A] flex items-center gap-2">
              <Gift className="w-4 h-4 text-[#10B981]" />
              <span>Referral Wallet</span>
            </h2>
            <span className="text-xl font-extrabold text-[#059669] tabular-nums">
              {formatInr(user.referralCredits)}
            </span>
          </div>
          <p className="text-xs text-slate-600">
            Share your code so friends earn wallet credits, or apply a friend’s code (try{' '}
            <span className="font-mono font-semibold">KAVYA200</span>).
          </p>
          <div className="flex items-center justify-between rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5">
            <span className="font-mono text-sm font-bold text-[#0F172A]">{user.referralCode}</span>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(user.referralCode);
                setFeedback('Referral code copied!');
              }}
              className="text-xs font-semibold text-[#059669] inline-flex items-center gap-1 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copy</span>
            </button>
          </div>

          <div className="flex gap-2 pt-2">
            <input
              type="text"
              value={referralInput}
              onChange={(e) => setReferralInput(e.target.value.toUpperCase())}
              placeholder="Enter friend's referral code"
              className="flex-1 h-10 px-3 rounded-xl border border-slate-200 text-xs font-mono uppercase"
            />
            <button
              type="button"
              onClick={() => void handleApplyReferral()}
              className="h-10 px-4 rounded-xl bg-[#10B981] text-white text-xs font-semibold cursor-pointer"
            >
              Apply
            </button>
          </div>
        </div>
      </div>

      {/* Vehicles Garage */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
        <h2 className="text-base font-bold text-[#0F172A] flex items-center gap-2">
          <Car className="w-4 h-4 text-[#10B981]" />
          <span>My Vehicles</span>
        </h2>

        <div className="grid sm:grid-cols-3 gap-3">
          {vehicles.map((v) => (
            <div
              key={v.id}
              className="rounded-xl border border-slate-200 p-3.5 flex items-center justify-between"
            >
              <div>
                <p className="text-sm font-bold text-[#0F172A]">{v.makeModel}</p>
                <p className="text-xs font-mono text-slate-500 mt-0.5">
                  {v.plateNumber} · {v.vehicleType.toUpperCase()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleDeleteVehicle(v.id)}
                aria-label="Remove vehicle"
                className="text-slate-400 hover:text-rose-600 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>

        <form onSubmit={(e) => void handleAddVehicle(e)} className="grid sm:grid-cols-4 gap-3 pt-2">
          <select
            value={newVehicleType}
            onChange={(e) => setNewVehicleType(e.target.value)}
            className="h-10 px-3 rounded-xl border border-slate-200 text-xs"
          >
            <option value="car">Car</option>
            <option value="suv">SUV</option>
            <option value="ev">EV</option>
            <option value="bike">Bike</option>
          </select>
          <input
            type="text"
            value={newVehicleModel}
            onChange={(e) => setNewVehicleModel(e.target.value)}
            placeholder="Make & Model"
            className="h-10 px-3 rounded-xl border border-slate-200 text-xs"
          />
          <input
            type="text"
            value={newVehiclePlate}
            onChange={(e) => setNewVehiclePlate(e.target.value.toUpperCase())}
            placeholder="Plate (e.g. KA 01 AB 1234)"
            className="h-10 px-3 rounded-xl border border-slate-200 text-xs font-mono uppercase"
          />
          <button
            type="submit"
            className="h-10 rounded-xl bg-[#0F172A] text-white text-xs font-semibold cursor-pointer"
          >
            Add Vehicle
          </button>
        </form>
      </div>

      {/* Saved Parking Spaces */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
        <h2 className="text-base font-bold text-[#0F172A] flex items-center gap-2">
          <Heart className="w-4 h-4 text-rose-500" />
          <span>Saved Parking Spaces ({savedListings.length})</span>
        </h2>
        {savedListings.length === 0 ? (
          <p className="text-xs text-slate-500">Tap the heart icon on any space to save it here.</p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {savedListings.map((spot) => (
              <button
                key={spot.id}
                type="button"
                onClick={() => onSelectSpot(spot)}
                className="text-left rounded-xl border border-slate-200 p-3 hover:border-[#10B981] transition-colors flex gap-3 cursor-pointer"
              >
                <img
                  src={spot.photos[0] || '/src/assets/images/spot_driveway_villa_1796970808386.jpg'}
                  alt={spot.title}
                  referrerPolicy="no-referrer"
                  className="w-16 h-14 rounded-lg object-cover shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#0F172A] truncate">{spot.title}</p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {spot.neighborhood} · {formatInr(spot.hourlyPrice)}/hr
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
