import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, BorderRadius, Spacing } from '../lib/theme';
import { getAllFiles, GalleryFile } from '../lib/storage';
import { FileCard } from '../components/FileCard';
import { EmptyState } from '../components/EmptyState';

interface CategoryFilesScreenProps {
  route: any;
  navigation: any;
}

export const CategoryFilesScreen: React.FC<CategoryFilesScreenProps> = ({ route, navigation }) => {
  const { category, label, color } = route.params;
  const [files, setFiles] = useState<GalleryFile[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [sortBy, setSortBy] = useState<'date' | 'name' | 'size'>('date');

  const loadFiles = useCallback(async () => {
    const allFiles = await getAllFiles();
    let filtered: GalleryFile[];
    if (category === 'favorites') {
      filtered = allFiles.filter(f => f.isFavorite);
    } else {
      filtered = allFiles.filter(f => f.category === category);
    }

    // Sort
    filtered.sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'size') return b.size - a.size;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    setFiles(filtered);
  }, [category, sortBy]);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', loadFiles);
    return unsubscribe;
  }, [navigation, loadFiles]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadFiles();
    setRefreshing(false);
  };

  const handleFilePress = (file: GalleryFile) => {
    navigation.navigate('FileDetail', { fileId: file.id });
  };

  const handleRenamePress = (file: GalleryFile) => {
    navigation.navigate('FileDetail', { fileId: file.id, startEditing: true });
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={Colors.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={[styles.headerTitle, { color }]}>{label}</Text>
          <Text style={styles.headerSub}>{files.length} files</Text>
        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity
            onPress={() => setViewMode(v => v === 'grid' ? 'list' : 'grid')}
            style={styles.iconBtn}
          >
            <Ionicons name={viewMode === 'grid' ? 'list' : 'grid'} size={20} color={Colors.textSecondary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Sort bar */}
      <View style={styles.sortBar}>
        {(['date', 'name', 'size'] as const).map(s => (
          <TouchableOpacity
            key={s}
            style={[styles.sortChip, sortBy === s && styles.sortChipActive]}
            onPress={() => setSortBy(s)}
          >
            <Text style={[styles.sortChipText, sortBy === s && styles.sortChipTextActive]}>
              {s === 'date' ? 'Recent' : s === 'name' ? 'Name' : 'Size'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <FlatList
        data={files}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <FileCard file={item} onPress={handleFilePress} onRenamePress={handleRenamePress} viewMode={viewMode} />
        )}
        numColumns={viewMode === 'grid' ? 2 : 1}
        key={viewMode}
        columnWrapperStyle={viewMode === 'grid' ? styles.gridRow : undefined}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <EmptyState
            icon="folder-open-outline"
            title={`No ${label}`}
            subtitle={`Upload some ${label.toLowerCase()} to see them here.`}
          />
        }
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />
        }
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bgDark,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  backBtn: {
    padding: 8,
  },
  headerCenter: {
    flex: 1,
    marginLeft: 8,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '700',
  },
  headerSub: {
    color: Colors.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  headerRight: {
    flexDirection: 'row',
    gap: 8,
  },
  iconBtn: {
    padding: 8,
  },
  sortBar: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.lg,
    gap: 8,
  },
  sortChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: Colors.bgCard,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  sortChipActive: {
    backgroundColor: Colors.primary + '20',
    borderColor: Colors.primary,
  },
  sortChipText: {
    color: Colors.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  sortChipTextActive: {
    color: Colors.primary,
  },
  gridRow: {
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
  },
  listContent: {
    paddingBottom: 100,
  },
});
