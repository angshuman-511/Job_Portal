import { useState } from 'react';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { setDoc, doc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { uploadPublicAssetToSupabase } from '../supabase';

const CompanyRegister = () => {
  const [companyName, setCompanyName] = useState('');
  const [email, setEmail] = useState('');
  const [description, setDescription] = useState('');
  const [password, setPassword] = useState('');
  const [logoFile, setLogoFile] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const validate = () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Invalid email';
    if (password.length < 6) return 'Password must be at least 6 characters';
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const valError = validate();
    if (valError) {
      setError(valError);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const { user } = await createUserWithEmailAndPassword(auth, email, password);
      
      // Upload logo if provided
      let logoUrl = '';
      let logoPath = '';
      let logoBucket = '';
      if (logoFile) {
        try {
          const logoUpload = await uploadPublicAssetToSupabase({
            file: logoFile,
            folder: 'company-logos',
            ownerId: user.uid,
          });
          logoUrl = logoUpload.publicUrl;
          logoPath = logoUpload.filePath;
          logoBucket = logoUpload.bucket;
        } catch (logoErr) {
          console.error('Logo upload failed:', logoErr);
          // Continue without logo - don't fail the registration
          logoUrl = '';
          logoPath = '';
          logoBucket = '';
        }
      }
      
      // Save company profile with verification status (Sec 2.2)
      await setDoc(doc(db, 'companies', user.uid), {
        name: companyName,
        email,
        description,
        logoUrl: logoUrl || '',
        logoPath: logoPath || '',
        logoBucket: logoBucket || '',
        postedJobs: [],
        verified: false,  // Admin must verify before posting jobs
        rejected: false,  // Admin can reject with reason
        rejectedAt: null,
        rejectionReason: '',
        terminated: false,
        terminatedAt: null,
        terminationReason: '',
        adminMessages: [],
        createdAt: new Date(),
      });

      // Save user with role (for fallback)
      await setDoc(doc(db, 'users', user.uid), { 
        email, 
        role: 'company',
        createdAt: new Date(),
      });

      // Set custom claim (instant role)
      user.getIdToken(true).then((idToken) => {
        // For dev: Use your script to set claim for this UID
        console.log('Set role claim for UID:', user.uid);  // Run script: node scripts/setRole.js --uid <this-uid> --role company
      });

      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Registration failed. Try again.');
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center pt-16">
      <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} className="bg-white p-8 rounded-xl shadow-lg max-w-md w-full">
        <h2 className="text-2xl font-bold mb-6 text-center">Company Registration</h2>
        <form onSubmit={handleSubmit}>
          <input type="text" placeholder="Company Name" value={companyName} onChange={(e) => setCompanyName(e.target.value)} required className="w-full p-3 border rounded-lg mb-4" />
          <input type="text" placeholder="Description" value={description} onChange={(e) => setDescription(e.target.value)} className="w-full p-3 border rounded-lg mb-4" />
          <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required className="w-full p-3 border rounded-lg mb-4" />
          <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required className="w-full p-3 border rounded-lg mb-4" />
          
          <div className="mb-4">
            <label className="block text-sm font-semibold text-gray-700 mb-2">Company Logo (Optional)</label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setLogoFile(e.target.files?.[0] || null)}
              className="w-full p-3 border border-gray-300 rounded-lg file:bg-indigo-600 file:text-white file:border-0 file:rounded file:px-3 file:py-2 cursor-pointer focus:outline-none focus:border-indigo-500"
            />
            <p className="text-xs text-gray-500 mt-1">2MB max, PNG/JPG recommended</p>
          </div>
          
          {error && <p className="text-red-500 mb-4">{error}</p>}
          <button type="submit" disabled={loading} className="w-full bg-green-600 text-white py-3 rounded-lg hover:bg-green-700 transition font-semibold disabled:opacity-50">
            {loading ? 'Registering...' : 'Register Company'}
          </button>
        </form>
      </motion.div>
    </div>
  );
};

export default CompanyRegister;