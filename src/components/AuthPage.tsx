import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  GraduationCap,
  Lock,
  Mail,
  User,
  ShieldCheck,
  Sun,
  Moon,
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { hubApi } from '../lib/api';
import type { AuthUser } from '../types/hub';

type AuthMode = 'student-login' | 'student-signup' | 'admin-login' | 'forgot-password';

interface AuthPageProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onAuthenticated: (user: AuthUser) => void;
}

export function AuthPage({ theme, onToggleTheme, onAuthenticated }: AuthPageProps) {
  const [mode, setMode] = useState<AuthMode>('student-login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setSuccess(null);
    setPassword('');
    setConfirmPassword('');
  };

  const isValidEmail = (val: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!supabase) {
      setError('Supabase client is not configured. Check VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!isValidEmail(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (mode === 'forgot-password') {
      setLoading(true);
      try {
        const { error: resetErr } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: window.location.origin,
        });
        if (resetErr) throw resetErr;
        setSuccess('If an account exists for this email, a password reset link has been sent.');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to send reset email.');
      } finally {
        setLoading(false);
      }
      return;
    }

    if (mode === 'student-signup') {
      if (fullName.trim().length < 2) {
        setError('Please enter your full name (at least 2 characters).');
        return;
      }
      if (password.length < 8) {
        setError('Password must be at least 8 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }

      setLoading(true);
      try {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: { full_name: fullName.trim() },
          },
        });

        if (signUpErr) throw signUpErr;

        // Supabase returns empty identities array if email already exists when confirmation is enabled
        if (data.user && data.user.identities && data.user.identities.length === 0) {
          setError('An account with this email already exists. Please log in instead.');
          return;
        }

        if (data.session) {
          const { user } = await hubApi.getMe();
          onAuthenticated(user);
        } else {
          setSuccess(
            'Account created successfully. Please check your email to confirm your account, then log in.'
          );
          setPassword('');
          setConfirmPassword('');
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Registration failed.');
      } finally {
        setLoading(false);
      }
      return;
    }

    // Student Login or Admin Login
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setLoading(true);
    try {
      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (signInErr) throw signInErr;

      const { user } = await hubApi.getMe();

      if (mode === 'admin-login' && user.role !== 'admin') {
        await supabase.auth.signOut();
        setError('This account does not have administrator privileges.');
        return;
      }

      onAuthenticated(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-app)] text-[var(--text-primary)]">
      {/* Top Bar */}
      <header className="h-14 border-b border-[var(--border-color)] bg-[var(--bg-card)] px-4 sm:px-6 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[var(--accent-primary)] text-white">
            <GraduationCap className="h-4 w-4" />
          </div>
          <span className="text-sm font-semibold tracking-tight">Academic Resource Hub</span>
        </div>

        <button
          onClick={onToggleTheme}
          className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] transition-colors"
          aria-label="Toggle theme"
        >
          {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
        </button>
      </header>

      {/* Main Auth Card */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="w-full max-w-md rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 sm:p-7 shadow-sm space-y-5"
        >
          {/* Role / Mode Tabs */}
          {mode !== 'forgot-password' ? (
            <div className="grid grid-cols-3 gap-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-app)] p-1">
              <button
                type="button"
                onClick={() => switchMode('student-login')}
                className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                  mode === 'student-login'
                    ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-2xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Student Login
              </button>
              <button
                type="button"
                onClick={() => switchMode('student-signup')}
                className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                  mode === 'student-signup'
                    ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-2xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Sign Up
              </button>
              <button
                type="button"
                onClick={() => switchMode('admin-login')}
                className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                  mode === 'admin-login'
                    ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-2xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Admin Login
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => switchMode('student-login')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Student Login
            </button>
          )}

          {/* Heading */}
          <div>
            <div className="flex items-center gap-2">
              {mode === 'admin-login' && (
                <ShieldCheck className="h-5 w-5 text-[var(--accent-primary)]" />
              )}
              <h1 className="text-lg font-semibold text-[var(--text-primary)]">
                {mode === 'student-login' && 'Student Sign In'}
                {mode === 'student-signup' && 'Create Student Account'}
                {mode === 'admin-login' && 'Administrator Sign In'}
                {mode === 'forgot-password' && 'Reset Password'}
              </h1>
            </div>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {mode === 'student-login' &&
                'Sign in to browse, preview, bookmark, and download academic resources.'}
              {mode === 'student-signup' &&
                'Register with your email to access the Academic Resource Hub.'}
              {mode === 'admin-login' &&
                'Restricted to the repository administrator for managing departments and files.'}
              {mode === 'forgot-password' &&
                'Enter your registered email address to receive a password reset link.'}
            </p>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{success}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'student-signup' && (
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Full Name
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-muted)]" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Enter your full name"
                    className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-app)] py-2 pl-9 pr-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                {mode === 'admin-login' ? 'Admin Email' : 'Email'}
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-muted)]" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={mode === 'admin-login' ? 'admin@college.edu' : 'student@college.edu'}
                  className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-app)] py-2 pl-9 pr-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>
            </div>

            {mode !== 'forgot-password' && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    {mode === 'admin-login' ? 'Admin Password' : 'Password'}
                  </label>
                  {mode === 'student-login' && (
                    <button
                      type="button"
                      onClick={() => switchMode('forgot-password')}
                      className="text-xs text-[var(--accent-primary)] hover:underline"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-muted)]" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      mode === 'student-signup' ? 'Minimum 8 characters' : 'Enter password'
                    }
                    className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-app)] py-2 pl-9 pr-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </div>
              </div>
            )}

            {mode === 'student-signup' && (
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-muted)]" />
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-app)] py-2 pl-9 pr-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-[var(--accent-primary)] py-2.5 text-sm font-medium text-white hover:bg-[var(--accent-hover)] transition-colors disabled:opacity-50"
            >
              {loading
                ? 'Please wait...'
                : mode === 'student-login'
                ? 'Sign In'
                : mode === 'student-signup'
                ? 'Create Student Account'
                : mode === 'admin-login'
                ? 'Sign In as Admin'
                : 'Send Reset Link'}
            </button>
          </form>

          {mode === 'student-login' && (
            <p className="text-center text-xs text-[var(--text-secondary)]">
              Don&apos;t have a student account?{' '}
              <button
                type="button"
                onClick={() => switchMode('student-signup')}
                className="font-medium text-[var(--accent-primary)] hover:underline"
              >
                Sign up
              </button>
            </p>
          )}

          {mode === 'student-signup' && (
            <p className="text-center text-xs text-[var(--text-secondary)]">
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => switchMode('student-login')}
                className="font-medium text-[var(--accent-primary)] hover:underline"
              >
                Sign in
              </button>
            </p>
          )}
        </motion.div>
      </main>
    </div>
  );
}
