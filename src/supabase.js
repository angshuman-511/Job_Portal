import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const resumeBucket = import.meta.env.VITE_SUPABASE_RESUME_BUCKET || 'resumes';
const assetsBucket = import.meta.env.VITE_SUPABASE_ASSETS_BUCKET || resumeBucket;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase =
  isSupabaseConfigured ? createClient(supabaseUrl, supabaseAnonKey) : null;

const sanitizeFileName = (name) => name.replace(/[^a-zA-Z0-9._-]/g, '_');

export const uploadPublicAssetToSupabase = async ({ file, folder = 'profiles', ownerId = 'public' }) => {
  if (!supabase) {
    throw new Error('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
  }

  const filePath = `${folder}/${ownerId}/${Date.now()}-${sanitizeFileName(file.name)}`;
  const { error } = await supabase.storage.from(assetsBucket).upload(filePath, file, {
    cacheControl: '3600',
    upsert: false,
    contentType: file.type || 'application/octet-stream',
  });

  if (error) {
    if (!import.meta.env.VITE_SUPABASE_ASSETS_BUCKET && error.message?.toLowerCase().includes('bucket') && error.message?.toLowerCase().includes('not found')) {
      throw new Error(`Supabase bucket not found. Public assets default to VITE_SUPABASE_RESUME_BUCKET (${resumeBucket}) unless VITE_SUPABASE_ASSETS_BUCKET is set.`);
    }

    throw new Error(error.message || 'Failed to upload asset to Supabase Storage.');
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from(assetsBucket).getPublicUrl(filePath);

  // Debug logging
  console.log('[Supabase Upload] File:', file.name, '| Path:', filePath, '| URL:', publicUrl);

  return {
    publicUrl,
    filePath,
    bucket: assetsBucket,
  };
};

export const uploadResumeToSupabase = async ({ file, userId, jobId }) => {
  if (!supabase) {
    throw new Error('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
  }

  const filePath = `resumes/${userId}/${jobId}-${Date.now()}-${sanitizeFileName(file.name)}`;

  const { error } = await supabase.storage.from(resumeBucket).upload(filePath, file, {
    cacheControl: '3600',
    upsert: false,
    contentType: file.type || 'application/octet-stream',
  });

  if (error) {
    // Surface actionable storage errors to the UI.
    throw new Error(error.message || 'Failed to upload resume to Supabase Storage.');
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from(resumeBucket).getPublicUrl(filePath);

  return {
    resumeUrl: publicUrl,
    resumePath: filePath,
    resumeBucket,
  };
};

export const getStorageAssetUrl = async ({ bucket = assetsBucket, path, fallbackUrl = null, expiresIn = 3600 }) => {
  if (!path) {
    return fallbackUrl || null;
  }

  if (!supabase) {
    return fallbackUrl || null;
  }

  const { data: signedData, error: signedError } = await supabase.storage
    .from(bucket)
    .createSignedUrl(path, expiresIn);

  if (!signedError && signedData?.signedUrl) {
    return signedData.signedUrl;
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from(bucket).getPublicUrl(path);

  return publicUrl || fallbackUrl || null;
};

export const getResumeAccessUrl = async (application) => {
  if (!application) {
    throw new Error('Application data is missing.');
  }

  if (!supabase) {
    return application.resumeUrl || null;
  }

  const bucket = application.resumeBucket || resumeBucket;
  const path = application.resumePath;

  if (!path) {
    return application.resumeUrl || null;
  }

  const { data: signedData, error: signedError } = await supabase.storage
    .from(bucket)
    .createSignedUrl(path, 60, {
      download: application.resumeName || 'resume',
    });

  if (!signedError && signedData?.signedUrl) {
    return signedData.signedUrl;
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from(bucket).getPublicUrl(path);

  return publicUrl || application.resumeUrl || null;
};
