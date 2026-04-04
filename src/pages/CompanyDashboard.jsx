import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { collection, query, onSnapshot, addDoc, updateDoc, deleteDoc, doc, where, getDoc, arrayRemove, arrayUnion } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { getResumeAccessUrl, getStorageAssetUrl, uploadPublicAssetToSupabase } from '../supabase';
import { useAuthState } from 'react-firebase-hooks/auth';
import { motion } from 'framer-motion';
import AnnouncementBanner from '../components/AnnouncementBanner.jsx';

const CompanyDashboard = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [user] = useAuthState(auth);
  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [interviewSessions, setInterviewSessions] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [newJob, setNewJob] = useState({ title: '', location: '', jobType: 'Full Time', description: '', salary: '' });
  const [editingJob, setEditingJob] = useState(null);

  const [isEditingCompany, setIsEditingCompany] = useState(false);
  const [editCompanyName, setEditCompanyName] = useState('');
  const [editCompanyDescription, setEditCompanyDescription] = useState('');
  const [editCompanyPhone, setEditCompanyPhone] = useState('');
  const [editCompanyWebsite, setEditCompanyWebsite] = useState('');
  const [editCompanyAddress, setEditCompanyAddress] = useState('');
  const [editCompanyIndustry, setEditCompanyIndustry] = useState('');
  const [editCompanySize, setEditCompanySize] = useState('');
  const [editCompanyFoundedYear, setEditCompanyFoundedYear] = useState('');
  const [editCompanyLinkedIn, setEditCompanyLinkedIn] = useState('');
  const [companyLogoFile, setCompanyLogoFile] = useState(null);
  const [companyEditError, setCompanyEditError] = useState('');

  const [terminateApp, setTerminateApp] = useState(null);
  const [terminateMessage, setTerminateMessage] = useState('');
  const [terminateError, setTerminateError] = useState('');

  useEffect(() => {
    if (!user) return;
    
    // Fetch company data
    const compQ = query(collection(db, 'companies'));
    const unsubscribeCompanies = onSnapshot(compQ, async (snap) => {
      const nextCompanies = await Promise.all(
        snap.docs.map(async (companyDoc) => {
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

    // Fetch only this company's jobs
    const jobsQ = query(collection(db, 'jobs'), where('companyId', '==', user.uid));
    const unsubscribeJobs = onSnapshot(jobsQ, (snap) => setJobs(snap.docs.map(d => ({ id: d.id, ...d.data() }))));

    // Fetch all applications and filter client-side by company context.
    const appQ = query(collection(db, 'applications'));
    const unsubscribeApplications = onSnapshot(appQ, (snap) => {
      setApplications(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    const sessionQ = query(collection(db, 'interviewSessions'));
    const unsubscribeSessions = onSnapshot(sessionQ, (snap) => {
      setInterviewSessions(snap.docs.map((sessionDoc) => ({ id: sessionDoc.id, ...sessionDoc.data() })));
    });

    return () => {
      unsubscribeCompanies();
      unsubscribeJobs();
      unsubscribeApplications();
      unsubscribeSessions();
    };
  }, [user]);

  const companyJobIds = new Set(jobs.map((job) => job.id));
  const filteredApplications = applications.filter(
    (app) => app.companyId === user?.uid || companyJobIds.has(app.jobId)
  );
  const getInterviewSession = (applicationId) => interviewSessions.find((session) => session.applicationId === applicationId);

  const handleAddJob = async (e) => {
    e.preventDefault();
    try {
      if (editingJob) {
        // Update existing job
        await updateDoc(doc(db, 'jobs', editingJob.id), { 
          ...newJob, 
          updatedAt: new Date() 
        });
        setEditingJob(null);
      } else {
        // Add new job (include company name for job listing)
        let companyName = currentCompany?.name || '';
        if (!companyName) {
          const companySnap = await getDoc(doc(db, 'companies', user.uid));
          if (companySnap.exists()) {
            companyName = companySnap.data()?.name || '';
          }
        }

        const jobRef = await addDoc(collection(db, 'jobs'), { 
          ...newJob, 
          companyId: user.uid, 
          company: companyName,
          timestamp: new Date() 
        });

        // Track posted jobs for company
        await updateDoc(doc(db, 'companies', user.uid), {
          postedJobs: arrayUnion(jobRef.id),
        });
      }
      setNewJob({ title: '', location: '', jobType: 'Full Time', description: '', salary: '' });
    } catch (err) {
      console.error('Error saving job:', err);
    }
  };

  const handleUpdateStatus = async (appId, status) => {
    const app = applications.find(a => a.id === appId);
    if (!app) return;

    // Once selected, you cannot move back to interview setup or pending
    if (app.status === 'Selected' && (status === 'Pending' || status === 'Interview Selected' || status === 'Rejected')) {
      alert('Cannot change status back after final selection. Use Terminate instead.');
      return;
    }

    if (app.status === 'Pending' && status === 'Selected') {
      alert('Select Interview Selected first, then finalize after the interview.');
      return;
    }

    if (app.status === 'Interview Selected' && status === 'Pending') {
      alert('Once an interview is scheduled, do not move back to Pending.');
      return;
    }

    if (app.status === 'Interview Submitted' && !['Selected', 'Rejected'].includes(status)) {
      alert('Interview is already submitted. Choose Selected or Rejected as the final decision.');
      return;
    }

    // Once terminated, do not allow changes
    if (app.status === 'Terminated') {
      alert('This application has been terminated and cannot be updated.');
      return;
    }

    try {
      await updateDoc(doc(db, 'applications', appId), { status });
    } catch (err) {
      console.error('Error updating status:', err);
    }
  };

  const openTerminateModal = (app) => {
    setTerminateApp(app);
    setTerminateMessage('');
    setTerminateError('');
  };

  const closeTerminateModal = () => {
    setTerminateApp(null);
    setTerminateMessage('');
    setTerminateError('');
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

  const handleOpenInterviewPlatform = (application) => {
    if (!application?.id) return;
    navigate(`/interview/${application.id}`);
  };

  const handleTerminate = async () => {
    if (!terminateApp) return;
    if (!terminateMessage.trim()) {
      setTerminateError('Please enter a message for the applicant.');
      return;
    }

    try {
      await updateDoc(doc(db, 'applications', terminateApp.id), {
        status: 'Terminated',
        statusMessage: terminateMessage.trim(),
        statusUpdatedAt: new Date(),
      });
      closeTerminateModal();
    } catch (err) {
      console.error('Error terminating application:', err);
      setTerminateError('Failed to send message. Please try again.');
    }
  };

  const handleDeleteJob = async (jobId) => {
    if (confirm('Delete this job?')) {
      try {
        await deleteDoc(doc(db, 'jobs', jobId));
        await updateDoc(doc(db, 'companies', user.uid), {
          postedJobs: arrayRemove(jobId),
        });
      } catch (err) {
        console.error('Error deleting job:', err);
      }
    }
  };

  const handleEditJob = (job) => {
    setEditingJob(job);
    setNewJob({ 
      title: job.title, 
      location: job.location, 
      jobType: job.jobType || 'Full Time',
      description: job.description, 
      salary: job.salary 
    });
  };

  const handleCancelEdit = () => {
    setEditingJob(null);
    setNewJob({ title: '', location: '', jobType: 'Full Time', description: '', salary: '' });
  };

  const handleSaveCompanyDetails = async () => {
    if (!currentCompany) return;
    if (!editCompanyName.trim()) {
      setCompanyEditError('Company name cannot be empty.');
      return;
    }

    try {
      let logoUrl = currentCompany.logoUrl || '';
      let logoPath = currentCompany.logoPath || '';
      let logoBucket = currentCompany.logoBucket || '';

      if (companyLogoFile) {
        const upload = await uploadPublicAssetToSupabase({
          file: companyLogoFile,
          folder: 'company-logos',
          ownerId: currentCompany.id,
        });
        logoUrl = upload.publicUrl;
        logoPath = upload.filePath;
        logoBucket = upload.bucket;
      }

      await updateDoc(doc(db, 'companies', currentCompany.id), {
        name: editCompanyName.trim(),
        description: editCompanyDescription.trim(),
        contactPhone: editCompanyPhone.trim(),
        website: editCompanyWebsite.trim(),
        address: editCompanyAddress.trim(),
        industry: editCompanyIndustry.trim(),
        companySize: editCompanySize.trim(),
        foundedYear: editCompanyFoundedYear.trim(),
        linkedIn: editCompanyLinkedIn.trim(),
        logoUrl,
        logoPath,
        logoBucket,
      });
      setIsEditingCompany(false);
      setCompanyLogoFile(null);
      setCompanyEditError('');
    } catch (err) {
      console.error('Error updating company details:', err);
      setCompanyEditError('Failed to update details. Please try again.');
    }
  };

  const handleReapplyVerification = async () => {
    if (!currentCompany) return;

    try {
      await updateDoc(doc(db, 'companies', currentCompany.id), {
        verified: false,
        rejected: false,
        rejectionReason: '',
        rejectedAt: null,
        terminated: false,
        terminationReason: '',
        terminatedAt: null,
        lastReapplyAt: new Date(),
      });
    } catch (err) {
      console.error('Error reapplying for verification:', err);
    }
  };

  const markAdminMessageSeen = async (msg) => {
    if (!currentCompany) return;

    try {
      const updatedMessages = (currentCompany.adminMessages || []).map((m) =>
        m.id === msg.id ? { ...m, seen: true } : m
      );

      await updateDoc(doc(db, 'companies', currentCompany.id), {
        adminMessages: updatedMessages,
      });
    } catch (err) {
      console.error('Error marking message as seen:', err);
    }
  };

  // Get current company info
  const currentCompany = companies.find(c => c.id === user?.uid);
  const isCompanyProfileRoute = location.pathname === '/company-profile';
  const isCompanyVerified = currentCompany?.verified === true;
  const isCompanyRejected = currentCompany?.rejected === true;
  const isCompanyTerminated = currentCompany?.terminated === true;

  useEffect(() => {
    if (!currentCompany || isEditingCompany) return;
    setEditCompanyName(currentCompany.name || '');
    setEditCompanyDescription(currentCompany.description || '');
    setEditCompanyPhone(currentCompany.contactPhone || '');
    setEditCompanyWebsite(currentCompany.website || '');
    setEditCompanyAddress(currentCompany.address || '');
    setEditCompanyIndustry(currentCompany.industry || '');
    setEditCompanySize(currentCompany.companySize || '');
    setEditCompanyFoundedYear(currentCompany.foundedYear || '');
    setEditCompanyLinkedIn(currentCompany.linkedIn || '');
  }, [currentCompany, isEditingCompany]);

  return (
    <div className="pt-20 p-4 max-w-7xl mx-auto min-h-screen bg-gradient-to-br from-violet-50 to-purple-100">
      <AnnouncementBanner userType="companies" />
      <motion.h1 initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-3xl font-bold mb-6 text-purple-800">
        Company Dashboard
      </motion.h1>

      {/* Verification Status Banner */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className={`mb-6 p-4 rounded-lg font-semibold ${isCompanyVerified ? 'bg-green-100 border border-green-400 text-green-800' : isCompanyRejected ? 'bg-red-100 border border-red-400 text-red-800' : 'bg-yellow-100 border border-yellow-400 text-yellow-800'}`}
      >
        {isCompanyVerified ? (
          <>
            <p>✓ Status: Verified</p>
            <p className="text-sm">Your company has been approved! You can post and manage jobs.</p>
          </>
        ) : isCompanyTerminated ? (
          <>
            <p>⚠️ Status: Terminated</p>
            <p className="text-sm">Your company was terminated by an admin. Review the reason below and re-register.</p>
            {currentCompany?.terminationReason && (
              <p className="text-sm mt-2 font-medium text-red-700">Reason: {currentCompany.terminationReason}</p>
            )}
            <button
              onClick={handleReapplyVerification}
              className="mt-3 inline-flex items-center justify-center rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
            >
              Reapply for Verification
            </button>
          </>
        ) : isCompanyRejected ? (
          <>
            <p>✕ Status: Rejected</p>
            <p className="text-sm">Your company was rejected. Please review the reason below and reapply.</p>
            {currentCompany?.rejectionReason && (
              <p className="text-sm mt-2 font-medium text-red-700">Reason: {currentCompany.rejectionReason}</p>
            )}
            <button
              onClick={handleReapplyVerification}
              className="mt-3 inline-flex items-center justify-center rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
            >
              Reapply for Verification
            </button>
          </>
        ) : (
          <>
            <p>⏳ Status: Pending Verification</p>
            <p className="text-sm">Your company is awaiting admin verification. You'll be able to post jobs once approved.</p>
          </>
        )}
      </motion.div>

      {/* Company Info Card */}
      {currentCompany && isCompanyProfileRoute && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mb-8 bg-purple-50 p-4 rounded-lg border border-purple-200 shadow-md">
          {isEditingCompany ? (
            <>
              <h2 className="text-2xl font-bold text-purple-800">Edit Company Details</h2>
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  {currentCompany.resolvedLogoUrl || currentCompany.logoUrl ? (
                    <img src={currentCompany.resolvedLogoUrl || currentCompany.logoUrl} alt={currentCompany.name || 'Company'} className="h-14 w-14 rounded-full object-cover border border-purple-300" />
                  ) : (
                    <div className="h-14 w-14 rounded-full bg-purple-100 border border-purple-300" />
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setCompanyLogoFile(e.target.files?.[0] || null)}
                    className="w-full p-2 border border-purple-300 rounded-lg"
                  />
                </div>
                <input
                  type="text"
                  value={editCompanyName}
                  onChange={(e) => setEditCompanyName(e.target.value)}
                  className="w-full p-3 border border-purple-300 rounded-lg"
                  placeholder="Company Name"
                />
                <textarea
                  value={editCompanyDescription}
                  onChange={(e) => setEditCompanyDescription(e.target.value)}
                  className="w-full p-3 border border-purple-300 rounded-lg h-24"
                  placeholder="Description"
                />
                <input
                  type="text"
                  value={editCompanyPhone}
                  onChange={(e) => setEditCompanyPhone(e.target.value)}
                  className="w-full p-3 border border-purple-300 rounded-lg"
                  placeholder="Contact Number"
                />
                <input
                  type="text"
                  value={editCompanyWebsite}
                  onChange={(e) => setEditCompanyWebsite(e.target.value)}
                  className="w-full p-3 border border-purple-300 rounded-lg"
                  placeholder="Website URL"
                />
                <input
                  type="text"
                  value={editCompanyAddress}
                  onChange={(e) => setEditCompanyAddress(e.target.value)}
                  className="w-full p-3 border border-purple-300 rounded-lg"
                  placeholder="Office Address"
                />
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <input
                    type="text"
                    value={editCompanyIndustry}
                    onChange={(e) => setEditCompanyIndustry(e.target.value)}
                    className="w-full p-3 border border-purple-300 rounded-lg"
                    placeholder="Industry"
                  />
                  <input
                    type="text"
                    value={editCompanySize}
                    onChange={(e) => setEditCompanySize(e.target.value)}
                    className="w-full p-3 border border-purple-300 rounded-lg"
                    placeholder="Company Size"
                  />
                  <input
                    type="text"
                    value={editCompanyFoundedYear}
                    onChange={(e) => setEditCompanyFoundedYear(e.target.value)}
                    className="w-full p-3 border border-purple-300 rounded-lg"
                    placeholder="Founded Year"
                  />
                </div>
                <input
                  type="text"
                  value={editCompanyLinkedIn}
                  onChange={(e) => setEditCompanyLinkedIn(e.target.value)}
                  className="w-full p-3 border border-purple-300 rounded-lg"
                  placeholder="LinkedIn URL"
                />
                {companyEditError && <p className="text-red-500">{companyEditError}</p>}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleSaveCompanyDetails}
                    className="flex-1 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditingCompany(false)}
                    className="flex-1 bg-gray-200 text-gray-700 py-2 rounded-lg hover:bg-gray-300"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="flex justify-between items-start">
                <div>
                  {(currentCompany.resolvedLogoUrl || currentCompany.logoUrl) && <img src={currentCompany.resolvedLogoUrl || currentCompany.logoUrl} alt={currentCompany.name || 'Company'} className="h-14 w-14 rounded-full object-cover border border-purple-300 mb-2" />}
                  <h2 className="text-2xl font-bold text-purple-800">{currentCompany.name}</h2>
                  <p className="text-purple-700">Email: {currentCompany.email}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsEditingCompany(true)}
                  className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
                >
                  Edit
                </button>
              </div>
              <p className="text-purple-700">Description: {currentCompany.description}</p>
              {currentCompany.contactPhone && <p className="text-purple-700">Phone: {currentCompany.contactPhone}</p>}
              {currentCompany.website && <p className="text-purple-700">Website: {currentCompany.website}</p>}
              {currentCompany.address && <p className="text-purple-700">Address: {currentCompany.address}</p>}
              {currentCompany.industry && <p className="text-purple-700">Industry: {currentCompany.industry}</p>}
              {currentCompany.companySize && <p className="text-purple-700">Company Size: {currentCompany.companySize}</p>}
              {currentCompany.foundedYear && <p className="text-purple-700">Founded: {currentCompany.foundedYear}</p>}
              {currentCompany.linkedIn && <p className="text-purple-700">LinkedIn: {currentCompany.linkedIn}</p>}
              <p className="text-sm mt-2 text-purple-600">Posted Jobs: {jobs.length}</p>
            </>
          )}
        </motion.div>
      )}

      {/* Admin Messages */}
      {currentCompany?.adminMessages?.some((msg) => !msg.seen) && (
        <section className="mb-8">
          <h2 className="text-2xl mb-4 text-purple-700">Messages from Admin</h2>
          <div className="space-y-2">
            {currentCompany.adminMessages
              .filter((msg) => !msg.seen)
              .map((msg) => (
                <div key={msg.id || msg.sentAt} className="bg-purple-100 p-3 rounded-lg border border-purple-200">
                  <p className="text-sm text-purple-800">{msg.text}</p>
                  <p className="text-xs text-purple-600 mt-1">{new Date(msg.sentAt?.toDate ? msg.sentAt.toDate() : msg.sentAt).toLocaleString()}</p>
                  <button
                    type="button"
                    onClick={() => markAdminMessageSeen(msg)}
                    className="mt-2 text-xs text-blue-700 hover:underline"
                  >
                    Mark as seen
                  </button>
                </div>
              ))}
          </div>
        </section>
      )}

      {/* Post Job Form - Only if verified */}
      {isCompanyVerified && (
        <section className="mb-8">
          <h2 className="text-2xl mb-4 text-purple-700">Post New Job</h2>
          <form onSubmit={handleAddJob} className="space-y-4 max-w-md bg-purple-50 p-4 rounded-lg shadow-lg border border-purple-300">
            <input 
              type="text" 
              placeholder="Job Title" 
              value={newJob.title} 
              onChange={(e) => setNewJob({...newJob, title: e.target.value})} 
              required 
              className="w-full p-3 border border-purple-300 rounded-lg focus:border-purple-500" 
            />
            <input 
              type="text" 
              placeholder="Location" 
              value={newJob.location} 
              onChange={(e) => setNewJob({...newJob, location: e.target.value})} 
              required 
              className="w-full p-3 border border-purple-300 rounded-lg focus:border-purple-500" 
            />
            <select
              value={newJob.jobType}
              onChange={(e) => setNewJob({ ...newJob, jobType: e.target.value })}
              className="w-full p-3 border border-purple-300 rounded-lg focus:border-purple-500"
            >
              <option value="Full Time">Full Time</option>
              <option value="Intern">Intern</option>
              <option value="Contract">Contract</option>
            </select>
            <input 
              type="text" 
              placeholder="Salary (e.g., 50000)" 
              value={newJob.salary} 
              onChange={(e) => setNewJob({...newJob, salary: e.target.value})} 
              className="w-full p-3 border border-purple-300 rounded-lg focus:border-purple-500" 
            />
            <textarea 
              placeholder="Job Description" 
              value={newJob.description} 
              onChange={(e) => setNewJob({...newJob, description: e.target.value})} 
              required 
              className="w-full p-3 border border-purple-300 rounded-lg h-20 focus:border-purple-500" 
            />
            <div className="flex gap-2">
              <button type="submit" className="flex-1 bg-purple-600 text-white py-3 rounded-lg hover:bg-purple-700 transition">
                {editingJob ? 'Update Job' : 'Post Job'}
              </button>
              {editingJob && (
                <button type="button" onClick={handleCancelEdit} className="flex-1 bg-gray-400 text-white py-3 rounded-lg hover:bg-gray-500 transition">
                  Cancel
                </button>
              )}
            </div>
          </form>
        </section>
      )}

      {/* Manage Your Jobs */}
      <section className="mb-8">
        <h2 className="text-2xl mb-4 text-purple-700">Your Posted Jobs ({jobs.length})</h2>
        <div className="space-y-4">
          {jobs.map(job => (
            <motion.div whileHover={{ scale: 1.02 }} key={job.id} className="bg-purple-50 p-4 rounded-lg border border-purple-200 flex justify-between items-center shadow-md">
              <div>
                <h3 className="font-bold text-purple-800">{job.title}</h3>
                <p className="text-sm text-purple-600">{job.description}</p>
                <p className="text-sm text-purple-600">Company: {currentCompany?.name || job.company || 'Unknown'}</p>
                <p>Location: {job.location} | Type: {job.jobType || 'Full Time'} | Salary: ${job.salary || 'N/A'}</p>
              </div>
              <div className="space-x-2">
                {isCompanyVerified && <button onClick={() => handleEditJob(job)} className="bg-blue-500 text-white px-3 py-1 rounded hover:bg-blue-600">Edit</button>}
                {isCompanyVerified && <button onClick={() => handleDeleteJob(job.id)} className="bg-red-500 text-white px-3 py-1 rounded hover:bg-red-600">Delete</button>}
              </div>
            </motion.div>
          ))}
          {jobs.length === 0 && <p className="bg-purple-50 p-4 rounded-lg text-purple-600">No jobs posted yet. {!isCompanyVerified && 'Wait for verification to post jobs.'}</p>}
        </div>
      </section>

      {/* Received Applications */}
      <section className="mb-8">
        <h2 className="text-2xl mb-4 text-purple-700">Received Applications ({filteredApplications.length})</h2>
        <div className="space-y-4">
          {filteredApplications.length > 0 ? (
            filteredApplications.map(app => {
              const job = jobs.find(j => j.id === app.jobId);
              return (
                <motion.div whileHover={{ scale: 1.02 }} key={app.id} className="bg-purple-50 p-4 rounded-lg border border-purple-200 shadow-md">
                  <p className="font-semibold text-purple-800">Job: {job?.title || app.jobTitle || 'Unknown Job'}</p>
                  <p className="text-purple-700">Company: {app.companyName || currentCompany?.name || 'Unknown Company'}</p>
                  <p className="text-purple-700">Applicant ID: {app.userId}</p>
                  {app.applicantName && <p className="text-purple-700">Name: {app.applicantName}</p>}
                  {app.applicantEmail && <p className="text-purple-700">Email: {app.applicantEmail}</p>}
                  {app.phone && <p className="text-purple-700">Phone: {app.phone}</p>}
                  {app.qualification && <p className="text-purple-700">Qualification: {app.qualification}</p>}
                  {app.experience && <p className="text-purple-700">Experience: {app.experience}</p>}
                  {app.coverLetter && (
                    <p className="text-purple-700">Cover Letter: {app.coverLetter}</p>
                  )}
                  {(app.appliedAt || app.timestamp) && (
                    <p className="text-purple-700">
                      Applied On: {new Date((app.appliedAt?.toDate ? app.appliedAt.toDate() : app.appliedAt) || (app.timestamp?.toDate ? app.timestamp.toDate() : app.timestamp)).toLocaleString()}
                    </p>
                  )}
                  {(app.resumePath || app.resumeUrl) && (
                    <p className="text-purple-700">
                      Resume:{' '}
                      <button
                        type="button"
                        onClick={() => handleOpenResume(app)}
                        className="underline hover:text-purple-900"
                      >
                        Download
                      </button>
                    </p>
                  )}

                  {app.statusMessage && (
                    <p className="text-red-600 font-semibold">Message: {app.statusMessage}</p>
                  )}

                  <p className="text-purple-700">Current Status: {app.status}</p>

                  {getInterviewSession(app.id) ? (
                    <div className="mt-4 rounded-lg border border-indigo-200 bg-indigo-50 p-4 text-sm text-indigo-900">
                      <p className="font-semibold">Interview session record</p>
                      <p className="mt-1">Session: {getInterviewSession(app.id)?.status || 'idle'}</p>
                      <p>Timer: {getInterviewSession(app.id)?.elapsedSeconds || 0}s</p>
                      {getInterviewSession(app.id)?.lastActivity?.message && (
                        <p className="mt-1">Last activity: {getInterviewSession(app.id).lastActivity.message}</p>
                      )}
                    </div>
                  ) : (
                    <div className="mt-3 rounded-lg bg-purple-100 p-3 text-sm text-purple-800">
                      No interview session started yet.
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => handleOpenInterviewPlatform(app)}
                    className="mt-3 inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-white hover:bg-indigo-700"
                  >
                    View Interview Record
                  </button>

                  {(app.status === 'Selected' || app.status === 'Terminated') ? (
                    <div className="mt-2 flex flex-col gap-2">
                      {app.status === 'Selected' && (
                        <button
                          type="button"
                          onClick={() => openTerminateModal(app)}
                          className="w-full bg-red-500 text-white py-2 rounded-lg hover:bg-red-600"
                        >
                          Terminate & Message
                        </button>
                      )}
                      <p className="text-sm text-gray-600">Status cannot be changed once selected.</p>
                    </div>
                  ) : (
                    <select 
                      onChange={(e) => handleUpdateStatus(app.id, e.target.value)} 
                      defaultValue={app.status} 
                      className="border border-purple-300 p-2 rounded mt-2 focus:border-purple-500"
                    >
                      <option value="Pending">Pending</option>
                      <option value="Interview Selected">Interview Selected</option>
                      <option value="Interview Submitted" disabled>Interview Submitted</option>
                      <option value="Selected">Selected</option>
                      <option value="Rejected">Rejected</option>
                    </select>
                  )}
                </motion.div>
              );
            })
          ) : (
            <p className="bg-purple-50 p-4 rounded-lg text-purple-600">No applications yet. Post jobs to receive applications.</p>
          )}
        </div>
      </section>

      {/* Termination Message Modal */}
      {terminateApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl p-6 max-w-lg w-full shadow-lg">
            <h3 className="text-xl font-semibold mb-2">Terminate {terminateApp.applicantName || 'Applicant'}</h3>
            <p className="text-sm text-gray-600 mb-4">Send a message to the applicant explaining the termination.</p>

            <textarea
              value={terminateMessage}
              onChange={(e) => setTerminateMessage(e.target.value)}
              placeholder="Enter message to the applicant"
              className="w-full p-3 border border-gray-300 rounded-lg h-28"
            />
            {terminateError && <p className="text-red-500 mt-2 text-sm">{terminateError}</p>}

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={closeTerminateModal}
                className="px-4 py-2 rounded-lg bg-gray-200 hover:bg-gray-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleTerminate}
                className="px-4 py-2 rounded-lg bg-red-600 text-white hover:bg-red-700"
              >
                Terminate
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Analytics */}
      <section className="mt-8 p-4 bg-purple-50 rounded-lg border border-purple-200 shadow-md">
        <h2 className="text-2xl mb-4 text-purple-700">Analytics</h2>
        <p className="text-purple-600">Total Jobs Posted: {jobs.length}</p>
        <p className="text-purple-600">Total Applications Received: {filteredApplications.length}</p>
      </section>
    </div>
  );
};

export default CompanyDashboard;
