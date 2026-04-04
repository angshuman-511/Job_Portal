import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowTopRightOnSquareIcon,
  BuildingOffice2Icon,
  BriefcaseIcon,
  DocumentTextIcon,
  HeartIcon,
  MapPinIcon,
} from '@heroicons/react/24/outline';
import { HeartIcon as HeartSolid } from '@heroicons/react/24/solid';
import { arrayRemove, arrayUnion, addDoc, collection, doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { uploadResumeToSupabase, isSupabaseConfigured } from '../supabase';
import { motion } from 'framer-motion';

const JobCard = ({ job, companyName, user, onApply, isSaved, onToggleSave, appliedJobs = [] }) => {
  const navigate = useNavigate();
  const [applying, setApplying] = useState(false);
  const [resumeFile, setResumeFile] = useState(null);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [applyModalOpen, setApplyModalOpen] = useState(false);
  const [applicantName, setApplicantName] = useState('');
  const [applicantEmail, setApplicantEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState('');
  const [qualification, setQualification] = useState('');
  const [experience, setExperience] = useState('');
  const [coverLetter, setCoverLetter] = useState('');
  const [applyError, setApplyError] = useState('');

  const userId = user?.uid;
  const displayCompanyName = companyName || job.company || 'Confidential Company';
  const displaySalary = job.salary ? `$${job.salary}` : 'Negotiable';
  const displayJobType = job.jobType || 'Full Time';
  const descriptionPreview = job.description?.length > 140 ? `${job.description.slice(0, 140)}...` : job.description;

  // Check if user has already applied for this job
  const userApplication = appliedJobs.find((app) => app.jobId === job.id);
  const canApply = !userApplication || userApplication.status === 'Rejected';
  const applicationStatus = userApplication?.status;

  const resetApplicationForm = () => {
    setApplyError('');
    setResumeFile(null);
    setPhone('');
    setQualification('');
    setExperience('');
    setCoverLetter('');
  };

  const openApplyFlow = () => {
    if (!user) {
      navigate('/login');
      return;
    }

    setApplicantEmail(user.email || '');
    setApplyError('');
    setApplyModalOpen(true);
  };

  const closeApplyModal = () => {
    setApplyModalOpen(false);
    resetApplicationForm();
  };

  const handleSubmitApplication = async () => {
    if (!userId) return;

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
    setUploadingResume(true);
    setApplyError('');

    try {
      const { resumeUrl, resumePath, resumeBucket } = await uploadResumeToSupabase({
        file: resumeFile,
        userId,
        jobId: job.id,
      });

      await addDoc(collection(db, 'applications'), {
        userId,
        jobId: job.id,
        jobTitle: job.title || '',
        companyId: job.companyId || null,
        companyName: displayCompanyName,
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

      if (onApply) onApply(job.id);
      setApplyModalOpen(false);
      resetApplicationForm();
    } catch (err) {
      console.error('Error applying for job:', err);
      const message = String(err?.message || '').toLowerCase();
      if (message.includes('row-level security')) {
        setApplyError('Upload blocked by Supabase RLS policy. Please allow Storage upload/read for your bucket.');
      } else if (message.includes('bucket') && message.includes('not found')) {
        setApplyError('Supabase bucket not found. Create the bucket from VITE_SUPABASE_RESUME_BUCKET (default: resumes).');
      } else if (message.includes('supabase is not configured')) {
        setApplyError('Resume upload is not configured. Add Supabase env keys in .env and restart Vite.');
      } else {
        setApplyError(err?.message || 'Failed to apply. Please try again.');
      }
    } finally {
      setUploadingResume(false);
      setApplying(false);
    }
  };

  const toggleSave = async () => {
    if (!userId) {
      navigate('/login');
      return;
    }

    const userRef = doc(db, 'users', userId);
    if (isSaved) {
      await updateDoc(userRef, { savedJobs: arrayRemove(job.id) });
    } else {
      await updateDoc(userRef, { savedJobs: arrayUnion(job.id) });
    }

    if (onToggleSave) onToggleSave(job.id);
  };

  return (
    <>
      <motion.article
        whileHover={{ y: -6 }}
        className="group relative overflow-hidden rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_18px_50px_-24px_rgba(15,23,42,0.35)] transition"
      >
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-cyan-400 via-blue-500 to-emerald-400" />
        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <div className="mb-3 inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-600">
              Featured Opening
            </div>
            <h3 className="text-2xl font-black text-slate-900">{job.title}</h3>
            <div className="mt-3 flex flex-wrap gap-2 text-sm text-slate-600">
              <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-3 py-1 text-blue-700">
                <BuildingOffice2Icon className="h-4 w-4" />
                {displayCompanyName}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-emerald-700">
                <MapPinIcon className="h-4 w-4" />
                {job.location || 'Remote / Flexible'}
              </span>
              <span className="rounded-full bg-amber-50 px-3 py-1 font-semibold text-amber-700">
                {displaySalary}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-3 py-1 font-semibold text-violet-700">
                <BriefcaseIcon className="h-4 w-4" />
                {displayJobType}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={toggleSave}
            className="rounded-full border border-slate-200 p-2 text-slate-500 transition hover:border-rose-200 hover:text-rose-500"
            title={user ? 'Save job' : 'Login to save jobs'}
          >
            {isSaved ? <HeartSolid className="h-5 w-5 text-rose-500" /> : <HeartIcon className="h-5 w-5" />}
          </button>
        </div>

        <p className="mb-6 text-sm leading-7 text-slate-600">{descriptionPreview}</p>

        <div className="flex flex-col gap-3 sm:flex-row">
          <Link
            to={`/jobs/${job.id}`}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-slate-300 px-4 py-3 font-semibold text-slate-700 transition hover:border-slate-900 hover:text-slate-900"
          >
            <DocumentTextIcon className="h-5 w-5" />
            View Details
          </Link>
          {!canApply ? (
            <button
              type="button"
              disabled
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-slate-400 px-4 py-3 font-semibold text-white cursor-not-allowed"
              title={
                applicationStatus === 'Pending'
                  ? 'Your application is under review. Please wait for updates.'
                  : applicationStatus === 'Selected'
                  ? 'You have been selected! Wait for the hiring process to complete.'
                  : applicationStatus === 'Terminated'
                  ? 'This hiring process has ended. Reopen if the position is posted again.'
                  : `Application ${applicationStatus?.toLowerCase()}`
              }
            >
              {applicationStatus === 'Pending' && '⏳ Application Pending'}
              {applicationStatus === 'Selected' && '✓ You are Selected'}
              {applicationStatus === 'Terminated' && '✗ Hiring Closed'}
              {!applicationStatus && 'Application In Progress'}
            </button>
          ) : (
            <button
              type="button"
              onClick={openApplyFlow}
              className={`inline-flex flex-1 items-center justify-center gap-2 rounded-full px-4 py-3 font-semibold text-white transition ${
                applicationStatus === 'Rejected'
                  ? 'bg-amber-600 hover:bg-amber-700'
                  : 'bg-slate-900 hover:bg-blue-700'
              }`}
            >
              {applicationStatus === 'Rejected' ? 'Reapply' : 'Apply Now'}
              <ArrowTopRightOnSquareIcon className="h-5 w-5" />
            </button>
          )}
        </div>

        {!user && (
          <p className="mt-4 text-xs uppercase tracking-[0.18em] text-slate-500">
            Login or register to save jobs and apply instantly
          </p>
        )}
        
        {userApplication && (
          <div className="mt-4 rounded-lg p-3 text-sm">
            {applicationStatus === 'Pending' && (
              <p className="bg-blue-50 px-4 py-3 rounded-lg text-blue-700">
                Your application is under review. We'll notify you with updates soon.
              </p>
            )}
            {applicationStatus === 'Selected' && (
              <p className="bg-emerald-50 px-4 py-3 rounded-lg text-emerald-700">
                🎉 Congratulations! You have been selected. Please wait for further instructions from the hiring team.
              </p>
            )}
            {applicationStatus === 'Rejected' && (
              <p className="bg-amber-50 px-4 py-3 rounded-lg text-amber-700">
                Your previous application was not selected. You can apply again for this position.
              </p>
            )}
            {applicationStatus === 'Terminated' && (
              <p className="bg-red-50 px-4 py-3 rounded-lg text-red-700">
                This hiring process has been terminated. No new applications are being accepted.
              </p>
            )}
          </div>
        )}
      </motion.article>

      {applyModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-2xl rounded-[28px] bg-white p-8 shadow-2xl">
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-blue-600">Application</p>
                <h3 className="mt-2 text-2xl font-black text-slate-900">Apply for {job.title}</h3>
                <p className="mt-2 text-sm text-slate-600">Share your details and upload your resume to submit the application.</p>
              </div>
              <button type="button" onClick={closeApplyModal} className="rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:border-slate-400 hover:text-slate-900">
                Close
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <input
                type="text"
                placeholder="Full Name *"
                value={applicantName}
                onChange={(event) => setApplicantName(event.target.value)}
                className="rounded-2xl border border-slate-200 px-4 py-3"
              />
              <input
                type="email"
                placeholder="Email *"
                value={applicantEmail}
                onChange={(event) => setApplicantEmail(event.target.value)}
                className="rounded-2xl border border-slate-200 px-4 py-3"
              />
              <input
                type="tel"
                placeholder="Phone Number *"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                className="rounded-2xl border border-slate-200 px-4 py-3"
              />
              <input
                type="text"
                placeholder="Highest Qualification *"
                value={qualification}
                onChange={(event) => setQualification(event.target.value)}
                className="rounded-2xl border border-slate-200 px-4 py-3"
              />
              <input
                type="text"
                placeholder="Years of Experience"
                value={experience}
                onChange={(event) => setExperience(event.target.value)}
                className="rounded-2xl border border-slate-200 px-4 py-3 md:col-span-2"
              />
              <textarea
                placeholder="Cover letter / additional notes"
                value={coverLetter}
                onChange={(event) => setCoverLetter(event.target.value)}
                className="h-28 rounded-2xl border border-slate-200 px-4 py-3 md:col-span-2"
              />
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
            </div>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={closeApplyModal}
                className="rounded-full border border-slate-300 px-5 py-3 font-semibold text-slate-700 transition hover:border-slate-900"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSubmitApplication}
                disabled={applying || uploadingResume}
                className="rounded-full bg-slate-900 px-5 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
              >
                {applying || uploadingResume ? 'Submitting...' : 'Submit Application'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default JobCard;
