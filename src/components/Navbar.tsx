import { Bell, CalendarCheck, Compass, LayoutDashboard, ShieldCheck, UserCircle } from 'lucide-react';
import type { AppView, NotificationItem, ParklyUser } from '../types/parkly.ts';

interface NavbarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  user: ParklyUser | null;
  notifications: NotificationItem[];
  showNotifications: boolean;
  onToggleNotifications: () => void;
  onMarkAllRead: () => void;
  onOpenAuth: () => void;
  onSwitchMode: (mode: 'seeker' | 'owner') => void;
}

export function Navbar({
  activeView,
  onNavigate,
  user,
  notifications,
  showNotifications,
  onToggleNotifications,
  onMarkAllRead,
  onOpenAuth,
  onSwitchMode,
}: NavbarProps) {
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <>
      {/* Desktop & Mobile Top Navigation — 3-Zone Contract */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Clean single-element Brand Wordmark */}
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="text-xl font-extrabold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer"
          >
            <span className="w-7 h-7 rounded-lg bg-[#10B981] text-white inline-flex items-center justify-center text-sm font-bold">
              P
            </span>
            <span>PARKLY</span>
          </button>

          {/* Zone 2: Concise single-line navigation links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => onNavigate('find')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                activeView === 'find'
                  ? 'border-[#10B981] text-[#0F172A] font-semibold'
                  : 'border-transparent hover:text-[#0F172A]'
              }`}
            >
              Find Parking
            </button>
            <button
              type="button"
              onClick={() => {
                if (user) onSwitchMode('owner');
                onNavigate('owner');
              }}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                activeView === 'owner'
                  ? 'border-[#10B981] text-[#0F172A] font-semibold'
                  : 'border-transparent hover:text-[#0F172A]'
              }`}
            >
              List Space
            </button>
            <button
              type="button"
              onClick={() => onNavigate('bookings')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                activeView === 'bookings'
                  ? 'border-[#10B981] text-[#0F172A] font-semibold'
                  : 'border-transparent hover:text-[#0F172A]'
              }`}
            >
              Bookings
            </button>
            {user?.role === 'admin' && (
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  activeView === 'admin'
                    ? 'border-[#10B981] text-[#0F172A] font-semibold'
                    : 'border-transparent hover:text-[#0F172A]'
                }`}
              >
                Admin
              </button>
            )}
          </nav>

          {/* Zone 3: Single primary action or account access */}
          <div className="flex items-center gap-2.5 shrink-0 relative">
            {user && (
              <button
                type="button"
                onClick={onToggleNotifications}
                aria-label="Notifications"
                className="relative w-10 h-10 rounded-xl border border-slate-200 flex items-center justify-center text-slate-600 hover:text-[#0F172A] hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#10B981] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>
            )}

            {user ? (
              <button
                type="button"
                onClick={() => onNavigate('account')}
                className="h-10 px-3.5 rounded-xl bg-[#0F172A] text-white text-sm font-medium hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer"
              >
                <UserCircle className="w-4 h-4 text-emerald-400" />
                <span className="max-w-[110px] truncate">{user.fullName.split(' ')[0]}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="h-10 px-4 rounded-xl bg-[#0F172A] text-white text-sm font-medium hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign In
              </button>
            )}

            {/* Notifications Popover */}
            {showNotifications && user && (
              <div className="absolute right-0 top-12 w-80 sm:w-96 bg-white rounded-2xl border border-slate-200 shadow-xl p-4 z-50">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <span className="text-sm font-semibold text-[#0F172A]">Notifications</span>
                  <button
                    type="button"
                    onClick={onMarkAllRead}
                    className="text-xs font-medium text-[#059669] hover:underline cursor-pointer"
                  >
                    Mark all read
                  </button>
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                  {notifications.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-500">No notifications yet.</p>
                  ) : (
                    notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          onToggleNotifications();
                          if (n.linkView === 'owner' || n.linkView === 'bookings' || n.linkView === 'account') {
                            onNavigate(n.linkView);
                          }
                        }}
                        className={`w-full text-left py-3 px-2 rounded-lg transition-colors hover:bg-slate-50 cursor-pointer ${
                          !n.isRead ? 'bg-emerald-50/40' : ''
                        }`}
                      >
                        <p className="text-xs font-semibold text-[#0F172A]">{n.title}</p>
                        <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">{n.body}</p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Bottom Tab Bar (Thumb Zone Ergonomics, <= 64px height) */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 h-16 px-2"
      >
        <div className="grid grid-cols-4 h-full items-center">
          <button
            type="button"
            onClick={() => onNavigate('find')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              activeView === 'find' ? 'text-[#059669]' : 'text-slate-500'
            }`}
          >
            <Compass className="w-5 h-5" />
            <span className="text-[11px] font-medium">Find</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('bookings')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              activeView === 'bookings' ? 'text-[#059669]' : 'text-slate-500'
            }`}
          >
            <CalendarCheck className="w-5 h-5" />
            <span className="text-[11px] font-medium">Passes</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (user) onSwitchMode('owner');
              onNavigate('owner');
            }}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              activeView === 'owner' ? 'text-[#059669]' : 'text-slate-500'
            }`}
          >
            <LayoutDashboard className="w-5 h-5" />
            <span className="text-[11px] font-medium">Host</span>
          </button>
          <button
            type="button"
            onClick={() => (user ? onNavigate(user.role === 'admin' && activeView !== 'account' ? 'admin' : 'account') : onOpenAuth())}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              activeView === 'account' || activeView === 'admin' ? 'text-[#059669]' : 'text-slate-500'
            }`}
          >
            {user?.role === 'admin' ? <ShieldCheck className="w-5 h-5" /> : <UserCircle className="w-5 h-5" />}
            <span className="text-[11px] font-medium">{user ? 'Account' : 'Sign In'}</span>
          </button>
        </div>
      </nav>
    </>
  );
}
