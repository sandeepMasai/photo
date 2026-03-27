import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { GalleryFile, formatFileSize } from '../lib/storage';
import { Colors, BorderRadius, Spacing, CategoryConfig } from '../lib/theme';
import { getCloudinaryThumbnail } from '../lib/cloudinary';

const { width } = Dimensions.get('window');
const CARD_WIDTH = (width - 48) / 2;

interface FileCardProps {
  file: GalleryFile;
  onPress: (file: GalleryFile) => void;
  onLongPress?: (file: GalleryFile) => void;
  onRenamePress?: (file: GalleryFile) => void;
  viewMode?: 'grid' | 'list';
}

export const FileCard: React.FC<FileCardProps> = ({ file, onPress, onLongPress, onRenamePress, viewMode = 'grid' }) => {
  const catConfig = CategoryConfig[file.category] || CategoryConfig.other;
  const isImage = file.category === 'images';
  const isVideo = file.category === 'videos';
  const ext = file.mimeType.split('/').pop()?.toUpperCase() || '';

  if (viewMode === 'list') {
    return (
      <TouchableOpacity
        style={styles.listCard}
        onPress={() => onPress(file)}
        onLongPress={() => onLongPress?.(file)}
        activeOpacity={0.7}
      >
        <View style={[styles.listIcon, { backgroundColor: catConfig.color + '20' }]}>
          {isImage ? (
            <Image
              source={{ uri: getCloudinaryThumbnail(file.thumbnailUrl || file.cloudinaryUrl, 80) }}
              style={styles.listThumb}
              contentFit="cover"
            />
          ) : (
            <Ionicons name={catConfig.icon as any} size={24} color={catConfig.color} />
          )}
        </View>
        <View style={styles.listInfo}>
          <Text style={styles.listName} numberOfLines={1}>{file.name}</Text>
          <Text style={styles.listMeta}>
            {formatFileSize(file.size)} • {new Date(file.createdAt).toLocaleDateString()}
          </Text>
        </View>
        <View style={[styles.typePill, { backgroundColor: catConfig.color + '20' }]}>
          <Text style={[styles.typePillText, { color: catConfig.color }]}>{ext || 'FILE'}</Text>
        </View>
        {file.isFavorite && (
          <Ionicons name="heart" size={18} color={Colors.danger} style={{ marginRight: 8 }} />
        )}
        {onRenamePress ? (
          <TouchableOpacity
            onPress={() => onRenamePress(file)}
            style={styles.renameBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="create-outline" size={18} color={Colors.primary} />
          </TouchableOpacity>
        ) : null}
        <Ionicons name="chevron-forward" size={20} color={Colors.textMuted} />
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity
      style={styles.gridCard}
      onPress={() => onPress(file)}
      onLongPress={() => onLongPress?.(file)}
      activeOpacity={0.7}
    >
      <View style={[styles.gridPreview, { backgroundColor: catConfig.color + '15' }]}>
        {isImage ? (
          <Image
            source={{ uri: getCloudinaryThumbnail(file.thumbnailUrl || file.cloudinaryUrl, 300) }}
            style={styles.gridImage}
            contentFit="cover"
            placeholder="|rF?hV%2WCj[ayj[a|j[az_NaeWBj@ayfRayfQfQM{M|azj[azf6fQfQfQIpWXofj[ayj[j[fQayWCoeoeaya}j[ayfQa{oLj?j[WB"
            transition={300}
          />
        ) : isVideo ? (
          <View style={styles.videoPreview}>
            {file.thumbnailUrl ? (
              <Image
                source={{ uri: getCloudinaryThumbnail(file.thumbnailUrl, 300) }}
                style={styles.gridImage}
                contentFit="cover"
                transition={300}
              />
            ) : null}
            <View style={styles.playOverlay}>
              <Ionicons name="play-circle" size={40} color="#FFF" />
            </View>
          </View>
        ) : (
          <View style={styles.fileIconContainer}>
            <Ionicons name={catConfig.icon as any} size={40} color={catConfig.color} />
            <Text style={[styles.fileExt, { color: catConfig.color }]}>
              {file.mimeType.split('/').pop()?.toUpperCase() || ''}
            </Text>
          </View>
        )}
        {(isImage || isVideo) && <View style={styles.previewOverlay} />}
        <View style={[styles.categoryPill, { backgroundColor: catConfig.color + 'DD' }]}>
          <Ionicons name={catConfig.icon as any} size={12} color="#FFF" />
          <Text style={styles.categoryPillText}>{catConfig.label}</Text>
        </View>
        {file.isFavorite && (
          <View style={styles.favoriteTag}>
            <Ionicons name="heart" size={14} color="#FFF" />
          </View>
        )}
      </View>
      <View style={styles.gridInfo}>
        <Text style={styles.gridName} numberOfLines={1}>{file.name}</Text>
        <View style={styles.gridMetaRow}>
          <Text style={styles.gridSize}>{formatFileSize(file.size)}</Text>
          <Text style={styles.gridDate}>{new Date(file.createdAt).toLocaleDateString()}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  gridCard: {
    width: CARD_WIDTH,
    backgroundColor: Colors.bgCard,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.lg,
    overflow: 'hidden',
    shadowColor: Colors.shadow,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
    elevation: 6,
  },
  gridPreview: {
    width: '100%',
    height: CARD_WIDTH * 0.85,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  gridImage: {
    width: '100%',
    height: '100%',
  },
  videoPreview: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.bgCardLight,
  },
  playOverlay: {
    position: 'absolute',
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
    height: '100%',
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  previewOverlay: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    height: '45%',
    backgroundColor: 'rgba(0,0,0,0.18)',
  },
  categoryPill: {
    position: 'absolute',
    left: 8,
    top: 8,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  categoryPillText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '700',
  },
  fileIconContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  fileExt: {
    fontSize: 10,
    fontWeight: '700',
    marginTop: 4,
    letterSpacing: 1,
  },
  favoriteTag: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: Colors.danger,
    borderRadius: 12,
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  gridInfo: {
    padding: Spacing.md,
  },
  gridName: {
    color: Colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  gridSize: {
    color: Colors.textMuted,
    fontSize: 11,
  },
  gridMetaRow: {
    marginTop: 2,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  gridDate: {
    color: Colors.textMuted,
    fontSize: 10,
  },
  listCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.bgCard,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    marginHorizontal: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  listIcon: {
    width: 48,
    height: 48,
    borderRadius: BorderRadius.sm,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  listThumb: {
    width: 48,
    height: 48,
  },
  listInfo: {
    flex: 1,
    marginLeft: Spacing.md,
  },
  listName: {
    color: Colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  listMeta: {
    color: Colors.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  typePill: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginRight: 8,
  },
  typePillText: {
    fontSize: 10,
    fontWeight: '700',
  },
  renameBtn: {
    marginRight: 8,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary + '14',
  },
});
