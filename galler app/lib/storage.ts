// Local storage for file metadata
import AsyncStorage from '@react-native-async-storage/async-storage';
import { v4 as uuidv4 } from 'uuid';

const FILES_KEY = 'gallery_files';
const CATEGORIES_KEY = 'gallery_categories';

export type FileCategory = 
  | 'images'
  | 'videos'
  | 'audio'
  | 'documents'
  | 'archives'
  | 'other';

export interface GalleryFile {
  id: string;
  name: string;
  originalName: string;
  category: FileCategory;
  mimeType: string;
  size: number;
  cloudinaryUrl: string;
  cloudinaryPublicId: string;
  thumbnailUrl: string;
  width?: number;
  height?: number;
  duration?: number;
  tags: string[];
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CustomCategory {
  id: string;
  name: string;
  icon: string;
  color: string;
  fileIds: string[];
}

export const getFileCategory = (mimeType: string, fileName: string): FileCategory => {
  if (mimeType.startsWith('image/')) return 'images';
  if (mimeType.startsWith('video/')) return 'videos';
  if (mimeType.startsWith('audio/')) return 'audio';
  if (
    mimeType.includes('pdf') ||
    mimeType.includes('document') ||
    mimeType.includes('text') ||
    mimeType.includes('spreadsheet') ||
    mimeType.includes('presentation') ||
    mimeType.includes('msword') ||
    fileName.endsWith('.doc') ||
    fileName.endsWith('.docx') ||
    fileName.endsWith('.txt') ||
    fileName.endsWith('.csv') ||
    fileName.endsWith('.xls') ||
    fileName.endsWith('.xlsx') ||
    fileName.endsWith('.ppt') ||
    fileName.endsWith('.pptx')
  ) return 'documents';
  if (
    mimeType.includes('zip') ||
    mimeType.includes('rar') ||
    mimeType.includes('tar') ||
    mimeType.includes('7z') ||
    mimeType.includes('compressed') ||
    fileName.endsWith('.zip') ||
    fileName.endsWith('.rar') ||
    fileName.endsWith('.7z')
  ) return 'archives';
  return 'other';
};

export const getAllFiles = async (): Promise<GalleryFile[]> => {
  try {
    const data = await AsyncStorage.getItem(FILES_KEY);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
};

export const saveFile = async (file: Omit<GalleryFile, 'id' | 'createdAt' | 'updatedAt'>): Promise<GalleryFile> => {
  const files = await getAllFiles();
  const newFile: GalleryFile = {
    ...file,
    id: uuidv4(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  files.unshift(newFile);
  await AsyncStorage.setItem(FILES_KEY, JSON.stringify(files));
  return newFile;
};

export const updateFile = async (id: string, updates: Partial<GalleryFile>): Promise<GalleryFile | null> => {
  const files = await getAllFiles();
  const index = files.findIndex(f => f.id === id);
  if (index === -1) return null;
  files[index] = { ...files[index], ...updates, updatedAt: new Date().toISOString() };
  await AsyncStorage.setItem(FILES_KEY, JSON.stringify(files));
  return files[index];
};

export const deleteFile = async (id: string): Promise<boolean> => {
  const files = await getAllFiles();
  const filtered = files.filter(f => f.id !== id);
  await AsyncStorage.setItem(FILES_KEY, JSON.stringify(filtered));
  return true;
};

export const toggleFavorite = async (id: string): Promise<GalleryFile | null> => {
  const files = await getAllFiles();
  const file = files.find(f => f.id === id);
  if (!file) return null;
  return updateFile(id, { isFavorite: !file.isFavorite });
};

export const getFilesByCategory = async (category: FileCategory): Promise<GalleryFile[]> => {
  const files = await getAllFiles();
  return files.filter(f => f.category === category);
};

export const searchFiles = async (query: string): Promise<GalleryFile[]> => {
  const files = await getAllFiles();
  const lower = query.toLowerCase();
  return files.filter(f =>
    f.name.toLowerCase().includes(lower) ||
    f.originalName.toLowerCase().includes(lower) ||
    f.tags.some(t => t.toLowerCase().includes(lower))
  );
};

export const getStorageStats = async (): Promise<{
  totalFiles: number;
  totalSize: number;
  byCategory: Record<FileCategory, number>;
}> => {
  const files = await getAllFiles();
  const byCategory: Record<FileCategory, number> = {
    images: 0,
    videos: 0,
    audio: 0,
    documents: 0,
    archives: 0,
    other: 0,
  };
  let totalSize = 0;
  files.forEach(f => {
    byCategory[f.category]++;
    totalSize += f.size;
  });
  return { totalFiles: files.length, totalSize, byCategory };
};

export const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
};
