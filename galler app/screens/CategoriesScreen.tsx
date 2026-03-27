import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, BorderRadius, Spacing, CategoryConfig } from '../lib/theme';
import { getAllFiles, GalleryFile, getStorageStats, formatFileSize, FileCategory } from '../lib/storage';

const { width } = Dimensions.get('window');

interface CategoriesScreenProps {
  navigation: any;
}

interface CategoryData {
  key: string;
  icon: string;
  color: string;
  label: string;
  count: number;
  totalSize: number;
  recentFile?: GalleryFile;
}

export const CategoriesScreen: React.FC<CategoriesScreenProps> = ({ navigation }) => {
  const [categories, setCategories] = useState<CategoryData[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [totalFiles, setTotalFiles] = useState(0);
  const [totalSize, setTotalSize] = useState(0);

  const loadCategories = useCallback(async () => {
    const files = await getAllFiles();
    const stats = await getStorageStats();
    setTotalFiles(stats.totalFiles);
    setTotalSize(stats.totalSize);

    const catKeys: FileCategory[] = ['images', 'videos', 'audio', 'documents', 'archives', 'other'];
    const catData: CategoryData[] = catKeys.map(key => {
      const config = CategoryConfig[key];
      const catFiles = files.filter(f => f.category === key);
      const catSize = catFiles.reduce((sum, f) => sum + f.size, 0);
      return {
        key,
        icon: config.icon,
        color: config.color,
        label: config.label,
        count: catFiles.length,
        totalSize: catSize,
        recentFile: catFiles[0],
      };
    });

    // Add favorites
    const favFiles = files.filter(f => f.isFavorite);
    catData.unshift({
      key: 'favorites',
      icon: 'heart',
      color: Colors.danger,
      label: 'Favorites',
      count: favFiles.length,
      totalSize: favFiles.reduce((sum, f) => sum + f.size, 0),
      recentFile: favFiles[0],
    });

    setCategories(catData);
  }, []);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', loadCategories);
    return unsubscribe;
  }, [navigation, loadCategories]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadCategories();
    setRefreshing(false);
  };

  const handleCategoryPress = (category: CategoryData) => {
    navigation.navigate('CategoryFiles', {
      category: category.key,
      label: category.label,
      color: category.color,
    });
  };

  const renderCategory = ({ item }: { item: CategoryData }) => (
    <TouchableOpacity
      style={styles.categoryCard}
      onPress={() => handleCategoryPress(item)}
      activeOpacity={0.7}
    >
      <View style={styles.cardTop}>
        <View style={[styles.iconWrap, { backgroundColor: item.color + '20' }]}>
          <Ionicons name={item.icon as any} size={28} color={item.color} />
        </View>
        <View style={styles.countBadge}>
          <Text style={styles.countText}>{item.count}</Text>
        </View>
      </View>
      <Text style={styles.catLabel}>{item.label}</Text>
      <Text style={styles.catSize}>{formatFileSize(item.totalSize)}</Text>
      <View style={[styles.progressBar, { backgroundColor: item.color + '15' }]}>
        <View
          style={[
            styles.progressFill,
            {
              backgroundColor: item.color,
              width: totalSize > 0 ? `${Math.max(5, (item.totalSize / totalSize) * 100)}%` : '5%',
            },
          ]}
        />
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Categories</Text>
        <Text style={styles.headerSub}>{totalFiles} files • {formatFileSize(totalSize)}</Text>
      </View>

      <FlatList
        data={categories}
        keyExtractor={(item) => item.key}
        renderItem={renderCategory}
        numColumns={2}
        columnWrapperStyle={styles.gridRow}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />
        }
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
  );
};

const CARD_WIDTH = (width - 52) / 2;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bgDark,
  },
  header: {
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.lg,
  },
  headerTitle: {
    color: Colors.textPrimary,
    fontSize: 28,
    fontWeight: '800',
  },
  headerSub: {
    color: Colors.textMuted,
    fontSize: 13,
    marginTop: 4,
  },
  gridRow: {
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
  },
  listContent: {
    paddingBottom: 100,
  },
  categoryCard: {
    width: CARD_WIDTH,
    backgroundColor: Colors.bgCard,
    borderRadius: BorderRadius.lg,
    padding: Spacing.xl,
    marginBottom: Spacing.lg,
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.lg,
  },
  iconWrap: {
    width: 52,
    height: 52,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  countBadge: {
    backgroundColor: Colors.bgCardLight,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  countText: {
    color: Colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  catLabel: {
    color: Colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
  },
  catSize: {
    color: Colors.textMuted,
    fontSize: 12,
    marginBottom: Spacing.md,
  },
  progressBar: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
});
