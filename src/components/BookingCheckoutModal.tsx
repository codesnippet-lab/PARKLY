import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  CheckCircle2,
  CreditCard,
  MapPin,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type {
  BookingRecord,
  ParkingListing,
  ParklyUser,
  PlatformConfig,
  Vehicle,
} from '../types/parkly.ts';
import { formatDateTime, formatInr } from '../utils/format.ts';

interface BookingCheckoutModalProps {
  listing: ParkingListing;
  initialMode: 'hourly' | 'daily' | 'monthly';
  config: PlatformConfig;
  user: ParklyUser | null;
  vehicles: Vehicle[];
  onClose: () => void;
  onRequireAuth: () => void;
  onBookingCompleted: (booking: BookingRecord) => void;
}

export function BookingCheckoutModal({
  listing,
  initialMode,
  config,
  user,
  vehicles,
  onClose,
  onRequireAuth,
  onBookingCompleted,
}: BookingCheckoutModalProps) {
  const defaultTomorrow = new Date(Date.now() + 2 * 60 * 60 * 1000);
  const isoDate = defaultTomorrow.toISOString().slice(0, 10);

  const [step, setStep] = useState<'schedule' | 'vehicle' | 'payment' | 'confirmed'>('schedule');
  const [bookingType, setBookingType] = useState<'hourly' | 'daily' | 'monthly' | 'recurring'>(
    initialMode,
  );
  const [date, setDate] = useState(isoDate);
  const [startTimeStr, setStartTimeStr] = useState('10:00');
  const [durationHours, setDurationHours] = useState(
    initialMode === 'hourly' ? 3 : initialMode === 'daily' ? 24 : 720,
  );
  const [recurringPattern, setRecurringPattern] = useState('Mon–Fri Commute');

  const defaultVehicle = vehicles.find((v) => v.isDefault) || vehicles[0];
  const [selectedVehicleId, setSelectedVehicleId] = useState<number | 'custom'>(
    defaultVehicle ? defaultVehicle.id : 'custom',
  );
  const [vehicleModel, setVehicleModel] = useState(defaultVehicle?.makeModel || '');
  const [vehiclePlate, setVehiclePlate] = useState(defaultVehicle?.plateNumber || '');
  const [vehicleType, setVehicleType] = useState(defaultVehicle?.vehicleType || 'car');

  const [useReferralCredit, setUseReferralCredit] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('Simulated UPI');
  const [paymentVerified, setPaymentVerified] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<BookingRecord | null>(null);

  // Price calculation aligned with server formula
  const effectiveHours =
    bookingType === 'daily'
      ? Math.max(24, durationHours)
      : bookingType === 'monthly'
        ? 720
        : durationHours;
  let baseAmount = listing.hourlyPrice * effectiveHours;
  if (bookingType === 'daily') {
    baseAmount = listing.dailyPrice * Math.max(1, Math.ceil(effectiveHours / 24));
  } else if (bookingType === 'monthly') {
    baseAmount = listing.monthlyPrice;
  }

  const platformFee = Math.round((baseAmount * config.commissionPercent) / 100);
  const taxAmount = Math.round((platformFee * config.taxPercent) / 100);
  const discountAmount =
    useReferralCredit && user && user.referralCredits > 0
      ? Math.min(user.referralCredits, Math.round(baseAmount * 0.25))
      : 0;
  const totalPayable = Math.max(0, baseAmount + platformFee + taxAmount - discountAmount);

  const handleContinueVehicle = () => {
    setError(null);
    if (!date || !startTimeStr || effectiveHours < 1) {
      setError('Please pick a valid booking date, arrival time, and duration.');
      return;
    }
    setStep('vehicle');
  };

  const handleContinuePayment = () => {
    setError(null);
    if (!user) {
      onRequireAuth();
      return;
    }
    if (!vehicleModel.trim() || !vehiclePlate.trim()) {
      setError('Please enter your vehicle model and license plate number.');
      return;
    }
    setStep('payment');
  };

  const handleVerifyAndBook = async () => {
    if (!user) {
      onRequireAuth();
      return;
    }
    if (!paymentVerified) {
      setError('Please confirm the simulated payment verification check before completing.');
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      const startIso = new Date(`${date}T${startTimeStr}:00`).toISOString();
      const res = await authFetch('/api/bookings', {
        method: 'POST',
        body: JSON.stringify({
          listingId: listing.id,
          startTime: startIso,
          durationHours: effectiveHours,
          bookingType,
          vehicleId: selectedVehicleId !== 'custom' ? selectedVehicleId : undefined,
          vehiclePlate: vehiclePlate.trim().toUpperCase(),
          vehicleModel: vehicleModel.trim(),
          vehicleType,
          paymentMethod,
          paymentConfirmed: true,
          useReferralCredit,
          recurringPattern: bookingType === 'recurring' ? recurringPattern : '',
        }),
      });
      const data = (await res.json()) as { booking?: BookingRecord; error?: string };
      if (!res.ok || !data.booking) {
        throw new Error(data.error || 'Could not confirm booking.');
      }
      setConfirmedBooking(data.booking);
      setStep('confirmed');
      onBookingCompleted(data.booking);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reservation failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm overflow-y-auto p-3 sm:p-6">
      <div className="max-w-2xl mx-auto bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden my-6">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500">
              {step === 'schedule' && 'Step 1 of 3 · Date & Duration'}
              {step === 'vehicle' && 'Step 2 of 3 · Vehicle Details'}
              {step === 'payment' && 'Step 3 of 3 · Review & Payment'}
              {step === 'confirmed' && 'Digital Parking Pass Issued'}
            </p>
            <h2 className="text-lg font-bold text-[#0F172A]">{listing.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close checkout"
            className="w-10 h-10 rounded-xl border border-slate-200 flex items-center justify-center hover:bg-slate-50 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          {step === 'schedule' && (
            <div className="space-y-5">
              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-2">
                  Booking Plan
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(['hourly', 'daily', 'monthly', 'recurring'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => {
                        setBookingType(mode);
                        if (mode === 'daily') setDurationHours(24);
                        if (mode === 'monthly') setDurationHours(720);
                        if (mode === 'hourly' || mode === 'recurring') setDurationHours(3);
                      }}
                      className={`h-10 rounded-xl text-xs font-semibold capitalize border cursor-pointer ${
                        bookingType === mode
                          ? 'bg-[#0F172A] text-white border-[#0F172A]'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                    Arrival Date
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                    Start Time
                  </label>
                  <input
                    type="time"
                    value={startTimeStr}
                    onChange={(e) => setStartTimeStr(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                    Duration
                  </label>
                  {bookingType === 'hourly' || bookingType === 'recurring' ? (
                    <select
                      value={durationHours}
                      onChange={(e) => setDurationHours(Number(e.target.value))}
                      className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm tabular-nums"
                    >
                      {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((h) => (
                        <option key={h} value={h}>
                          {h} {h === 1 ? 'hour' : 'hours'}
                        </option>
                      ))}
                    </select>
                  ) : bookingType === 'daily' ? (
                    <select
                      value={durationHours}
                      onChange={(e) => setDurationHours(Number(e.target.value))}
                      className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm tabular-nums"
                    >
                      <option value={24}>1 Day (24 hrs)</option>
                      <option value={48}>2 Days (48 hrs)</option>
                      <option value={72}>3 Days (72 hrs)</option>
                    </select>
                  ) : (
                    <div className="h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 flex items-center text-sm text-slate-700">
                      30 Days Subscription
                    </div>
                  )}
                </div>
              </div>

              {bookingType === 'recurring' && (
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                    Recurring Commute Pattern
                  </label>
                  <select
                    value={recurringPattern}
                    onChange={(e) => setRecurringPattern(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm"
                  >
                    <option value="Mon–Fri Commute">Mon–Fri Work Commute</option>
                    <option value="Mon/Wed/Fri Hybrid">Mon / Wed / Fri Hybrid</option>
                    <option value="Weekends Only">Saturday & Sunday Only</option>
                  </select>
                </div>
              )}

              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-500">Estimated Subtotal (incl. fees & GST)</p>
                  <p className="text-xl font-bold text-[#0F172A] tabular-nums">
                    {formatInr(totalPayable)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleContinueVehicle}
                  className="h-11 px-6 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-sm font-semibold cursor-pointer"
                >
                  Continue
                </button>
              </div>
            </div>
          )}

          {step === 'vehicle' && (
            <div className="space-y-5">
              {vehicles.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-2">
                    Select Saved Vehicle
                  </label>
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    {vehicles.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => {
                          setSelectedVehicleId(v.id);
                          setVehicleModel(v.makeModel);
                          setVehiclePlate(v.plateNumber);
                          setVehicleType(v.vehicleType);
                        }}
                        className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                          selectedVehicleId === v.id
                            ? 'border-[#10B981] bg-emerald-50/40'
                            : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <p className="text-xs font-bold text-[#0F172A]">{v.makeModel}</p>
                        <p className="text-xs font-mono text-slate-500 mt-0.5">{v.plateNumber}</p>
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedVehicleId('custom');
                        setVehicleModel('');
                        setVehiclePlate('');
                      }}
                      className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                        selectedVehicleId === 'custom'
                          ? 'border-[#10B981] bg-emerald-50/40'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <p className="text-xs font-bold text-[#0F172A]">+ Enter Another Vehicle</p>
                      <p className="text-xs text-slate-500 mt-0.5">Custom plate number</p>
                    </button>
                  </div>
                </div>
              )}

              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                    Vehicle Type
                  </label>
                  <select
                    value={vehicleType}
                    onChange={(e) => setVehicleType(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm"
                  >
                    <option value="car">Sedan / Hatchback</option>
                    <option value="suv">SUV</option>
                    <option value="ev">Electric Vehicle (EV)</option>
                    <option value="bike">Two-Wheeler</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                    Make & Model
                  </label>
                  <input
                    type="text"
                    value={vehicleModel}
                    onChange={(e) => setVehicleModel(e.target.value)}
                    placeholder="e.g. Tata Nexon EV"
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                    Registration Plate
                  </label>
                  <input
                    type="text"
                    value={vehiclePlate}
                    onChange={(e) => setVehiclePlate(e.target.value.toUpperCase())}
                    placeholder="KA 03 EV 4821"
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm font-mono uppercase"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-3">
                <button
                  type="button"
                  onClick={() => setStep('schedule')}
                  className="h-11 px-5 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={handleContinuePayment}
                  className="h-11 px-6 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-sm font-semibold cursor-pointer"
                >
                  {user ? 'Review & Pay' : 'Sign In to Continue'}
                </button>
              </div>
            </div>
          )}

          {step === 'payment' && (
            <div className="space-y-5">
              {/* Transparent Price Breakdown */}
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2.5 text-xs">
                <p className="text-xs font-bold text-[#0F172A] uppercase tracking-wider">
                  Transparent Price Breakdown
                </p>
                <div className="flex justify-between text-slate-600">
                  <span>
                    Parking price ({bookingType} · {effectiveHours}h)
                  </span>
                  <span className="font-medium text-[#0F172A] tabular-nums">
                    {formatInr(baseAmount)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Platform fee ({config.commissionPercent}%)</span>
                  <span className="tabular-nums">{formatInr(platformFee)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Applicable taxes ({config.taxPercent}% GST on fee)</span>
                  <span className="tabular-nums">{formatInr(taxAmount)}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-[#059669] font-medium">
                    <span>Referral wallet credit applied</span>
                    <span className="tabular-nums">-{formatInr(discountAmount)}</span>
                  </div>
                )}
                <div className="pt-2.5 border-t border-slate-200 flex justify-between text-base font-bold text-[#0F172A]">
                  <span>Total Payable</span>
                  <span className="tabular-nums">{formatInr(totalPayable)}</span>
                </div>
              </div>

              {user && user.referralCredits > 0 && (
                <label className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5 cursor-pointer">
                  <div>
                    <p className="text-xs font-semibold text-[#0F172A]">
                      Apply PARKLY Wallet Credit ({formatInr(user.referralCredits)} available)
                    </p>
                    <p className="text-[11px] text-slate-500">Up to 25% of parking fare</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={useReferralCredit}
                    onChange={(e) => setUseReferralCredit(e.target.checked)}
                    className="w-4 h-4 accent-[#10B981]"
                  />
                </label>
              )}

              {/* Simulated Payment Notice & Verification */}
              <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-900">
                    Demo Payment Gateway (Simulated — No Real Charge)
                  </span>
                  <ShieldCheck className="w-4 h-4 text-amber-700" />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'Simulated UPI', icon: Smartphone },
                    { id: 'Simulated Card', icon: CreditCard },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPaymentMethod(m.id)}
                      className={`h-10 px-3 rounded-xl border text-xs font-semibold flex items-center gap-2 cursor-pointer ${
                        paymentMethod === m.id
                          ? 'bg-white border-[#0F172A] text-[#0F172A]'
                          : 'bg-white/60 border-amber-200 text-slate-600'
                      }`}
                    >
                      <m.icon className="w-3.5 h-3.5" />
                      <span>{m.id}</span>
                    </button>
                  ))}
                </div>

                <label className="flex items-start gap-2.5 text-xs text-amber-950 pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={paymentVerified}
                    onChange={(e) => setPaymentVerified(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[#10B981]"
                  />
                  <span>
                    I authorize simulated payment verification of{' '}
                    <strong className="tabular-nums">{formatInr(totalPayable)}</strong> for this
                    test booking.
                  </span>
                </label>
              </div>

              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setStep('vehicle')}
                  className="h-11 px-5 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => void handleVerifyAndBook()}
                  className="h-11 px-6 rounded-xl bg-[#10B981] hover:bg-[#059669] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
                >
                  {isSubmitting ? 'Verifying Payment...' : `Verify & Pay ${formatInr(totalPayable)}`}
                </button>
              </div>
            </div>
          )}

          {step === 'confirmed' && confirmedBooking && (
            <div className="space-y-6">
              <div className="flex items-center gap-3 text-[#059669]">
                <CheckCircle2 className="w-6 h-6 shrink-0" />
                <div>
                  <h3 className="text-base font-bold text-[#0F172A]">
                    {confirmedBooking.status === 'confirmed'
                      ? 'Spot Reserved & Verified'
                      : 'Request Sent & Payment Verified'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Booking ID {confirmedBooking.bookingCode} · Exact gate address unlocked
                  </p>
                </div>
              </div>

              {/* Digital Parking Pass */}
              <div className="rounded-2xl bg-[#0F172A] text-white p-5 sm:p-6 grid sm:grid-cols-12 gap-6 items-center">
                <div className="sm:col-span-7 space-y-3">
                  <div className="flex items-center justify-between border-b border-white/15 pb-3">
                    <span className="text-xs text-emerald-400 font-semibold uppercase tracking-wider">
                      PARKLY Digital Pass
                    </span>
                    <span className="font-mono text-sm font-bold">{confirmedBooking.bookingCode}</span>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Location</p>
                    <p className="text-sm font-semibold mt-0.5 flex items-start gap-1.5">
                      <MapPin className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{confirmedBooking.listingAddress || listing.address}</span>
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <p className="text-slate-400">Check-In</p>
                      <p className="font-medium tabular-nums mt-0.5">
                        {formatDateTime(confirmedBooking.startTime)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-400">Vehicle</p>
                      <p className="font-mono font-medium mt-0.5">{confirmedBooking.vehiclePlate}</p>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-white/15">
                    <p className="text-[11px] text-slate-400">Entry Instructions</p>
                    <p className="text-xs text-slate-200 mt-0.5">
                      {confirmedBooking.entryInstructions || listing.entryInstructions}
                    </p>
                  </div>
                </div>

                <div className="sm:col-span-5 flex flex-col items-center justify-center bg-white rounded-2xl p-4 text-[#0F172A]">
                  <QRCodeSVG
                    value={`PARKLY:${confirmedBooking.bookingCode}:${confirmedBooking.vehiclePlate}`}
                    size={136}
                    level="M"
                  />
                  <p className="mt-2 font-mono text-xs font-bold">{confirmedBooking.bookingCode}</p>
                  <p className="text-[10px] text-slate-500">Scan at gate terminal</p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="w-full h-11 rounded-xl bg-[#0F172A] text-white text-sm font-semibold hover:bg-slate-800 cursor-pointer"
              >
                Done · View in My Bookings
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
