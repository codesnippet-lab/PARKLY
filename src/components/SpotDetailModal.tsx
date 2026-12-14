import { useEffect, useState } from 'react';
import {
  Calendar,
  Car,
  CheckCircle2,
  Clock,
  Heart,
  Lock,
  MapPin,
  MessageSquare,
  Ruler,
  ShieldCheck,
  Star,
  X,
  Zap,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type { ParkingListing, ParklyUser, PlatformConfig, ReviewItem } from '../types/parkly.ts';
import { formatDateTime, formatInr } from '../utils/format.ts';

interface SpotDetailModalProps {
  listing: ParkingListing;
  config: PlatformConfig;
  user: ParklyUser | null;
  isFavorite: boolean;
  onToggleFavorite: (id: number) => void;
  onClose: () => void;
  onReserve: (listing: ParkingListing, pricingMode: 'hourly' | 'daily' | 'monthly') => void;
  onRequireAuth: () => void;
}

export function SpotDetailModal({
  listing,
  config,
  user,
  isFavorite,
  onToggleFavorite,
  onClose,
  onReserve,
  onRequireAuth,
}: SpotDetailModalProps) {
  const [activePhoto, setActivePhoto] = useState(0);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [busyWindows, setBusyWindows] = useState<{ startTime: string; endTime: string }[]>([]);
  const [pricingTab, setPricingTab] = useState<'hourly' | 'daily' | 'monthly'>('hourly');
  const [messageText, setMessageText] = useState('');
  const [messageFeedback, setMessageFeedback] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`/api/listings/${listing.id}`)
      .then((r) => r.json())
      .then((data: { reviews?: ReviewItem[]; busyWindows?: { startTime: string; endTime: string }[] }) => {
        if (!active) return;
        setReviews(data.reviews ?? []);
        setBusyWindows(data.busyWindows ?? []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [listing.id]);

  const photos =
    listing.photos.length > 0
      ? listing.photos
      : ['/src/assets/images/spot_driveway_villa_1796970808386.jpg'];

  const sampleBase =
    pricingTab === 'hourly'
      ? listing.hourlyPrice * 3
      : pricingTab === 'daily'
        ? listing.dailyPrice
        : listing.monthlyPrice;
  const sampleFee = Math.round((sampleBase * config.commissionPercent) / 100);
  const sampleTax = Math.round((sampleFee * config.taxPercent) / 100);

  const handleSendMessage = async () => {
    if (!user) {
      onRequireAuth();
      return;
    }
    if (!messageText.trim()) return;
    try {
      const res = await authFetch('/api/messages', {
        method: 'POST',
        body: JSON.stringify({
          listingId: listing.id,
          receiverId: listing.ownerId,
          content: messageText.trim(),
        }),
      });
      if (!res.ok) throw new Error('Could not send message');
      setMessageText('');
      setMessageFeedback('Message sent to host.');
    } catch {
      setMessageFeedback('Sign in to message the host.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm overflow-y-auto p-3 sm:p-6">
      <div className="max-w-5xl mx-auto bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden my-4">
        {/* Top Close Header */}
        <div className="px-5 sm:px-8 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs text-slate-500">
              {listing.neighborhood} · {listing.city} · {listing.parkingType}
            </p>
            <h2 className="text-lg sm:text-xl font-bold text-[#0F172A] truncate">{listing.title}</h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onToggleFavorite(listing.id)}
              className="w-10 h-10 rounded-xl border border-slate-200 flex items-center justify-center hover:bg-slate-50 cursor-pointer"
            >
              <Heart
                className={`w-4 h-4 ${isFavorite ? 'fill-rose-500 text-rose-500' : 'text-slate-600'}`}
              />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close details"
              className="w-10 h-10 rounded-xl border border-slate-200 flex items-center justify-center hover:bg-slate-50 cursor-pointer"
            >
              <X className="w-4 h-4 text-slate-700" />
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-8 grid lg:grid-cols-12 gap-8">
          {/* Left Column: Gallery, Specs, Location, Availability, Reviews */}
          <div className="lg:col-span-7 space-y-8">
            {/* Gallery */}
            <div>
              <div className="aspect-[16/10] rounded-2xl overflow-hidden bg-slate-100 border border-slate-200">
                <img
                  src={photos[activePhoto]}
                  alt={listing.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              {photos.length > 1 && (
                <div className="mt-3 flex gap-2.5 overflow-x-auto">
                  {photos.map((photo, idx) => (
                    <button
                      key={`${photo}-${idx}`}
                      type="button"
                      onClick={() => setActivePhoto(idx)}
                      className={`w-20 h-14 rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer ${
                        activePhoto === idx ? 'border-[#10B981]' : 'border-transparent opacity-70'
                      }`}
                    >
                      <img src={photo} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Description & Owner Profile */}
            <div className="pb-6 border-b border-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-slate-500">Hosted by</p>
                  <p className="text-sm font-bold text-[#0F172A]">
                    {listing.ownerName || 'Verified Host'}
                  </p>
                </div>
                <div className="text-right">
                  <span className="inline-flex items-center gap-1 text-sm font-bold text-[#0F172A] tabular-nums">
                    <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                    {listing.ratingAvg.toFixed(1)}
                  </span>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {reviews.length || listing.reviewCount} reviews
                  </p>
                </div>
              </div>
              <p className="mt-4 text-sm text-slate-600 leading-relaxed">{listing.description}</p>
            </div>

            {/* Specifications */}
            <div className="grid sm:grid-cols-2 gap-4 pb-6 border-b border-slate-100">
              <div className="flex items-start gap-3">
                <Ruler className="w-4 h-4 text-[#10B981] shrink-0 mt-1" />
                <div>
                  <p className="text-xs font-semibold text-[#0F172A]">Parking Dimensions</p>
                  <p className="text-xs text-slate-600 mt-0.5">{listing.dimensions}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Car className="w-4 h-4 text-[#10B981] shrink-0 mt-1" />
                <div>
                  <p className="text-xs font-semibold text-[#0F172A]">Vehicle Compatibility</p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {listing.vehicleCompatibility.map((v) => v.toUpperCase()).join(', ')}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-4 h-4 text-[#10B981] shrink-0 mt-1" />
                <div>
                  <p className="text-xs font-semibold text-[#0F172A]">Security & Cover</p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {listing.isCovered ? 'Covered Bay' : 'Open Air'} ·{' '}
                    {listing.hasCctv ? '24/7 CCTV' : 'Residential Lighting'}
                    {listing.hasSecurityGuard ? ' · Gate Guard' : ''}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Zap className="w-4 h-4 text-[#10B981] shrink-0 mt-1" />
                <div>
                  <p className="text-xs font-semibold text-[#0F172A]">Schedule & Cancellation</p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {listing.is24x7 ? 'Open 24/7' : `${listing.openTime} – ${listing.closeTime}`} ·{' '}
                    {listing.cancellationPolicy}
                  </p>
                </div>
              </div>
            </div>

            {/* Approximate Location Privacy */}
            <div className="pb-6 border-b border-slate-100">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#10B981]" />
                  <span>Approximate Location & Gate Access</span>
                </h3>
                <span className="text-xs text-slate-500 inline-flex items-center gap-1">
                  <Lock className="w-3 h-3" /> Exact pin unlocked after booking
                </span>
              </div>
              <div className="mt-3 rounded-2xl bg-slate-50 border border-slate-200 p-4">
                <p className="text-sm font-medium text-[#0F172A]">
                  Within 250m of {listing.neighborhood}, {listing.city}
                </p>
                <p className="text-xs text-slate-500 mt-1 tabular-nums">
                  Approximate coordinates: {listing.latitude.toFixed(3)}°N, {listing.longitude.toFixed(3)}°E
                </p>
                <p className="text-xs text-slate-600 mt-3 pt-3 border-t border-slate-200">
                  Entry instructions (preview): Full gate keypad PIN and QR terminal notes are revealed on your Digital Parking Pass once confirmed.
                </p>
              </div>
            </div>

            {/* Availability Calendar / Upcoming Reserved Slots */}
            <div className="pb-6 border-b border-slate-100">
              <h3 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#10B981]" />
                <span>Weekly Availability & Active Schedule</span>
              </h3>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => {
                  const open = listing.availabilityDays.includes(day);
                  return (
                    <span
                      key={day}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                        open ? 'bg-emerald-50 text-[#059669]' : 'bg-slate-100 text-slate-400 line-through'
                      }`}
                    >
                      {day}
                    </span>
                  );
                })}
              </div>
              {busyWindows.length > 0 && (
                <div className="mt-3 space-y-1.5">
                  <p className="text-xs font-medium text-slate-500">Already reserved windows:</p>
                  {busyWindows.map((w, i) => (
                    <p key={i} className="text-xs text-slate-600 tabular-nums flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-amber-500" />
                      <span>
                        {formatDateTime(w.startTime)} → {formatDateTime(w.endTime)}
                      </span>
                    </p>
                  ))}
                </div>
              )}
            </div>

            {/* Ask Host */}
            <div className="pb-6 border-b border-slate-100">
              <h3 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-[#10B981]" />
                <span>Message Host</span>
              </h3>
              <div className="mt-2.5 flex gap-2">
                <input
                  type="text"
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  placeholder="Ask about gate width, EV plug type, or overnight access..."
                  className="flex-1 h-10 px-3.5 rounded-xl border border-slate-200 text-xs text-[#0F172A]"
                />
                <button
                  type="button"
                  onClick={() => void handleSendMessage()}
                  className="h-10 px-4 rounded-xl bg-[#0F172A] text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
                >
                  Send
                </button>
              </div>
              {messageFeedback && <p className="text-xs text-[#059669] mt-1.5">{messageFeedback}</p>}
            </div>

            {/* Reviews */}
            <div>
              <h3 className="text-sm font-bold text-[#0F172A]">Driver Reviews</h3>
              {reviews.length === 0 ? (
                <p className="text-xs text-slate-500 mt-2">No verified reviews yet.</p>
              ) : (
                <div className="mt-3 space-y-3">
                  {reviews.map((rev) => (
                    <div key={rev.id} className="rounded-xl bg-slate-50 p-3.5 border border-slate-100">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#0F172A]">{rev.authorName}</span>
                        <span className="inline-flex items-center gap-1 font-semibold tabular-nums">
                          <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                          {rev.rating}.0
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{rev.comment}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Sticky Booking Card */}
          <div className="lg:col-span-5">
            <div className="lg:sticky lg:top-6 rounded-2xl border border-slate-200 bg-slate-50/70 p-6 space-y-5">
              <div className="flex items-baseline justify-between">
                <div>
                  <span className="text-2xl font-extrabold text-[#0F172A] tabular-nums">
                    {formatInr(
                      pricingTab === 'hourly'
                        ? listing.hourlyPrice
                        : pricingTab === 'daily'
                          ? listing.dailyPrice
                          : listing.monthlyPrice,
                    )}
                  </span>
                  <span className="text-xs text-slate-500 ml-1">
                    /{pricingTab === 'hourly' ? 'hour' : pricingTab === 'daily' ? 'day' : 'month'}
                  </span>
                </div>
                <span className="text-xs font-semibold text-[#059669]">
                  {listing.instantBook ? 'Instant Confirmation' : 'Host Approval'}
                </span>
              </div>

              {/* Pricing Mode Selector */}
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-200/70 rounded-xl">
                {(['hourly', 'daily', 'monthly'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setPricingTab(tab)}
                    className={`py-2 rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer ${
                      pricingTab === tab
                        ? 'bg-white text-[#0F172A] shadow-sm'
                        : 'text-slate-600 hover:text-[#0F172A]'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              {/* Transparent Estimate */}
              <div className="space-y-2 text-xs text-slate-600 pt-2 border-t border-slate-200">
                <div className="flex justify-between">
                  <span>
                    {pricingTab === 'hourly'
                      ? `Sample 3-hour parking (${formatInr(listing.hourlyPrice)} × 3)`
                      : pricingTab === 'daily'
                        ? 'Full-day pass (24h)'
                        : 'Monthly subscription (30 days)'}
                  </span>
                  <span className="font-medium text-[#0F172A] tabular-nums">{formatInr(sampleBase)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Platform fee ({config.commissionPercent}%)</span>
                  <span className="tabular-nums">{formatInr(sampleFee)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Applicable GST ({config.taxPercent}% on fee)</span>
                  <span className="tabular-nums">{formatInr(sampleTax)}</span>
                </div>
                <div className="pt-2 border-t border-slate-200 flex justify-between text-sm font-bold text-[#0F172A]">
                  <span>Estimated Total</span>
                  <span className="tabular-nums">{formatInr(sampleBase + sampleFee + sampleTax)}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onReserve(listing, pricingTab)}
                className="w-full h-12 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white font-semibold text-sm transition-colors cursor-pointer shadow-sm"
              >
                Reserve This Spot
              </button>

              <div className="space-y-2 text-xs text-slate-500">
                <p className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" />
                  <span>Overlap-protected instant bay lock</span>
                </p>
                <p className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" />
                  <span>{listing.cancellationPolicy}</span>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
