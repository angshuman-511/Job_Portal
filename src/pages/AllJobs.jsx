import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { useAuthState } from 'react-firebase-hooks/auth';
import { MagnifyingGlassIcon, FunnelIcon } from '@heroicons/react/24/outline';
import { auth, db } from '../firebase';
import { getStorageAssetUrl } from '../supabase';
import JobCard from '../components/JobCard.jsx';

const AllJobs = () => {
  const [user] = useAuthState(auth);
  const [jobs, setJobs] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [savedJobs, setSavedJobs] = useState([]);
  const [appliedJobs, setAppliedJobs] = useState([]);
  const [search, setSearch] = useState('');
  const [filterLocation, setFilterLocation] = useState('');

  useEffect(() => {
    const jobsQuery = query(collection(db, 'jobs'), orderBy('timestamp', 'desc'));
    const companiesQuery = query(collection(db, 'companies'));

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

    let unsubscribeUser = () => {};
    let unsubscribeApplications = () => {};

    if (user) {
      const userRef = doc(db, 'users', user.uid);
      unsubscribeUser = onSnapshot(userRef, (docSnap) => {
        const data = docSnap.data() || {};
        setSavedJobs(data.savedJobs || []);
      });

      const appliedQuery = query(collection(db, 'applications'), where('userId', '==', user.uid));
      unsubscribeApplications = onSnapshot(appliedQuery, (snapshot) => {
        setAppliedJobs(snapshot.docs.map((applicationDoc) => ({ id: applicationDoc.id, ...applicationDoc.data() })));
      });
    } else {
      setSavedJobs([]);
      setAppliedJobs([]);
    }

    return () => {
      unsubscribeJobs();
      unsubscribeCompanies();
      unsubscribeUser();
      unsubscribeApplications();
    };
  }, [user]);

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

  const activeLocations = new Set(jobs.map((job) => job.location).filter(Boolean));

  const handleApply = () => {
    // Firestore write is handled inside JobCard.
  };

  const toggleSave = (jobId) => {
    setSavedJobs((previous) => (previous.includes(jobId) ? previous.filter((id) => id !== jobId) : [...previous, jobId]));
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-12 sm:px-6 lg:px-8">
      <section id="jobs">
        <div className="mb-6">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">Open Market</p>
          <h1 className="mt-2 text-4xl font-black text-slate-900">All Available Jobs</h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-600">
            Browse all job openings from our verified employers. Use the search and filters to find opportunities that match your interests.
          </p>
        </div>

        <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:gap-6">
          <div className="flex-1">
            <label htmlFor="search" className="block text-sm font-medium text-slate-700 mb-2">
              Search by job title or company
            </label>
            <div className="relative">
              <MagnifyingGlassIcon className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
              <input
                id="search"
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="e.g., Software Engineer, Frontend Developer"
                className="w-full rounded-lg border border-slate-300 bg-white py-3 pl-12 pr-4 text-slate-900 placeholder-slate-500 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
              />
            </div>
          </div>

          <div>
            <label htmlFor="location" className="block text-sm font-medium text-slate-700 mb-2">
              Filter by location
            </label>
            <div className="relative">
              <FunnelIcon className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <select
                id="location"
                value={filterLocation}
                onChange={(e) => setFilterLocation(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white py-3 pl-12 pr-4 text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
              >
                <option value="">All locations</option>
                {Array.from(activeLocations)
                  .sort()
                  .map((location) => (
                    <option key={location} value={location}>
                      {location}
                    </option>
                  ))}
              </select>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 xl:grid-cols-3">
          {filteredJobs.map((job) => {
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

        {filteredJobs.length === 0 && (
          <div className="mt-8 rounded-[28px] border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-slate-600">
            <p className="text-lg font-semibold mb-2">No jobs matched your current search</p>
            <p>Try a different title, company name, or location.</p>
          </div>
        )}

        {jobs.length > 0 && filteredJobs.length > 0 && (
          <div className="mt-8 text-center text-sm text-slate-600">
            Showing {filteredJobs.length} of {jobs.length} jobs
          </div>
        )}
      </section>
    </div>
  );
};

export default AllJobs;
