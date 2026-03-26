import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuthState } from 'react-firebase-hooks/auth';
import { addDoc, collection, doc, getDoc } from 'firebase/firestore';
import {
  ArrowLeftIcon,
  BriefcaseIcon,
  BuildingOffice2Icon,
  MapPinIcon,
  SparklesIcon,
} from '@heroicons/react/24/outline';
import { auth, db } from '../firebase';
import { uploadResumeToSupabase, isSupabaseConfigured } from '../supabase';

const JobDetails = () => {
  const { jobId } = useParams();
  const navigate = useNavigate();
  const [user] = useAuthState(auth);

  const [job, setJob] = useState(null);
  const [companyName, setCompanyName] = useState('');
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [applyModalOpen, setApplyModalOpen] = useState(false);
  const [applyError, setApplyError] = useState('');
  const [applySuccess, setApplySuccess] = useState('');
  const [applying, setApplying] = useState(false);
  const [resumeFile, setResumeFile] = useState(null);

  const [applicantName, setApplicantName] = useState('');
  const [applicantEmail, setApplicantEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [qualification, setQualification] = useState('');
  const [experience, setExperience] = useState('');
  const [coverLetter, setCoverLetter] = useState('');

  useEffect(() => {
    const fetchJob = async () => {
      if (!jobId) return;

      setLoading(true);
      setNotFound(false);

      try {
        const jobRef = doc(db, 'jobs', jobId);
        const jobSnap = await getDoc(jobRef);
        if (!jobSnap.exists()) {
          setNotFound(true);
          setJob(null);
          return;
        }

        const jobData = { id: jobSnap.id, ...jobSnap.data() };
        setJob(jobData);

        if (jobData.companyId) {
          const companySnap = await getDoc(doc(db, 'companies', jobData.companyId));
          if (companySnap.exists()) {
            setCompanyName(companySnap.data()?.name || jobData.company || 'Confidential Company');
          } else {
            setCompanyName(jobData.company || 'Confidential Company');
          }
        } else {
          setCompanyName(jobData.company || 'Confidential Company');
        }
      } catch (err) {
        console.error('Error fetching job details:', err);
        setNotFound(true);
      } finally {
        setLoading(false);
      }
    };

    fetchJob();
  }, [jobId]);

  const openApplyFlow = () => {
    if (!user) {
      navigate('/login');
      return;
    }

    setApplicantEmail(user.email || '');
    setApplyError('');
    setApplySuccess('');
    setApplyModalOpen(true);
  };

  const closeApplyModal = () => {
    setApplyModalOpen(false);
    setApplyError('');
    setApplySuccess('');
    setResumeFile(null);
    setPhone('');
    setQualification('');
    setExperience('');
    setCoverLetter('');
  };

  const handleSubmitApplication = async () => {
    if (!user?.uid || !job) return;

    if (!applicantName.trim() || !applicantEmail.trim() || !phone.trim() || !qualification.trim()) {
      setApplyError('Please fill in all required fields.');
      return;
    }

    if (!resumeFile) {
      setApplyError('Please upload your resume.');
      return;
    }

    if (!isSupabaseConfigured) {
      setApplyError('Resume upload is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env and restart the app.');
      return;
    }

    setApplying(true);
    setApplyError('');

    try {
      const { resumeUrl, resumePath, resumeBucket } = await uploadResumeToSupabase({
        file: resumeFile,
        userId: user.uid,
        jobId: job.id,
      });

      await addDoc(collection(db, 'applications'), {
        userId: user.uid,
        jobId: job.id,
        jobTitle: job.title || '',
        companyId: job.companyId || null,
        companyName: companyName || job.company || '',
        status: 'Pending',
        timestamp: new Date(),
        appliedAt: new Date(),
        resumeUrl,
        resumePath,
        resumeBucket,
        resumeProvider: 'supabase',
        resumeName: resumeFile.name,
        resumeUploadedAt: new Date(),
        applicantName: applicantName.trim(),
        applicantEmail: applicantEmail.trim(),
        phone: phone.trim(),
        qualification: qualification.trim(),
        experience: experience.trim(),
        coverLetter: coverLetter.trim(),
      });

      setApplySuccess('Application submitted successfully. You can track status from your dashboard.');
      setTimeout(() => closeApplyModal(), 1000);
    } catch (err) {
      console.error('Error applying for job:', err);
      setApplyError(err?.message || 'Failed to apply. Please try again.');
    } finally {
      setApplying(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 pb-16 pt-28 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 text-slate-600 shadow-sm">Loading job details...</div>
      </div>
    );
  }

  if (notFound || !job) {
    return (
      <div className="mx-auto max-w-5xl px-4 pb-16 pt-28 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
          <h1 className="text-2xl font-black text-slate-900">Job not found</h1>
          <p className="mt-3 text-slate-600">This job may have been removed by the company.</p>
          <Link to="/" className="mt-6 inline-flex items-center rounded-full bg-slate-900 px-5 py-3 font-semibold text-white hover:bg-blue-700">
            Back to jobs
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(34,211,238,0.12),_transparent_35%),linear-gradient(180deg,_#f8fbff_0%,_#eef6ff_100%)] pt-24 text-slate-900">
      <div className="mx-auto max-w-5xl px-4 pb-16 sm:px-6 lg:px-8">
        <Link to="/" className="mb-5 inline-flex items-center gap-2 rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:border-slate-900 hover:text-slate-900">
          <ArrowLeftIcon className="h-4 w-4" />
          Back to all jobs
        </Link>

        <section className="rounded-[32px] border border-slate-200 bg-slate-950 p-8 text-white shadow-[0_32px_90px_-50px_rgba(15,23,42,0.8)] md:p-10">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-cyan-200">
            <SparklesIcon className="h-4 w-4" />
            Detailed Job View
          </div>
          <h1 className="mt-6 text-4xl font-black leading-tight md:text-5xl">{job.title}</h1>
          <div className="mt-5 flex flex-wrap gap-3 text-sm">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1">
              <BuildingOffice2Icon className="h-4 w-4" />
              {companyName || 'Confidential Company'}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1">
              <MapPinIcon className="h-4 w-4" />
              {job.location || 'Remote / Flexible'}
            </span>
            <span className="rounded-full bg-white/10 px-3 py-1">{job.salary ? `$${job.salary}` : 'Negotiable salary'}</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1">
              <BriefcaseIcon className="h-4 w-4" />
              {job.jobType || 'Full Time'}
            </span>
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <button type="button" onClick={openApplyFlow} className="rounded-full bg-cyan-400 px-6 py-3 font-semibold text-slate-950 hover:bg-cyan-300">
              {user ? 'Apply for this role' : 'Login to apply'}
            </button>
            {!user && (
              <Link to="/register" className="rounded-full border border-white/20 px-6 py-3 font-semibold text-white hover:border-cyan-300 hover:text-cyan-200">
                New user? Register
              </Link>
            )}
          </div>
        </section>

        <section className="mt-8 rounded-[30px] border border-slate-200 bg-white p-8 shadow-[0_20px_70px_-45px_rgba(15,23,42,0.5)] md:p-10">
          <h2 className="text-2xl font-black text-slate-900">Job description</h2>
          <p className="mt-4 whitespace-pre-line text-base leading-8 text-slate-600">{job.description || 'No detailed description available.'}</p>
        </section>
      </div>

      {applyModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-2xl rounded-[28px] bg-white p-8 shadow-2xl">
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-blue-600">Application</p>
                <h3 className="mt-2 text-2xl font-black text-slate-900">Apply for {job.title}</h3>
                <p className="mt-2 text-sm text-slate-600">Share your details and upload your resume to submit your application.</p>
              </div>
              <button type="button" onClick={closeApplyModal} className="rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:border-slate-400 hover:text-slate-900">
                Close
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <input type="text" placeholder="Full Name *" value={applicantName} onChange={(event) => setApplicantName(event.target.value)} className="rounded-2xl border border-slate-200 px-4 py-3" />
              <input type="email" placeholder="Email *" value={applicantEmail} onChange={(event) => setApplicantEmail(event.target.value)} className="rounded-2xl border border-slate-200 px-4 py-3" />
              <input type="tel" placeholder="Phone Number *" value={phone} onChange={(event) => setPhone(event.target.value)} className="rounded-2xl border border-slate-200 px-4 py-3" />
              <input type="text" placeholder="Highest Qualification *" value={qualification} onChange={(event) => setQualification(event.target.value)} className="rounded-2xl border border-slate-200 px-4 py-3" />
              <input type="text" placeholder="Years of Experience" value={experience} onChange={(event) => setExperience(event.target.value)} className="rounded-2xl border border-slate-200 px-4 py-3 md:col-span-2" />
              <textarea placeholder="Cover letter / additional notes" value={coverLetter} onChange={(event) => setCoverLetter(event.target.value)} className="h-28 rounded-2xl border border-slate-200 px-4 py-3 md:col-span-2" />
              <div className="md:col-span-2">
                <label className="mb-2 block text-sm font-semibold text-slate-700">Resume Upload *</label>
                <input
                  type="file"
                  accept="application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  onChange={(event) => setResumeFile(event.target.files?.[0] || null)}
                  className="w-full rounded-2xl border border-dashed border-slate-300 px-4 py-3 text-sm text-slate-600"
                />
                {resumeFile && <p className="mt-2 text-sm text-slate-500">Selected: {resumeFile.name}</p>}
              </div>
              {applyError && <p className="text-sm text-red-500 md:col-span-2">{applyError}</p>}
              {applySuccess && <p className="text-sm text-emerald-600 md:col-span-2">{applySuccess}</p>}
            </div>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button type="button" onClick={closeApplyModal} className="rounded-full border border-slate-300 px-5 py-3 font-semibold text-slate-700 hover:border-slate-900">
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSubmitApplication}
                disabled={applying}
                className="rounded-full bg-slate-900 px-5 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {applying ? 'Submitting...' : 'Submit Application'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default JobDetails;
