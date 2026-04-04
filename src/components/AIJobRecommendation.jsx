import { useMemo } from 'react';
import { SparklesIcon, CheckCircleIcon } from '@heroicons/react/24/outline';
import { motion } from 'framer-motion';
import JobCard from './JobCard';

const AIJobRecommendation = ({ jobs, companies, user, profileForm, savedJobs, appliedJobs = [], onToggleSave, onApply }) => {
  // Advanced recommendation algorithm - matches user profile with real jobs
  const recommendations = useMemo(() => {
    // Only show recommendations if user has profile data
    if (!user || (!profileForm.skills && !profileForm.experienceYears && !profileForm.location)) {
      return [];
    }

    // Get job IDs where user has pending applications (can't reapply)
    const pendingApplicationJobIds = appliedJobs
      .filter((app) => app.status === 'Pending')
      .map((app) => app.jobId);

    // Parse user profile data
    const userSkills = profileForm.skills
      ?.toLowerCase()
      .split(',')
      .map((skill) => skill.trim())
      .filter((skill) => skill.length > 0) || [];

    const userExperience = parseInt(profileForm.experienceYears) || 0;
    const userLocation = profileForm.location?.toLowerCase() || '';
    const userHeadline = profileForm.headline?.toLowerCase() || '';

    // Score each job based on multiple criteria
    const scoredJobs = jobs
      .filter((job) => job && job.id && !pendingApplicationJobIds.includes(job.id)) // Exclude jobs with pending applications
      .map((job) => {
        let totalScore = 0;
        const matchReasons = [];
        let skillsMatched = 0;

        // SKILLS MATCHING (40 points max)
        if (userSkills.length > 0) {
          const jobDescription = `${job.title || ''} ${job.description || ''} ${job.requiredSkills || ''}`
            .toLowerCase();

          // Count how many user skills appear in job description
          const matchingSkills = userSkills.filter((skill) => jobDescription.includes(skill));
          skillsMatched = matchingSkills.length;

          if (skillsMatched > 0) {
            // Give points based on percentage of skills matched
            const skillScore = (matchingSkills.length / userSkills.length) * 40;
            totalScore += Math.min(skillScore, 40);
            matchReasons.push('skills');
          }
        }

        // LOCATION MATCHING (25 points)
        if (userLocation && job.location) {
          const jobLocationLower = job.location.toLowerCase();
          // Exact match or partial match
          if (jobLocationLower.includes(userLocation) || userLocation.includes(jobLocationLower.split(',')[0])) {
            totalScore += 25;
            matchReasons.push('location');
          }
        }

        // EXPERIENCE MATCHING (20 points)
        if (userExperience > 0 && job.requiredExperience) {
          const jobExpMatch = job.requiredExperience.match(/(\d+)/);
          if (jobExpMatch) {
            const requiredExp = parseInt(jobExpMatch[0]);
            if (userExperience >= requiredExp) {
              totalScore += 20;
              matchReasons.push('experience');
            } else if (userExperience >= requiredExp - 1) {
              // Near match
              totalScore += 10;
              matchReasons.push('experience_close');
            }
          }
        }

        // JOB TYPE PREFERENCE BOOST (5 points)
        if (job.jobType && job.jobType.toLowerCase() === 'full-time') {
          totalScore += 5;
        }

        // RECENT JOBS BOOST (5 points)
        if (job.timestamp) {
          const jobAge = Date.now() - job.timestamp.toDate?.().getTime?.() || 0;
          const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
          if (jobAge < thirtyDaysMs) {
            totalScore += 5;
          }
        }

        return {
          ...job,
          recommendationScore: Math.round(totalScore),
          matchReasons,
          skillsMatched,
        };
      });

    // Return top recommendations: only jobs with meaningful matches
    return scoredJobs
      .filter((job) => job.recommendationScore > 15) // Only show jobs with decent match
      .sort((a, b) => b.recommendationScore - a.recommendationScore)
      .slice(0, 6); // Show up to 6 recommendations
  }, [jobs, user, profileForm.skills, profileForm.experienceYears, profileForm.location, appliedJobs]);

  if (recommendations.length === 0) {
    return null;
  }

  const getRelevanceLabel = (score) => {
    if (score >= 85) return 'Perfect Match';
    if (score >= 65) return 'Great Match';
    if (score >= 45) return 'Good Match';
    return 'Possible Match';
  };

  const getRelevanceColor = (score) => {
    if (score >= 85) return 'from-emerald-500 to-green-600';
    if (score >= 65) return 'from-blue-500 to-cyan-600';
    if (score >= 45) return 'from-amber-500 to-orange-600';
    return 'from-slate-400 to-slate-500';
  };

  return (
    <section className="mt-8 rounded-[32px] border border-slate-200 bg-gradient-to-br from-purple-50 to-blue-50 p-6 shadow-[0_20px_65px_-45px_rgba(15,23,42,0.5)] md:p-8">
      <div className="mb-8">
        <div className="inline-flex items-center gap-2 rounded-full border border-purple-200 bg-purple-100 px-4 py-2 text-xs font-semibold uppercase tracking-[0.22em] text-purple-700">
          <SparklesIcon className="h-4 w-4" />
          AI-Powered Recommendations
        </div>
        <h2 className="mt-4 text-2xl font-black text-slate-900">Jobs tailored for you</h2>
        <p className="mt-2 text-sm text-slate-600">
          Based on your skills, experience, and location, here are the best matches from real jobs in our portal.
        </p>
      </div>

      <div className="space-y-4">
        {recommendations.map((job, index) => {
          const companyName = companies.find((company) => company.id === job.companyId)?.name;
          const matchLabel = getRelevanceLabel(job.recommendationScore);
          const matchColor = getRelevanceColor(job.recommendationScore);

          return (
            <motion.div
              key={job.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              className="relative overflow-hidden rounded-[24px] border-2 border-purple-200 bg-white p-0 shadow-[0_20px_60px_-40px_rgba(15,23,42,0.35)] transition hover:border-purple-400 hover:shadow-[0_25px_80px_-35px_rgba(147,51,234,0.3)]"
            >
              {/* Match Score Badge */}
              <div className={`absolute top-4 right-4 rounded-full bg-gradient-to-br ${matchColor} px-3 py-1.5 text-xs font-black text-white shadow-lg z-10`}>
                {job.recommendationScore}%
              </div>

              {/* Match Reasons and Details Header */}
              <div className="border-b border-purple-100 bg-gradient-to-r from-purple-50 to-blue-50 px-6 py-4">
                <div className="mb-3 flex flex-wrap gap-2">
                  {job.matchReasons.includes('skills') && (
                    <div className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-1 text-xs font-semibold text-blue-700">
                      <CheckCircleIcon className="h-3.5 w-3.5" />
                      Skills Match
                    </div>
                  )}
                  {job.matchReasons.includes('experience') && (
                    <div className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                      <CheckCircleIcon className="h-3.5 w-3.5" />
                      Experience
                    </div>
                  )}
                  {job.matchReasons.includes('experience_close') && (
                    <div className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-700">
                      ◆ Near Experience
                    </div>
                  )}
                  {job.matchReasons.includes('location') && (
                    <div className="inline-flex items-center gap-1 rounded-full bg-purple-100 px-2.5 py-1 text-xs font-semibold text-purple-700">
                      <CheckCircleIcon className="h-3.5 w-3.5" />
                      Location Match
                    </div>
                  )}
                </div>
                <p className="text-xs font-semibold text-purple-700 uppercase tracking-[0.12em]">{matchLabel}</p>
              </div>

              {/* Job Details and JobCard */}
              <JobCard
                job={job}
                companyName={companyName}
                user={user}
                onApply={onApply}
                isSaved={savedJobs?.includes(job.id) || false}
                onToggleSave={onToggleSave}
                appliedJobs={appliedJobs}
              />
            </motion.div>
          );
        })}
      </div>

      {/* Helpful Tip */}
      <div className="mt-8 rounded-[24px] border border-dashed border-purple-300 bg-white p-4 text-center">
        <p className="text-sm text-slate-600">
          <span className="font-semibold">💡 Pro Tip:</span> All recommendations are real jobs from the Manas Hire portal. Update your profile to get even better matches!
        </p>
      </div>
    </section>
  );
};

export default AIJobRecommendation;
