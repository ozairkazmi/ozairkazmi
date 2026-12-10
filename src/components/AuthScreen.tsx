import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import { ArrowRight, CheckCircle2, Eye, EyeOff, Lock, Mail, RefreshCw, ShieldCheck, User } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { normalizeUsername } from '../lib/orbitService';
import { OrbitLogo } from './OrbitLogo';

type AuthMode = 'login' | 'register' | 'forgot';

interface AuthScreenProps {
  pendingVerificationUser: FirebaseUser | null;
  onVerificationComplete: () => Promise<void>;
  onPrefillFromSignup: (draft: { fullName: string; username: string }) => void;
}

function getPasswordStrength(pw: string): { score: number; label: string } {
  if (!pw) return { score: 0, label: '' };
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/[0-9]/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;
  const labels = ['Weak', 'Fair', 'Good', 'Strong'];
  return { score, label: labels[Math.max(0, score - 1)] || 'Weak' };
}

function friendlyAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication -> Sign-in method). You can enable it there or continue immediately with Google Sign-In below.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password must be at least 8 characters with uppercase, lowercase, and a number.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in popup was closed before completing.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    default:
      return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
  }
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  pendingVerificationUser,
  onVerificationComplete,
  onPrefillFromSignup,
}) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const strength = getPasswordStrength(password);

  const handleGoogleAuth = async () => {
    setError('');
    setNotice('');
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');

    const cleanEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (mode === 'forgot') {
      setLoading(true);
      try {
        await sendPasswordResetEmail(auth, cleanEmail);
        setNotice('Password reset instructions have been sent to your email address.');
      } catch (err) {
        setError(friendlyAuthError(err));
      } finally {
        setLoading(false);
      }
      return;
    }

    if (mode === 'register') {
      const cleanName = fullName.trim();
      const cleanUsername = normalizeUsername(username);
      if (cleanName.length < 2) {
        setError('Please enter your full name.');
        return;
      }
      if (cleanUsername.length < 3) {
        setError('Username must be at least 3 characters (letters, numbers, underscores, or periods).');
        return;
      }
      if (password.length < 8 || strength.score < 2) {
        setError('Use at least 8 characters with uppercase, lowercase, and a number.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }

      setLoading(true);
      try {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        await updateProfile(cred.user, { displayName: cleanName });
        onPrefillFromSignup({ fullName: cleanName, username: cleanUsername });
        await sendEmailVerification(cred.user);
        setNotice('Verification link sent to your email. Please verify to finish setting up your Orbit.');
      } catch (err) {
        setError(friendlyAuthError(err));
      } finally {
        setLoading(false);
      }
      return;
    }

    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, cleanEmail, password);
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleCheckVerification = async () => {
    if (!pendingVerificationUser) return;
    setLoading(true);
    setError('');
    try {
      await reload(pendingVerificationUser);
      await pendingVerificationUser.getIdToken(true);
      if (!pendingVerificationUser.emailVerified) {
        setError('Your email is not verified yet. Please open the verification link sent to your inbox.');
      } else {
        await onVerificationComplete();
      }
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!pendingVerificationUser) return;
    setLoading(true);
    setError('');
    try {
      await sendEmailVerification(pendingVerificationUser);
      setNotice('Verification email resent. Check your inbox or spam folder.');
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  if (pendingVerificationUser) {
    return (
      <div className="min-h-screen bg-[#F8F7FB] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-[#EAE7EF] rounded-2xl p-8">
          <div className="flex items-center gap-2.5 mb-6">
            <OrbitLogo size={30} />
            <span className="font-display text-lg font-bold tracking-tight text-[#17151D]">ORBIT</span>
          </div>
          <div className="w-11 h-11 rounded-full bg-[#EEE8FC] text-[#7251C7] flex items-center justify-center mb-4">
            <ShieldCheck size={22} />
          </div>
          <h1 className="font-display text-2xl font-bold text-[#17151D] mb-2">Verify your email</h1>
          <p className="text-sm text-[#777381] leading-relaxed mb-6">
            We sent a verification link to{' '}
            <span className="font-medium text-[#17151D]">{pendingVerificationUser.email}</span>.
            Confirm your address to protect your account and create your profile.
          </p>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}
          {notice && (
            <div className="mb-4 p-3 rounded-xl bg-[#EEE8FC] border border-[#7251C7]/20 text-xs text-[#7251C7]">
              {notice}
            </div>
          )}

          <div className="space-y-3">
            <button
              type="button"
              disabled={loading}
              onClick={handleCheckVerification}
              className="w-full py-2.5 px-4 rounded-xl bg-[#7251C7] text-white text-sm font-medium hover:bg-[#5F41AF] disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
            >
              <CheckCircle2 size={16} />
              {loading ? 'Checking...' : "I've verified my email"}
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={handleResendVerification}
              className="w-full py-2.5 px-4 rounded-xl border border-[#EAE7EF] bg-white text-[#17151D] text-sm font-medium hover:bg-[#F8F7FB] transition-colors flex items-center justify-center gap-2"
            >
              <RefreshCw size={15} />
              Resend verification link
            </button>
            <button
              type="button"
              onClick={() => void signOut(auth)}
              className="w-full py-2 text-xs text-[#777381] hover:text-[#17151D] transition-colors"
            >
              Sign out and use another account
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white flex flex-col lg:flex-row">
      {/* Left Brand Editorial Panel */}
      <div className="lg:w-1/2 bg-[#F8F7FB] border-b lg:border-b-0 lg:border-r border-[#EAE7EF] px-8 py-12 lg:px-16 lg:py-16 flex flex-col justify-between">
        <div className="flex items-center gap-3">
          <OrbitLogo size={34} />
          <span className="font-display text-xl font-bold tracking-tight text-[#17151D]">ORBIT</span>
        </div>

        <div className="max-w-lg my-10 lg:my-0">
          <p className="text-xs font-medium tracking-wide text-[#7251C7] mb-3">
            Your world · Your people · Your universe
          </p>
          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-[#17151D] leading-[1.12] tracking-tight mb-5 text-balance">
            Meaningful connections, organized around your world.
          </h1>
          <p className="text-base text-[#777381] leading-relaxed mb-8">
            Every person has their own Orbit. Share moments with people you trust, join interest-driven Gravity Circles, and explore conversations built on genuine human presence.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6 border-t border-[#EAE7EF]">
            <div>
              <p className="font-display text-sm font-semibold text-[#17151D] mb-1">My Orbit</p>
              <p className="text-xs text-[#777381] leading-relaxed">
                Map your real followers, friends, circles, and shared interests.
              </p>
            </div>
            <div>
              <p className="font-display text-sm font-semibold text-[#17151D] mb-1">Gravity Circles</p>
              <p className="text-xs text-[#777381] leading-relaxed">
                Focused public and private communities shaped by their members.
              </p>
            </div>
            <div>
              <p className="font-display text-sm font-semibold text-[#17151D] mb-1">Orbit Pulse</p>
              <p className="text-xs text-[#777381] leading-relaxed">
                Real-time updates, stories, and direct messages with zero noise.
              </p>
            </div>
          </div>
        </div>

        <p className="text-xs text-[#777381]">
          Authentic connections only. No fabricated profiles or simulated activity.
        </p>
      </div>

      {/* Right Authentication Panel */}
      <div className="lg:w-1/2 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md">
          <div className="mb-7">
            <h2 className="font-display text-2xl font-bold text-[#17151D] mb-1.5">
              {mode === 'login' && 'Sign in to ORBIT'}
              {mode === 'register' && 'Create your account'}
              {mode === 'forgot' && 'Reset your password'}
            </h2>
            <p className="text-sm text-[#777381]">
              {mode === 'login' && 'Welcome back. Enter your details or continue with Google.'}
              {mode === 'register' && 'Start your Orbit with a verified profile.'}
              {mode === 'forgot' && 'Enter your account email and we will send a recovery link.'}
            </p>
          </div>

          {mode !== 'forgot' && (
            <div className="flex p-1 bg-[#F8F7FB] border border-[#EAE7EF] rounded-xl mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                  setNotice('');
                }}
                className={`flex-1 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  mode === 'login'
                    ? 'bg-white text-[#17151D] shadow-xs'
                    : 'text-[#777381] hover:text-[#17151D]'
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                  setNotice('');
                }}
                className={`flex-1 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  mode === 'register'
                    ? 'bg-white text-[#17151D] shadow-xs'
                    : 'text-[#777381] hover:text-[#17151D]'
                }`}
              >
                Create account
              </button>
            </div>
          )}

          {error && (
            <div className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 leading-relaxed">
              {error}
            </div>
          )}
          {notice && (
            <div className="mb-4 p-3.5 rounded-xl bg-[#EEE8FC] border border-[#7251C7]/25 text-xs text-[#7251C7] leading-relaxed">
              {notice}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label htmlFor="orbit-fullname" className="block text-xs font-medium text-[#17151D] mb-1.5">
                    Full name
                  </label>
                  <div className="relative">
                    <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#777381]" />
                    <input
                      id="orbit-fullname"
                      type="text"
                      required
                      maxLength={60}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Alex Rivera"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#EAE7EF] text-sm text-[#17151D] placeholder:text-[#777381]/60 focus:outline-none focus:border-[#7251C7]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="orbit-username" className="block text-xs font-medium text-[#17151D] mb-1.5">
                    Unique username
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-[#777381]">@</span>
                    <input
                      id="orbit-username"
                      type="text"
                      required
                      maxLength={30}
                      value={username}
                      onChange={(e) => setUsername(normalizeUsername(e.target.value))}
                      placeholder="alex.rivera"
                      className="w-full pl-8 pr-3.5 py-2.5 rounded-xl border border-[#EAE7EF] text-sm text-[#17151D] placeholder:text-[#777381]/60 focus:outline-none focus:border-[#7251C7]"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label htmlFor="orbit-email" className="block text-xs font-medium text-[#17151D] mb-1.5">
                Email address
              </label>
              <div className="relative">
                <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#777381]" />
                <input
                  id="orbit-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#EAE7EF] text-sm text-[#17151D] placeholder:text-[#777381]/60 focus:outline-none focus:border-[#7251C7]"
                />
              </div>
            </div>

            {mode !== 'forgot' && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="orbit-password" className="block text-xs font-medium text-[#17151D]">
                    Password
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setError('');
                        setNotice('');
                      }}
                      className="text-xs text-[#7251C7] hover:underline"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#777381]" />
                  <input
                    id="orbit-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-[#EAE7EF] text-sm text-[#17151D] placeholder:text-[#777381]/60 focus:outline-none focus:border-[#7251C7]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#777381] hover:text-[#17151D]"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>

                {mode === 'register' && password.length > 0 && (
                  <div className="mt-2 flex items-center justify-between gap-3">
                    <div className="flex-1 grid grid-cols-4 gap-1">
                      {[1, 2, 3, 4].map((step) => (
                        <div
                          key={step}
                          className={`h-1 rounded-full ${
                            strength.score >= step ? 'bg-[#7251C7]' : 'bg-[#EAE7EF]'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-[11px] text-[#777381]">{strength.label}</span>
                  </div>
                )}
              </div>
            )}

            {mode === 'register' && (
              <div>
                <label htmlFor="orbit-confirm" className="block text-xs font-medium text-[#17151D] mb-1.5">
                  Confirm password
                </label>
                <div className="relative">
                  <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#777381]" />
                  <input
                    id="orbit-confirm"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#EAE7EF] text-sm text-[#17151D] placeholder:text-[#777381]/60 focus:outline-none focus:border-[#7251C7]"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-xl bg-[#7251C7] text-white text-sm font-medium hover:bg-[#5F41AF] disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
            >
              {loading ? (
                'Please wait...'
              ) : (
                <>
                  <span>
                    {mode === 'login' && 'Sign in'}
                    {mode === 'register' && 'Create account'}
                    {mode === 'forgot' && 'Send reset link'}
                  </span>
                  <ArrowRight size={16} />
                </>
              )}
            </button>

            {mode === 'forgot' && (
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                  setNotice('');
                }}
                className="w-full py-2 text-xs text-[#777381] hover:text-[#17151D] transition-colors"
              >
                Back to sign in
              </button>
            )}
          </form>

          {mode !== 'forgot' && (
            <>
              <div className="relative my-6">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-[#EAE7EF]" />
                </div>
                <div className="relative flex justify-center text-xs">
                  <span className="px-3 bg-white text-[#777381]">or</span>
                </div>
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleAuth}
                className="w-full py-2.5 px-4 rounded-xl border border-[#EAE7EF] bg-white text-[#17151D] text-sm font-medium hover:bg-[#F8F7FB] disabled:opacity-60 transition-colors flex items-center justify-center gap-2.5"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                Continue with Google
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
