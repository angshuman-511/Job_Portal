import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuthState } from 'react-firebase-hooks/auth';
import { auth, db } from './firebase';
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { doc, getDoc } from 'firebase/firestore';

// Pages
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import UserDashboard from './pages/UserDashboard.jsx';
import AllJobs from './pages/AllJobs.jsx';
import JobDetails from './pages/JobDetails.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import CompanyDashboard from './pages/CompanyDashboard.jsx';
import CompanyRegister from './pages/CompanyRegister.jsx';
import ResumeAnalyzer from './pages/ResumeAnalyzer.jsx';
import InterviewPlatform from './pages/InterviewPlatform.jsx';

// Components
import Navbar from './components/Navbar.jsx';
import Loading from './components/Loading.jsx';

function App() {
  const [user, loading] = useAuthState(auth);
  const [userRole, setUserRole] = useState(null);

  useEffect(() => {
    if (user) {
      // Get custom claims (instant, no Firestore)
      user.getIdTokenResult().then(async (idTokenResult) => {
        let role = idTokenResult.claims.role;
        console.log('Custom claims role:', role);
        console.log('User UID:', user.uid);
        console.log('User Email:', user.email);
        
        // If no custom claim, check Firestore fallback
        if (!role) {
          console.log('No custom claim found, checking Firestore fallback...');
          try {
            // Check users collection
            const userDoc = await getDoc(doc(db, 'users', user.uid));
            if (userDoc.exists()) {
              role = userDoc.data().role;
              console.log('Role from users collection:', role);
            }
            
            // If still no role, check companies collection
            if (!role) {
              const companyDoc = await getDoc(doc(db, 'companies', user.uid));
              if (companyDoc.exists()) {
                role = 'company';
                console.log('Role from companies collection: company');
              }
            }
          } catch (err) {
            console.error('Firestore fallback error:', err);
          }
        }
        
        const finalRole = role || 'user';  // Default to 'user'
        setUserRole(finalRole);
        console.log('Final role set to:', finalRole);
      }).catch(err => {
        console.error('Claims error:', err);
        setUserRole('user');
      });
    } else {
      setUserRole(null);
    }
  }, [user]);

  if (loading || (user && !userRole)) return <Loading />;

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
      <Navbar user={user} userRole={userRole} />
      
      <motion.main initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }}>
        <Routes>
          <Route path="/" element={<UserDashboard />} />
          <Route path="/all-jobs" element={<AllJobs />} />
          <Route path="/jobs/:jobId" element={<JobDetails />} />
          <Route path="/login" element={user ? <Navigate to="/dashboard" /> : <Login />} />
          <Route path="/register" element={user ? <Navigate to="/dashboard" /> : <Register />} />
          <Route path="/company-register" element={user ? <Navigate to="/dashboard" /> : <CompanyRegister />} />
          <Route path="/dashboard" element={
            user ? 
              (() => {
                console.log('Routing decision - userRole:', userRole);
                if (userRole === 'admin') {
                  console.log('Routing to AdminDashboard');
                  return <AdminDashboard role={userRole} />;
                } else if (userRole === 'company') {
                  console.log('Routing to CompanyDashboard');
                  return <CompanyDashboard />;
                } else {
                  console.log('Routing to UserDashboard');
                  return <UserDashboard />;
                }
              })()
              : <Navigate to="/login" />
          } />
          <Route
            path="/profile"
            element={
              user
                ? userRole === 'company'
                  ? <Navigate to="/company-profile" />
                  : <UserDashboard />
                : <Navigate to="/login" />
            }
          />
          <Route
            path="/company-profile"
            element={
              user
                ? userRole === 'company'
                  ? <CompanyDashboard />
                  : <Navigate to="/profile" />
                : <Navigate to="/login" />
            }
          />
          <Route
            path="/resume-analyzer"
            element={<ResumeAnalyzer />}
          />
          <Route
            path="/interview/:applicationId"
            element={
              user
                ? userRole === 'user' || userRole === 'company' || userRole === 'admin'
                  ? <InterviewPlatform userRole={userRole} />
                  : <Navigate to="/dashboard" />
                : <Navigate to="/login" />
            }
          />
        </Routes>
      </motion.main>
    </div>
  );
}

export default App;