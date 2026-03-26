import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { sendPasswordResetEmail, signInWithEmailAndPassword } from 'firebase/auth';
import { BriefcaseIcon, SparklesIcon } from '@heroicons/react/24/outline';
import { auth } from '../firebase';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [resetMessage, setResetMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    setResetMessage('');

    try {
      await signInWithEmailAndPassword(auth, email, password);
      navigate('/dashboard');
    } catch (err) {
      console.error('Login error:', err);
      setError('Invalid credentials. Please check your email and password.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    setError('');
    setResetMessage('');

    if (!email.trim()) {
      setError('Enter your email first to receive a password reset link.');
      return;
    }

    setResetLoading(true);

    try {
      await sendPasswordResetEmail(auth, email.trim());
      setResetMessage('Password reset email sent. Check your inbox for the reset link.');
    } catch (err) {
      console.error('Password reset error:', err);

      if (err.code === 'auth/invalid-email') {
        setError('Please enter a valid email address.');
      } else if (err.code === 'auth/too-many-requests') {
        setError('Too many reset attempts. Please wait a moment and try again.');
      } else {
        setResetMessage('If an account exists for this email, a password reset link will arrive shortly.');
      }
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(56,189,248,0.17),_transparent_35%),linear-gradient(180deg,_#f8fbff_0%,_#edf5ff_100%)] pt-24">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 pb-16 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:px-8">
        <section className="rounded-[32px] border border-slate-200 bg-slate-950 p-8 text-white shadow-[0_36px_100px_-60px_rgba(15,23,42,0.85)] md:p-10">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.22em] text-cyan-200">
            <SparklesIcon className="h-4 w-4" />
            Candidate Access
          </div>
          <h1 className="mt-6 font-serif text-4xl leading-tight md:text-5xl">Welcome back to Manas Hire</h1>
          <p className="mt-5 max-w-xl text-base leading-8 text-slate-300">
            Continue your job search, track applications, and access your saved roles from one dashboard.
          </p>
          <div className="mt-10 rounded-3xl border border-white/10 bg-white/5 p-6">
            <div className="flex items-start gap-3">
              <BriefcaseIcon className="mt-1 h-6 w-6 text-cyan-200" />
              <div>
                <h2 className="text-lg font-bold">Portal Highlights</h2>
                <p className="mt-2 text-sm leading-7 text-slate-300">
                  Browse verified company jobs, apply with resume upload, and view live status updates as companies review your profile.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-[32px] border border-slate-200 bg-white p-8 shadow-[0_28px_80px_-52px_rgba(15,23,42,0.55)] md:p-10">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">Login</p>
          <h2 className="mt-2 text-3xl font-black text-slate-900">Sign in to your account</h2>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            Use the same login and reset flow for candidate and company accounts.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-4">
            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-slate-700">Email</span>
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none transition focus:border-blue-500"
                placeholder="name@example.com"
              />
            </label>

            <label className="block">
              <div className="mb-2 flex items-center justify-between gap-3">
                <span className="block text-sm font-semibold text-slate-700">Password</span>
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  disabled={resetLoading}
                  className="text-sm font-semibold text-blue-600 transition hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {resetLoading ? 'Sending...' : 'Forgot password?'}
                </button>
              </div>
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none transition focus:border-blue-500"
                placeholder="Enter your password"
              />
            </label>

            {error && <p className="text-sm text-red-600">{error}</p>}
            {resetMessage && <p className="text-sm text-emerald-600">{resetMessage}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-slate-900 px-6 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? 'Logging in...' : 'Login'}
            </button>
          </form>

          <div className="mt-6 border-t border-slate-200 pt-5 text-sm text-slate-600">
            No account yet?{' '}
            <Link to="/register" className="font-semibold text-blue-600 hover:text-blue-700">
              Create one here
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
};

export default Login;
