export const Colors = {
  // Primary
  primary: '#6C5CE7',
  primaryLight: '#A29BFE',
  primaryDark: '#5541D7',
  
  // Accent
  accent: '#00CEC9',
  accentLight: '#81ECEC',
  
  // Background
  bgDark: '#0F0F1A',
  bgCard: '#1A1A2E',
  bgCardLight: '#222240',
  bgSurface: '#16213E',
  
  // Text
  textPrimary: '#FFFFFF',
  textSecondary: '#A0A0C0',
  textMuted: '#6C6C8A',
  
  // Status
  success: '#00B894',
  warning: '#FDCB6E',
  danger: '#E17055',
  info: '#74B9FF',
  
  // Category colors
  categoryImages: '#FF6B6B',
  categoryVideos: '#4ECDC4',
  categoryAudio: '#FFE66D',
  categoryDocuments: '#6C5CE7',
  categoryArchives: '#FFA502',
  categoryOther: '#A0A0C0',
  
  // Others
  border: '#2D2D4A',
  overlay: 'rgba(0,0,0,0.7)',
  shadow: '#000000',
};

export const CategoryConfig: Record<string, { icon: string; color: string; label: string }> = {
  images: { icon: 'image', color: Colors.categoryImages, label: 'Images' },
  videos: { icon: 'videocam', color: Colors.categoryVideos, label: 'Videos' },
  audio: { icon: 'musical-notes', color: Colors.categoryAudio, label: 'Audio' },
  documents: { icon: 'document-text', color: Colors.categoryDocuments, label: 'Documents' },
  archives: { icon: 'archive', color: Colors.categoryArchives, label: 'Archives' },
  other: { icon: 'folder', color: Colors.categoryOther, label: 'Other' },
  all: { icon: 'grid', color: Colors.primary, label: 'All Files' },
  favorites: { icon: 'heart', color: Colors.danger, label: 'Favorites' },
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
};

export const BorderRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  round: 50,
};
