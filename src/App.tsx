import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, authFetch, getMemorySessionToken } from './lib/firebase.ts';
import type {
  AppView,
  BookingRecord,
  NotificationItem,
  ParkingListing,
  ParklyUser,
  PlatformConfig,
  SearchFilters,
  Vehicle,
} from './types/parkly.ts';
import { MapsProviderWrapper } from './components/ParkingMap.tsx';
import { Navbar } from './components/Navbar.tsx';
import { LandingView } from './components/LandingView.tsx';
import { FindParkingView } from './components/FindParkingView.tsx';
import { SpotDetailModal } from './components/SpotDetailModal.tsx';
import { BookingCheckoutModal } from './components/BookingCheckoutModal.tsx';
import { DigitalPassModal } from './components/DigitalPassModal.tsx';
import { BookingsView } from './components/BookingsView.tsx';
import { OwnerDashboardView } from './components/OwnerDashboardView.tsx';
import { AdminDashboardView } from './components/AdminDashboardView.tsx';
import { AccountView } from './components/AccountView.tsx';
import { AuthModal } from './components/AuthModal.tsx';

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('landing');
  const [user, setUser] = useState<ParklyUser | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);

  const [listings, setListings] = useState<ParkingListing[]>([]);
  const [listingsLoading, setListingsLoading] = useState(true);
  const [config, setConfig] = useState<PlatformConfig>({
    commissionPercent: 15,
    taxPercent: 18,
    referralBonusInr: 100,
  });

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<number[]>([]);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);

  const [selectedSpot, setSelectedSpot] = useState<ParkingListing | null>(null);
  const [checkoutSpot, setCheckoutSpot] = useState<{
    listing: ParkingListing;
    mode: 'hourly' | 'daily' | 'monthly';
  } | null>(null);
  const [passBooking, setPassBooking] = useState<BookingRecord | null>(null);

  const [quotaExceeded, setQuotaExceeded] = useState(false);

  const [filters, setFilters] = useState<SearchFilters>({
    query: '',
    city: 'All',
    date: new Date().toISOString().slice(0, 10),
    arrivalTime: '10:00',
    durationHours: 3,
    vehicleType: 'all',
    maxPrice: 250,
    maxDistanceKm: 50,
    coveredOnly: false,
    evOnly: false,
    securityOnly: false,
    is24x7Only: false,
    instantBookOnly: false,
  });

  // Listen for Google Maps Platform quota events
  useEffect(() => {
    const handler = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  const loadPublicMarketplace = useCallback(async () => {
    setListingsLoading(true);
    try {
      const [listRes, cfgRes] = await Promise.all([
        fetch('/api/listings'),
        fetch('/api/platform-config'),
      ]);
      if (listRes.ok) {
        const listJson = (await listRes.json()) as { listings?: ParkingListing[] };
        setListings(listJson.listings ?? []);
      }
      if (cfgRes.ok) {
        const cfgJson = (await cfgRes.json()) as PlatformConfig;
        setConfig(cfgJson);
      }
    } catch (err) {
      console.error('Failed to load marketplace data:', err);
    } finally {
      setListingsLoading(false);
    }
  }, []);

  const loadUserWorkspace = useCallback(async () => {
    try {
      setBookingsLoading(true);
      const [meRes, favRes, bkRes, notifRes] = await Promise.all([
        authFetch('/api/me'),
        authFetch('/api/favorites'),
        authFetch('/api/bookings'),
        authFetch('/api/notifications'),
      ]);

      if (meRes.ok) {
        const meJson = (await meRes.json()) as { user: ParklyUser; vehicles: Vehicle[] };
        setUser(meJson.user);
        setVehicles(meJson.vehicles ?? []);
      }
      if (favRes.ok) {
        const favJson = (await favRes.json()) as { favoriteIds?: number[] };
        setFavoriteIds(favJson.favoriteIds ?? []);
      }
      if (bkRes.ok) {
        const bkJson = (await bkRes.json()) as { bookings?: BookingRecord[] };
        setBookings(bkJson.bookings ?? []);
      }
      if (notifRes.ok) {
        const notifJson = (await notifRes.json()) as { notifications?: NotificationItem[] };
        setNotifications(notifJson.notifications ?? []);
      }
    } catch {
      // Not authenticated yet
    } finally {
      setBookingsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPublicMarketplace();
  }, [loadPublicMarketplace]);

  // Keep Firebase Google session synced automatically
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser && !getMemorySessionToken()) {
        void loadUserWorkspace();
      }
    });
    return () => unsub();
  }, [loadUserWorkspace]);

  const handleToggleFavorite = async (listingId: number) => {
    if (!user) {
      setShowAuthModal(true);
      return;
    }
    const res = await authFetch('/api/favorites/toggle', {
      method: 'POST',
      body: JSON.stringify({ listingId }),
    });
    if (res.ok) {
      const json = (await res.json()) as { saved: boolean };
      setFavoriteIds((prev) =>
        json.saved ? [...new Set([...prev, listingId])] : prev.filter((id) => id !== listingId),
      );
    }
  };

  const handleSwitchMode = async (mode: 'seeker' | 'owner') => {
    if (!user) return;
    const res = await authFetch('/api/me', {
      method: 'PATCH',
      body: JSON.stringify({ activeMode: mode }),
    });
    if (res.ok) {
      const json = (await res.json()) as { user: ParklyUser };
      setUser(json.user);
    }
  };

  const handleMarkAllRead = async () => {
    if (!user) return;
    await authFetch('/api/notifications/read-all', { method: 'POST' });
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const savedListings = listings.filter((l) => favoriteIds.includes(l.id));

  return (
    <MapsProviderWrapper>
      <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
        {quotaExceeded && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
          </div>
        )}

        <Navbar
          activeView={activeView}
          onNavigate={setActiveView}
          user={user}
          notifications={notifications}
          showNotifications={showNotifications}
          onToggleNotifications={() => setShowNotifications((s) => !s)}
          onMarkAllRead={() => void handleMarkAllRead()}
          onOpenAuth={() => setShowAuthModal(true)}
          onSwitchMode={(mode) => void handleSwitchMode(mode)}
        />

        <main>
          {activeView === 'landing' && (
            <LandingView
              listings={listings}
              config={config}
              onFindParking={(city) => {
                if (city) {
                  setFilters((f) => ({ ...f, city, query: '' }));
                }
                setActiveView('find');
              }}
              onStartHosting={() => {
                if (!user) {
                  setShowAuthModal(true);
                } else {
                  setActiveView('owner');
                }
              }}
              onSelectSpot={(spot) => setSelectedSpot(spot)}
            />
          )}

          {activeView === 'find' && (
            <FindParkingView
              listings={listings}
              isLoading={listingsLoading}
              filters={filters}
              onFiltersChange={setFilters}
              favoriteIds={favoriteIds}
              onToggleFavorite={(id) => void handleToggleFavorite(id)}
              onSelectSpot={(spot) => setSelectedSpot(spot)}
              quotaExceeded={quotaExceeded}
            />
          )}

          {activeView === 'bookings' && (
            <BookingsView
              user={user}
              bookings={bookings}
              isLoading={bookingsLoading}
              onRefresh={() => void loadUserWorkspace()}
              onOpenAuth={() => setShowAuthModal(true)}
              onOpenPass={(b) => setPassBooking(b)}
              onFindParking={() => setActiveView('find')}
            />
          )}

          {activeView === 'owner' && (
            <OwnerDashboardView
              user={user}
              config={config}
              onOpenAuth={() => setShowAuthModal(true)}
              onListingsMutated={() => void loadPublicMarketplace()}
            />
          )}

          {activeView === 'admin' && (
            <AdminDashboardView
              user={user}
              onConfigUpdated={setConfig}
              onListingsMutated={() => void loadPublicMarketplace()}
            />
          )}

          {activeView === 'account' && (
            <AccountView
              user={user}
              vehicles={vehicles}
              savedListings={savedListings}
              onUserUpdated={setUser}
              onRefreshVehicles={() => void loadUserWorkspace()}
              onLoggedOut={() => {
                setUser(null);
                setBookings([]);
                setVehicles([]);
                setFavoriteIds([]);
                setNotifications([]);
                setActiveView('landing');
              }}
              onOpenAuth={() => setShowAuthModal(true)}
              onNavigate={setActiveView}
              onSelectSpot={(spot) => setSelectedSpot(spot)}
            />
          )}
        </main>

        {selectedSpot && (
          <SpotDetailModal
            listing={selectedSpot}
            config={config}
            user={user}
            isFavorite={favoriteIds.includes(selectedSpot.id)}
            onToggleFavorite={(id) => void handleToggleFavorite(id)}
            onClose={() => setSelectedSpot(null)}
            onReserve={(listing, mode) => {
              setSelectedSpot(null);
              setCheckoutSpot({ listing, mode });
            }}
            onRequireAuth={() => setShowAuthModal(true)}
          />
        )}

        {checkoutSpot && (
          <BookingCheckoutModal
            listing={checkoutSpot.listing}
            initialMode={checkoutSpot.mode}
            config={config}
            user={user}
            vehicles={vehicles}
            onClose={() => {
              setCheckoutSpot(null);
              if (user) {
                void loadUserWorkspace();
                setActiveView('bookings');
              }
            }}
            onRequireAuth={() => setShowAuthModal(true)}
            onBookingCompleted={() => {
              void loadUserWorkspace();
            }}
          />
        )}

        {passBooking && (
          <DigitalPassModal booking={passBooking} onClose={() => setPassBooking(null)} />
        )}

        {showAuthModal && (
          <AuthModal
            onClose={() => setShowAuthModal(false)}
            onAuthenticated={(authedUser) => {
              setUser(authedUser);
              void loadUserWorkspace();
            }}
          />
        )}
      </div>
    </MapsProviderWrapper>
  );
}
