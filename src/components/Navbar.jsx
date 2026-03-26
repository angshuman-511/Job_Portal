import { Link, useLocation, useNavigate } from 'react-router-dom';
import { signOut } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { BellIcon, UserCircleIcon } from '@heroicons/react/24/outline';
import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import logo from '../assets/manas_hire_logo.jpeg';

const Navbar = ({ user, userRole }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [profileData, setProfileData] = useState(null);
  const [imageLoadError, setImageLoadError] = useState(false);

  useEffect(() => {
    if (!user) {
      setProfileData(null);
      setImageLoadError(false);
      return;
    }

    let unsubscribe = () => {};

    if (userRole === 'company') {
      const companyRef = doc(db, 'companies', user.uid);
      unsubscribe = onSnapshot(
        companyRef,
        (docSnap) => {
          if (docSnap.exists()) {
            setProfileData(docSnap.data());
            setImageLoadError(false);
          }
        },
        (error) => console.error('Error fetching company profile:', error)
      );
    } else {
      const userRef = doc(db, 'users', user.uid);
      unsubscribe = onSnapshot(
        userRef,
        (docSnap) => {
          if (docSnap.exists()) {
            setProfileData(docSnap.data());
            setImageLoadError(false);
          }
        },
        (error) => console.error('Error fetching user profile:', error)
      );
    }

    return () => unsubscribe();
  }, [user, userRole]);

  useEffect(() => {
    console.log('Profile data updated:', {
      role: userRole,
      profileImageUrl: profileData?.profileImageUrl,
      logoUrl: profileData?.logoUrl,
      hasProfileData: !!profileData
    });
  }, [profileData, userRole]);

  const handleLogout = () => {
    signOut(auth).then(() => navigate('/'));
  };

  const handleProfileClick = () => {
    if (!user) return;

    if (userRole === 'company') {
      navigate('/company-profile');
      return;
    }

    navigate('/profile');
  };

  return (
    <motion.nav initial={{ y: -100 }} animate={{ y: 0 }} className="fixed w-full z-50 border-b border-slate-200/70 bg-white/80 shadow-lg backdrop-blur-md dark:bg-gray-800/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 justify-between">
          <div className="flex items-center">
            <Link to="/" className="flex items-center space-x-2">
             <img src={logo} alt="Manas Hire" className="h-25 w-24" />
              <span className="text-2xl font-bold text-black">
              Manas Hire
              </span>
           </Link>
          </div>
          <div className="flex items-center space-x-3">
            {user ? (
              <>
                <BellIcon className="h-6 w-6 text-gray-500 cursor-pointer" title="Notifications" />
                <button type="button" onClick={handleProfileClick} className="rounded-full text-gray-500 transition hover:text-blue-700 flex-shrink-0 w-10 h-10 flex items-center justify-center border border-slate-300 rounded-full overflow-hidden" title="Profile">
                  {!imageLoadError && (profileData?.profileImageUrl || profileData?.logoUrl) ? (
                    <img
                      src={profileData.profileImageUrl || profileData.logoUrl}
                      alt="Profile"
                      className="w-full h-full object-cover"
                      onLoad={() => console.log('Profile image loaded successfully')}
                      onError={(e) => {
                        console.error('Profile image failed to load:', e);
                        setImageLoadError(true);
                      }}
                    />
                  ) : (
                    <div className="w-full h-full rounded-full bg-gradient-to-br from-blue-400 to-emerald-400 flex items-center justify-center text-white font-bold text-sm">
                      {user?.email?.charAt(0).toUpperCase() || 'U'}
                    </div>
                  )}
                </button>
                <Link to="/dashboard" className="hidden rounded-full border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:border-blue-300 hover:text-blue-700 md:block">
                  Dashboard
                </Link>
                <span className="hidden text-sm text-slate-600 md:block">{user.email}</span>
                <button onClick={handleLogout} className="rounded-full bg-red-500 px-4 py-2 text-white transition hover:bg-red-600">
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link to="/" className={`hidden rounded-full px-4 py-2 text-sm font-medium transition md:block ${location.pathname === '/' ? 'bg-slate-900 text-white' : 'text-slate-700 hover:text-blue-700'}`}>
                  Jobs
                </Link>
                <Link to="/login" className="rounded-full border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:border-blue-300 hover:text-blue-700">
                  Login
                </Link>
                <Link to="/register" className="rounded-full bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700">
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </motion.nav>
  );
};

export default Navbar;