import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, KeyRound, Loader2, LockKeyhole, Mail, UserRound } from 'lucide-react';
import { login, register, resetPassword, sendOtp, setAuthToken, verifyOtp } from '@/lib/api';
import { useMe } from '@/lib/me';

export default function Auth() {
  const navigate = useNavigate();
  const { refresh } = useMe();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [resetStep, setResetStep] = useState<'email' | 'otp' | 'password' | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      if (resetStep === 'email') {
        const response = await sendOtp(email);
        setSuccess(response || 'If an account exists for this email, a verification code was sent.');
        setResetStep('otp');
      } else if (resetStep === 'otp') {
        const token = await verifyOtp(email, otp);
        setResetToken(token);
        setSuccess('Code verified. Choose a new password.');
        setResetStep('password');
      } else if (resetStep === 'password') {
        if (newPassword !== confirmPassword) {
          setError('Passwords do not match.');
          return;
        }
        const response = await resetPassword(email, resetToken, newPassword);
        setResetStep(null);
        setMode('login');
        setOtp('');
        setResetToken('');
        setNewPassword('');
        setConfirmPassword('');
        setPassword('');
        setSuccess(response || 'Password reset successfully. Please sign in.');
      } else {
        let token: string;
        if (mode === 'login') {
          token = await login(email, password);
        } else {
          await register(name, email, password);
          token = await login(email, password);
        }
        setAuthToken(token);
        const me = await refresh();
        if (!me) {
          throw new Error('Signed in, but could not load your profile.');
        }
        navigate('/', { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  }

  const heading = resetStep === 'email'
    ? 'Forgot password?'
    : resetStep === 'otp'
      ? 'Verify your email'
      : resetStep === 'password'
        ? 'Create a new password'
        : mode === 'login'
          ? 'Sign in'
          : 'Create your account';
  const description = resetStep === 'email'
    ? 'Enter your email and we’ll send you a verification code.'
    : resetStep === 'otp'
      ? 'Enter the verification code sent to your email.'
      : resetStep === 'password'
        ? 'Choose a new password for your account.'
        : mode === 'login'
          ? 'Welcome back! Please sign in to continue.'
          : 'Join AVORA and share moments with the people you love.';

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f5f5f7] p-4 sm:p-8">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-3xl border border-neutral-200/80 bg-white shadow-[0_20px_70px_rgba(0,0,0,0.08)] md:min-h-[640px] md:grid-cols-[0.95fr_1.05fr]">
        <div className="relative hidden min-h-[640px] overflow-hidden md:flex md:flex-col md:justify-between md:p-10">
        <img
          className="absolute inset-0 h-full w-full object-cover"
          src="https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=1200&q=85"
          alt="Friends sharing a moment together"
        />
          <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/10 to-black/65" />
          <p className="relative text-xl font-semibold tracking-tight text-white">AVORA</p>
          <div className="relative max-w-sm text-white">
            <h2 className="text-4xl font-semibold leading-tight tracking-tight">Your people.<br />Your moments.</h2>
            <p className="mt-4 text-base leading-relaxed text-white/85">
              A place to share the little things with the people who matter.
            </p>
          </div>
        </div>

        <section className="flex w-full flex-col items-center justify-center px-6 py-12 sm:px-10 md:px-12">
        <div className="mb-8 w-full max-w-sm text-center">
          <p className="mb-6 text-sm font-bold tracking-[0.3em] text-[#0071e3] md:hidden">AVORA</p>
          <h1 className="text-4xl font-medium text-gray-900">{heading}</h1>
          <p className="mt-3 text-sm text-gray-500/90">{description}</p>
        </div>

        <form onSubmit={handleSubmit} className="flex w-full max-w-sm flex-col">
          {resetStep === null && mode === 'register' && (
            <label className="mb-4 flex h-12 items-center gap-3 overflow-hidden rounded-full border border-gray-300/60 bg-transparent pl-5">
              <UserRound className="h-4 w-4 shrink-0 text-gray-500" />
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full name"
                autoComplete="name"
                required
                className="h-full w-full bg-transparent pr-5 text-sm text-gray-700 outline-none placeholder:text-gray-500/80"
              />
            </label>
          )}

          <label className="flex h-12 items-center gap-3 overflow-hidden rounded-full border border-gray-300/60 bg-transparent pl-5">
            <Mail className="h-4 w-4 shrink-0 text-gray-500" />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              autoComplete="email"
              required
              readOnly={resetStep === 'otp' || resetStep === 'password'}
              className="h-full w-full bg-transparent pr-5 text-sm text-gray-700 outline-none placeholder:text-gray-500/80 read-only:text-gray-400"
            />
          </label>

          {resetStep === null && (
            <label className="mt-5 flex h-12 items-center gap-3 overflow-hidden rounded-full border border-gray-300/60 bg-transparent pl-5">
              <LockKeyhole className="h-4 w-4 shrink-0 text-gray-500" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                required
                minLength={4}
                className="h-full w-full bg-transparent pr-5 text-sm text-gray-700 outline-none placeholder:text-gray-500/80"
              />
            </label>
          )}

          {resetStep === 'otp' && (
            <label className="mt-5 flex h-12 items-center gap-3 overflow-hidden rounded-full border border-gray-300/60 bg-transparent pl-5">
              <KeyRound className="h-4 w-4 shrink-0 text-gray-500" />
              <input
                type="text"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="Verification code"
                autoComplete="one-time-code"
                required
                className="h-full w-full bg-transparent pr-5 text-sm text-gray-700 outline-none placeholder:text-gray-500/80"
              />
            </label>
          )}

          {resetStep === 'password' && (
            <>
              <label className="mt-5 flex h-12 items-center gap-3 overflow-hidden rounded-full border border-gray-300/60 bg-transparent pl-5">
                <LockKeyhole className="h-4 w-4 shrink-0 text-gray-500" />
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password"
                  autoComplete="new-password"
                  required
                  minLength={4}
                  className="h-full w-full bg-transparent pr-5 text-sm text-gray-700 outline-none placeholder:text-gray-500/80"
                />
              </label>
              <label className="mt-4 flex h-12 items-center gap-3 overflow-hidden rounded-full border border-gray-300/60 bg-transparent pl-5">
                <LockKeyhole className="h-4 w-4 shrink-0 text-gray-500" />
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                  autoComplete="new-password"
                  required
                  minLength={4}
                  className="h-full w-full bg-transparent pr-5 text-sm text-gray-700 outline-none placeholder:text-gray-500/80"
                />
              </label>
            </>
          )}

          {resetStep === null && mode === 'login' && (
            <button
              type="button"
              onClick={() => {
                setResetStep('email');
                setError('');
                setSuccess('');
              }}
              className="mt-5 self-end text-sm text-gray-500/80 underline underline-offset-2 hover:text-[#0071e3]"
            >
              Forgot password?
            </button>
          )}

          {error && (
            <p role="alert" className="mt-4 rounded-lg border border-rose-100 bg-rose-50 px-3 py-2 text-sm text-rose-600">
              {error}
            </p>
          )}
          {success && (
            <p role="status" className="mt-4 rounded-lg border border-emerald-100 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
              {success}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="mt-7 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#0071e3] text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {resetStep === 'email'
              ? 'Send verification code'
              : resetStep === 'otp'
                ? 'Verify code'
                : resetStep === 'password'
                  ? 'Reset password'
                  : mode === 'login'
                    ? 'Sign in'
                    : 'Create account'}
          </button>

          {resetStep !== null && (
            <div className="mt-5 flex justify-center gap-5 text-sm">
              {resetStep === 'otp' && (
                <button
                  type="button"
                  onClick={() => {
                    setResetStep('email');
                    setOtp('');
                    setError('');
                    setSuccess('');
                  }}
                  className="font-medium text-[#0071e3] hover:underline"
                >
                  Change email
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setResetStep(null);
                  setOtp('');
                  setResetToken('');
                  setNewPassword('');
                  setConfirmPassword('');
                  setError('');
                  setSuccess('');
                }}
                className="inline-flex items-center gap-1 text-gray-500 hover:text-gray-800"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to sign in
              </button>
            </div>
          )}

          {resetStep === null && (
            <p className="mt-5 text-center text-sm text-gray-500/90">
              {mode === 'login' ? "Don’t have an account?" : 'Already have an account?'}{' '}
              <button
                type="button"
                onClick={() => {
                  setMode(mode === 'login' ? 'register' : 'login');
                  setError('');
                  setSuccess('');
                }}
                className="font-medium text-[#0071e3] hover:underline"
              >
                {mode === 'login' ? 'Sign up' : 'Sign in'}
              </button>
            </p>
          )}
        </form>
        </section>
      </div>
    </main>
  );
}
