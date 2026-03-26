import { useState } from 'react';
import { useAuthState } from 'react-firebase-hooks/auth';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowUpTrayIcon,
  CheckCircleIcon,
  ExclamationCircleIcon,
  SparklesIcon,
  DocumentTextIcon,
  ChevronLeftIcon,
} from '@heroicons/react/24/outline';
import { auth } from '../firebase';
import Loading from '../components/Loading.jsx';

const ResumeAnalyzer = () => {
  const navigate = useNavigate();
  const [user, userLoading] = useAuthState(auth);
  const [file, setFile] = useState(null);
  const [filePreview, setFilePreview] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState(null);
  const [error, setError] = useState('');
  const [dragActive, setDragActive] = useState(false);

  // Redirect if not logged in
  if (userLoading) return <Loading />;
  
  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 px-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center"
        >
          <h1 className="text-3xl font-bold text-white mb-4">Login Required</h1>
          <p className="text-slate-300 mb-6">
            You must be logged in to use the Resume Analyzer.
          </p>
          <button
            onClick={() => navigate('/login')}
            className="bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-8 rounded-lg transition-colors"
          >
            Go to Login
          </button>
        </motion.div>
      </div>
    );
  }

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    const droppedFiles = e.dataTransfer.files;
    if (droppedFiles && droppedFiles[0]) {
      processFile(droppedFiles[0]);
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const processFile = async (selectedFile) => {
    // Validate file type
    const validTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain'];
    
    if (!validTypes.includes(selectedFile.type)) {
      setError('Please upload a PDF, Word document, or text file.');
      return;
    }

    // Validate file size (max 5MB)
    if (selectedFile.size > 5 * 1024 * 1024) {
      setError('File size must be less than 5MB.');
      return;
    }

    setFile(selectedFile);
    setFilePreview(selectedFile.name);
    setError('');
    setAnalysisResult(null);
  };

  const analyzeResume = async () => {
    if (!file) {
      setError('Please select a file first.');
      return;
    }

    setAnalyzing(true);
    setError('');

    try {
      const text = await extractText(file);
      const analysis = performAtsAnalysis(text);
      setAnalysisResult(analysis);
    } catch (err) {
      setError(err.message || 'Failed to analyze resume. Please try again.');
    } finally {
      setAnalyzing(false);
    }
  };

  const extractText = async (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = async (e) => {
        try {
          const content = e.target.result;
          
          // For text files, just return the content
          if (file.type === 'text/plain') {
            resolve(content);
          } else if (file.type === 'application/pdf') {
            // For PDF, we'll need pdf parser - for now showing basic analysis
            resolve(content);
          } else {
            // For Word docs, we'll need docx parser - for now showing basic analysis
            resolve(content);
          }
        } catch (err) {
          reject(new Error('Could not parse file. Please ensure it is a valid document.'));
        }
      };

      reader.onerror = () => {
        reject(new Error('Failed to read file.'));
      };

      reader.readAsText(file);
    });
  };

  const performAtsAnalysis = (text) => {
    const lowerText = text.toLowerCase();
    const lines = text.split('\n').filter(line => line.trim());
    const words = text.split(/\s+/).length;

    // ATS Score Factors
    let atsScore = 100;
    const issues = [];
    const strengths = [];

    // 1. Check for contact information (email)
    const hasEmail = /[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(text);
    if (!hasEmail) {
      atsScore -= 15;
      issues.push('Email address not found in resume');
    } else {
      strengths.push('Contact information present');
    }

    // 2. Check for phone number
    const hasPhone = /(\+\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}|(\+\d{1,3}[-.\s]?)?\d{10,}/.test(text);
    if (!hasPhone) {
      atsScore -= 10;
      issues.push('Phone number not found');
    }

    // 3. Check for work experience section
    const hasExperience = /experience|employment|work history|professional experience/.test(lowerText);
    if (!hasExperience) {
      atsScore -= 15;
      issues.push('Work experience section not clearly labeled');
    } else {
      strengths.push('Work experience section found');
    }

    // 4. Check for education section
    const hasEducation = /education|degree|college|university|certification|training/.test(lowerText);
    if (!hasEducation) {
      atsScore -= 10;
      issues.push('Education section not clearly labeled');
    } else {
      strengths.push('Education section present');
    }

    // 5. Check for skills section
    const hasSkills = /skills|technical skills|competencies|abilities|expertise/.test(lowerText);
    if (!hasSkills) {
      atsScore -= 10;
      issues.push('Skills section not clearly labeled');
    } else {
      strengths.push('Skills section identified');
    }

    // 6. Check resume length
    if (words < 100) {
      atsScore -= 5;
      issues.push('Resume is too short');
    } else if (words > 1000) {
      atsScore -= 5;
      issues.push('Resume is too long (limit to ~1000 words)');
    } else {
      strengths.push(`Good resume length (${words} words)`);
    }

    // 7. Check for formatting issues (multiple sections with clear headers)
    const sectionHeaders = /^[a-z\s]+$/gim;
    const detectedSections = (text.match(/^[A-Z][A-Z\s]+$/gm) || []).length;
    
    if (detectedSections < 3) {
      atsScore -= 8;
      issues.push('Resume may lack clear section headers');
    } else {
      strengths.push(`Clear section structure with ${detectedSections} main sections`);
    }

    // 8. Check for common keywords
    const keywords = {
      'leadership': /leadership|lead|manage|manage/gi,
      'achievements': /achieved|accomplishment|result|improved|increased|decreased|awarded|recognized/gi,
      'technical': /software|programming|development|database|system|technical|technology/gi,
      'communication': /communication|presentation|collaboration|team|leadership/gi,
    };

    const keywordScores = {};
    let foundKeywords = 0;

    for (const [category, regex] of Object.entries(keywords)) {
      const matches = (text.match(regex) || []).length;
      keywordScores[category] = matches;
      if (matches > 0) foundKeywords++;
    }

    if (foundKeywords >= 3) {
      strengths.push(`Strong use of action words and keywords (${foundKeywords} categories)`);
    } else {
      atsScore -= 5;
      issues.push('Consider using more action verbs and achievement-focused keywords');
    }

    // 9. Check for numbers/metrics
    const hasMetrics = /\d+%|[$]\d+|#\d+|\b\d+[+]?\s*(million|thousand|hundred|years?|months?|team|projects?|clients?)\b/gi.test(text);
    if (!hasMetrics) {
      atsScore -= 8;
      issues.push('Add quantifiable metrics and achievements');
    } else {
      strengths.push('Good use of quantifiable metrics');
    }

    // Ensure score is between 0 and 100
    atsScore = Math.max(0, Math.min(100, atsScore));

    // Determine rating
    let rating = 'Needs Improvement';
    if (atsScore >= 80) rating = 'Excellent';
    else if (atsScore >= 70) rating = 'Good';
    else if (atsScore >= 60) rating = 'Fair';
    else if (atsScore >= 50) rating = 'Poor';

    return {
      atsScore: Math.round(atsScore),
      rating,
      totalWords: words,
      hasEmail,
      hasPhone,
      hasExperience,
      hasEducation,
      hasSkills,
      detectedSections,
      keywordScores,
      issues: issues.slice(0, 5), // Limit to 5 issues
      strengths: strengths.slice(0, 5), // Limit to 5 strengths
    };
  };

  const ScoreGauge = ({ score }) => {
    let color = 'from-red-500 to-red-600';
    if (score >= 80) color = 'from-green-500 to-green-600';
    else if (score >= 70) color = 'from-blue-500 to-blue-600';
    else if (score >= 60) color = 'from-yellow-500 to-yellow-600';
    else if (score >= 50) color = 'from-orange-500 to-orange-600';

    return (
      <div className="relative w-32 h-32">
        <svg className="transform -rotate-90 w-32 h-32">
          {/* Background circle */}
          <circle
            cx="64"
            cy="64"
            r="56"
            fill="none"
            stroke="#e5e7eb"
            strokeWidth="8"
          />
          {/* Progress circle */}
          <circle
            cx="64"
            cy="64"
            r="56"
            fill="none"
            strokeWidth="8"
            strokeDasharray={`${(score / 100) * 351.86} 351.86`}
            className={`bg-gradient-to-r ${color} stroke-current transition-all duration-1000`}
            style={{
              strokeDasharray: `${(score / 100) * 351.86} 351.86`,
              background: `conic-gradient(${color.split(' ')[1]} ${score}%, #e5e7eb 0%)`,
            }}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-center">
            <div className={`text-3xl font-bold bg-gradient-to-r ${color} bg-clip-text text-transparent`}>
              {score}
            </div>
            <div className="text-xs text-slate-500">ATS Score</div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 px-4 py-8 md:px-8">
      {/* Header */}
      <div className="max-w-4xl mx-auto mb-8">
        <button
          onClick={() => navigate('/user-dashboard')}
          className="flex items-center text-blue-400 hover:text-blue-300 transition-colors mb-6"
        >
          <ChevronLeftIcon className="w-5 h-5 mr-2" />
          Back to Dashboard
        </button>

        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-8"
        >
          <div className="flex items-center justify-center mb-4">
            <SparklesIcon className="w-10 h-10 text-yellow-400 mr-3" />
            <h1 className="text-4xl font-bold text-white">Resume Analyzer</h1>
          </div>
          <p className="text-slate-300 text-lg">
            Get an instant ATS (Applicant Tracking System) score and optimization recommendations
          </p>
        </motion.div>
      </div>

      <div className="max-w-4xl mx-auto grid md:grid-cols-2 gap-8">
        {/* Upload Section */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="bg-slate-800 rounded-lg p-8 border border-slate-700"
        >
          <h2 className="text-2xl font-bold text-white mb-6">Upload Your Resume</h2>

          <div
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            className={`border-2 border-dashed rounded-lg p-8 text-center transition-all ${
              dragActive
                ? 'border-blue-500 bg-blue-500 bg-opacity-5'
                : 'border-slate-600 hover:border-slate-500'
            } ${file ? 'bg-green-500 bg-opacity-5 border-green-500' : ''}`}
          >
            <input
              type="file"
              id="resumeInput"
              onChange={handleFileChange}
              accept=".pdf,.doc,.docx,.txt"
              className="hidden"
            />

            <label htmlFor="resumeInput" className="cursor-pointer">
              <div className="flex flex-col items-center justify-center py-6">
                {file ? (
                  <>
                    <CheckCircleIcon className="w-12 h-12 text-green-400 mb-4" />
                    <p className="text-white font-semibold mb-2">File Selected</p>
                    <p className="text-slate-300 break-all">{filePreview}</p>
                  </>
                ) : (
                  <>
                    <ArrowUpTrayIcon className="w-12 h-12 text-slate-400 mb-4" />
                    <p className="text-white font-semibold mb-2">Drag and drop your resume</p>
                    <p className="text-slate-400">or click to browse</p>
                    <p className="text-xs text-slate-500 mt-4">PDF, DOC, DOCX, or TXT (max 5MB)</p>
                  </>
                )}
              </div>
            </label>
          </div>

          {error && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-4 bg-red-500 bg-opacity-10 border border-red-500 rounded-lg p-4"
            >
              <p className="text-red-400 flex items-center">
                <ExclamationCircleIcon className="w-5 h-5 mr-2" />
                {error}
              </p>
            </motion.div>
          )}

          <button
            onClick={analyzeResume}
            disabled={!file || analyzing}
            className={`w-full mt-6 py-3 px-6 rounded-lg font-semibold transition-all ${
              file && !analyzing
                ? 'bg-blue-600 hover:bg-blue-700 text-white'
                : 'bg-slate-700 text-slate-400 cursor-not-allowed'
            }`}
          >
            {analyzing ? 'Analyzing...' : 'Analyze Resume'}
          </button>

          <div className="mt-8 bg-slate-700 bg-opacity-50 rounded-lg p-4 text-sm text-slate-300">
            <h3 className="font-semibold text-white mb-2">What we check:</h3>
            <ul className="space-y-1 list-disc list-inside">
              <li>Contact information presence</li>
              <li>Clear section headers</li>
              <li>Work experience & education</li>
              <li>Action verbs and keywords</li>
              <li>Quantifiable metrics</li>
              <li>Document structure</li>
            </ul>
          </div>
        </motion.div>

        {/* Analysis Results Section */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          className="bg-slate-800 rounded-lg p-8 border border-slate-700"
        >
          {analysisResult ? (
            <div className="space-y-8">
              <div className="flex justify-center">
                <ScoreGauge score={analysisResult.atsScore} />
              </div>

              <div className="text-center">
                <p className="text-lg text-slate-300 mb-2">Overall Rating</p>
                <p className={`text-2xl font-bold ${
                  analysisResult.atsScore >= 80 ? 'text-green-400' :
                  analysisResult.atsScore >= 70 ? 'text-blue-400' :
                  analysisResult.atsScore >= 60 ? 'text-yellow-400' :
                  analysisResult.atsScore >= 50 ? 'text-orange-400' :
                  'text-red-400'
                }`}>
                  {analysisResult.rating}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4 text-center">
                <div className="bg-slate-700 rounded p-4">
                  <p className="text-slate-400 text-sm">Word Count</p>
                  <p className="text-xl font-bold text-white">{analysisResult.totalWords}</p>
                </div>
                <div className="bg-slate-700 rounded p-4">
                  <p className="text-slate-400 text-sm">Sections Found</p>
                  <p className="text-xl font-bold text-white">{analysisResult.detectedSections}</p>
                </div>
              </div>

              {/* Strengths */}
              {analysisResult.strengths.length > 0 && (
                <div>
                  <h3 className="text-white font-semibold mb-3 flex items-center">
                    <CheckCircleIcon className="w-5 h-5 text-green-400 mr-2" />
                    Strengths
                  </h3>
                  <ul className="space-y-2">
                    {analysisResult.strengths.map((strength, idx) => (
                      <li key={idx} className="text-sm text-green-300 flex items-start">
                        <span className="text-green-400 mr-2">✓</span>
                        {strength}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Issues */}
              {analysisResult.issues.length > 0 && (
                <div>
                  <h3 className="text-white font-semibold mb-3 flex items-center">
                    <ExclamationCircleIcon className="w-5 h-5 text-yellow-400 mr-2" />
                    Areas for Improvement
                  </h3>
                  <ul className="space-y-2">
                    {analysisResult.issues.map((issue, idx) => (
                      <li key={idx} className="text-sm text-yellow-300 flex items-start">
                        <span className="text-yellow-400 mr-2">!</span>
                        {issue}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center">
              <DocumentTextIcon className="w-16 h-16 text-slate-600 mb-4" />
              <p className="text-slate-400">Upload and analyze your resume to see detailed results</p>
            </div>
          )}
        </motion.div>
      </div>

      {/* Tips Section */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="max-w-4xl mx-auto mt-12"
      >
        <div className="bg-slate-800 rounded-lg p-8 border border-slate-700">
          <h2 className="text-2xl font-bold text-white mb-6">Tips to Improve Your ATS Score</h2>
          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <h3 className="text-white font-semibold mb-2">✓ Do</h3>
              <ul className="text-slate-300 text-sm space-y-2">
                <li>• Use clear section headers (Experience, Education, Skills)</li>
                <li>• Include contact information prominently</li>
                <li>• Use action verbs (Led, Developed, Managed, Improved)</li>
                <li>• Add quantifiable achievements (20% increase, $500K saved)</li>
                <li>• Keep formatting simple and clean</li>
                <li>• Use standard fonts (Arial, Calibri, Times New Roman)</li>
              </ul>
            </div>
            <div>
              <h3 className="text-white font-semibold mb-2">✗ Don't</h3>
              <ul className="text-slate-300 text-sm space-y-2">
                <li>• Use images, graphics, or unusual formatting</li>
                <li>• Include personal details (age, marital status)</li>
                <li>• Use tables, columns, or text boxes</li>
                <li>• Exceed 1 page (unless extensive experience)</li>
                <li>• Use fancy fonts or colors</li>
                <li>• Forgot to include job descriptions</li>
              </ul>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default ResumeAnalyzer;
