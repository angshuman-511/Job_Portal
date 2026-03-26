import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { BuildingOffice2Icon, SparklesIcon, UserPlusIcon } from '@heroicons/react/24/outline';
import { auth, db } from '../firebase';

const Register = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const validate = () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Please enter a valid email address.';
    if (password.length < 6) return 'Password must be at least 6 characters.';
    return null;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const validationError = validate();

    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);
    setError('');

    try {
      const { user } = await createUserWithEmailAndPassword(auth, email, password);
      await setDoc(doc(db, 'users', user.uid), {
        name,
        email,
        role: 'user',
        savedJobs: [],
        appliedJobs: [],
        resumeUrl: null,
      });
      navigate('/dashboard');
    } catch (err) {
      console.error('Registration error:', err);
      setError('Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_right,_rgba(16,185,129,0.16),_transparent_35%),linear-gradient(180deg,_#f8fbff_0%,_#eefcf6_100%)] pt-24">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 pb-16 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:px-8">
        <section className="rounded-[32px] border border-slate-200 bg-slate-950 p-8 text-white shadow-[0_36px_100px_-60px_rgba(15,23,42,0.85)] md:p-10">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.22em] text-emerald-200">
            <SparklesIcon className="h-4 w-4" />
            New Candidate
          </div>
          <h1 className="mt-6 font-serif text-4xl leading-tight md:text-5xl">Start your career journey today</h1>
          <p className="mt-5 max-w-xl text-base leading-8 text-slate-300">
            Create your profile, save dream roles, and apply to verified employers from one modern portal.
          </p>
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            <div className="rounded-3xl border border-white/10 bg-white/5 p-5">
              <UserPlusIcon className="h-6 w-6 text-emerald-200" />
              <p className="mt-3 text-sm leading-7 text-slate-300">One-minute account setup for job seekers.</p>
            </div>
            <div className="rounded-3xl border border-white/10 bg-white/5 p-5">
              <BuildingOffice2Icon className="h-6 w-6 text-cyan-200" />
              <p className="mt-3 text-sm leading-7 text-slate-300">Connect with companies actively hiring now.</p>
            </div>
          </div>
        </section>

        <section className="rounded-[32px] border border-slate-200 bg-white p-8 shadow-[0_28px_80px_-52px_rgba(15,23,42,0.55)] md:p-10">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">Register</p>
          <h2 className="mt-2 text-3xl font-black text-slate-900">Create your candidate account</h2>

          <form onSubmit={handleSubmit} className="mt-8 space-y-4">
            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-slate-700">Full Name</span>
              <input
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none transition focus:border-emerald-500"
                placeholder="Your name"
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-slate-700">Email</span>
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none transition focus:border-emerald-500"
                placeholder="name@example.com"
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-slate-700">Password</span>
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none transition focus:border-emerald-500"
                placeholder="At least 6 characters"
              />
            </label>

            {error && <p className="text-sm text-red-600">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-slate-900 px-6 py-3 font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
            >
              {loading ? 'Creating account...' : 'Create Account'}
            </button>
          </form>

          <div className="mt-6 space-y-2 border-t border-slate-200 pt-5 text-sm text-slate-600">
            <p>
              Already have an account?{' '}
              <Link to="/login" className="font-semibold text-blue-600 hover:text-blue-700">
                Login here
              </Link>
            </p>
            <p>
              For companies:{' '}
              <Link to="/company-register" className="font-semibold text-blue-600 hover:text-blue-700">
                Register company
              </Link>
            </p>
          </div>
        </section>
      </div>
    </div>
  );
};

export default Register;
