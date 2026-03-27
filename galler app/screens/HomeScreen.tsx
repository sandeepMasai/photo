import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Dimensions,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, BorderRadius, Spacing, CategoryConfig } from '../lib/theme';
import { getAllFiles, GalleryFile, getStorageStats, formatFileSize, searchFiles, FileCategory } from '../lib/storage';
import { FileCard } from '../components/FileCard';
import { EmptyState } from '../components/EmptyState';
import { UploadModal } from '../components/UploadModal';

const { width } = Dimensions.get('window');

interface HomeScreenProps {
  navigation: any;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({ navigation }) => {
  const [files, setFiles] = useState<GalleryFile[]>([]);
  const [filteredFiles, setFilteredFiles] = useState<GalleryFile[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [showUpload, setShowUpload] = useState(false);
  const [stats, setStats] = useState<{ totalFiles: number; totalSize: number; byCategory: Record<string, number> } | null>(null);
  const [activeFilter, setActiveFilter] = useState<string>('all');

  const loadFiles = useCallback(async () => {
    const allFiles = await getAllFiles();
    const statsData = await getStorageStats();
    setFiles(allFiles);
    setStats(statsData);
    applyFilters(allFiles, activeFilter, searchQuery);
  }, [activeFilter, searchQuery]);

  const applyFilters = (allFiles: GalleryFile[], filter: string, query: string) => {
    let result = allFiles;
    if (filter === 'favorites') {
      result = result.filter(f => f.isFavorite);
    } else if (filter !== 'all') {
      result = result.filter(f => f.category === filter);
    }
    if (query) {
      const lower = query.toLowerCase();
      result = result.filter(f =>
        f.name.toLowerCase().includes(lower) ||
        f.originalName.toLowerCase().includes(lower) ||
        f.tags.some(t => t.toLowerCase().includes(lower))
      );
    }
    setFilteredFiles(result);
  };

  useEffect(() => {
    loadFiles();
  }, []);

  useEffect(() => {
    applyFilters(files, activeFilter, searchQuery);
  }, [activeFilter, searchQuery, files]);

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

  const handleUploaded = (file: GalleryFile) => {
    setFiles(prev => [file, ...prev]);
  };

  const categories = [
    'all', 'favorites', 'images', 'videos', 'audio', 'documents', 'archives', 'other'
  ];

  const renderHeader = () => (
    <View>
      {/* Stats Cards */}
      <View style={styles.statsRow}>
        <View style={[styles.statCard, { backgroundColor: Colors.primary + '20' }]}>
          <Ionicons name="cloud" size={22} color={Colors.primary} />
          <Text style={styles.statNumber}>{stats?.totalFiles || 0}</Text>
          <Text style={styles.statLabel}>Total Files</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: Colors.accent + '20' }]}>
          <Ionicons name="server" size={22} color={Colors.accent} />
          <Text style={styles.statNumber}>{formatFileSize(stats?.totalSize || 0)}</Text>
          <Text style={styles.statLabel}>Storage Used</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: Colors.categoryImages + '20' }]}>
          <Ionicons name="image" size={22} color={Colors.categoryImages} />
          <Text style={styles.statNumber}>{stats?.byCategory?.images || 0}</Text>
          <Text style={styles.statLabel}>Images</Text>
        </View>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color={Colors.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search files, tags..."
          placeholderTextColor={Colors.textMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
          returnKeyType="search"
        />
        {searchQuery ? (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={20} color={Colors.textMuted} />
          </TouchableOpacity>
        ) : null}
        <TouchableOpacity
          style={styles.viewToggle}
          onPress={() => setViewMode(v => v === 'grid' ? 'list' : 'grid')}
        >
          <Ionicons name={viewMode === 'grid' ? 'list' : 'grid'} size={20} color={Colors.textSecondary} />
        </TouchableOpacity>
      </View>

      {/* Category Filter */}
      <FlatList
        horizontal
        data={categories}
        keyExtractor={(item) => item}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categoryList}
        renderItem={({ item }) => {
          const config = CategoryConfig[item];
          const isActive = activeFilter === item;
          const count = item === 'all'
            ? stats?.totalFiles || 0
            : item === 'favorites'
            ? files.filter(f => f.isFavorite).length
            : stats?.byCategory?.[item as FileCategory] || 0;
          return (
            <TouchableOpacity
              style={[
                styles.categoryChip,
                isActive && { backgroundColor: config.color + '30', borderColor: config.color },
              ]}
              onPress={() => setActiveFilter(item)}
            >
              <Ionicons name={config.icon as any} size={16} color={isActive ? config.color : Colors.textMuted} />
              <Text style={[styles.categoryChipText, isActive && { color: config.color }]}>
                {config.label}
              </Text>
              <View style={[styles.categoryBadge, isActive && { backgroundColor: config.color }]}>
                <Text style={styles.categoryBadgeText}>{count}</Text>
              </View>
            </TouchableOpacity>
          );
        }}
      />

      {/* Results header */}
      <View style={styles.resultsHeader}>
        <Text style={styles.resultsText}>
          {filteredFiles.length} {filteredFiles.length === 1 ? 'file' : 'files'}
        </Text>
      </View>
    </View>
  );

  const renderGridItem = ({ item }: { item: GalleryFile }) => (
    <FileCard file={item} onPress={handleFilePress} onRenamePress={handleRenamePress} viewMode={viewMode} />
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.headerBar}>
        <View>
          <Text style={styles.headerTitle}>CloudVault</Text>
          <Text style={styles.headerSubtitle}>Search file, photos, videos, albums</Text>
        </View>
        <TouchableOpacity style={styles.addBtn} onPress={() => setShowUpload(true)}>
          <Ionicons name="add" size={28} color="#FFF" />
        </TouchableOpacity>
      </View>

      <FlatList
        data={filteredFiles}
        keyExtractor={(item) => item.id}
        renderItem={renderGridItem}
        numColumns={viewMode === 'grid' ? 2 : 1}
        key={viewMode}
        columnWrapperStyle={viewMode === 'grid' ? styles.gridRow : undefined}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={
          <EmptyState
            icon="cloud-upload-outline"
            title="No Files Yet"
            subtitle="Upload your first file by tapping the + button. Supports images, videos, audio, documents, and more."
          />
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.primary}
            colors={[Colors.primary]}
          />
        }
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />

      <UploadModal
        visible={showUpload}
        onClose={() => setShowUpload(false)}
        onUploaded={handleUploaded}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bgDark,
  },
  headerBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
  },
  headerTitle: {
    color: Colors.textPrimary,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    color: Colors.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  addBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 6,
  },
  statsRow: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.xl,
    gap: 10,
    marginBottom: Spacing.lg,
  },
  statCard: {
    flex: 1,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    alignItems: 'center',
  },
  statNumber: {
    color: Colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
    marginTop: 6,
  },
  statLabel: {
    color: Colors.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.bgCard,
    borderRadius: BorderRadius.lg,
    marginHorizontal: Spacing.xl,
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 3,
  },
  searchInput: {
    flex: 1,
    color: Colors.textPrimary,
    fontSize: 15,
    paddingVertical: 12,
    marginLeft: Spacing.sm,
  },
  viewToggle: {
    padding: 8,
    marginLeft: 8,
  },
  categoryList: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.lg,
    gap: 8,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.bgCard,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 6,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  categoryChipText: {
    color: Colors.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  categoryBadge: {
    backgroundColor: Colors.bgCardLight,
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 1,
    minWidth: 20,
    alignItems: 'center',
  },
  categoryBadgeText: {
    color: Colors.textPrimary,
    fontSize: 11,
    fontWeight: '700',
  },
  resultsHeader: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.md,
  },
  resultsText: {
    color: Colors.textMuted,
    fontSize: 13,
  },
  gridRow: {
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
  },
  listContent: {
    paddingBottom: 100,
  },
});
