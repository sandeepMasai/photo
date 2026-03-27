import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  SectionList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, BorderRadius, Spacing } from '../lib/theme';
import { getAllFiles, GalleryFile, formatFileSize } from '../lib/storage';
import { FileCard } from '../components/FileCard';
import { EmptyState } from '../components/EmptyState';

interface RecentScreenProps {
  navigation: any;
}

interface Section {
  title: string;
  data: GalleryFile[];
}

export const RecentScreen: React.FC<RecentScreenProps> = ({ navigation }) => {
  const [sections, setSections] = useState<Section[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadFiles = useCallback(async () => {
    const files = await getAllFiles();
    
    // Group by date
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const weekAgo = new Date(today);
    weekAgo.setDate(weekAgo.getDate() - 7);

    const todayFiles: GalleryFile[] = [];
    const yesterdayFiles: GalleryFile[] = [];
    const thisWeekFiles: GalleryFile[] = [];
    const olderFiles: GalleryFile[] = [];

    files.forEach(f => {
      const date = new Date(f.createdAt);
      if (date.toDateString() === today.toDateString()) {
        todayFiles.push(f);
      } else if (date.toDateString() === yesterday.toDateString()) {
        yesterdayFiles.push(f);
      } else if (date > weekAgo) {
        thisWeekFiles.push(f);
      } else {
        olderFiles.push(f);
      }
    });

    const newSections: Section[] = [];
    if (todayFiles.length) newSections.push({ title: 'Today', data: todayFiles });
    if (yesterdayFiles.length) newSections.push({ title: 'Yesterday', data: yesterdayFiles });
    if (thisWeekFiles.length) newSections.push({ title: 'This Week', data: thisWeekFiles });
    if (olderFiles.length) newSections.push({ title: 'Earlier', data: olderFiles });

    setSections(newSections);
  }, []);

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

  const allFiles = sections.reduce((acc, s) => [...acc, ...s.data], [] as GalleryFile[]);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Recent</Text>
        <Text style={styles.headerSub}>Activity timeline</Text>
      </View>

      {allFiles.length === 0 ? (
        <EmptyState
          icon="time-outline"
          title="No Recent Files"
          subtitle="Files you upload will appear here organized by time."
        />
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id}
          renderSectionHeader={({ section }) => (
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>{section.title}</Text>
              <Text style={styles.sectionCount}>{section.data.length} files</Text>
            </View>
          )}
          renderItem={({ item }) => (
            <FileCard file={item} onPress={handleFilePress} onRenamePress={handleRenamePress} viewMode="list" />
          )}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />
          }
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          stickySectionHeadersEnabled={false}
        />
      )}
    </SafeAreaView>
  );
};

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
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    marginTop: Spacing.sm,
  },
  sectionTitle: {
    color: Colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
  },
  sectionCount: {
    color: Colors.textMuted,
    fontSize: 13,
  },
  listContent: {
    paddingBottom: 100,
  },
});
