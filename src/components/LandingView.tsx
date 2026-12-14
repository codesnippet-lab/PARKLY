import { useState } from 'react';
import {
  ArrowRight,
  Car,
  CheckCircle2,
  ChevronDown,
  Clock,
  MapPin,
  ShieldCheck,
  Sparkles,
  Star,
  Zap,
} from 'lucide-react';
import type { ParkingListing, PlatformConfig } from '../types/parkly.ts';
import { formatInr } from '../utils/format.ts';

interface LandingViewProps {
  listings: ParkingListing[];
  config: PlatformConfig;
  onFindParking: (city?: string) => void;
  onStartHosting: () => void;
  onSelectSpot: (listing: ParkingListing) => void;
}

const DEMO_TESTIMONIALS = [
  {
    name: 'Ananya Deshmukh',
    role: 'Product Manager · Bengaluru (Demo Review)',
    before: 'Used to circle Indiranagar 100ft Road for 25 minutes before client lunches.',
    outcome: 'Reserves a shaded villa driveway 200m away in 18 seconds via PARKLY.',
  },
  {
    name: 'Vikramaditya Joshi',
    role: 'Villa Owner · Bandra West, Mumbai (Demo Review)',
    before: 'Empty two-car driveway sat idle from 9 AM to 7 PM every weekday.',
    outcome: 'Earns ₹11,400/month passively hosting verified office commuters.',
  },
  {
    name: 'Rhea Malhotra',
    role: 'EV Driver · Gurugram (Demo Review)',
    before: 'Public chargers near CyberHub were consistently blocked or out of order.',
    outcome: 'Books a private 7.4kW EV bay ahead of time and charges during meetings.',
  },
];

const FAQS = [
  {
    q: 'How does PARKLY verify parking spaces and keep vehicles safe?',
    a: 'Every listed driveway, basement bay, and commercial slot is reviewed before publishing. Drivers receive approximate neighborhood bounds upfront, and exact gate instructions plus a QR pass only after payment verification.',
  },
  {
    q: 'How much commission does PARKLY charge property owners?',
    a: 'PARKLY charges a transparent platform commission (currently configurable in real time by the marketplace admin) on completed bookings. Owners keep the full remainder with zero listing fees.',
  },
  {
    q: 'Can I cancel a booking or report an issue on arrival?',
    a: 'Yes. Drivers can cancel directly from My Bookings according to the spot’s cancellation window for an automated refund, or raise a support dispute tied to the booking ID.',
  },
  {
    q: 'Can one account both book parking and list a private space?',
    a: 'Yes. Switch seamlessly between Parking Seeker and Parking Space Owner modes from your Account dashboard at any time.',
  },
];

export function LandingView({
  listings,
  config,
  onFindParking,
  onStartHosting,
  onSelectSpot,
}: LandingViewProps) {
  const [estCityRate, setEstCityRate] = useState<number>(80);
  const [estSpaces, setEstSpaces] = useState<number>(1);
  const [estHoursPerDay, setEstHoursPerDay] = useState<number>(6);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const grossMonthly = estCityRate * estSpaces * estHoursPerDay * 24;
  const ownerMonthlyNet = Math.round(grossMonthly * (1 - config.commissionPercent / 100));
  const featuredSpots = listings.slice(0, 3);

  return (
    <div className="pb-20 md:pb-12">
      {/* Hero Section */}
      <section className="bg-white border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-20 grid lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-semibold tracking-wider uppercase text-[#059669] mb-4">
              Find a Spot · Park with Ease
            </p>
            <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-extrabold tracking-tight text-[#0F172A] leading-[1.08] [text-wrap:balance]">
              Parking Shouldn’t Be a Problem.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
              Discover affordable private parking spaces near your destination. Book in seconds,
              park without stress.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => onFindParking()}
                className="h-12 px-6 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white font-semibold text-sm transition-colors inline-flex items-center gap-2 shadow-sm cursor-pointer"
              >
                <span>Find Parking</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onStartHosting}
                className="h-12 px-6 rounded-xl bg-white border border-slate-300 hover:border-[#0F172A] text-[#0F172A] font-semibold text-sm transition-colors cursor-pointer"
              >
                Earn With Your Space
              </button>
            </div>

            <div className="mt-8 pt-6 border-t border-slate-100 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-500">
              <span>Bengaluru · Mumbai · Delhi NCR</span>
              <span aria-hidden="true">·</span>
              <span>Instant QR Gate Pass</span>
              <span aria-hidden="true">·</span>
              <span>{100 - config.commissionPercent}% Owner Payout</span>
            </div>
          </div>

          <div className="lg:col-span-6 relative">
            <div className="relative h-full min-h-[320px] lg:min-h-[440px] rounded-3xl overflow-hidden border border-slate-200 bg-slate-100">
              <img
                src="/src/assets/images/hero_city_parking_1796970805988.jpg"
                alt="3D illustration of a modern city with private residential parking bays and location markers"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A]/75 via-[#0F172A]/15 to-transparent" />

              {/* Floating Booking Card inside Hero Visual */}
              <div className="absolute bottom-4 left-4 right-4 sm:left-6 sm:right-6 grid sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => onFindParking('Bengaluru')}
                  className="text-left bg-white/95 backdrop-blur-md rounded-2xl p-3.5 border border-white/60 shadow-lg hover:scale-[1.01] transition-transform cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#059669]">Instant Spot · Indiranagar</span>
                    <span className="text-sm font-bold text-[#0F172A] tabular-nums">₹65/hr</span>
                  </div>
                  <p className="text-sm font-semibold text-[#0F172A] mt-1 truncate">
                    100 Feet Road Shaded Villa Bay
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">Covered · Keypad · 180m walk</p>
                </button>

                <button
                  type="button"
                  onClick={() => onFindParking('Mumbai')}
                  className="hidden sm:block text-left bg-[#0F172A]/92 backdrop-blur-md rounded-2xl p-3.5 border border-white/15 shadow-lg hover:scale-[1.01] transition-transform cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-emerald-400">EV Ready · BKC Mumbai</span>
                    <span className="text-sm font-bold text-white tabular-nums">₹120/hr</span>
                  </div>
                  <p className="text-sm font-semibold text-white mt-1 truncate">
                    BKC Tower B Underground Smart Bay
                  </p>
                  <p className="text-xs text-slate-300 mt-0.5">QR Boom Barrier · 24/7 Guard</p>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Quick City Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 -mt-6 relative z-10">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 grid grid-cols-2 lg:grid-cols-4 gap-4 shadow-sm">
          <div>
            <p className="text-xs text-slate-500">Active Marketplace Hubs</p>
            <p className="text-xl font-bold text-[#0F172A] tabular-nums mt-0.5">3 Major Cities</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Avg. Booking Speed</p>
            <p className="text-xl font-bold text-[#0F172A] tabular-nums mt-0.5">Under 20 sec</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Transparent Fee</p>
            <p className="text-xl font-bold text-[#0F172A] tabular-nums mt-0.5">
              {config.commissionPercent}% Commission
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Verification</p>
            <p className="text-xl font-bold text-[#059669] tabular-nums mt-0.5">QR Digital Pass</p>
          </div>
        </div>
      </section>

      {/* How PARKLY Works */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <div className="max-w-2xl">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A]">
            How PARKLY Works
          </h2>
          <p className="mt-2 text-slate-600 text-sm sm:text-base">
            Designed to make reserving a private bay as predictable as hailing a cab.
          </p>
        </div>

        <div className="mt-10 grid md:grid-cols-3 gap-8">
          <div className="bg-white rounded-2xl border border-slate-200 p-6">
            <span className="text-xs font-mono font-semibold text-[#059669]">01</span>
            <h3 className="text-lg font-bold text-[#0F172A] mt-3">Search Near Destination</h3>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              Enter your target neighborhood, arrival time, and vehicle type. Filter instantly by
              covered shade, EV charging, or 24/7 gated access.
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-6">
            <span className="text-xs font-mono font-semibold text-[#059669]">02</span>
            <h3 className="text-lg font-bold text-[#0F172A] mt-3">Reserve with Transparent Pricing</h3>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              See exact hourly, daily, or monthly fees before checkout. Overlap protection ensures
              your reserved bay is never double-booked.
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-6">
            <span className="text-xs font-mono font-semibold text-[#059669]">03</span>
            <h3 className="text-lg font-bold text-[#0F172A] mt-3">Drive In with Digital Pass</h3>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              Unlock exact gate coordinates, entry PINs, and a scannable QR parking pass verified by
              the host upon arrival.
            </p>
          </div>
        </div>
      </section>

      {/* Featured Parking Locations */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-16">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A]">
              Featured Parking Spaces
            </h2>
            <p className="text-sm sm:text-base text-slate-600 mt-1">
              Real listings from verified driveways, residential societies, and business towers.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onFindParking()}
            className="text-sm font-semibold text-[#059669] hover:text-[#047857] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>Explore all locations</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {featuredSpots.map((spot) => (
            <button
              key={spot.id}
              type="button"
              onClick={() => onSelectSpot(spot)}
              className="group text-left bg-white rounded-2xl border border-slate-200 overflow-hidden hover:border-slate-300 transition-colors cursor-pointer"
            >
              <div className="aspect-[4/3] bg-slate-100 relative overflow-hidden">
                <img
                  src={spot.photos[0] || '/src/assets/images/spot_driveway_villa_1796970808386.jpg'}
                  alt={spot.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
              </div>
              <div className="p-5">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>
                    {spot.neighborhood} · {spot.city}
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#0F172A] tabular-nums">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    {spot.ratingAvg.toFixed(1)}
                  </span>
                </div>
                <h3 className="text-base font-bold text-[#0F172A] mt-1.5 line-clamp-1">
                  {spot.title}
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  {spot.isCovered ? 'Covered' : 'Open Air'} ·{' '}
                  {spot.hasEvCharging ? 'EV Charging' : 'Standard Bay'} ·{' '}
                  {spot.instantBook ? 'Instant Book' : 'Host Approval'}
                </p>
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-baseline justify-between">
                  <span className="text-base font-bold text-[#0F172A] tabular-nums">
                    {formatInr(spot.hourlyPrice)}
                    <span className="text-xs font-normal text-slate-500">/hr</span>
                  </span>
                  <span className="text-xs font-medium text-slate-500 tabular-nums">
                    {formatInr(spot.dailyPrice)}/day
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Dual Benefits + Interactive Owner Earnings Estimator */}
      <section className="bg-white border-y border-slate-200/80 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid lg:grid-cols-12 gap-10 items-start">
          {/* Drivers vs Homeowners */}
          <div className="lg:col-span-6 space-y-8">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A]">
                Built for Drivers & Space Owners
              </h2>
              <p className="text-sm sm:text-base text-slate-600 mt-2">
                Two sides of the same urban bottleneck—solved in one marketplace.
              </p>
            </div>

            <div className="space-y-4">
              <h3 className="text-sm font-bold text-[#0F172A] uppercase tracking-wider">
                For Drivers
              </h3>
              <ul className="space-y-3 text-sm text-slate-600">
                <li className="flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                  <span>Eliminate circling crowded commercial streets with guaranteed reservations.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                  <span>Verified gated residential bays with CCTV, lighting, and host entry PINs.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Zap className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                  <span>Dedicated EV charging filters and flexible hourly, daily, or monthly plans.</span>
                </li>
              </ul>
            </div>

            <div className="space-y-4 pt-4 border-t border-slate-100">
              <h3 className="text-sm font-bold text-[#0F172A] uppercase tracking-wider">
                For Homeowners & Properties
              </h3>
              <ul className="space-y-3 text-sm text-slate-600">
                <li className="flex items-start gap-2.5">
                  <Car className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                  <span>Monetize empty driveways, apartment slots, or weekend office bays effortlessly.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                  <span>Set custom hourly/daily/monthly pricing and pause availability anytime.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                  <span>QR arrival verification and automated payout tracking after platform fee.</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Interactive Earnings Calculator */}
          <div className="lg:col-span-6 bg-[#0F172A] text-white rounded-3xl p-6 sm:p-8">
            <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold uppercase tracking-wider">
              <Sparkles className="w-4 h-4" />
              <span>Owner Earnings Estimator</span>
            </div>
            <h3 className="text-2xl font-bold mt-2">
              Your Empty Parking Space Could Be Earning.
            </h3>
            <p className="text-sm text-slate-300 mt-1">
              Estimate monthly take-home income after PARKLY’s {config.commissionPercent}% commission.
            </p>

            <div className="mt-6 space-y-5">
              <div>
                <div className="flex justify-between text-xs text-slate-300 mb-2">
                  <span>Neighborhood Tier</span>
                  <span className="font-semibold text-white tabular-nums">
                    {formatInr(estCityRate)}/hr
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: 'Residential', rate: 55 },
                    { label: 'Metro Hub', rate: 80 },
                    { label: 'CBD / BKC', rate: 120 },
                  ].map((tier) => (
                    <button
                      key={tier.label}
                      type="button"
                      onClick={() => setEstCityRate(tier.rate)}
                      className={`py-2 px-3 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                        estCityRate === tier.rate
                          ? 'bg-[#10B981] text-white'
                          : 'bg-white/10 text-slate-300 hover:bg-white/15'
                      }`}
                    >
                      {tier.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs text-slate-300 mb-2">
                  <span>Number of Parking Bays</span>
                  <span className="font-semibold text-white tabular-nums">{estSpaces} bay(s)</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={6}
                  value={estSpaces}
                  onChange={(e) => setEstSpaces(Number(e.target.value))}
                  className="w-full accent-[#10B981]"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs text-slate-300 mb-2">
                  <span>Booked Hours / Day (24 days/mo)</span>
                  <span className="font-semibold text-white tabular-nums">{estHoursPerDay} hrs/day</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={14}
                  value={estHoursPerDay}
                  onChange={(e) => setEstHoursPerDay(Number(e.target.value))}
                  className="w-full accent-[#10B981]"
                />
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-white/15 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs text-slate-400">Estimated Monthly Owner Payout</p>
                <p className="text-3xl sm:text-4xl font-extrabold text-emerald-400 tabular-nums mt-1">
                  {formatInr(ownerMonthlyNet)}
                  <span className="text-sm font-normal text-slate-300">/month</span>
                </p>
              </div>
              <button
                type="button"
                onClick={onStartHosting}
                className="h-11 px-5 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                List Your Space
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Testimonials (Clearly Labeled Demo Content) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-8">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A]">
            Early Community Stories
          </h2>
          <span className="text-xs text-slate-500">Sample demo testimonials</span>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {DEMO_TESTIMONIALS.map((item) => (
            <div key={item.name} className="bg-white rounded-2xl border border-slate-200 p-6">
              <p className="text-xs text-slate-500">{item.role}</p>
              <p className="text-sm font-bold text-[#0F172A] mt-1">{item.name}</p>
              <p className="text-xs text-slate-500 mt-4">Before: {item.before}</p>
              <p className="text-sm text-[#0F172A] font-medium mt-2 leading-relaxed">
                “{item.outcome}”
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ Section */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 pb-16">
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] mb-6">
          Frequently Asked Questions
        </h2>
        <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-200">
          {FAQS.map((faq, idx) => (
            <div key={faq.q} className="p-5">
              <button
                type="button"
                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
              >
                <span className="text-sm sm:text-base font-semibold text-[#0F172A]">{faq.q}</span>
                <ChevronDown
                  className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                    openFaq === idx ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {openFaq === idx && (
                <p className="mt-3 text-sm text-slate-600 leading-relaxed">{faq.a}</p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <p className="text-base font-extrabold text-[#0F172A]">PARKLY</p>
            <p className="text-xs text-slate-500 mt-1">
              Find a Spot. Park with Ease. · Smart peer-to-peer urban parking marketplace.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-slate-600">
            <button type="button" onClick={() => onFindParking()} className="hover:text-[#0F172A] cursor-pointer">
              Find Parking
            </button>
            <button type="button" onClick={onStartHosting} className="hover:text-[#0F172A] cursor-pointer">
              Host a Space
            </button>
            <a href="mailto:support@parkly.demo" className="hover:text-[#0F172A]">
              support@parkly.demo
            </a>
            <span className="text-slate-400">
              Google Maps integration subject to Google Maps Terms of Service
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
