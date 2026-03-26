import { useState, useEffect } from 'react';
import { collection, query, onSnapshot, doc, updateDoc, arrayUnion } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuthState } from 'react-firebase-hooks/auth';
import { auth } from '../firebase';
import { motion, AnimatePresence } from 'framer-motion';
import { XMarkIcon, BellIcon } from '@heroicons/react/24/outline';

const AnnouncementBanner = ({ userType = 'all' }) => {
  const [user] = useAuthState(auth);
  const [announcements, setAnnouncements] = useState([]);
  const [dismissedAnnouncements, setDismissedAnnouncements] = useState(new Set());

  useEffect(() => {
    // Fetch broadcasts
    const broadcastsQ = query(collection(db, 'broadcasts'));
    const unsubscribe = onSnapshot(broadcastsQ, (snap) => {
      const broadcasts = snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .filter(b => {
          // Filter by recipient type
          if (userType === 'all') return true;
          if (b.recipients === 'all') return true;
          return b.recipients === userType;
        })
        .sort((a, b) => {
          const dateA = a.createdAt?.toDate ? a.createdAt.toDate() : new Date(a.createdAt);
          const dateB = b.createdAt?.toDate ? b.createdAt.toDate() : new Date(b.createdAt);
          return dateB - dateA;
        });

      setAnnouncements(broadcasts);
    });

    return () => unsubscribe();
  }, [userType]);

  const handleDismiss = (announcementId) => {
    setDismissedAnnouncements(prev => new Set([...prev, announcementId]));
  };

  const visibleAnnouncements = announcements.filter(ann => !dismissedAnnouncements.has(ann.id));

  if (visibleAnnouncements.length === 0) {
    return null;
  }

  return (
    <AnimatePresence>
      {visibleAnnouncements.slice(0, 1).map((announcement) => (
        <motion.div
          key={announcement.id}
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          className="mx-4 mt-4 rounded-lg border-l-4 border-purple-500 bg-gradient-to-r from-purple-50 to-blue-50 p-4 shadow-md"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <BellIcon className="w-6 h-6 text-purple-600 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <h3 className="font-bold text-purple-900">{announcement.title}</h3>
                <p className="mt-1 text-sm text-purple-800">{announcement.message}</p>
              </div>
            </div>
            <button
              onClick={() => handleDismiss(announcement.id)}
              className="flex-shrink-0 text-purple-500 hover:text-purple-700 transition"
              aria-label="Dismiss announcement"
            >
              <XMarkIcon className="w-5 h-5" />
            </button>
          </div>
        </motion.div>
      ))}
    </AnimatePresence>
  );
};

export default AnnouncementBanner;
