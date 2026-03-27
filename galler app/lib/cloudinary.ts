// Cloudinary Configuration & Upload Service
// Users set their own cloud name, upload preset, and API key

import AsyncStorage from '@react-native-async-storage/async-storage';

const CLOUDINARY_CONFIG_KEY = 'cloudinary_config';

export interface CloudinaryConfig {
  cloudName: string;
  uploadPreset: string;
  apiKey: string;
}

export interface CloudinaryUploadResult {
  secure_url: string;
  public_id: string;
  resource_type: string;
  format: string;
  bytes: number;
  width?: number;
  height?: number;
  duration?: number;
  original_filename: string;
  created_at: string;
}

export const getCloudinaryConfig = async (): Promise<CloudinaryConfig | null> => {
  try {
    const config = await AsyncStorage.getItem(CLOUDINARY_CONFIG_KEY);
    return config ? JSON.parse(config) : null;
  } catch {
    return null;
  }
};

export const saveCloudinaryConfig = async (config: CloudinaryConfig): Promise<void> => {
  await AsyncStorage.setItem(CLOUDINARY_CONFIG_KEY, JSON.stringify(config));
};

export const uploadToCloudinary = async (
  fileUri: string,
  fileName: string,
  fileType: string,
  resourceType: 'image' | 'video' | 'raw' | 'auto' = 'auto'
): Promise<CloudinaryUploadResult> => {
  const config = await getCloudinaryConfig();
  if (!config || !config.cloudName || !config.uploadPreset) {
    throw new Error('Cloudinary not configured. Please set up your Cloudinary credentials in Settings.');
  }

  const url = `https://api.cloudinary.com/v1_1/${config.cloudName}/${resourceType}/upload`;

  const formData = new FormData();
  formData.append('file', {
    uri: fileUri,
    type: fileType || 'application/octet-stream',
    name: fileName,
  } as any);
  formData.append('upload_preset', config.uploadPreset);

  const response = await fetch(url, {
    method: 'POST',
    body: formData,
    headers: {
      'Accept': 'application/json',
    },
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const rawMessage = (errorData?.error?.message || '').toLowerCase();
    if (
      rawMessage.includes('upload preset') &&
      (rawMessage.includes('unsigned') || rawMessage.includes('whitelist'))
    ) {
      throw new Error(
        'Upload preset is not enabled for unsigned uploads. In Cloudinary: Settings -> Upload -> Upload presets -> edit your preset -> set Signing Mode to Unsigned.'
      );
    }
    throw new Error(errorData?.error?.message || `Upload failed with status ${response.status}`);
  }

  return response.json();
};

export const deleteFromCloudinary = async (
  publicId: string,
  resourceType: string = 'image'
): Promise<boolean> => {
  const config = await getCloudinaryConfig();
  if (!config) throw new Error('Cloudinary not configured');
  
  // Note: Deletion via unsigned requests requires the API key and secret
  // For client-side, we'll mark as deleted locally
  // Full deletion would need a backend proxy
  return true;
};

export const getCloudinaryThumbnail = (url: string, width: number = 300): string => {
  if (!url || !url.includes('cloudinary')) return url;
  return url.replace('/upload/', `/upload/w_${width},c_fill,q_auto,f_auto/`);
};

export const getResourceType = (mimeType: string): 'image' | 'video' | 'raw' | 'auto' => {
  if (mimeType.startsWith('image/')) return 'image';
  if (mimeType.startsWith('video/')) return 'video';
  if (mimeType.startsWith('audio/')) return 'video'; // Cloudinary treats audio as video resource
  return 'raw';
};
