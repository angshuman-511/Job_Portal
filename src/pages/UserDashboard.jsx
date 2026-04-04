import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { collection, doc, onSnapshot, orderBy, query, setDoc, where } from 'firebase/firestore';
import { useAuthState } from 'react-firebase-hooks/auth';
import {
  ArrowTrendingUpIcon,
  BriefcaseIcon,
  BuildingOfficeIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  FunnelIcon,
  MagnifyingGlassIcon,
  SparklesIcon,
} from '@heroicons/react/24/outline';
import { motion } from 'framer-motion';
import { auth, db } from '../firebase';
import { getResumeAccessUrl, getStorageAssetUrl, uploadPublicAssetToSupabase } from '../supabase';
import JobCard from '../components/JobCard.jsx';
import AnnouncementBanner from '../components/AnnouncementBanner.jsx';
import AIJobRecommendation from '../components/AIJobRecommendation.jsx';

const socialLinks = [
  {
    name: 'Instagram',
    href: 'https://www.instagram.com/manas_hire',
    icon: (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
        <path d="M7.75 2h8.5A5.76 5.76 0 0 1 22 7.75v8.5A5.76 5.76 0 0 1 16.25 22h-8.5A5.76 5.76 0 0 1 2 16.25v-8.5A5.76 5.76 0 0 1 7.75 2Zm8.5 1.8h-8.5A3.95 3.95 0 0 0 3.8 7.75v8.5a3.95 3.95 0 0 0 3.95 3.95h8.5a3.95 3.95 0 0 0 3.95-3.95v-8.5a3.95 3.95 0 0 0-3.95-3.95ZM12 7.3A4.7 4.7 0 1 1 7.3 12 4.7 4.7 0 0 1 12 7.3Zm0 1.8A2.9 2.9 0 1 0 14.9 12 2.91 2.91 0 0 0 12 9.1Zm4.9-2a1.2 1.2 0 1 1-1.2 1.2 1.2 1.2 0 0 1 1.2-1.2Z" />
      </svg>
    ),
  },
  {
    name: 'Facebook',
    href: 'https://www.facebook.com/manashire',
    icon: (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
        <path d="M13.4 22v-8.6h2.9l.5-3.4h-3.4V7.8c0-1 .3-1.7 1.8-1.7h1.9V3a25.2 25.2 0 0 0-2.8-.1c-2.8 0-4.7 1.7-4.7 4.8V10H6.8v3.4h2.8V22h3.8Z" />
      </svg>
    ),
  },
  {
    name: 'Twitter/X',
    href: 'https://x.com/manas_hire',
    icon: (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
        <path d="m4 3 6.7 8.9L4.3 21H7l5-6 4.5 6H20l-7-9.3L19.1 3h-2.8L11.8 8.4 7.8 3H4Zm3.5 1.9h1.4l7.6 10.2H15z" />
      </svg>
    ),
  },
];

const UserDashboard = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [user] = useAuthState(auth);
  const [jobs, setJobs] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [savedJobs, setSavedJobs] = useState([]);
  const [appliedJobs, setAppliedJobs] = useState([]);
  const [placements, setPlacements] = useState([]);
  const [activePlacementIndex, setActivePlacementIndex] = useState(0);
  const [companyCarouselIndex, setCompanyCarouselIndex] = useState(0);

  const [search, setSearch] = useState('');
  const [filterLocation, setFilterLocation] = useState('');

  const [profileImageFile, setProfileImageFile] = useState(null);
  const [profileImagePreview, setProfileImagePreview] = useState('');
  const [profileSaveError, setProfileSaveError] = useState('');
  const [profileSaveSuccess, setProfileSaveSuccess] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileForm, setProfileForm] = useState({
    name: '',
    phone: '',
    location: '',
    headline: '',
    experienceYears: '',
    skills: '',
    portfolioUrl: '',
    linkedInUrl: '',
    githubUrl: '',
    bio: '',
    profileImageUrl: '',
  });

  useEffect(() => {
    const jobsQuery = query(collection(db, 'jobs'), orderBy('timestamp', 'desc'));
    const companiesQuery = query(collection(db, 'companies'));
    const placementsQuery = query(collection(db, 'placements'), orderBy('createdAt', 'desc'));

    const unsubscribeJobs = onSnapshot(jobsQuery, (snapshot) => {
      setJobs(snapshot.docs.map((jobDoc) => ({ id: jobDoc.id, ...jobDoc.data() })));
    });

    const unsubscribeCompanies = onSnapshot(companiesQuery, async (snapshot) => {
      const nextCompanies = await Promise.all(
        snapshot.docs.map(async (companyDoc) => {
          const data = companyDoc.data();
          const resolvedLogoUrl = await getStorageAssetUrl({
            bucket: data.logoBucket,
            path: data.logoPath,
            fallbackUrl: data.logoUrl,
          });

          return {
            id: companyDoc.id,
            ...data,
            resolvedLogoUrl,
          };
        })
      );

      setCompanies(nextCompanies);
    });

    const unsubscribePlacements = onSnapshot(placementsQuery, async (snapshot) => {
      const nextPlacements = await Promise.all(
        snapshot.docs.map(async (placementDoc) => {
          const data = placementDoc.data();
          const resolvedImageUrl = await getStorageAssetUrl({
            bucket: data.imageBucket,
            path: data.imagePath,
            fallbackUrl: data.imageUrl,
          });

          return {
            id: placementDoc.id,
            ...data,
            resolvedImageUrl,
          };
        })
      );

      setPlacements(nextPlacements);
    });

    let unsubscribeUser = () => {};
    let unsubscribeApplications = () => {};

    if (user) {
      const userRef = doc(db, 'users', user.uid);
      unsubscribeUser = onSnapshot(userRef, (docSnap) => {
        const data = docSnap.data() || {};
        setSavedJobs(data.savedJobs || []);
        setProfileForm((previous) => ({
          ...previous,
          name: data.name || user.displayName || '',
          phone: data.phone || '',
          location: data.location || '',
          headline: data.headline || '',
          experienceYears: data.experienceYears || '',
          skills: data.skills || '',
          portfolioUrl: data.portfolioUrl || '',
          linkedInUrl: data.linkedInUrl || '',
          githubUrl: data.githubUrl || '',
          bio: data.bio || '',
          profileImageUrl: data.profileImageUrl || '',
        }));
      });

      const appliedQuery = query(collection(db, 'applications'), where('userId', '==', user.uid));
      unsubscribeApplications = onSnapshot(appliedQuery, (snapshot) => {
        setAppliedJobs(snapshot.docs.map((applicationDoc) => ({ id: applicationDoc.id, ...applicationDoc.data() })));
      });
    } else {
      setSavedJobs([]);
      setAppliedJobs([]);
      setProfileForm({
        name: '',
        phone: '',
        location: '',
        headline: '',
        experienceYears: '',
        skills: '',
        portfolioUrl: '',
        linkedInUrl: '',
        githubUrl: '',
        bio: '',
        profileImageUrl: '',
      });
    }

    return () => {
      unsubscribeJobs();
      unsubscribeCompanies();
      unsubscribePlacements();
      unsubscribeUser();
      unsubscribeApplications();
    };
  }, [user]);

  useEffect(() => {
    const visiblePlacements = placements.filter((item) => item.active !== false);
    if (visiblePlacements.length < 2) return undefined;

    const timer = setInterval(() => {
      setActivePlacementIndex((previous) => (previous + 1) % visiblePlacements.length);
    }, 3500);

    return () => clearInterval(timer);
  }, [placements]);

  const filteredJobs = jobs.filter((job) => {
    const normalizedTitle = job.title?.toLowerCase() || '';
    const normalizedCompany = (job.company || companies.find((company) => company.id === job.companyId)?.name || '').toLowerCase();
    const normalizedLocation = job.location?.toLowerCase() || '';
    const normalizedSearch = search.toLowerCase();
    const normalizedFilterLocation = filterLocation.toLowerCase();

    return (
      (normalizedTitle.includes(normalizedSearch) || normalizedCompany.includes(normalizedSearch)) &&
      (!filterLocation || normalizedLocation.includes(normalizedFilterLocation))
    );
  });

  const savedJobList = savedJobs.map((jobId) => jobs.find((job) => job.id === jobId)).filter(Boolean);
  const featuredCompanies = companies.filter((company) => company.verified);
  const activeLocations = new Set(jobs.map((job) => job.location).filter(Boolean));
  const placementStories = useMemo(() => placements.filter((item) => item.active !== false), [placements]);
  const isProfileRoute = location.pathname === '/profile';
  const canSlideCompanies = featuredCompanies.length > 1;
  const orderedCompanies = useMemo(() => {
    if (!featuredCompanies.length) return [];
    return [...featuredCompanies.slice(companyCarouselIndex), ...featuredCompanies.slice(0, companyCarouselIndex)];
  }, [companyCarouselIndex, featuredCompanies]);
  const marqueeCompanies = canSlideCompanies ? [...orderedCompanies, ...orderedCompanies] : orderedCompanies;

  useEffect(() => {
    if (!featuredCompanies.length) {
      setCompanyCarouselIndex(0);
      return;
    }

    setCompanyCarouselIndex((previous) => previous % featuredCompanies.length);
  }, [featuredCompanies.length]);

  const showPreviousCompanies = () => {
    if (!featuredCompanies.length) return;
    setCompanyCarouselIndex((previous) => (previous - 1 + featuredCompanies.length) % featuredCompanies.length);
  };

  const showNextCompanies = () => {
    if (!featuredCompanies.length) return;
    setCompanyCarouselIndex((previous) => (previous + 1) % featuredCompanies.length);
  };

  const handleApply = () => {
    // Firestore write is handled inside JobCard.
  };

  const handleOpenResume = async (application) => {
    try {
      const accessUrl = await getResumeAccessUrl(application);
      if (!accessUrl) {
        alert('Resume link is unavailable for this application.');
        return;
      }

      window.open(accessUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      console.error('Error opening resume:', err);
      alert(err?.message || 'Failed to open resume.');
    }
  };

  const toggleSave = (jobId) => {
    setSavedJobs((previous) => (previous.includes(jobId) ? previous.filter((id) => id !== jobId) : [...previous, jobId]));
  };

  const handleProfileImageChange = (event) => {
    const file = event.target.files?.[0];
    if (file) {
      setProfileImageFile(file);
      // Create preview URL for immediate display
      const previewUrl = URL.createObjectURL(file);
      setProfileImagePreview(previewUrl);
    }
  };

  const handleProfileSave = async (event) => {
    event.preventDefault();
    if (!user) return;

    setProfileSaving(true);
    setProfileSaveError('');
    setProfileSaveSuccess('');

    try {
      let profileImageUrl = profileForm.profileImageUrl;

      // Upload new image if selected
      if (profileImageFile && profileImageFile instanceof File) {
        try {
          const upload = await uploadPublicAssetToSupabase({
            file: profileImageFile,
            folder: 'user-profiles',
            ownerId: user.uid,
          });
          if (upload?.publicUrl) {
            profileImageUrl = upload.publicUrl;
          } else {
            throw new Error('Failed to get image URL from upload');
          }
        } catch (uploadErr) {
          console.error('Image upload error:', uploadErr);
          setProfileSaveError('Failed to upload profile image. ' + (uploadErr?.message || ''));
          setProfileSaving(false);
          return;
        }
      }

      const payload = {
        name: profileForm.name.trim(),
        phone: profileForm.phone.trim(),
        location: profileForm.location.trim(),
        headline: profileForm.headline.trim(),
        experienceYears: profileForm.experienceYears.trim(),
        skills: profileForm.skills.trim(),
        portfolioUrl: profileForm.portfolioUrl.trim(),
        linkedInUrl: profileForm.linkedInUrl.trim(),
        githubUrl: profileForm.githubUrl.trim(),
        bio: profileForm.bio.trim(),
        profileImageUrl: profileImageUrl || null,
        updatedAt: new Date(),
        email: user.email,
        role: 'user',
      };

      await setDoc(doc(db, 'users', user.uid), payload, { merge: true });
      
      // Clear preview and file after successful save
      setProfileImageFile(null);
      setProfileImagePreview('');
      setProfileForm((prev) => ({ ...prev, profileImageUrl }));
      setProfileSaveSuccess('Profile updated successfully.');
    } catch (err) {
      console.error('Error saving profile:', err);
      setProfileSaveError(err?.message || 'Failed to save profile.');
    } finally {
      setProfileSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(34,211,238,0.16),_transparent_30%),radial-gradient(circle_at_top_right,_rgba(59,130,246,0.14),_transparent_28%),linear-gradient(180deg,_#f8fbff_0%,_#eef6ff_50%,_#f7fbf6_100%)] pt-24 text-slate-900">
      <AnnouncementBanner userType="candidates" />
      <div className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <section className="overflow-hidden rounded-[36px] border border-slate-200/70 bg-slate-950 px-8 py-10 text-white shadow-[0_40px_120px_-48px_rgba(15,23,42,0.75)] md:px-12 md:py-14">
          <div className="grid gap-10 lg:grid-cols-[1.25fr_0.75fr] lg:items-end">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.22em] text-cyan-200">
                <SparklesIcon className="h-4 w-4" />
                Live Hiring Board
              </div>
              <h1 className="mt-6 max-w-3xl font-serif text-4xl leading-tight text-white md:text-6xl">
                Find the next role that actually feels worth applying for.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-8 text-slate-300 md:text-lg">
                Browse open jobs, inspect company details, and apply with a streamlined resume workflow. Guests can explore everything before signing in.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <a href="#jobs" className="rounded-full bg-cyan-400 px-6 py-3 font-semibold text-slate-950 transition hover:bg-cyan-300">
                  Explore Jobs
                </a>
                {!user && (
                  <Link to="/register" className="rounded-full border border-white/20 px-6 py-3 font-semibold text-white transition hover:border-cyan-300 hover:text-cyan-200">
                    Create Candidate Account
                  </Link>
                )}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-1">
              <div className="rounded-[28px] border border-white/10 bg-white/8 p-5 backdrop-blur-sm">
                <p className="text-sm uppercase tracking-[0.18em] text-slate-400">Open Roles</p>
                <p className="mt-3 text-4xl font-black text-white">{jobs.length}</p>
              </div>
              <div className="rounded-[28px] border border-white/10 bg-white/8 p-5 backdrop-blur-sm">
                <p className="text-sm uppercase tracking-[0.18em] text-slate-400">Verified Companies</p>
                <p className="mt-3 text-4xl font-black text-white">{featuredCompanies.length}</p>
              </div>
              <div className="rounded-[28px] border border-white/10 bg-white/8 p-5 backdrop-blur-sm">
                <p className="text-sm uppercase tracking-[0.18em] text-slate-400">Hiring Locations</p>
                <p className="mt-3 text-4xl font-black text-white">{activeLocations.size}</p>
              </div>
            </div>
          </div>
        </section>

        <section className="-mt-10 rounded-[32px] border border-slate-200 bg-white/92 p-6 shadow-[0_30px_80px_-40px_rgba(15,23,42,0.35)] backdrop-blur md:p-8">
          <div className="grid gap-4 md:grid-cols-[1.6fr_1fr_auto]">
            <label className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
              <MagnifyingGlassIcon className="h-5 w-5 text-slate-400" />
              <input
                type="text"
                placeholder="Search by role or company"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="w-full bg-transparent text-sm outline-none"
              />
            </label>
            <label className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
              <FunnelIcon className="h-5 w-5 text-slate-400" />
              <input
                type="text"
                placeholder="Filter by location"
                value={filterLocation}
                onChange={(event) => setFilterLocation(event.target.value)}
                className="w-full bg-transparent text-sm outline-none"
              />
            </label>
            <div className="rounded-2xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white">
              {filteredJobs.length} jobs matched
            </div>
          </div>
        </section>

        {user && isProfileRoute && (
          <section className="mt-8 rounded-[30px] border border-slate-200 bg-white p-6 shadow-[0_20px_65px_-45px_rgba(15,23,42,0.5)] md:p-8">
            <h2 className="text-2xl font-black text-slate-900">Your Candidate Profile</h2>
            <p className="mt-2 text-sm text-slate-600">Keep your profile updated for better response from recruiters.</p>
            <form onSubmit={handleProfileSave} className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="md:col-span-2 flex items-center gap-4">
                {profileImagePreview || profileForm.profileImageUrl ? (
                  <img src={profileImagePreview || profileForm.profileImageUrl} alt={profileForm.name || 'Profile'} className="h-16 w-16 rounded-full object-cover border border-slate-300" />
                ) : (
                  <div className="h-16 w-16 rounded-full bg-gradient-to-br from-blue-400 to-emerald-400 border border-slate-300 flex items-center justify-center text-white font-bold text-xl">
                    {(profileForm.name || 'U').charAt(0).toUpperCase()}
                  </div>
                )}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleProfileImageChange}
                  className="w-full rounded-xl border border-slate-200 p-2"
                />
              </div>
              <input type="text" value={profileForm.name} onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })} placeholder="Full Name" className="rounded-xl border border-slate-200 p-3" />
              <input type="text" value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} placeholder="Phone Number" className="rounded-xl border border-slate-200 p-3" />
              <input type="text" value={profileForm.location} onChange={(e) => setProfileForm({ ...profileForm, location: e.target.value })} placeholder="Location" className="rounded-xl border border-slate-200 p-3" />
              <input type="text" value={profileForm.headline} onChange={(e) => setProfileForm({ ...profileForm, headline: e.target.value })} placeholder="Professional Headline" className="rounded-xl border border-slate-200 p-3" />
              <input type="text" value={profileForm.experienceYears} onChange={(e) => setProfileForm({ ...profileForm, experienceYears: e.target.value })} placeholder="Experience (e.g., 2 years)" className="rounded-xl border border-slate-200 p-3" />
              <input type="text" value={profileForm.skills} onChange={(e) => setProfileForm({ ...profileForm, skills: e.target.value })} placeholder="Skills (comma separated)" className="rounded-xl border border-slate-200 p-3" />
              <input type="text" value={profileForm.portfolioUrl} onChange={(e) => setProfileForm({ ...profileForm, portfolioUrl: e.target.value })} placeholder="Portfolio URL" className="rounded-xl border border-slate-200 p-3" />
              <input type="text" value={profileForm.linkedInUrl} onChange={(e) => setProfileForm({ ...profileForm, linkedInUrl: e.target.value })} placeholder="LinkedIn URL" className="rounded-xl border border-slate-200 p-3" />
              <input type="text" value={profileForm.githubUrl} onChange={(e) => setProfileForm({ ...profileForm, githubUrl: e.target.value })} placeholder="GitHub URL" className="rounded-xl border border-slate-200 p-3 md:col-span-2" />
              <textarea value={profileForm.bio} onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })} placeholder="Short bio / summary" className="rounded-xl border border-slate-200 p-3 md:col-span-2" rows={4} />
              {profileSaveError && <p className="text-red-600 text-sm md:col-span-2">{profileSaveError}</p>}
              {profileSaveSuccess && <p className="text-emerald-600 text-sm md:col-span-2">{profileSaveSuccess}</p>}
              <div className="md:col-span-2">
                <button type="submit" disabled={profileSaving} className="rounded-full bg-slate-900 px-6 py-3 text-white font-semibold hover:bg-blue-700 disabled:opacity-50">
                  {profileSaving ? 'Saving Profile...' : 'Save Profile'}
                </button>
              </div>
            </form>
          </section>
        )}

        {user && (
          <section className="mt-8 rounded-[30px] border border-slate-200 bg-gradient-to-br from-blue-50 to-indigo-50 p-6 shadow-[0_20px_65px_-45px_rgba(15,23,42,0.5)] md:p-8">
            <div className="flex flex-col md:flex-row items-center justify-between gap-6">
              <div>
                <h2 className="text-2xl font-black text-slate-900">Resume Analyzer</h2>
                <p className="mt-2 text-sm text-slate-600">Get an instant ATS score and actionable feedback to optimize your resume for applicant tracking systems.</p>
                <ul className="mt-4 space-y-2 text-sm text-slate-600">
                  <li className="flex items-center gap-2">
                    <span className="text-blue-600 font-bold">✓</span>
                    ATS Score calculation
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-blue-600 font-bold">✓</span>
                    Keyword optimization tips
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-blue-600 font-bold">✓</span>
                    Formatting recommendations
                  </li>
                </ul>
              </div>
              <Link
                to="/resume-analyzer"
                className="flex-shrink-0 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 px-8 py-4 text-white font-semibold transition hover:from-blue-700 hover:to-indigo-700 hover:shadow-lg whitespace-nowrap"
              >
                Analyze Resume →
              </Link>
            </div>
          </section>
        )}

        {user && (
          <AIJobRecommendation
            jobs={jobs}
            companies={companies}
            user={user}
            profileForm={profileForm}
            savedJobs={savedJobs}
            appliedJobs={appliedJobs}
            onToggleSave={toggleSave}
            onApply={handleApply}
          />
        )}

        <section className="mt-8 grid gap-4 md:grid-cols-3">
          <motion.div whileHover={{ y: -4 }} className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_20px_60px_-40px_rgba(15,23,42,0.35)]">
            <div className="flex items-center gap-3 text-cyan-700">
              <BriefcaseIcon className="h-6 w-6" />
              <h2 className="text-lg font-bold">Career-ready listings</h2>
            </div>
            <p className="mt-4 text-sm leading-7 text-slate-600">See active vacancies first, with job details front and center instead of forcing authentication before browsing.</p>
          </motion.div>
          <motion.div whileHover={{ y: -4 }} className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_20px_60px_-40px_rgba(15,23,42,0.35)]">
            <div className="flex items-center gap-3 text-emerald-700">
              <BuildingOfficeIcon className="h-6 w-6" />
              <h2 className="text-lg font-bold">Verified employer pipeline</h2>
            </div>
            <p className="mt-4 text-sm leading-7 text-slate-600">Company information stays visible so visitors can judge roles before spending time on an application.</p>
          </motion.div>
          <motion.div whileHover={{ y: -4 }} className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_20px_60px_-40px_rgba(15,23,42,0.35)]">
            <div className="flex items-center gap-3 text-blue-700">
              <ArrowTrendingUpIcon className="h-6 w-6" />
              <h2 className="text-lg font-bold">Fast apply when ready</h2>
            </div>
            <p className="mt-4 text-sm leading-7 text-slate-600">Guests are redirected to login/register on apply, and signed-in users can submit resumes without leaving the listing flow.</p>
          </motion.div>
        </section>

        {featuredCompanies.length > 0 && (
          <section className="mt-12">
            <div className="mb-5 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">Talent Network</p>
                <h2 className="mt-2 text-2xl font-black text-slate-900">Verified companies hiring now</h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={showPreviousCompanies}
                  disabled={!canSlideCompanies}
                  className="rounded-full border border-slate-300 bg-white p-2 text-slate-700 transition hover:border-slate-900 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="Previous companies"
                >
                  <ChevronLeftIcon className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={showNextCompanies}
                  disabled={!canSlideCompanies}
                  className="rounded-full border border-slate-300 bg-white p-2 text-slate-700 transition hover:border-slate-900 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="Next companies"
                >
                  <ChevronRightIcon className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className="overflow-hidden rounded-[26px]">
              <motion.div
                key={`company-marquee-${companyCarouselIndex}-${featuredCompanies.length}`}
                className="flex gap-4"
                animate={canSlideCompanies ? { x: ['0%', '-50%'] } : { x: '0%' }}
                transition={canSlideCompanies ? { duration: 30, repeat: Infinity, ease: 'linear' } : { duration: 0 }}
              >
                {marqueeCompanies.map((company, index) => (
                <div
                  key={`${company.id}-${companyCarouselIndex}-${index}`}
                  className="min-w-[200px] flex-shrink-0 rounded-[26px] border border-slate-200 bg-white p-4 shadow-[0_20px_50px_-42px_rgba(15,23,42,0.4)] sm:min-w-[240px] md:min-w-[280px] lg:min-w-[320px] xl:min-w-[360px]"
                >
                  {company.resolvedLogoUrl || company.logoUrl ? (
                    <img
                      src={company.resolvedLogoUrl || company.logoUrl}
                      alt={company.name || 'Company'}
                      className="mb-3 h-14 w-14 rounded-full object-cover border border-slate-200"
                    />
                  ) : (
                    <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full border border-slate-200 bg-slate-100 text-sm font-semibold text-slate-600">
                      {(company.name || 'C').charAt(0).toUpperCase()}
                    </div>
                  )}
                  <p className="text-lg font-bold text-slate-900">{company.name}</p>
                  <p className="mt-3 line-clamp-3 text-sm leading-7 text-slate-600">{company.description || 'Actively hiring through the Manas Hire job portal.'}</p>
                </div>
              ))}
              </motion.div>
            </div>
          </section>
        )}

        <section id="jobs" className="mt-12">
          <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">Open Market</p>
              <h2 className="mt-2 text-3xl font-black text-slate-900">Available jobs</h2>
            </div>
            {!user && (
              <p className="max-w-xl text-sm leading-7 text-slate-600">
                You can inspect every job now. When you click apply, the portal sends you to login or registration first.
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 xl:grid-cols-3">
            {(filteredJobs.slice(0, 3)).map((job) => {
              const companyName = companies.find((company) => company.id === job.companyId)?.name;
              return (
                <JobCard
                  key={job.id}
                  job={job}
                  companyName={companyName}
                  user={user}
                  onApply={handleApply}
                  isSaved={savedJobs.includes(job.id)}
                  onToggleSave={toggleSave}
                  appliedJobs={appliedJobs}
                />
              );
            })}
          </div>

          {filteredJobs.length > 3 && (
            <div className="mt-8 flex justify-center">
              <Link
                to="/all-jobs"
                className="rounded-full bg-slate-900 px-8 py-3 text-white font-semibold hover:bg-blue-700 transition"
              >
                View All Jobs
              </Link>
            </div>
          )}

          {filteredJobs.length === 0 && (
            <div className="mt-8 rounded-[28px] border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-slate-600">
              No jobs matched your current search. Try a different title, company name, or location.
            </div>
          )}
        </section>

        {placementStories.length > 0 && (
          <section className="mt-14 rounded-[34px] border border-slate-200 bg-white p-8 shadow-[0_24px_80px_-42px_rgba(15,23,42,0.4)]">
            <div className="mb-6">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">Success Stories</p>
              <h2 className="mt-2 text-3xl font-black text-slate-900">Our students are now placed at top companies</h2>
            </div>

            <div className="overflow-hidden rounded-3xl">
              <div
                className="flex transition-transform duration-700"
                style={{ transform: `translateX(-${activePlacementIndex * 100}%)` }}
              >
                {placementStories.map((story) => (
                  <div key={story.id} className="min-w-full">
                    <div className="grid grid-cols-1 gap-6 rounded-3xl bg-slate-950 p-6 text-white md:grid-cols-[0.85fr_1.15fr] md:p-8">
                      <div>
                        {story.resolvedImageUrl || story.imageUrl ? (
                          <img src={story.resolvedImageUrl || story.imageUrl} alt={story.studentName || 'Student'} className="h-64 w-full rounded-2xl object-cover" />
                        ) : (
                          <div className="h-64 w-full rounded-2xl bg-slate-800" />
                        )}
                      </div>
                      <div className="flex flex-col justify-center">
                        <p className="text-xs uppercase tracking-[0.2em] text-cyan-200">Placed Student</p>
                        <h3 className="mt-3 text-3xl font-black">{story.studentName}</h3>
                        <p className="mt-3 text-lg text-slate-300">{story.companyName} | {story.role || 'Role not specified'}</p>
                        <p className="mt-2 text-2xl font-bold text-cyan-300">Package: {story.packageOffered}</p>
                        {story.quote && <p className="mt-5 text-slate-300">"{story.quote}"</p>}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-5 flex justify-center gap-2">
              {placementStories.map((story, index) => (
                <button
                  key={story.id}
                  type="button"
                  onClick={() => setActivePlacementIndex(index)}
                  className={`h-2.5 w-7 rounded-full transition ${activePlacementIndex === index ? 'bg-slate-900' : 'bg-slate-300'}`}
                  aria-label={`Go to slide ${index + 1}`}
                />
              ))}
            </div>
          </section>
        )}

        {user ? (
          <>
            <section className="mt-14">
              <div className="mb-6 flex items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">Personal Shortlist</p>
                  <h2 className="mt-2 text-3xl font-black text-slate-900">Saved jobs</h2>
                </div>
                <p className="text-sm text-slate-500">{savedJobList.length} saved</p>
              </div>
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 xl:grid-cols-3">
                {savedJobList.map((job) => {
                  const companyName = companies.find((company) => company.id === job.companyId)?.name;
                  return (
                    <JobCard
                      key={job.id}
                      job={job}
                      companyName={companyName}
                      user={user}
                      onApply={handleApply}
                      isSaved={true}
                      onToggleSave={toggleSave}
                      appliedJobs={appliedJobs}
                    />
                  );
                })}
              </div>
              {savedJobList.length === 0 && (
                <div className="mt-6 rounded-[28px] border border-slate-200 bg-white px-6 py-8 text-slate-600">
                  Save jobs from the main listings to build your shortlist.
                </div>
              )}
            </section>

            <section className="mt-14">
              <div className="mb-6 flex items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">Application Tracker</p>
                  <h2 className="mt-2 text-3xl font-black text-slate-900">Applied jobs</h2>
                </div>
                <p className="text-sm text-slate-500">{appliedJobs.length} applications</p>
              </div>
              <div className="space-y-4">
                {appliedJobs.map((application) => {
                  const job = jobs.find((jobItem) => jobItem.id === application.jobId);
                  if (!job) return null;

                  return (
                    <div key={application.id} className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_20px_60px_-42px_rgba(15,23,42,0.4)]">
                      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                        <div>
                          <h3 className="text-xl font-bold text-slate-900">{job.title}</h3>
                          <p className="mt-2 text-sm text-slate-600">
                            Company: {job.company || companies.find((company) => company.id === job.companyId)?.name || 'Unknown'} | Location: {job.location}
                          </p>
                        </div>
                        <div className={`rounded-full px-4 py-2 text-sm font-semibold ${application.status === 'Interview Submitted' ? 'bg-indigo-100 text-indigo-700' : application.status === 'Selected' ? 'bg-emerald-100 text-emerald-700' : application.status === 'Interview Selected' ? 'bg-cyan-100 text-cyan-700' : application.status === 'Rejected' ? 'bg-rose-100 text-rose-700' : application.status === 'Terminated' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>
                          {application.status}
                        </div>
                      </div>
                      {application.statusMessage && <p className="mt-4 text-sm text-red-600">Message: {application.statusMessage}</p>}
                      {(application.resumePath || application.resumeUrl) && (
                        <button
                          type="button"
                          onClick={() => handleOpenResume(application)}
                          className="mt-5 rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-900 hover:text-slate-900"
                        >
                          Download Submitted Resume
                        </button>
                      )}
                      {application.status === 'Interview Selected' && (
                        <button
                          type="button"
                          onClick={() => navigate(`/interview/${application.id}`)}
                          className="mt-4 rounded-full bg-cyan-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-cyan-700"
                        >
                          Start Interview Session
                        </button>
                      )}
                      {application.status === 'Interview Submitted' && (
                        <p className="mt-4 rounded-xl bg-indigo-50 px-4 py-3 text-sm text-indigo-700">
                          Your response is recorded. Wait for further notification from the company.
                        </p>
                      )}
                      {application.status === 'Pending' && (
                        <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-700">
                          Your application is under review. The interview room will unlock after the company selects you for interview.
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
              {appliedJobs.length === 0 && (
                <div className="mt-6 rounded-[28px] border border-slate-200 bg-white px-6 py-8 text-slate-600">
                  Your submitted applications will appear here with live status updates.
                </div>
              )}
            </section>
          </>
        ) : (
          <section className="mt-14 rounded-[34px] border border-slate-200 bg-white p-8 shadow-[0_24px_80px_-42px_rgba(15,23,42,0.4)]">
            <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">Candidate Access</p>
                <h2 className="mt-2 text-3xl font-black text-slate-900">Ready to apply?</h2>
                <p className="mt-4 max-w-2xl text-base leading-8 text-slate-600">
                  Create your candidate account to save jobs, upload your resume, and track application status from one place.
                </p>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row lg:justify-end">
                <Link to="/login" className="rounded-full border border-slate-300 px-6 py-3 text-center font-semibold text-slate-700 transition hover:border-blue-500 hover:text-blue-700">
                  Login
                </Link>
                <Link to="/register" className="rounded-full bg-slate-900 px-6 py-3 text-center font-semibold text-white transition hover:bg-blue-700">
                  Register as Candidate
                </Link>
              </div>
            </div>
          </section>
        )}
      </div>

      <footer className="border-t border-slate-200 bg-slate-950 text-slate-100">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-3 lg:px-8">
          <div>
            <h3 className="text-xl font-bold">Manas Hire</h3>
            <p className="mt-3 text-sm text-slate-300">A modern job portal for students, professionals, and companies hiring top talent.</p>
          </div>
          <div>
            <h4 className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-300">Contact Us</h4>
            <p className="mt-3 text-sm">Email: support@manashire.com</p>
            <p className="text-sm">Phone: +91 98765 43210</p>
          </div>
          <div>
            <h4 className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-300">Social Media</h4>
            <div className="mt-3 flex items-center gap-3">
              {socialLinks.map((item) => (
                <a
                  key={item.name}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={item.name}
                  title={item.name}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-700 bg-slate-900 text-slate-200 transition hover:border-cyan-300 hover:text-cyan-200"
                >
                  {item.icon}
                </a>
              ))}
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default UserDashboard;
