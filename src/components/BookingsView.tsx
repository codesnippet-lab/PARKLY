import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  MessageSquare,
  QrCode,
  Star,
  XCircle,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type { BookingRecord, ParklyUser } from '../types/parkly.ts';
import { formatDateTime, formatInr } from '../utils/format.ts';

interface BookingsViewProps {
  user: ParklyUser | null;
  bookings: BookingRecord[];
  isLoading: boolean;
  onRefresh: () => void;
  onOpenAuth: () => void;
  onOpenPass: (booking: BookingRecord) => void;
  onFindParking: () => void;
}

export function BookingsView({
  user,
  bookings,
  isLoading,
  onRefresh,
  onOpenAuth,
  onOpenPass,
  onFindParking,
}: BookingsViewProps) {
  const [tab, setTab] = useState<'all' | 'upcoming' | 'completed' | 'cancelled'>('all');
  const [reviewTarget, setReviewTarget] = useState<BookingRecord | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [disputeTarget, setDisputeTarget] = useState<BookingRecord | null>(null);
  const [disputeReason, setDisputeReason] = useState('Access or Gate Issue');
  const [disputeDesc, setDisputeDesc] = useState('');
  const [chatTarget, setChatTarget] = useState<BookingRecord | null>(null);
  const [chatMessages, setChatMessages] = useState<
    { id: number; senderId: number; senderName: string; content: string; createdAt: string }[]
  >([]);
  const [chatInput, setChatInput] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!chatTarget) return;
    authFetch(`/api/messages?listingId=${chatTarget.listingId}`)
      .then((r) => r.json())
      .then((data: { messages?: typeof chatMessages }) => setChatMessages(data.messages ?? []))
      .catch(() => {});
  }, [chatTarget]);

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h2 className="text-2xl font-bold text-[#0F172A]">Sign in to view your bookings</h2>
        <p className="text-sm text-slate-600 mt-2">
          Access your QR digital passes, reservation history, host messages, and support tickets.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="mt-6 h-11 px-6 rounded-xl bg-[#0F172A] text-white text-sm font-semibold cursor-pointer"
        >
          Sign In / Demo Account
        </button>
      </div>
    );
  }

  const filtered = bookings.filter((b) => {
    if (tab === 'upcoming') return ['confirmed', 'pending_owner', 'checked_in'].includes(b.status);
    if (tab === 'completed') return b.status === 'completed';
    if (tab === 'cancelled') return ['cancelled', 'rejected'].includes(b.status);
    return true;
  });

  const handleCancel = async (b: BookingRecord) => {
    setFeedback(null);
    const res = await authFetch(`/api/bookings/${b.id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ action: 'cancel' }),
    });
    if (res.ok) {
      setFeedback(`Booking ${b.bookingCode} cancelled and simulated refund issued.`);
      onRefresh();
    }
  };

  const handleSubmitReview = async () => {
    if (!reviewTarget || !comment.trim()) return;
    const res = await authFetch(`/api/bookings/${reviewTarget.id}/review`, {
      method: 'POST',
      body: JSON.stringify({ rating, comment }),
    });
    if (res.ok) {
      setReviewTarget(null);
      setComment('');
      setFeedback('Thank you! Your review has been published.');
    }
  };

  const handleSubmitDispute = async () => {
    if (!disputeTarget || !disputeDesc.trim()) return;
    const res = await authFetch('/api/disputes', {
      method: 'POST',
      body: JSON.stringify({
        bookingId: disputeTarget.id,
        reason: disputeReason,
        description: disputeDesc,
      }),
    });
    if (res.ok) {
      setDisputeTarget(null);
      setDisputeDesc('');
      setFeedback('Support dispute submitted. Our admin team will review it shortly.');
    }
  };

  const handleSendChat = async () => {
    if (!chatTarget || !chatInput.trim()) return;
    const res = await authFetch('/api/messages', {
      method: 'POST',
      body: JSON.stringify({
        listingId: chatTarget.listingId,
        bookingId: chatTarget.id,
        receiverId: chatTarget.ownerId,
        content: chatInput.trim(),
      }),
    });
    if (res.ok) {
      setChatInput('');
      const r2 = await authFetch(`/api/messages?listingId=${chatTarget.listingId}`);
      const d2 = (await r2.json()) as { messages?: typeof chatMessages };
      setChatMessages(d2.messages ?? []);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 pb-24 md:pb-12 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">My Parking Bookings</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Manage reservations, open QR gate passes, or message hosts.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl">
          {(['all', 'upcoming', 'completed', 'cancelled'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                tab === t ? 'bg-white text-[#0F172A] shadow-sm' : 'text-slate-600'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-medium text-[#059669]">
          {feedback}
        </div>
      )}

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-32 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
          <p className="text-base font-bold text-[#0F172A]">No bookings in this view</p>
          <p className="text-sm text-slate-500 mt-1">
            Reserve a verified spot nearby to receive your instant Digital Pass.
          </p>
          <button
            type="button"
            onClick={onFindParking}
            className="mt-5 h-10 px-5 rounded-xl bg-[#10B981] text-white text-xs font-semibold cursor-pointer"
          >
            Find Parking
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((b) => (
            <div
              key={b.id}
              className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row gap-4 justify-between"
            >
              <div className="flex gap-4 min-w-0">
                <img
                  src={b.listingPhoto || '/src/assets/images/spot_driveway_villa_1796970808386.jpg'}
                  alt={b.listingTitle || 'Parking spot'}
                  referrerPolicy="no-referrer"
                  className="w-24 h-20 rounded-xl object-cover shrink-0 bg-slate-100"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-[#0F172A]">{b.bookingCode}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`font-semibold capitalize ${
                        b.status === 'confirmed' || b.status === 'checked_in'
                          ? 'text-[#059669]'
                          : b.status === 'cancelled' || b.status === 'rejected'
                            ? 'text-rose-600'
                            : 'text-slate-600'
                      }`}
                    >
                      {b.status.replace('_', ' ')}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-slate-500 tabular-nums">{formatInr(b.totalAmount)}</span>
                  </div>
                  <h3 className="text-base font-bold text-[#0F172A] mt-1 truncate">
                    {b.listingTitle}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5 truncate">{b.listingAddress}</p>
                  <p className="text-xs text-slate-600 mt-1.5 tabular-nums">
                    {formatDateTime(b.startTime)} → {formatDateTime(b.endTime)} ·{' '}
                    <span className="font-mono">{b.vehiclePlate}</span>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap sm:flex-col items-end justify-between gap-2 shrink-0">
                <div className="flex flex-wrap gap-2">
                  {!['cancelled', 'rejected'].includes(b.status) && (
                    <button
                      type="button"
                      onClick={() => onOpenPass(b)}
                      className="h-9 px-3.5 rounded-xl bg-[#0F172A] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <QrCode className="w-3.5 h-3.5 text-emerald-400" />
                      <span>QR Pass</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setChatTarget(b)}
                    className="h-9 px-3 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Message</span>
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {['confirmed', 'pending_owner'].includes(b.status) && (
                    <button
                      type="button"
                      onClick={() => void handleCancel(b)}
                      className="text-xs font-medium text-rose-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Cancel & Refund</span>
                    </button>
                  )}
                  {b.status === 'completed' && (
                    <button
                      type="button"
                      onClick={() => setReviewTarget(b)}
                      className="text-xs font-medium text-[#059669] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Star className="w-3.5 h-3.5" />
                      <span>Write Review</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDisputeTarget(b)}
                    className="text-xs font-medium text-slate-500 hover:text-slate-800 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Report Issue</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Review Modal */}
      {reviewTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h3 className="text-base font-bold text-[#0F172A]">
              Rate {reviewTarget.listingTitle}
            </h3>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className="p-1 cursor-pointer"
                >
                  <Star
                    className={`w-6 h-6 ${
                      star <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                    }`}
                  />
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="How was gate access, lighting, and parking width?"
              className="w-full p-3 rounded-xl border border-slate-200 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                className="h-9 px-4 rounded-xl border border-slate-200 text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleSubmitReview()}
                className="h-9 px-4 rounded-xl bg-[#10B981] text-white text-xs font-semibold cursor-pointer"
              >
                Submit Review
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dispute Modal */}
      {disputeTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h3 className="text-base font-bold text-[#0F172A]">
              Report Support Issue · {disputeTarget.bookingCode}
            </h3>
            <select
              value={disputeReason}
              onChange={(e) => setDisputeReason(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
            >
              <option value="Access or Gate Issue">Access or Gate Issue</option>
              <option value="Spot Occupied on Arrival">Spot Occupied on Arrival</option>
              <option value="Billing / Refund Question">Billing / Refund Question</option>
              <option value="EV Charger Offline">EV Charger Offline</option>
            </select>
            <textarea
              rows={3}
              value={disputeDesc}
              onChange={(e) => setDisputeDesc(e.target.value)}
              placeholder="Describe what happened..."
              className="w-full p-3 rounded-xl border border-slate-200 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDisputeTarget(null)}
                className="h-9 px-4 rounded-xl border border-slate-200 text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleSubmitDispute()}
                className="h-9 px-4 rounded-xl bg-[#0F172A] text-white text-xs font-semibold cursor-pointer"
              >
                Submit Ticket
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Driver-Owner Chat Modal */}
      {chatTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500">{chatTarget.bookingCode}</p>
                <p className="text-sm font-bold text-[#0F172A]">
                  Chat with {chatTarget.ownerName || 'Host'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setChatTarget(null)}
                className="text-xs font-semibold text-slate-500 hover:text-[#0F172A] cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="p-4 h-64 overflow-y-auto space-y-2.5 bg-slate-50">
              {chatMessages.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-10">
                  Start a conversation with the host about gate access or arrival.
                </p>
              ) : (
                chatMessages.map((m) => (
                  <div
                    key={m.id}
                    className={`max-w-[82%] rounded-xl px-3.5 py-2 text-xs ${
                      m.senderId === user.id
                        ? 'ml-auto bg-[#0F172A] text-white'
                        : 'bg-white border border-slate-200 text-[#0F172A]'
                    }`}
                  >
                    <p className="font-semibold text-[10px] opacity-70">{m.senderName}</p>
                    <p className="mt-0.5">{m.content}</p>
                  </div>
                ))
              )}
            </div>
            <div className="p-3 border-t border-slate-100 flex gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Type a message..."
                className="flex-1 h-10 px-3 rounded-xl border border-slate-200 text-xs"
              />
              <button
                type="button"
                onClick={() => void handleSendChat()}
                className="h-10 px-4 rounded-xl bg-[#10B981] text-white text-xs font-semibold cursor-pointer"
              >
                Send
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
