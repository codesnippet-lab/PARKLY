import { QRCodeSVG } from 'qrcode.react';
import { MapPin, X } from 'lucide-react';
import type { BookingRecord } from '../types/parkly.ts';
import { formatDateTime, formatInr } from '../utils/format.ts';

interface DigitalPassModalProps {
  booking: BookingRecord;
  onClose: () => void;
}

export function DigitalPassModal({ booking, onClose }: DigitalPassModalProps) {
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#0F172A] text-white rounded-3xl border border-white/15 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">
              PARKLY Digital Pass
            </p>
            <p className="font-mono text-base font-bold mt-0.5">{booking.bookingCode}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close pass"
            className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center hover:bg-white/20 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="bg-white rounded-2xl p-5 flex flex-col items-center text-[#0F172A]">
            <QRCodeSVG
              value={`PARKLY:${booking.bookingCode}:${booking.vehiclePlate}`}
              size={168}
              level="M"
            />
            <p className="mt-3 font-mono text-sm font-bold">{booking.bookingCode}</p>
            <p className="text-xs text-slate-500 mt-0.5">
              Status: <span className="font-semibold capitalize">{booking.status.replace('_', ' ')}</span>
            </p>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <p className="text-slate-400">Parking Space</p>
              <p className="text-sm font-semibold mt-0.5">{booking.listingTitle}</p>
              <p className="text-slate-300 mt-0.5 flex items-start gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                <span>{booking.listingAddress}</span>
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/10">
              <div>
                <p className="text-slate-400">Arrival</p>
                <p className="font-medium tabular-nums mt-0.5">{formatDateTime(booking.startTime)}</p>
              </div>
              <div>
                <p className="text-slate-400">Departure</p>
                <p className="font-medium tabular-nums mt-0.5">{formatDateTime(booking.endTime)}</p>
              </div>
              <div>
                <p className="text-slate-400">Vehicle</p>
                <p className="font-mono font-medium mt-0.5">
                  {booking.vehiclePlate} · {booking.vehicleModel}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Paid Total</p>
                <p className="font-semibold text-emerald-400 tabular-nums mt-0.5">
                  {formatInr(booking.totalAmount)} ({booking.paymentMethod})
                </p>
              </div>
            </div>

            <div className="pt-2 border-t border-white/10">
              <p className="text-slate-400">Gate & Entry Instructions</p>
              <p className="text-slate-200 mt-1 leading-relaxed">{booking.entryInstructions}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
