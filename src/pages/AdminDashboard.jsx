import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, query, onSnapshot, addDoc, updateDoc, deleteDoc, doc, where, arrayUnion, orderBy } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { getResumeAccessUrl, uploadPublicAssetToSupabase, getStorageAssetUrl } from '../supabase';
import { useAuthState } from 'react-firebase-hooks/auth';
import { motion } from 'framer-motion';

const AdminDashboard = ({ role }) => {
  const [user] = useAuthState(auth);
  const navigate = useNavigate();
  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [interviewSessions, setInterviewSessions] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [unverifiedCompanies, setUnverifiedCompanies] = useState([]);
  const [companyToReject, setCompanyToReject] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState('');

  const [terminateCompany, setTerminateCompany] = useState(null);
  const [terminateReason, setTerminateReason] = useState('');
  const [terminateCompanyError, setTerminateCompanyError] = useState('');

  const [messageCompanyId, setMessageCompanyId] = useState('all');
  const [adminMessage, setAdminMessage] = useState('');
  const [messageError, setMessageError] = useState('');
  const [placements, setPlacements] = useState([]);
  const [placementImage, setPlacementImage] = useState(null);
  const [placementError, setPlacementError] = useState('');
  const [editingPlacement, setEditingPlacement] = useState(null);
  const [placementForm, setPlacementForm] = useState({
    studentName: '',
    companyName: '',
    packageOffered: '',
    role: '',
    quote: '',
    active: true,
  });

  const [terminateApp, setTerminateApp] = useState(null);
  const [terminateMessage, setTerminateMessage] = useState('');
  const [terminateError, setTerminateError] = useState('');
  const [newJob, setNewJob] = useState({ title: '', company: '', location: '', description: '', salary: '' });
  const [editingJob, setEditingJob] = useState(null);
  const isAdmin = true; // This component is for admin only

  const formatDate = (value) => {
    if (!value) return 'N/A';
    const dateValue = value?.toDate ? value.toDate() : value;
    const date = new Date(dateValue);
    if (Number.isNaN(date.getTime())) return 'N/A';
    return date.toLocaleString();
  };

  useEffect(() => {
    if (!user) return;
    
    // Fetch ALL jobs (admin only)
    const jobsQ = query(collection(db, 'jobs'));
    onSnapshot(jobsQ, (snap) => setJobs(snap.docs.map(d => ({ id: d.id, ...d.data() }))));

    // Fetch ALL applications (admin only)
    const appQ = query(collection(db, 'applications'));
    onSnapshot(appQ, (snap) => setApplications(snap.docs.map(d => ({ id: d.id, ...d.data() }))));

    // Fetch ALL companies (admin only) with resolved logo URLs
    const compQ = query(collection(db, 'companies'));
    onSnapshot(compQ, async (snap) => {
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
    
    // Fetch unverified companies (admin only) with resolved logo URLs
    const unverifiedQ = query(collection(db, 'companies'), where('verified', '==', false));
    onSnapshot(unverifiedQ, async (snap) => {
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
      setUnverifiedCompanies(nextCompanies);
    });

    // Fetch placement stories with resolved image URLs
    const placementsQ = query(collection(db, 'placements'), orderBy('createdAt', 'desc'));
    onSnapshot(placementsQ, async (snap) => {
      const nextPlacements = await Promise.all(
        snap.docs.map(async (placementDoc) => {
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

    const sessionQ = query(collection(db, 'interviewSessions'));
    onSnapshot(sessionQ, (snap) => setInterviewSessions(snap.docs.map((sessionDoc) => ({ id: sessionDoc.id, ...sessionDoc.data() }))));
  }, [user]);

  // Only treat companies as pending if they haven't been rejected explicitly.
  const pendingCompanies = unverifiedCompanies.filter((comp) => !comp.rejected && !comp.terminated);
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
        // Add new job
        await addDoc(collection(db, 'jobs'), { 
          ...newJob, 
          companyId: user.uid, 
          timestamp: new Date() 
        });
      }
      setNewJob({ title: '', company: '', location: '', description: '', salary: '' });
    } catch (err) {
      console.error('Error saving job:', err);
    }
  };

  const handleUpdateStatus = async (appId, status) => {
    const app = applications.find(a => a.id === appId);
    if (!app) return;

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
      await deleteDoc(doc(db, 'jobs', jobId));
    }
  };

  const handleEditJob = (job) => {
    setEditingJob(job);
    setNewJob({ 
      title: job.title, 
      company: job.company, 
      location: job.location, 
      description: job.description, 
      salary: job.salary 
    });
  };

  const handleCancelEdit = () => {
    setEditingJob(null);
    setNewJob({ title: '', company: '', location: '', description: '', salary: '' });
  };

  const handleVerifyCompany = async (companyId) => {
    try {
      await updateDoc(doc(db, 'companies', companyId), {
        verified: true,
        rejected: false,
        rejectionReason: '',
        rejectedAt: null,
      });
    } catch (err) {
      console.error('Error verifying company:', err);
    }
  };

  const openRejectModal = (company) => {
    setCompanyToReject(company);
    setRejectReason('');
    setRejectError('');
  };

  const closeRejectModal = () => {
    setCompanyToReject(null);
    setRejectReason('');
    setRejectError('');
  };

  const handleConfirmReject = async () => {
    if (!companyToReject) return;
    if (!rejectReason.trim()) {
      setRejectError('Please provide a reason for rejection.');
      return;
    }

    try {
      await updateDoc(doc(db, 'companies', companyToReject.id), {
        verified: false,
        rejected: true,
        rejectionReason: rejectReason.trim(),
        rejectedAt: new Date(),
      });
      closeRejectModal();
    } catch (err) {
      console.error('Error rejecting company:', err);
      setRejectError('Failed to reject company. Please try again.');
    }
  };

  const openTerminateCompanyModal = (company) => {
    setTerminateCompany(company);
    setTerminateReason('');
    setTerminateCompanyError('');
  };

  const closeTerminateCompanyModal = () => {
    setTerminateCompany(null);
    setTerminateReason('');
    setTerminateCompanyError('');
  };

  const handleConfirmTerminateCompany = async () => {
    if (!terminateCompany) return;
    if (!terminateReason.trim()) {
      setTerminateCompanyError('Please provide a reason for termination.');
      return;
    }

    try {
      await updateDoc(doc(db, 'companies', terminateCompany.id), {
        verified: false,
        rejected: false,
        rejectedAt: null,
        rejectionReason: '',
        terminated: true,
        terminationReason: terminateReason.trim(),
        terminatedAt: new Date(),
      });
      closeTerminateCompanyModal();
    } catch (err) {
      console.error('Error terminating company:', err);
      setTerminateCompanyError('Failed to terminate company. Please try again.');
    }
  };

  const handleSendAdminMessage = async () => {
    if (!adminMessage.trim()) {
      setMessageError('Please enter a message to send.');
      return;
    }

    const messagePayload = {
      id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      text: adminMessage.trim(),
      sentAt: new Date(),
      seen: false,
    };

    try {
      if (messageCompanyId === 'all') {
        const updates = companies.map((comp) =>
          updateDoc(doc(db, 'companies', comp.id), { adminMessages: arrayUnion(messagePayload) })
        );
        await Promise.all(updates);
      } else {
        await updateDoc(doc(db, 'companies', messageCompanyId), {
          adminMessages: arrayUnion(messagePayload),
        });
      }

      setAdminMessage('');
      setMessageError('');
    } catch (err) {
      console.error('Error sending message:', err);
      setMessageError('Failed to send message. Please try again.');
    }
  };

  const resetPlacementForm = () => {
    setPlacementForm({
      studentName: '',
      companyName: '',
      packageOffered: '',
      role: '',
      quote: '',
      active: true,
    });
    setPlacementImage(null);
    setEditingPlacement(null);
    setPlacementError('');
  };

  const handleEditPlacement = (placement) => {
    setEditingPlacement(placement);
    setPlacementForm({
      studentName: placement.studentName || '',
      companyName: placement.companyName || '',
      packageOffered: placement.packageOffered || '',
      role: placement.role || '',
      quote: placement.quote || '',
      active: placement.active !== false,
    });
    setPlacementImage(null);
    setPlacementError('');
  };

  const handleSavePlacement = async (e) => {
    e.preventDefault();

    if (!placementForm.studentName.trim() || !placementForm.companyName.trim() || !placementForm.packageOffered.trim()) {
      setPlacementError('Student name, company name, and package are required.');
      return;
    }

    try {
      let imageUrl = editingPlacement?.imageUrl || '';
      let imagePath = editingPlacement?.imagePath || '';
      let imageBucket = editingPlacement?.imageBucket || '';

      if (placementImage) {
        const upload = await uploadPublicAssetToSupabase({
          file: placementImage,
          folder: 'placements',
          ownerId: user?.uid || 'admin',
        });

        imageUrl = upload.publicUrl;
        imagePath = upload.filePath;
        imageBucket = upload.bucket;
      }

      const payload = {
        studentName: placementForm.studentName.trim(),
        companyName: placementForm.companyName.trim(),
        packageOffered: placementForm.packageOffered.trim(),
        role: placementForm.role.trim(),
        quote: placementForm.quote.trim(),
        active: Boolean(placementForm.active),
        imageUrl,
        imagePath,
        imageBucket,
        updatedAt: new Date(),
      };

      if (editingPlacement) {
        await updateDoc(doc(db, 'placements', editingPlacement.id), payload);
      } else {
        await addDoc(collection(db, 'placements'), {
          ...payload,
          createdAt: new Date(),
        });
      }

      resetPlacementForm();
    } catch (err) {
      console.error('Error saving placement:', err);
      setPlacementError(err?.message || 'Failed to save placement.');
    }
  };

  const handleDeletePlacement = async (placementId) => {
    if (!confirm('Delete this placement story?')) return;
    try {
      await deleteDoc(doc(db, 'placements', placementId));
      if (editingPlacement?.id === placementId) {
        resetPlacementForm();
      }
    } catch (err) {
      console.error('Error deleting placement:', err);
      setPlacementError('Failed to delete placement.');
    }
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

  
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Stats Dashboard */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-12"
        >
          <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl p-6 text-white shadow-xl">
            <p className="text-blue-100 text-sm font-semibold">Total Jobs</p>
            <p className="text-4xl font-bold mt-2">{jobs.length}</p>
            <p className="text-blue-200 text-xs mt-3">Active listings</p>
          </div>
          <div className="bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl p-6 text-white shadow-xl">
            <p className="text-purple-100 text-sm font-semibold">Applications</p>
            <p className="text-4xl font-bold mt-2">{applications.length}</p>
            <p className="text-purple-200 text-xs mt-3">Total submissions</p>
          </div>
          <div className="bg-gradient-to-br from-pink-500 to-pink-600 rounded-xl p-6 text-white shadow-xl">
            <p className="text-pink-100 text-sm font-semibold">Companies</p>
            <p className="text-4xl font-bold mt-2">{companies.length}</p>
            <p className="text-pink-200 text-xs mt-3">Registered partners</p>
          </div>
          <div className="bg-gradient-to-br from-orange-500 to-orange-600 rounded-xl p-6 text-white shadow-xl">
            <p className="text-orange-100 text-sm font-semibold">Pending</p>
            <p className="text-4xl font-bold mt-2">{pendingCompanies.length}</p>
            <p className="text-orange-200 text-xs mt-3">Need verification</p>
          </div>
        </motion.div>

      {/* Post Job Form */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold mb-6 text-white flex items-center gap-2">
          <span>📝</span> Post New Job
        </h2>
        <form onSubmit={handleAddJob} className="max-w-2xl bg-slate-800 border border-slate-700 rounded-xl p-6 shadow-xl">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input 
              type="text" 
              placeholder="Job Title" 
              value={newJob.title} 
              onChange={(e) => setNewJob({...newJob, title: e.target.value})} 
              required 
              className="p-3 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:border-indigo-500 focus:outline-none transition" 
            />
            <input 
              type="text" 
              placeholder="Company Name" 
              value={newJob.company} 
              onChange={(e) => setNewJob({...newJob, company: e.target.value})} 
              required 
              className="p-3 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:border-indigo-500 focus:outline-none transition" 
            />
            <input 
              type="text" 
              placeholder="Location" 
              value={newJob.location} 
              onChange={(e) => setNewJob({...newJob, location: e.target.value})} 
              required 
              className="p-3 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:border-indigo-500 focus:outline-none transition" 
            />
            <input 
              type="text" 
              placeholder="Salary (e.g., 50000)" 
              value={newJob.salary} 
              onChange={(e) => setNewJob({...newJob, salary: e.target.value})} 
              className="p-3 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:border-indigo-500 focus:outline-none transition" 
            />
          </div>
          <textarea 
            placeholder="Job Description" 
            value={newJob.description} 
            onChange={(e) => setNewJob({...newJob, description: e.target.value})} 
            required 
            className="w-full mt-4 p-3 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:border-indigo-500 focus:outline-none transition h-24 resize-none" 
          />
          <div className="flex gap-3 mt-4">
            <button type="submit" className="flex-1 bg-gradient-to-r from-indigo-600 to-purple-600 text-white py-3 rounded-lg hover:from-indigo-700 hover:to-purple-700 transition font-semibold">
              {editingJob ? '✓ Update Job' : '➕ Post Job'}
            </button>
            {editingJob && (
              <button type="button" onClick={handleCancelEdit} className="flex-1 bg-slate-700 hover:bg-slate-600 text-white py-3 rounded-lg transition font-semibold">
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="mb-12">
        <h2 className="text-2xl font-bold mb-6 text-white flex items-center gap-2">
          <span>🎓</span> Student Placement Stories
        </h2>
        <form onSubmit={handleSavePlacement} className="space-y-4 max-w-2xl bg-slate-800 p-6 rounded-xl shadow-lg border border-slate-700 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              type="text"
              placeholder="Student Name *"
              value={placementForm.studentName}
              onChange={(e) => setPlacementForm({ ...placementForm, studentName: e.target.value })}
              className="p-3 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:border-indigo-500 focus:outline-none transition"
            />
            <input
              type="text"
              placeholder="Company Name *"
              value={placementForm.companyName}
              onChange={(e) => setPlacementForm({ ...placementForm, companyName: e.target.value })}
              className="p-3 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:border-indigo-500 focus:outline-none transition"
            />
            <input
              type="text"
              placeholder="Package (e.g., 18 LPA) *"
              value={placementForm.packageOffered}
              onChange={(e) => setPlacementForm({ ...placementForm, packageOffered: e.target.value })}
              className="p-3 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:border-indigo-500 focus:outline-none transition"
            />
            <input
              type="text"
              placeholder="Role (e.g., SDE-1)"
              value={placementForm.role}
              onChange={(e) => setPlacementForm({ ...placementForm, role: e.target.value })}
              className="p-3 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:border-indigo-500 focus:outline-none transition"
            />
            <textarea
              placeholder="Short quote or achievement"
              value={placementForm.quote}
              onChange={(e) => setPlacementForm({ ...placementForm, quote: e.target.value })}
              className="w-full p-3 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:border-indigo-500 focus:outline-none transition md:col-span-2 resize-none"
              rows={3}
            />
            <div className="md:col-span-2">
              <label className="block text-sm text-slate-300 mb-2 font-semibold">Student Image</label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setPlacementImage(e.target.files?.[0] || null)}
                className="w-full p-3 bg-slate-700 border border-slate-600 rounded-lg text-slate-400 file:text-white file:bg-indigo-600 file:border-0 file:rounded file:px-3 file:py-2 hover:file:bg-indigo-700 transition"
              />
            </div>
            <label className="md:col-span-2 inline-flex items-center gap-3 text-sm text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={placementForm.active}
                onChange={(e) => setPlacementForm({ ...placementForm, active: e.target.checked })}
                className="w-4 h-4 rounded accent-indigo-600"
              />
              <span>Show this story on homepage slider</span>
            </label>
          </div>
          {placementError && <p className="text-red-400 text-sm font-semibold">{placementError}</p>}
          <div className="flex gap-3 mt-4">
            <button type="submit" className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white px-6 py-3 rounded-lg hover:from-indigo-700 hover:to-purple-700 transition font-semibold flex-1">
              {editingPlacement ? '✓ Update Story' : '➕ Add Story'}
            </button>
            {editingPlacement && (
              <button type="button" onClick={resetPlacementForm} className="bg-slate-700 text-slate-200 px-6 py-3 rounded-lg hover:bg-slate-600 transition font-semibold flex-1">
                Cancel Edit
              </button>
            )}
          </div>
        </form>

        <div className="space-y-4">
          {placements.map((placement) => (
            <motion.div whileHover={{ scale: 1.01 }} key={placement.id} className="bg-slate-800 border border-slate-700 rounded-lg p-5 shadow-lg hover:shadow-xl transition">
              <div className="flex gap-4 items-start md:items-center">
                <div className="flex-shrink-0">
                  {placement.resolvedImageUrl ? (
                    <img src={placement.resolvedImageUrl} alt={placement.studentName || 'Student'} className="h-20 w-20 rounded-full object-cover border-2 border-indigo-600 shadow-lg" />
                  ) : (
                    <div className="h-20 w-20 rounded-full bg-slate-700 border-2 border-indigo-600 flex items-center justify-center">
                      <span className="text-3xl">👤</span>
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-white text-lg leading-tight">{placement.studentName}</p>
                  <p className="text-sm text-slate-300 mt-1">{placement.companyName} | {placement.packageOffered}</p>
                  {placement.role && <p className="text-sm text-indigo-400 mt-1">📌 {placement.role}</p>}
                  <p className="text-xs text-slate-500 mt-2">Status: {placement.active === false ? '🔒 Hidden' : '👁️ Visible'}</p>
                </div>
                <div className="flex gap-2 flex-shrink-0">
                  <button type="button" onClick={() => handleEditPlacement(placement)} className="bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition font-semibold text-sm whitespace-nowrap">Edit</button>
                  <button type="button" onClick={() => handleDeletePlacement(placement.id)} className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 transition font-semibold text-sm whitespace-nowrap">Delete</button>
                </div>
              </div>
            </motion.div>
          ))}
          {placements.length === 0 && <p className="text-slate-400 bg-slate-800 p-4 rounded-lg border border-slate-700">No placement stories added yet.</p>}
        </div>
      </section>

      {/* Manage All Jobs */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold mb-6 text-white flex items-center gap-2">
          <span>📋</span> All Jobs ({jobs.length})
        </h2>
        <div className="space-y-4">
          {jobs.map(job => (
            <motion.div whileHover={{ scale: 1.01 }} key={job.id} className="bg-slate-800 p-5 rounded-lg border border-slate-700 flex flex-col md:flex-row md:justify-between md:items-start gap-4 shadow-lg hover:shadow-xl transition">
              <div className="flex-1">
                <h3 className="font-bold text-white text-lg">{job.title}</h3>
                <p className="text-sm text-indigo-400 font-semibold mt-1">
                  {job.company || companies.find(c => c.id === job.companyId)?.name || 'Unknown'}
                </p>
                <p className="text-slate-300 mt-2 text-sm">{job.description}</p>
                <div className="flex gap-4 mt-3 text-sm text-slate-400">
                  <span>📍 {job.location}</span>
                  <span>💰 ${job.salary || 'N/A'}</span>
                </div>
              </div>
              <div className="flex gap-2 mt-4 md:mt-0">
                <button onClick={() => handleEditJob(job)} className="bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition font-semibold text-sm whitespace-nowrap">Edit</button>
                <button onClick={() => handleDeleteJob(job.id)} className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 transition font-semibold text-sm whitespace-nowrap">Delete</button>
              </div>
            </motion.div>
          ))}
          {jobs.length === 0 && <p className="bg-slate-800 p-4 rounded-lg text-slate-400 border border-slate-700">No jobs posted yet.</p>}
        </div>
      </section>

      {/* All Applications */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold mb-6 text-white flex items-center gap-2">
          <span>📝</span> All Applications ({applications.length})
        </h2>
        <div className="space-y-4">
          {applications.map(app => (
            <motion.div whileHover={{ scale: 1.01 }} key={app.id} className="bg-slate-800 p-5 rounded-lg border border-slate-700 shadow-lg hover:shadow-xl transition">
              <div className="flex flex-col md:flex-row md:justify-between md:items-start gap-4">
                <div className="flex-1">
                  <p className="text-white font-semibold text-lg">
                    {app.applicantName || 'Applicant'} 
                    <span className={`ml-3 px-3 py-1 rounded-full text-sm font-semibold ${
                      app.status === 'Selected' ? 'bg-green-500/20 text-green-400' :
                      app.status === 'Rejected' ? 'bg-red-500/20 text-red-400' :
                      app.status === 'Terminated' ? 'bg-red-500/20 text-red-400' :
                      'bg-yellow-500/20 text-yellow-400'
                    }`}>
                      {app.status}
                    </span>
                  </p>
                  <p className="text-indigo-400 mt-2 font-semibold">{app.jobTitle || jobs.find((job) => job.id === app.jobId)?.title || 'Unknown Job'}</p>
                  {getInterviewSession(app.id) ? (
                    <div className="mt-4 rounded-lg border border-slate-600 bg-slate-700/50 p-4 text-sm text-slate-200">
                      <p className="font-semibold text-white">Interview session record</p>
                      <p className="mt-1">Session: {getInterviewSession(app.id)?.status || 'idle'}</p>
                      <p>Timer: {getInterviewSession(app.id)?.elapsedSeconds || 0}s</p>
                      {getInterviewSession(app.id)?.lastActivity?.message && (
                        <p className="mt-1">Last activity: {getInterviewSession(app.id).lastActivity.message}</p>
                      )}
                    </div>
                  ) : (
                    <div className="mt-3 rounded-lg bg-slate-700/40 p-3 text-sm text-slate-300">
                      No interview session started yet.
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => handleOpenInterviewPlatform(app)}
                    className="mt-3 bg-indigo-600 text-white py-2 px-4 rounded-lg hover:bg-indigo-700 transition font-semibold text-sm whitespace-nowrap"
                  >
                    View Interview Record
                  </button>
                  <div className="mt-3 space-y-1 text-sm text-slate-300">
                    {app.applicantEmail && <p>📧 {app.applicantEmail}</p>}
                    {app.phone && <p>📞 {app.phone}</p>}
                    {app.qualification && <p>🎓 {app.qualification}</p>}
                    {app.experience && <p>💼 {app.experience}</p>}
                    {app.coverLetter && <p>✍️ has cover letter</p>}
                    {(app.resumePath || app.resumeUrl) && (
                      <p>📄 Resume: <button type="button" onClick={() => handleOpenResume(app)} className="text-indigo-400 hover:text-indigo-300 underline">Download</button></p>
                    )}
                    {app.resumeName && <p>📁 {app.resumeName}</p>}
                  </div>
                  {app.statusMessage && (
                    <p className="text-red-400 font-semibold mt-3 p-2 bg-red-500/10 rounded border border-red-500/30">📋 {app.statusMessage}</p>
                  )}
                  <p className="text-xs text-slate-400 mt-2">Applied: {formatDate(app.appliedAt || app.timestamp)}</p>
                </div>
                <div className="flex flex-col gap-2 mt-4 md:mt-0">
                  {(app.status === 'Selected' || app.status === 'Terminated') ? (
                    <>
                      {app.status === 'Selected' && (
                        <button
                          type="button"
                          onClick={() => openTerminateModal(app)}
                          className="bg-red-600 text-white py-2 px-4 rounded-lg hover:bg-red-700 transition font-semibold text-sm whitespace-nowrap"
                        >
                          Terminate & Message
                        </button>
                      )}
                      <p className="text-xs text-slate-400 text-center">Status locked</p>
                    </>
                  ) : (
                    <select 
                      onChange={(e) => handleUpdateStatus(app.id, e.target.value)} 
                      defaultValue={app.status} 
                      className="bg-slate-700 text-white border border-slate-600 p-2 rounded-lg focus:border-indigo-500 focus:outline-none transition text-sm font-semibold"
                    >
                      <option value="Pending">⏳ Pending</option>
                      <option value="Interview Selected">🗓 Interview Selected</option>
                      <option value="Interview Submitted" disabled>📝 Interview Submitted</option>
                      <option value="Selected">✓ Selected</option>
                      <option value="Rejected">✕ Rejected</option>
                    </select>
                  )}
                </div>
              </div>
            </motion.div>
          ))}
          {applications.length === 0 && <p className="bg-slate-800 p-4 rounded-lg text-slate-400 border border-slate-700">No applications yet.</p>}
        </div>
      </section>

      {/* Termination Message Modal */}
      {terminateApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="bg-slate-800 rounded-xl p-6 max-w-md w-full shadow-2xl border border-slate-700">
            <h3 className="text-xl font-semibold text-white mb-2">Terminate {terminateApp.applicantName || 'Applicant'}</h3>
            <p className="text-sm text-slate-400 mb-4">Send a message to the applicant explaining the termination.</p>

            <textarea
              value={terminateMessage}
              onChange={(e) => setTerminateMessage(e.target.value)}
              placeholder="Enter message to the applicant"
              className="w-full p-3 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:border-indigo-500 focus:outline-none transition h-28 resize-none"
            />
            {terminateError && <p className="text-red-400 mt-3 text-sm font-semibold">{terminateError}</p>}

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={closeTerminateModal}
                className="px-4 py-2 rounded-lg bg-slate-700 text-slate-200 hover:bg-slate-600 transition font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleTerminate}
                className="px-4 py-2 rounded-lg bg-red-600 text-white hover:bg-red-700 transition font-semibold"
              >
                Terminate
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Company Verification & Management */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold mb-6 text-white flex items-center gap-2">
          <span>🏢</span> Company Verification ({pendingCompanies.length} pending)
        </h2>

        {companyToReject && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
            <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="bg-slate-800 rounded-xl p-6 max-w-md w-full shadow-2xl border border-slate-700">
              <h3 className="text-xl font-semibold text-white mb-2">Reject {companyToReject.name}</h3>
              <p className="text-sm text-slate-400 mb-4">Please provide a reason for rejecting this company.</p>
              <textarea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                rows={4}
                className="w-full bg-slate-700 border border-slate-600 rounded-lg p-3 text-white placeholder-slate-400 focus:border-indigo-500 focus:outline-none transition resize-none"
                placeholder="Reason for rejection"
              />
              {rejectError && <p className="text-red-400 text-sm mt-3 font-semibold">{rejectError}</p>}
              <div className="mt-6 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={closeRejectModal}
                  className="px-4 py-2 rounded-lg bg-slate-700 text-slate-200 hover:bg-slate-600 transition font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmReject}
                  className="px-4 py-2 rounded-lg bg-red-600 text-white hover:bg-red-700 transition font-semibold"
                >
                  Submit Reject
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {terminateCompany && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
            <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="bg-slate-800 rounded-xl p-6 max-w-md w-full shadow-2xl border border-slate-700">
              <h3 className="text-xl font-semibold text-white mb-2">Terminate {terminateCompany.name}</h3>
              <p className="text-sm text-slate-400 mb-4">Please provide a reason for terminating this company.</p>
              <textarea
                value={terminateReason}
                onChange={(e) => setTerminateReason(e.target.value)}
                rows={4}
                className="w-full bg-slate-700 border border-slate-600 rounded-lg p-3 text-white placeholder-slate-400 focus:border-indigo-500 focus:outline-none transition resize-none"
                placeholder="Reason for termination"
              />
              {terminateCompanyError && <p className="text-red-400 text-sm mt-3 font-semibold">{terminateCompanyError}</p>}
              <div className="mt-6 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={closeTerminateCompanyModal}
                  className="px-4 py-2 rounded-lg bg-slate-700 text-slate-200 hover:bg-slate-600 transition font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmTerminateCompany}
                  className="px-4 py-2 rounded-lg bg-red-600 text-white hover:bg-red-700 transition font-semibold"
                >
                  Terminate Company
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {pendingCompanies.length > 0 ? (
          <div className="space-y-4 mb-8">
            {pendingCompanies.map(comp => (
              <motion.div whileHover={{ scale: 1.01 }} key={comp.id} className="bg-yellow-500/10 p-5 rounded-lg border-2 border-yellow-500/30 shadow-lg hover:shadow-xl transition">
                <div className="flex gap-4 items-start md:items-center">
                  <div className="flex-shrink-0">
                    {comp.resolvedLogoUrl ? (
                      <img src={comp.resolvedLogoUrl} alt={comp.name} className="h-24 w-24 rounded-lg object-cover border-2 border-yellow-500 shadow-md" />
                    ) : (
                      <div className="h-24 w-24 rounded-lg bg-gradient-to-br from-yellow-500/20 to-yellow-600/20 border-2 border-yellow-500 flex items-center justify-center">
                        <span className="text-3xl">🏢</span>
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-white text-lg">{comp.name}</h3>
                    <p className="text-slate-300 text-sm mt-1">📧 {comp.email}</p>
                    <p className="text-slate-400 text-sm mt-1 line-clamp-2">{comp.description}</p>
                    <p className="text-yellow-400 text-sm font-semibold mt-2">📋 Posted Jobs: {jobs.filter((job) => job.companyId === comp.id).length}</p>
                  </div>
                  <div className="flex gap-2 flex-wrap flex-shrink-0">
                    <button 
                      onClick={() => handleVerifyCompany(comp.id)} 
                      className="bg-gradient-to-r from-green-600 to-emerald-600 text-white px-4 py-2 rounded-lg hover:from-green-700 hover:to-emerald-700 transition font-semibold text-sm whitespace-nowrap">
                      ✓ Verify
                    </button>
                    <button
                      type="button"
                      onClick={() => openRejectModal(comp)}
                      className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 transition font-semibold text-sm whitespace-nowrap"
                    >
                      ✕ Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => openTerminateCompanyModal(comp)}
                      className="bg-orange-600 text-white px-4 py-2 rounded-lg hover:bg-orange-700 transition font-semibold text-sm whitespace-nowrap"
                    >
                      ⚠️ Terminate
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        ) : null}

        {/* Admin Message Panel */}
        <section className="mb-12">
          <h2 className="text-2xl font-bold mb-6 text-white flex items-center gap-2">
            <span>💬</span> Send Message to Company
          </h2>
          <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 shadow-lg">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
              <select
                value={messageCompanyId}
                onChange={(e) => setMessageCompanyId(e.target.value)}
                className="p-3 bg-slate-700 border border-slate-600 rounded-lg text-white focus:border-indigo-500 focus:outline-none transition"
              >
                <option value="all">All Companies</option>
                {companies.map(comp => (
                  <option key={comp.id} value={comp.id}>{comp.name}</option>
                ))}
              </select>
              <textarea
                value={adminMessage}
                onChange={(e) => setAdminMessage(e.target.value)}
                className="md:col-span-2 p-3 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:border-indigo-500 focus:outline-none transition resize-none"
                placeholder="Write a message for the company..."
                rows={3}
              />
            </div>
            {messageError && <p className="text-red-400 mb-3 font-semibold">{messageError}</p>}
            <button
              type="button"
              onClick={handleSendAdminMessage}
              className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white px-6 py-3 rounded-lg hover:from-indigo-700 hover:to-purple-700 transition font-semibold"
            >
              Send Message
            </button>
          </div>
        </section>

        {/* All Registered Companies */}
        <section className="mb-12">
          <h2 className="text-2xl font-bold mb-6 text-white flex items-center gap-2">
            <span>📊</span> All Registered Companies ({companies.length})
          </h2>
          <div className="space-y-4">
            {companies.map(comp => (
              <motion.div whileHover={{ scale: 1.01 }} key={comp.id} className="bg-slate-800 p-5 rounded-lg border border-slate-700 shadow-lg hover:shadow-xl transition">
                <div className="flex gap-4 items-start md:items-center">
                  <div className="flex-shrink-0">
                    {comp.resolvedLogoUrl ? (
                      <img src={comp.resolvedLogoUrl} alt={comp.name} className="h-24 w-24 rounded-lg object-cover border-2 border-slate-600 shadow-md" />
                    ) : (
                      <div className="h-24 w-24 rounded-lg bg-gradient-to-br from-slate-700 to-slate-600 border-2 border-slate-600 flex items-center justify-center">
                        <span className="text-3xl">🏢</span>
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="font-bold text-white text-lg">{comp.name}</h3>
                      <span className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${
                        comp.terminated ? 'bg-red-500/20 text-red-400' : 
                        comp.verified ? 'bg-green-500/20 text-green-400' : 
                        comp.rejected ? 'bg-red-500/20 text-red-400' : 
                        'bg-yellow-500/20 text-yellow-400'
                      }`}>
                        {comp.terminated ? '⚠️ Terminated' : comp.verified ? '✓ Verified' : comp.rejected ? '✕ Rejected' : '⏳ Pending'}
                      </span>
                    </div>
                    <p className="text-slate-300 text-sm">📧 {comp.email}</p>
                    <p className="text-slate-400 text-sm mt-1 line-clamp-2">{comp.description}</p>
                    <p className="text-indigo-400 text-sm font-semibold mt-2">📋 Posted Jobs: {jobs.filter((job) => job.companyId === comp.id).length}</p>
                    {comp.rejected && comp.rejectionReason && (
                      <p className="text-red-400 text-xs mt-2 italic">Rejection: {comp.rejectionReason}</p>
                    )}
                    {comp.terminated && comp.terminationReason && (
                      <p className="text-red-400 text-xs mt-2 italic">Termination: {comp.terminationReason}</p>
                    )}
                  </div>
                  <div className="flex flex-col gap-2 flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => openTerminateCompanyModal(comp)}
                      className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 transition font-semibold text-sm disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                      disabled={comp.terminated}
                    >
                      Terminate
                    </button>
                    <button
                      type="button"
                      onClick={() => { setMessageCompanyId(comp.id); setAdminMessage(''); }}
                      className="bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition font-semibold text-sm whitespace-nowrap"
                    >
                      Message
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
            {companies.length === 0 && <p className="bg-slate-800 p-4 rounded-lg text-slate-400 border border-slate-700">No companies registered yet.</p>}
          </div>
        </section>
      </section>

      {/* Analytics */}
      <section className="mt-12 p-8 bg-gradient-to-br from-slate-800 to-slate-700 rounded-xl border border-slate-700 shadow-xl">
        <h2 className="text-2xl font-bold mb-6 text-white flex items-center gap-2">
          <span>📈</span> Admin Analytics
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-slate-700/50 p-4 rounded-lg border border-slate-600">
            <p className="text-slate-400 text-sm">Total Jobs Posted</p>
            <p className="text-3xl font-bold text-white mt-2">{jobs.length}</p>
          </div>
          <div className="bg-slate-700/50 p-4 rounded-lg border border-slate-600">
            <p className="text-slate-400 text-sm">Total Applications</p>
            <p className="text-3xl font-bold text-white mt-2">{applications.length}</p>
          </div>
          <div className="bg-slate-700/50 p-4 rounded-lg border border-slate-600">
            <p className="text-slate-400 text-sm">Total Companies</p>
            <p className="text-3xl font-bold text-white mt-2">{companies.length}</p>
          </div>
          <div className="bg-slate-700/50 p-4 rounded-lg border border-slate-600">
            <p className="text-slate-400 text-sm">Pending Verification</p>
            <p className="text-3xl font-bold text-yellow-400 mt-2">{unverifiedCompanies.length}</p>
          </div>
        </div>
      </section>
    </div>
    </div>
  );
};

export default AdminDashboard;