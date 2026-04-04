import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuthState } from 'react-firebase-hooks/auth';
import { arrayUnion, doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import {
  ArrowLeftIcon,
  CheckCircleIcon,
  CodeBracketSquareIcon,
  ClockIcon,
  ComputerDesktopIcon,
  PlayIcon,
  StopIcon,
  VideoCameraIcon,
} from '@heroicons/react/24/outline';
import { auth, db } from '../firebase';

const codingChallenges = [
  {
    id: 'reverse-string',
    title: 'Reverse a String',
    difficulty: 'Easy',
    description: 'Write a function named solution that returns the reversed version of the input string.',
    starterCode: `function solution(input) {
  return input;
}`,
    tests: [
      { args: ['hello'], expected: 'olleh' },
      { args: ['manas'], expected: 'sanam' },
      { args: [''], expected: '' },
    ],
  },
  {
    id: 'two-sum',
    title: 'Two Sum',
    difficulty: 'Medium',
    description: 'Return the indices of two numbers that add up to the target. Assume exactly one valid pair exists.',
    starterCode: `function solution(numbers, target) {
  return [];
}`,
    tests: [
      { args: [[2, 7, 11, 15], 9], expected: [0, 1] },
      { args: [[3, 2, 4], 6], expected: [1, 2] },
      { args: [[3, 3], 6], expected: [0, 1] },
    ],
  },
  {
    id: 'palindrome',
    title: 'Palindrome Check',
    difficulty: 'Easy',
    description: 'Return true if the string reads the same backward and forward, ignoring case.',
    starterCode: `function solution(input) {
  return false;
}`,
    tests: [
      { args: ['Madam'], expected: true },
      { args: ['racecar'], expected: true },
      { args: ['hello'], expected: false },
    ],
  },
];

const formatDuration = (seconds) => {
  const minutes = String(Math.floor(seconds / 60)).padStart(2, '0');
  const remainingSeconds = String(seconds % 60).padStart(2, '0');
  return `${minutes}:${remainingSeconds}`;
};

const areEqual = (actual, expected) => JSON.stringify(actual) === JSON.stringify(expected);

const InterviewPlatform = ({ userRole }) => {
  const { applicationId } = useParams();
  const navigate = useNavigate();
  const [user] = useAuthState(auth);
  const pageRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fullscreenExitCountRef = useRef(0);
  const ignoreFullscreenExitRef = useRef(false);

  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);
  const [accessDeniedMessage, setAccessDeniedMessage] = useState('');
  const [application, setApplication] = useState(null);
  const [job, setJob] = useState(null);
  const [companyName, setCompanyName] = useState('');
  const [candidateName, setCandidateName] = useState('');
  const [activityLog, setActivityLog] = useState([]);
  const [selectedChallengeId, setSelectedChallengeId] = useState(codingChallenges[0].id);
  const [codeDrafts, setCodeDrafts] = useState({});
  const [notes, setNotes] = useState('');
  const [interviewMode, setInterviewMode] = useState('coding');
  const [sessionState, setSessionState] = useState('idle');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [videoError, setVideoError] = useState('');
  const [fullscreenWarning, setFullscreenWarning] = useState('');
  const [testReport, setTestReport] = useState(null);
  const [saving, setSaving] = useState(false);
  const [sessionId, setSessionId] = useState('');

  const isCandidate = userRole === 'user' && application?.userId === user?.uid;
  const isRecruiter = userRole === 'company' || userRole === 'admin';
  const hasSubmittedInterview = application?.status === 'Interview Submitted' || sessionState === 'submitted';

  const currentChallenge = useMemo(() => codingChallenges.find((item) => item.id === selectedChallengeId) || codingChallenges[0], [selectedChallengeId]);
  const currentCode = codeDrafts[selectedChallengeId] ?? currentChallenge.starterCode;

  useEffect(() => {
    if (userRole !== 'user' && userRole !== 'company' && userRole !== 'admin') {
      setAccessDenied(true);
      return;
    }

    const loadInterviewContext = async () => {
      if (!applicationId) {
        setLoading(false);
        return;
      }

      try {
        const applicationSnap = await getDoc(doc(db, 'applications', applicationId));
        if (!applicationSnap.exists()) {
          setApplication(null);
          setLoading(false);
          return;
        }

        const applicationData = { id: applicationSnap.id, ...applicationSnap.data() };
        setApplication(applicationData);
        setCandidateName(applicationData.applicantName || 'Applicant');

        if (userRole === 'user') {
          if (applicationData.userId !== user?.uid) {
            setAccessDeniedMessage('You cannot open another applicant\'s interview room.');
            setAccessDenied(true);
            setLoading(false);
            return;
          }

          if (applicationData.status === 'Interview Submitted') {
            setAccessDeniedMessage('Your interview response is already recorded for this application. Wait for further notification.');
            setAccessDenied(true);
            setLoading(false);
            return;
          }

          if (applicationData.status !== 'Interview Selected') {
            setAccessDeniedMessage('The interview room will unlock after the company selects you for interview.');
            setAccessDenied(true);
            setLoading(false);
            return;
          }
        }

        if (applicationData.jobId) {
          const jobSnap = await getDoc(doc(db, 'jobs', applicationData.jobId));
          if (jobSnap.exists()) {
            setJob({ id: jobSnap.id, ...jobSnap.data() });
          }
        }

        if (applicationData.companyId) {
          const companySnap = await getDoc(doc(db, 'companies', applicationData.companyId));
          if (companySnap.exists()) {
            setCompanyName(companySnap.data()?.name || applicationData.companyName || 'Company');
          } else {
            setCompanyName(applicationData.companyName || 'Company');
          }
        } else {
          setCompanyName(applicationData.companyName || 'Company');
        }

        const sessionRef = doc(db, 'interviewSessions', applicationData.id);
        const sessionSnap = await getDoc(sessionRef);
        if (sessionSnap.exists()) {
          const sessionData = sessionSnap.data();
          setSessionId(sessionSnap.id);
          setSelectedChallengeId(sessionData.selectedChallengeId || codingChallenges[0].id);
          setCodeDrafts(sessionData.codeDrafts || {});
          setNotes(sessionData.notes || '');
          setSessionState(sessionData.status || 'idle');
          setElapsedSeconds(sessionData.elapsedSeconds || 0);
          setTestReport(sessionData.testReport || null);
          setActivityLog(sessionData.activityLog || []);
        } else {
          setSessionId(applicationData.id);
        }
      } catch (err) {
        console.error('Error loading interview context:', err);
      } finally {
        setLoading(false);
      }
    };

    loadInterviewContext();
  }, [applicationId, userRole]);

  useEffect(() => {
    let timerId = null;
    if (sessionState === 'active') {
      timerId = window.setInterval(() => {
        setElapsedSeconds((previous) => previous + 1);
      }, 1000);
    }

    return () => {
      if (timerId) window.clearInterval(timerId);
    };
  }, [sessionState]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [sessionState]);

  useEffect(() => {
    const handleFullscreenChange = async () => {
      if (sessionState !== 'active') return;

      const isFullscreen = Boolean(document.fullscreenElement);
      if (isFullscreen || ignoreFullscreenExitRef.current) {
        ignoreFullscreenExitRef.current = false;
        return;
      }

      fullscreenExitCountRef.current += 1;

      if (fullscreenExitCountRef.current === 1) {
        setFullscreenWarning('Fullscreen was exited. Return to fullscreen to continue. A second exit will automatically reject the applicant and end the interview.');
        await recordActivity('fullscreen-warning', 'Fullscreen was exited once during the interview.', {
          exitCount: 1,
        });
        return;
      }

      setFullscreenWarning('Second fullscreen exit detected. The interview will be terminated and the applicant rejected automatically.');
      await recordActivity('fullscreen-reject', 'Fullscreen was exited twice. Interview ended and applicant rejected automatically.', {
        exitCount: 2,
      });
      await handleAutoRejectInterview('Interview terminated after repeated fullscreen exit. Applicant rejected automatically.');
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, [sessionState]);

  const persistSession = async (nextValues = {}) => {
    if (!sessionId) return;

    await setDoc(
      doc(db, 'interviewSessions', sessionId),
      {
        applicationId: application?.id || applicationId,
        jobId: application?.jobId || job?.id || null,
        companyId: application?.companyId || null,
        interviewerId: user?.uid || null,
        interviewerRole: userRole || null,
        candidateName,
        companyName,
        selectedChallengeId,
        codeDrafts,
        notes,
        elapsedSeconds,
        testReport,
        status: sessionState,
        updatedAt: new Date(),
        ...nextValues,
      },
      { merge: true }
    );
  };

  const recordActivity = async (type, message, metadata = {}) => {
    const event = {
      id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      type,
      message,
      createdAt: new Date(),
      ...metadata,
    };

    setActivityLog((previous) => [...previous, event]);

    if (!sessionId) return;

    try {
      await updateDoc(doc(db, 'interviewSessions', sessionId), {
        activityLog: arrayUnion(event),
        lastActivity: event,
        updatedAt: new Date(),
      });
    } catch (err) {
      await setDoc(
        doc(db, 'interviewSessions', sessionId),
        { activityLog: [event], lastActivity: event, updatedAt: new Date() },
        { merge: true }
      );
    }
  };

  const enterFullscreen = async () => {
    if (!pageRef.current?.requestFullscreen) return;

    if (!document.fullscreenElement) {
      await pageRef.current.requestFullscreen().catch((err) => {
        console.error('Failed to enter fullscreen:', err);
      });
    }
  };

  const exitFullscreenSafely = async () => {
    if (document.fullscreenElement) {
      ignoreFullscreenExitRef.current = true;
      await document.exitFullscreen().catch((err) => {
        console.error('Failed to exit fullscreen:', err);
      });
    }
  };

  const handleAutoRejectInterview = async (statusMessage) => {
    if (!application?.id) return;

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    setSessionState('ended');
    setVideoError('');

    try {
      await updateDoc(doc(db, 'applications', application.id), {
        status: 'Rejected',
        statusMessage,
        statusUpdatedAt: new Date(),
      });

      await setDoc(
        doc(db, 'interviewSessions', sessionId || application.id),
        {
          status: 'ended',
          endedAt: new Date(),
          endedReason: 'fullscreen-exit-auto-reject',
          rejectionAppliedAutomatically: true,
          rejectionMessage: statusMessage,
        },
        { merge: true }
      );
    } catch (err) {
      console.error('Error auto-rejecting interview:', err);
    } finally {
      if (document.fullscreenElement) {
        ignoreFullscreenExitRef.current = true;
        await document.exitFullscreen().catch(() => {});
      }
      navigate('/dashboard');
    }
  };

  const handleCodeChange = (event) => {
    const nextCode = event.target.value;
    setCodeDrafts((previous) => ({
      ...previous,
      [selectedChallengeId]: nextCode,
    }));
    if (isCandidate) {
      recordActivity('code-edit', 'Candidate edited code during the interview.', {
        challengeId: selectedChallengeId,
      }).catch(() => {});
    }
  };

  const handleStartInterview = async () => {
    if (hasSubmittedInterview) {
      setVideoError('Interview already submitted for this application. You cannot start it again.');
      return;
    }

    try {
      setVideoError('');
      setFullscreenWarning('');
      fullscreenExitCountRef.current = 0;
      const mediaStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      streamRef.current = mediaStream;
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }

      setSessionState('active');
      await persistSession({ status: 'active', startedAt: new Date() });
      await enterFullscreen();
      await recordActivity('start', 'Interview session started and fullscreen was opened.');
    } catch (err) {
      console.error('Unable to access camera:', err);
      setVideoError(err?.message || 'Camera or microphone access is required to start the interview.');
    }
  };

  const handleEndInterview = async () => {
    await exitFullscreenSafely();

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    setSessionState('submitted');
    await persistSession({ status: 'submitted', endedAt: new Date(), submittedAt: new Date() });
    await recordActivity('end', 'Interview session ended.');

    // Update application status to Interview Submitted
    if (application?.id) {
      try {
        await updateDoc(doc(db, 'applications', application.id), {
          status: 'Interview Submitted',
          interviewSubmittedAt: new Date(),
        });
        setApplication((previous) => (previous ? { ...previous, status: 'Interview Submitted' } : previous));
      } catch (err) {
        console.error('Error updating application status:', err);
      }
    }

    // Send candidate back to dashboard so they can see the recorded status immediately.
    if (isCandidate) {
      navigate('/dashboard');
    }
  };

  const handleSaveDraft = async () => {
    setSaving(true);
    try {
      await persistSession({ status: sessionState || 'idle' });
      await recordActivity('save-draft', 'Interview session draft saved.');
    } catch (err) {
      console.error('Error saving interview draft:', err);
    } finally {
      setSaving(false);
    }
  };

  const handleReturnToFullscreen = async () => {
    setFullscreenWarning('');
    await enterFullscreen();
  };

  const handleSelectChallenge = async (challengeId) => {
    setSelectedChallengeId(challengeId);
    setTestReport(null);
    await recordActivity('switch-challenge', 'Candidate switched coding challenge.', { challengeId });
  };

  const handleRunTests = async () => {
    try {
      const compile = new Function(`${currentCode}\nreturn typeof solution === 'function' ? solution : null;`);
      const solution = compile();

      if (typeof solution !== 'function') {
        setTestReport({ passed: 0, total: currentChallenge.tests.length, details: [{ status: 'error', message: 'Define a function named solution.' }] });
        await recordActivity('run-tests', 'Candidate ran tests without defining solution().', {
          challengeId: selectedChallengeId,
          passed: 0,
        });
        return;
      }

      const details = currentChallenge.tests.map((test, index) => {
        try {
          const actual = solution(...test.args);
          const passed = areEqual(actual, test.expected);
          return {
            index: index + 1,
            status: passed ? 'pass' : 'fail',
            actual,
            expected: test.expected,
            args: test.args,
          };
        } catch (error) {
          return {
            index: index + 1,
            status: 'error',
            message: error?.message || 'Runtime error',
            args: test.args,
          };
        }
      });

      setTestReport({
        passed: details.filter((item) => item.status === 'pass').length,
        total: details.length,
        details,
      });
      await recordActivity('run-tests', 'Candidate ran the current coding challenge tests.', {
        challengeId: selectedChallengeId,
        passed: details.filter((item) => item.status === 'pass').length,
        total: details.length,
      });
    } catch (err) {
      setTestReport({
        passed: 0,
        total: currentChallenge.tests.length,
        details: [{ status: 'error', message: err?.message || 'Unable to run tests.' }],
      });
      await recordActivity('run-tests', 'Candidate ran tests and an error occurred.', {
        challengeId: selectedChallengeId,
        error: err?.message || 'Unable to run tests.',
      }).catch(() => {});
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 pb-16 pt-28 sm:px-6 lg:px-8">
        <div className="rounded-[28px] border border-slate-200 bg-white p-8 text-slate-600 shadow-sm">Loading interview room...</div>
      </div>
    );
  }

  if (accessDenied) {
    return (
      <div className="mx-auto max-w-4xl px-4 pb-16 pt-28 sm:px-6 lg:px-8">
        <div className="rounded-[28px] border border-amber-200 bg-amber-50 p-8 text-amber-900 shadow-sm">
          <h1 className="text-2xl font-black">Access restricted</h1>
          <p className="mt-3 text-sm leading-7">{accessDeniedMessage || 'This interview platform is available only for candidates, company, and admin accounts.'}</p>
          <Link to="/dashboard" className="mt-6 inline-flex items-center rounded-full bg-slate-900 px-5 py-3 font-semibold text-white hover:bg-blue-700">
            Back to dashboard
          </Link>
        </div>
      </div>
    );
  }

  if (!application) {
    return (
      <div className="mx-auto max-w-4xl px-4 pb-16 pt-28 sm:px-6 lg:px-8">
        <div className="rounded-[28px] border border-slate-200 bg-white p-8 shadow-sm">
          <h1 className="text-2xl font-black text-slate-900">Interview not found</h1>
          <p className="mt-3 text-slate-600">The application linked to this interview room was not found.</p>
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="mt-6 inline-flex items-center rounded-full bg-slate-900 px-5 py-3 font-semibold text-white hover:bg-blue-700"
          >
            Back to dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div ref={pageRef} className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(34,211,238,0.16),_transparent_30%),radial-gradient(circle_at_top_right,_rgba(99,102,241,0.14),_transparent_28%),linear-gradient(180deg,_#f8fbff_0%,_#eef6ff_55%,_#f7fbff_100%)] pt-24 text-slate-900">
      <div className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        {fullscreenWarning && (
          <div className="mb-5 rounded-[24px] border border-amber-200 bg-amber-50 px-5 py-4 text-amber-900 shadow-sm">
            <p className="text-sm font-semibold">{fullscreenWarning}</p>
            <div className="mt-3 flex flex-wrap gap-3">
              <button type="button" onClick={handleReturnToFullscreen} className="rounded-full bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700">
                Return to fullscreen
              </button>
              <button type="button" onClick={handleEndInterview} className="rounded-full border border-amber-300 bg-white px-4 py-2 text-sm font-semibold text-amber-800 hover:border-amber-500">
                End interview now
              </button>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => navigate('/dashboard')}
          className="mb-5 inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:border-slate-900 hover:text-slate-900"
        >
          <ArrowLeftIcon className="h-4 w-4" />
          Back to dashboard
        </button>

        <section className="rounded-[34px] border border-slate-200 bg-slate-950 p-8 text-white shadow-[0_32px_90px_-50px_rgba(15,23,42,0.85)] md:p-10">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.22em] text-cyan-200">
                <VideoCameraIcon className="h-4 w-4" />
                {isCandidate ? 'Candidate Interview Studio' : 'Recruiter Interview Studio'}
              </div>
              <h1 className="mt-5 text-4xl font-black leading-tight md:text-5xl">{job?.title || 'Interview Room'}</h1>
              <p className="mt-3 max-w-3xl text-base leading-8 text-slate-300">
                Company: {companyName || application.companyName || 'Company'} | Candidate: {candidateName} | Status: {application.status || 'Pending'}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl border border-white/10 bg-white/8 px-4 py-3">
                <p className="text-xs uppercase tracking-[0.18em] text-slate-400">Mode</p>
                <p className="mt-2 font-semibold text-white">{interviewMode === 'coding' ? 'Coding Round' : 'HR Meet'}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/8 px-4 py-3">
                <p className="text-xs uppercase tracking-[0.18em] text-slate-400">Camera</p>
                <p className="mt-2 font-semibold text-white">{sessionState === 'active' ? 'Live' : 'Off'}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/8 px-4 py-3">
                <p className="text-xs uppercase tracking-[0.18em] text-slate-400">Timer</p>
                <p className="mt-2 font-semibold text-white">{formatDuration(elapsedSeconds)}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/8 px-4 py-3">
                <p className="text-xs uppercase tracking-[0.18em] text-slate-400">Role</p>
                <p className="mt-2 font-semibold text-white capitalize">{userRole}</p>
              </div>
            </div>
          </div>
        </section>

        {isRecruiter && (
          <section className="mt-8 rounded-[30px] border border-slate-200 bg-white p-6 shadow-[0_20px_65px_-45px_rgba(15,23,42,0.5)] md:p-8">
            <p className="text-sm leading-7 text-slate-600">
              Read-only interview review mode is active. Recruiters can inspect the stored coding attempts, session activity, and candidate notes below.
            </p>
          </section>
        )}

        <div className="mt-8 grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
          <section className="rounded-[30px] border border-slate-200 bg-white p-6 shadow-[0_20px_65px_-45px_rgba(15,23,42,0.5)] md:p-8">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">Meet Room</p>
                <h2 className="mt-2 text-2xl font-black text-slate-900">HR interview camera</h2>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={handleStartInterview} disabled={!isCandidate || hasSubmittedInterview} className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-500">
                  <PlayIcon className="h-4 w-4" />
                  Start Interview
                </button>
                <button type="button" onClick={handleEndInterview} disabled={!isCandidate || hasSubmittedInterview || sessionState !== 'active'} className="inline-flex items-center gap-2 rounded-full border border-red-300 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700 hover:border-red-500 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60">
                  <StopIcon className="h-4 w-4" />
                  End
                </button>
              </div>
            </div>

            <div className="mt-6 overflow-hidden rounded-[24px] border border-slate-200 bg-slate-950">
              <video ref={videoRef} autoPlay playsInline muted className="h-[360px] w-full bg-slate-900 object-cover" />
            </div>

            {videoError && <p className="mt-4 rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{videoError}</p>}

            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              <button type="button" onClick={() => setInterviewMode('coding')} disabled={!isCandidate || hasSubmittedInterview} className={`rounded-2xl px-4 py-3 text-sm font-semibold transition ${interviewMode === 'coding' ? 'bg-cyan-500 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'} disabled:cursor-not-allowed disabled:opacity-60`}>
                Coding Round
              </button>
              <button type="button" onClick={() => setInterviewMode('meet')} disabled={!isCandidate || hasSubmittedInterview} className={`rounded-2xl px-4 py-3 text-sm font-semibold transition ${interviewMode === 'meet' ? 'bg-cyan-500 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'} disabled:cursor-not-allowed disabled:opacity-60`}>
                HR Meet Round
              </button>
              <button type="button" onClick={handleSaveDraft} className="rounded-2xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50" disabled={saving || !isCandidate || hasSubmittedInterview}>
                {saving ? 'Saving...' : 'Save Session'}
              </button>
            </div>

            <div className="mt-6 rounded-[24px] border border-dashed border-slate-300 bg-slate-50 p-5">
              <div className="flex items-center gap-2 text-slate-700">
                <ComputerDesktopIcon className="h-5 w-5" />
                <h3 className="text-lg font-bold">Interview agenda</h3>
              </div>
              <ul className="mt-4 space-y-3 text-sm leading-7 text-slate-600">
                <li className="flex gap-2"><CheckCircleIcon className="mt-1 h-4 w-4 text-emerald-600" /> Camera opens when interview starts and stops when you end the session.</li>
                <li className="flex gap-2"><CheckCircleIcon className="mt-1 h-4 w-4 text-emerald-600" /> Switch between coding and HR mode during the same interview room.</li>
                <li className="flex gap-2"><CheckCircleIcon className="mt-1 h-4 w-4 text-emerald-600" /> Save notes, code drafts, and evaluation data before closing.</li>
              </ul>
            </div>
          </section>

          <section className="rounded-[30px] border border-slate-200 bg-white p-6 shadow-[0_20px_65px_-45px_rgba(15,23,42,0.5)] md:p-8">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">Coding Platform</p>
                <h2 className="mt-2 text-2xl font-black text-slate-900">Coding problem</h2>
              </div>
              <div className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-slate-600">{currentChallenge.difficulty}</div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {codingChallenges.map((challenge) => (
                <button
                  key={challenge.id}
                  type="button"
                  onClick={() => {
                    setSelectedChallengeId(challenge.id);
                    setTestReport(null);
                  }}
                  disabled={!isCandidate || hasSubmittedInterview}
                  className={`rounded-2xl border px-4 py-3 text-left transition ${selectedChallengeId === challenge.id ? 'border-cyan-500 bg-cyan-50 text-cyan-800' : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-400'} disabled:cursor-not-allowed disabled:opacity-60`}
                >
                  <p className="text-sm font-semibold">{challenge.title}</p>
                  <p className="mt-1 text-xs uppercase tracking-[0.18em] opacity-70">{challenge.difficulty}</p>
                </button>
              ))}
            </div>

            <div className="mt-6 rounded-[24px] border border-slate-200 bg-slate-50 p-5">
              <div className="flex items-center gap-2 text-slate-700">
                <CodeBracketSquareIcon className="h-5 w-5" />
                <h3 className="text-lg font-bold">Question</h3>
              </div>
              <p className="mt-3 text-sm leading-7 text-slate-600">{currentChallenge.description}</p>
            </div>

            <textarea
              value={currentCode}
              onChange={handleCodeChange}
              readOnly={!isCandidate || hasSubmittedInterview}
              className="mt-5 h-72 w-full rounded-[24px] border border-slate-300 bg-slate-950 px-4 py-4 font-mono text-sm leading-7 text-cyan-100 outline-none focus:border-cyan-500 disabled:cursor-not-allowed"
              spellCheck="false"
            />

            <div className="mt-4 flex flex-wrap gap-3">
              <button type="button" onClick={handleRunTests} disabled={!isCandidate || hasSubmittedInterview} className="rounded-full bg-cyan-500 px-5 py-3 text-sm font-semibold text-white hover:bg-cyan-600 disabled:cursor-not-allowed disabled:opacity-60">
                Run Tests
              </button>
              <button type="button" onClick={() => setCodeDrafts((previous) => ({ ...previous, [selectedChallengeId]: currentChallenge.starterCode }))} disabled={!isCandidate || hasSubmittedInterview} className="rounded-full border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 hover:border-slate-900 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-60">
                Reset Code
              </button>
            </div>

            {testReport && (
              <div className="mt-5 rounded-[24px] border border-slate-200 bg-slate-50 p-5">
                <p className="text-sm font-semibold text-slate-700">
                  Test result: {testReport.passed}/{testReport.total} passed
                </p>
                <div className="mt-4 space-y-3">
                  {testReport.details.map((item, index) => (
                    <div key={index} className={`rounded-2xl px-4 py-3 text-sm ${item.status === 'pass' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                      {item.status === 'pass' ? `Test ${item.index} passed` : `Test ${item.index || index + 1} ${item.status}: ${item.message || 'Expected mismatch'}`}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-6 rounded-[24px] border border-slate-200 bg-slate-50 p-5">
              <div className="flex items-center gap-2 text-slate-700">
                <ClockIcon className="h-5 w-5" />
                <h3 className="text-lg font-bold">HR notes</h3>
              </div>
              <textarea
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                readOnly={!isCandidate || hasSubmittedInterview}
                placeholder="Write interviewer notes, scorecard feedback, and next-round comments."
                className="mt-4 h-40 w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 text-sm leading-7 text-slate-700 outline-none focus:border-cyan-500 disabled:cursor-not-allowed"
              />
            </div>
          </section>
        </div>

        <section className="mt-8 rounded-[30px] border border-slate-200 bg-white p-6 shadow-[0_20px_65px_-45px_rgba(15,23,42,0.5)] md:p-8">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">Session Summary</p>
              <h2 className="mt-2 text-2xl font-black text-slate-900">Interview controls</h2>
            </div>
            {isCandidate ? (
              <div className="flex flex-wrap gap-3">
                <button type="button" onClick={handleStartInterview} disabled={hasSubmittedInterview} className="rounded-full bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-500">Start Session</button>
                <button type="button" onClick={handleEndInterview} disabled={hasSubmittedInterview || sessionState !== 'active'} className="rounded-full border border-red-300 bg-red-50 px-5 py-3 text-sm font-semibold text-red-700 hover:border-red-500 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60">End Session</button>
              </div>
            ) : (
              <div className="rounded-full bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700">Read-only session record</div>
            )}
          </div>
          <p className="mt-4 text-sm leading-7 text-slate-600">
            {hasSubmittedInterview
              ? 'Your response is recorded. Wait for further notification from the company.'
              : 'The candidate can start and submit the session once. After submission, interview actions are locked for this application.'}
          </p>
        </section>
      </div>
    </div>
  );
};

export default InterviewPlatform;