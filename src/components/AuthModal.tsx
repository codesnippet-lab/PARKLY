import { useState } from 'react';
import { X } from 'lucide-react';
import { setMemorySessionToken, signInWithGoogle } from '../lib/firebase.ts';
import type { ParklyUser } from '../types/parkly.ts';

interface AuthModalProps {
  onClose: () => void;
  onAuthenticated: (user: ParklyUser) => void;
}

export function AuthModal({ onClose, onAuthenticated }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<'seeker' | 'owner'>('seeker');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      const cred = await signInWithGoogle();
      setMemorySessionToken(null);
      const token = await cred.user.getIdToken();
      const res = await fetch('/api/auth/sync', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = (await res.json()) as { user?: ParklyUser; error?: string };
      if (!res.ok || !json.user) throw new Error(json.error || 'Google sign-in sync failed');
      onAuthenticated(json.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In was cancelled.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (demoRole: 'seeker' | 'owner' | 'admin') => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/demo-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: demoRole }),
      });
      const json = (await res.json()) as { token?: string; user?: ParklyUser; error?: string };
      if (!res.ok || !json.token || !json.user) {
        throw new Error(json.error || 'Demo login failed.');
      }
      setMemorySessionToken(json.token);
      onAuthenticated(json.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);

    try {
      if (mode === 'reset') {
        const res = await fetch('/api/auth/reset-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, newPassword: password }),
        });
        const json = (await res.json()) as { message?: string; error?: string };
        if (!res.ok) throw new Error(json.error || 'Reset failed.');
        setNotice(json.message || 'Password updated.');
        setMode('login');
        return;
      }

      const endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const payload =
        mode === 'register'
          ? { email, password, fullName, phone, role }
          : { email, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { token?: string; user?: ParklyUser; error?: string };
      if (!res.ok || !json.token || !json.user) {
        throw new Error(json.error || 'Authentication failed.');
      }
      setMemorySessionToken(json.token);
      onAuthenticated(json.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden my-6">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-[#059669]">PARKLY Account</p>
            <h2 className="text-lg font-bold text-[#0F172A]">
              {mode === 'login' && 'Sign In to PARKLY'}
              {mode === 'register' && 'Create Your Account'}
              {mode === 'reset' && 'Reset Password'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in"
            className="w-9 h-9 rounded-xl border border-slate-200 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}
          {notice && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-medium text-[#059669]">
              {notice}
            </div>
          )}

          {/* Google Sign-In */}
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleGoogleSignIn()}
            className="w-full h-11 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-[#0F172A] flex items-center justify-center gap-2.5 cursor-pointer"
          >
            <span>Continue with Google</span>
          </button>

          {/* Instant Demo Accounts */}
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5">
            <p className="text-[11px] font-semibold text-slate-500 mb-2">
              Quick Demo Role Accounts (Test All Flows)
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleDemoLogin('seeker')}
                className="h-9 rounded-lg bg-white border border-slate-200 hover:border-[#10B981] text-xs font-semibold text-[#0F172A] cursor-pointer"
              >
                Driver
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleDemoLogin('owner')}
                className="h-9 rounded-lg bg-white border border-slate-200 hover:border-[#10B981] text-xs font-semibold text-[#0F172A] cursor-pointer"
              >
                Owner
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleDemoLogin('admin')}
                className="h-9 rounded-lg bg-white border border-slate-200 hover:border-[#10B981] text-xs font-semibold text-[#0F172A] cursor-pointer"
              >
                Admin
              </button>
            </div>
          </div>

          <div className="relative flex items-center">
            <div className="flex-grow border-t border-slate-200" />
            <span className="px-3 text-[11px] text-slate-400">or with email</span>
            <div className="flex-grow border-t border-slate-200" />
          </div>

          <form onSubmit={(e) => void handleEmailSubmit(e)} className="space-y-3">
            {mode === 'register' && (
              <>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Full Name"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
                />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Phone Number (+91 ...)"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
                />
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRole('seeker')}
                    className={`h-9 rounded-lg text-xs font-semibold border cursor-pointer ${
                      role === 'seeker'
                        ? 'bg-[#0F172A] text-white border-[#0F172A]'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    Parking Seeker
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('owner')}
                    className={`h-9 rounded-lg text-xs font-semibold border cursor-pointer ${
                      role === 'owner'
                        ? 'bg-[#0F172A] text-white border-[#0F172A]'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    Space Owner
                  </button>
                </div>
              </>
            )}

            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
            />

            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'reset' ? 'New password (min 6 chars)' : 'Password'}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
            />

            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-sm font-semibold cursor-pointer"
            >
              {loading
                ? 'Please wait...'
                : mode === 'login'
                  ? 'Sign In'
                  : mode === 'register'
                    ? 'Create Account'
                    : 'Update Password'}
            </button>
          </form>

          <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
            {mode === 'login' ? (
              <>
                <button
                  type="button"
                  onClick={() => setMode('register')}
                  className="font-semibold text-[#059669] hover:underline cursor-pointer"
                >
                  Create account
                </button>
                <button
                  type="button"
                  onClick={() => setMode('reset')}
                  className="hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setMode('login')}
                className="font-semibold text-[#059669] hover:underline cursor-pointer"
              >
                Back to Sign In
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
