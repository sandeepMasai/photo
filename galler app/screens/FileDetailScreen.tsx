import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Linking,
  Dimensions,
  ActivityIndicator,
  Share,
  FlatList,
  Modal,
  Pressable,
  Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Video, ResizeMode, AVPlaybackStatus } from 'expo-av';
import { PinchGestureHandler, PanGestureHandler, State as GestureState } from 'react-native-gesture-handler';
import { Colors, BorderRadius, Spacing, CategoryConfig } from '../lib/theme';
import { getAllFiles, GalleryFile, deleteFile, toggleFavorite, formatFileSize } from '../lib/storage';

const { width } = Dimensions.get('window');
const PREVIEW_HEIGHT = Math.min(width * 0.95, 380);
const IMAGE_ZOOM_STEPS = [1, 3, 6, 10];

interface FileDetailScreenProps {
  route: any;
  navigation: any;
}

export const FileDetailScreen: React.FC<FileDetailScreenProps> = ({ route, navigation }) => {
  const { fileId } = route.params;
  const [file, setFile] = useState<GalleryFile | null>(null);
  const [imageFiles, setImageFiles] = useState<GalleryFile[]>([]);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [imageZoomed, setImageZoomed] = useState(false);
  const [zoomStepIndex, setZoomStepIndex] = useState(0);
  const [currentZoomScale, setCurrentZoomScale] = useState(1);
  const [loading, setLoading] = useState(true);
  const videoRef = useRef<Video | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [positionMillis, setPositionMillis] = useState(0);
  const [durationMillis, setDurationMillis] = useState(0);
  const [progressBarWidth, setProgressBarWidth] = useState(0);
  const baseScale = useRef(new Animated.Value(1)).current;
  const pinchScale = useRef(new Animated.Value(1)).current;
  const baseTranslateX = useRef(new Animated.Value(0)).current;
  const baseTranslateY = useRef(new Animated.Value(0)).current;
  const panTranslateX = useRef(new Animated.Value(0)).current;
  const panTranslateY = useRef(new Animated.Value(0)).current;
  const accumulatedTranslate = useRef({ x: 0, y: 0 });
  const imageScale = Animated.multiply(baseScale, pinchScale);
  const imageTranslateX = Animated.add(baseTranslateX, panTranslateX);
  const imageTranslateY = Animated.add(baseTranslateY, panTranslateY);
  const onPinchGestureEvent = Animated.event(
    [{ nativeEvent: { scale: pinchScale } }],
    { useNativeDriver: true }
  );
  const onPanGestureEvent = Animated.event(
    [{ nativeEvent: { translationX: panTranslateX, translationY: panTranslateY } }],
    { useNativeDriver: true }
  );

  useEffect(() => {
    loadFile();
  }, [fileId]);

  const loadFile = async () => {
    setLoading(true);
    const files = await getAllFiles();
    const found = files.find(f => f.id === fileId);
    const images = files.filter(f => f.category === 'images');
    const initialIndex = images.findIndex(f => f.id === fileId);
    setImageFiles(images);
    setCurrentImageIndex(initialIndex >= 0 ? initialIndex : 0);
    if (found) {
      setFile(found);
    }
    setLoading(false);
  };

  const handleToggleFavorite = async () => {
    if (!file) return;
    const updated = await toggleFavorite(file.id);
    if (updated) setFile(updated);
  };

  const handleDelete = () => {
    Alert.alert(
      'Delete File',
      'Are you sure you want to delete this file? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            if (!file) return;
            await deleteFile(file.id);
            navigation.goBack();
          },
        },
      ]
    );
  };

  const handleOpenUrl = () => {
    if (file?.cloudinaryUrl) {
      Linking.openURL(file.cloudinaryUrl);
    }
  };

  const handleShare = async () => {
    if (!file?.cloudinaryUrl) return;
    try {
      await Share.share({
        message: file.cloudinaryUrl,
        url: file.cloudinaryUrl,
        title: file.name,
      });
    } catch {
      Alert.alert('Share Failed', 'Could not open share sheet.');
    }
  };

  const formatDuration = (ms: number) => {
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const handleVideoStatus = (status: AVPlaybackStatus) => {
    if (!status.isLoaded) return;
    setIsPlaying(!!status.isPlaying);
    setPositionMillis(status.positionMillis || 0);
    setDurationMillis(status.durationMillis || 0);
  };

  const handleTogglePlay = async () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      await videoRef.current.pauseAsync();
    } else {
      await videoRef.current.playAsync();
    }
  };

  const handleSeekBy = async (deltaMs: number) => {
    if (!videoRef.current) return;
    const next = Math.max(0, Math.min((durationMillis || 0), positionMillis + deltaMs));
    await videoRef.current.setPositionAsync(next);
  };

  const handleSeekTo = async (x: number) => {
    if (!videoRef.current || !durationMillis || !progressBarWidth) return;
    const ratio = Math.max(0, Math.min(1, x / progressBarWidth));
    await videoRef.current.setPositionAsync(Math.floor(durationMillis * ratio));
  };

  const handleMoreActions = () => {
    setShowMoreMenu(true);
  };

  const handleMenuPlaceholder = (title: string) => {
    setShowMoreMenu(false);
    Alert.alert(title, 'This action will be added soon.');
  };

  const getNearestZoomStepIndex = (scale: number) => {
    let bestIndex = 0;
    let bestDelta = Math.abs(IMAGE_ZOOM_STEPS[0] - scale);
    for (let i = 1; i < IMAGE_ZOOM_STEPS.length; i++) {
      const delta = Math.abs(IMAGE_ZOOM_STEPS[i] - scale);
      if (delta < bestDelta) {
        bestDelta = delta;
        bestIndex = i;
      }
    }
    return bestIndex;
  };

  const toggleImageZoom = () => {
    const nextIndex = (zoomStepIndex + 1) % IMAGE_ZOOM_STEPS.length;
    const nextScale = IMAGE_ZOOM_STEPS[nextIndex];
    setZoomStepIndex(nextIndex);
    setCurrentZoomScale(nextScale);
    setImageZoomed(nextScale > 1);
    pinchScale.setValue(1);
    Animated.spring(baseScale, {
      toValue: nextScale,
      useNativeDriver: true,
      bounciness: 6,
      speed: 10,
    }).start();
    if (nextScale === 1) {
      accumulatedTranslate.current = { x: 0, y: 0 };
      baseTranslateX.setValue(0);
      baseTranslateY.setValue(0);
      panTranslateX.setValue(0);
      panTranslateY.setValue(0);
    }
  };

  const handlePinchStateChange = (event: any) => {
    if (event.nativeEvent.oldState === GestureState.ACTIVE) {
      const gestureScale = Number(event.nativeEvent.scale) || 1;
      const composedScale = Math.max(1, Math.min(10, currentZoomScale * gestureScale));
      const nextIndex = getNearestZoomStepIndex(composedScale);
      const snappedScale = IMAGE_ZOOM_STEPS[nextIndex];
      setZoomStepIndex(nextIndex);
      setCurrentZoomScale(snappedScale);
      setImageZoomed(snappedScale > 1);
      baseScale.setValue(snappedScale);
      pinchScale.setValue(1);
      if (snappedScale === 1) {
        accumulatedTranslate.current = { x: 0, y: 0 };
        baseTranslateX.setValue(0);
        baseTranslateY.setValue(0);
        panTranslateX.setValue(0);
        panTranslateY.setValue(0);
      }
    }
  };

  const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

  const handlePanStateChange = (event: any) => {
    if (event.nativeEvent.oldState === GestureState.ACTIVE) {
      const nextX = accumulatedTranslate.current.x + (event.nativeEvent.translationX || 0);
      const nextY = accumulatedTranslate.current.y + (event.nativeEvent.translationY || 0);
      const maxOffset = ((currentZoomScale - 1) * width) / 2;
      const clampedX = clamp(nextX, -maxOffset, maxOffset);
      const clampedY = clamp(nextY, -maxOffset, maxOffset);
      accumulatedTranslate.current = { x: clampedX, y: clampedY };
      baseTranslateX.setValue(clampedX);
      baseTranslateY.setValue(clampedY);
      panTranslateX.setValue(0);
      panTranslateY.setValue(0);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!file) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <Ionicons name="alert-circle" size={48} color={Colors.danger} />
          <Text style={styles.errorText}>File not found</Text>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backLink}>
            <Text style={styles.backLinkText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const catConfig = CategoryConfig[file.category] || CategoryConfig.other;
  const isImage = file.category === 'images';
  const isVideo = file.category === 'videos';
  const showImageViewer = isImage;
  const showVideoViewer = isVideo;
  const fileFormat = file.mimeType.split('/').pop()?.toUpperCase() || 'FILE';

  if (showImageViewer) {
    const hasSwipeData = imageFiles.length > 0;
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.viewerHeader}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBtn}>
            <Ionicons name="arrow-back" size={24} color={Colors.textPrimary} />
          </TouchableOpacity>
          <TouchableOpacity onPress={handleMoreActions} style={styles.headerBtn}>
            <Ionicons name="ellipsis-vertical" size={22} color={Colors.textPrimary} />
          </TouchableOpacity>
        </View>

        {hasSwipeData ? (
          <FlatList
            data={imageFiles}
            keyExtractor={(item) => item.id}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            initialScrollIndex={currentImageIndex}
            getItemLayout={(_, index) => ({
              length: width,
              offset: width * index,
              index,
            })}
            onMomentumScrollEnd={(e) => {
              const index = Math.round(e.nativeEvent.contentOffset.x / width);
              const nextFile = imageFiles[index];
              if (!nextFile) return;
              setCurrentImageIndex(index);
              setFile(nextFile);
              setImageZoomed(false);
              setZoomStepIndex(0);
              setCurrentZoomScale(1);
              baseScale.setValue(1);
              pinchScale.setValue(1);
              accumulatedTranslate.current = { x: 0, y: 0 };
              baseTranslateX.setValue(0);
              baseTranslateY.setValue(0);
              panTranslateX.setValue(0);
              panTranslateY.setValue(0);
            }}
            renderItem={({ item }) => (
              <PinchGestureHandler onGestureEvent={onPinchGestureEvent} onHandlerStateChange={handlePinchStateChange}>
                <Animated.View style={styles.viewerImageWrap}>
                  <PanGestureHandler
                    enabled={currentZoomScale > 1}
                    onGestureEvent={onPanGestureEvent}
                    onHandlerStateChange={handlePanStateChange}
                  >
                    <Animated.View style={styles.viewerImageWrap}>
                      <Pressable style={styles.viewerImageWrap} onPress={toggleImageZoom}>
                        <Animated.View
                          style={[
                            styles.viewerImageAnimatedWrap,
                            { transform: [{ translateX: imageTranslateX }, { translateY: imageTranslateY }, { scale: imageScale }] },
                          ]}
                        >
                          <Image
                            source={{ uri: item.cloudinaryUrl }}
                            style={styles.viewerImage}
                            contentFit="cover"
                            transition={250}
                          />
                        </Animated.View>
                        <View style={styles.zoomHint}>
                          <Ionicons name={imageZoomed ? 'move-outline' : 'add-circle-outline'} size={16} color="#FFFFFFDD" />
                          <Text style={styles.zoomHintText}>
                            {imageZoomed
                              ? `Zoom ${currentZoomScale}x • drag to move`
                              : 'Tap zoom: 1x -> 3x -> 6x -> 10x'}
                          </Text>
                        </View>
                      </Pressable>
                    </Animated.View>
                  </PanGestureHandler>
                </Animated.View>
              </PinchGestureHandler>
            )}
          />
        ) : (
          <PinchGestureHandler onGestureEvent={onPinchGestureEvent} onHandlerStateChange={handlePinchStateChange}>
            <Animated.View style={styles.viewerImageWrap}>
              <PanGestureHandler
                enabled={currentZoomScale > 1}
                onGestureEvent={onPanGestureEvent}
                onHandlerStateChange={handlePanStateChange}
              >
                <Animated.View style={styles.viewerImageWrap}>
                  <Pressable style={styles.viewerImageWrap} onPress={toggleImageZoom}>
                    <Animated.View
                      style={[
                        styles.viewerImageAnimatedWrap,
                        { transform: [{ translateX: imageTranslateX }, { translateY: imageTranslateY }, { scale: imageScale }] },
                      ]}
                    >
                      <Image
                        source={{ uri: file.cloudinaryUrl }}
                        style={styles.viewerImage}
                        contentFit="cover"
                        transition={250}
                      />
                    </Animated.View>
                    <View style={styles.zoomHint}>
                      <Ionicons name={imageZoomed ? 'move-outline' : 'add-circle-outline'} size={16} color="#FFFFFFDD" />
                      <Text style={styles.zoomHintText}>
                        {imageZoomed
                          ? `Zoom ${currentZoomScale}x • drag to move`
                          : 'Tap zoom: 1x -> 3x -> 6x -> 10x'}
                      </Text>
                    </View>
                  </Pressable>
                </Animated.View>
              </PanGestureHandler>
            </Animated.View>
          </PinchGestureHandler>
        )}

        <View style={styles.viewerActionsBar}>
          <TouchableOpacity style={styles.viewerAction} onPress={() => setShowDetailsModal(true)}>
            <Ionicons name="information-circle-outline" size={22} color={Colors.textSecondary} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.viewerAction} onPress={handleDelete}>
            <Ionicons name="trash-outline" size={22} color={Colors.textSecondary} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.viewerAction} onPress={handleShare}>
            <Ionicons name="share-social-outline" size={22} color={Colors.textSecondary} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.viewerAction} onPress={handleToggleFavorite}>
            <Ionicons
              name={file.isFavorite ? 'heart' : 'heart-outline'}
              size={22}
              color={file.isFavorite ? Colors.danger : Colors.textSecondary}
            />
          </TouchableOpacity>
          <TouchableOpacity style={styles.viewerAction} onPress={handleMoreActions}>
            <Ionicons name="ellipsis-vertical" size={22} color={Colors.textSecondary} />
          </TouchableOpacity>
        </View>

        <Modal visible={showMoreMenu} transparent animationType="slide" onRequestClose={() => setShowMoreMenu(false)}>
          <View style={styles.menuOverlay}>
            <TouchableOpacity style={styles.menuBackdrop} activeOpacity={1} onPress={() => setShowMoreMenu(false)} />
            <View style={styles.menuContainer}>
              <View style={styles.menuHandle} />
              <View style={styles.menuCard}>
                <TouchableOpacity style={styles.menuCloseBtn} onPress={() => setShowMoreMenu(false)}>
                  <Ionicons name="close" size={22} color={Colors.primary} />
                </TouchableOpacity>
                <TouchableOpacity style={styles.menuItem} onPress={() => {
                  setShowMoreMenu(false);
                  Alert.alert('Details', 'File details are shown below.');
                }}>
                  <Text style={styles.menuItemText}>Details</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.menuItem} onPress={() => handleMenuPlaceholder('Use as wallpaper')}>
                  <Text style={styles.menuItemText}>Use as wallpaper</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.menuItem} onPress={() => handleMenuPlaceholder('Use as lock screen')}>
                  <Text style={styles.menuItemText}>Use as lock screen</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.menuItem} onPress={() => handleMenuPlaceholder('Copy to album')}>
                  <Text style={styles.menuItemText}>Copy to album</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.menuItem} onPress={() => handleMenuPlaceholder('Move to album')}>
                  <Text style={styles.menuItemText}>Move to album</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.menuItem} onPress={() => handleMenuPlaceholder('Start presentation')}>
                  <Text style={styles.menuItemText}>Start presentation</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.menuCard}>
                <TouchableOpacity style={styles.menuCloseBtn} onPress={() => setShowMoreMenu(false)}>
                  <Ionicons name="close" size={22} color={Colors.primary} />
                </TouchableOpacity>
                <TouchableOpacity style={styles.menuItem} onPress={() => handleMenuPlaceholder('Select all')}>
                  <Text style={styles.menuItemText}>Select all</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.menuItem} onPress={() => handleMenuPlaceholder('Order by')}>
                  <Text style={styles.menuItemText}>Order by</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.menuItem} onPress={() => handleMenuPlaceholder('New album')}>
                  <Text style={styles.menuItemText}>New album</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.menuItem} onPress={() => {
                  setShowMoreMenu(false);
                  handleDelete();
                }}>
                  <Text style={[styles.menuItemText, { color: Colors.danger }]}>Delete</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        <Modal visible={showDetailsModal} transparent animationType="fade" onRequestClose={() => setShowDetailsModal(false)}>
          <View style={styles.detailsOverlay}>
            <TouchableOpacity style={styles.menuBackdrop} activeOpacity={1} onPress={() => setShowDetailsModal(false)} />
            <View style={styles.detailsSheet}>
              <View style={styles.detailsSheetHeader}>
                <Text style={styles.detailsSheetTitle}>Details</Text>
                <TouchableOpacity onPress={() => setShowDetailsModal(false)}>
                  <Ionicons name="close" size={22} color={Colors.textSecondary} />
                </TouchableOpacity>
              </View>
              <PhotoDetailRow icon="folder-open-outline" label="Location" value={catConfig.label.toLowerCase()} />
              <PhotoDetailRow icon="image-outline" label="Format" value={fileFormat} />
              <PhotoDetailRow icon="document-text-outline" label="File size" value={formatFileSize(file.size)} />
              <PhotoDetailRow
                icon="resize-outline"
                label="Dimensions"
                value={file.width && file.height ? `${file.width} × ${file.height}` : 'Unknown'}
              />
              <PhotoDetailRow icon="refresh-outline" label="Last replaced" value={new Date(file.updatedAt).toLocaleString()} />
              <PhotoDetailRow icon="calendar-outline" label="Created" value={new Date(file.createdAt).toLocaleString()} />
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    );
  }

  if (showVideoViewer) {
    const progress = durationMillis > 0 ? positionMillis / durationMillis : 0;
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.viewerHeader}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBtn}>
            <Ionicons name="arrow-back" size={24} color={Colors.textPrimary} />
          </TouchableOpacity>
          <TouchableOpacity onPress={handleMoreActions} style={styles.headerBtn}>
            <Ionicons name="ellipsis-vertical" size={22} color={Colors.textPrimary} />
          </TouchableOpacity>
        </View>

        <View style={styles.videoPlayerWrap}>
          <Video
            ref={videoRef}
            source={{ uri: file.cloudinaryUrl }}
            style={styles.videoPlayer}
            resizeMode={ResizeMode.COVER}
            shouldPlay={false}
            isLooping={false}
            onPlaybackStatusUpdate={handleVideoStatus}
          />
          <View style={styles.videoControlsOverlay}>
            <View style={styles.videoTimeRow}>
              <Text style={styles.videoTimeText}>{formatDuration(positionMillis)}</Text>
              <Text style={styles.videoTimeText}>{formatDuration(durationMillis || 0)}</Text>
            </View>
            <View style={styles.videoMainControls}>
              <TouchableOpacity style={styles.videoControlBtn} onPress={() => handleSeekBy(-5000)}>
                <Ionicons name="play-back" size={36} color="#FFFFFFCC" />
              </TouchableOpacity>
              <TouchableOpacity style={styles.videoPlayBtn} onPress={handleTogglePlay}>
                <Ionicons name={isPlaying ? 'pause' : 'play'} size={38} color={Colors.primaryLight} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.videoControlBtn} onPress={() => handleSeekBy(5000)}>
                <Ionicons name="play-forward" size={36} color="#FFFFFFCC" />
              </TouchableOpacity>
            </View>
            <Pressable
              style={styles.videoProgressTrack}
              onLayout={(e) => setProgressBarWidth(e.nativeEvent.layout.width)}
              onPress={(e) => handleSeekTo(e.nativeEvent.locationX)}
            >
              <View style={styles.videoProgressBg} />
              <View style={[styles.videoProgressFill, { width: `${Math.max(0, Math.min(100, progress * 100))}%` }]} />
            </Pressable>
          </View>
        </View>

        <View style={styles.viewerActionsBar}>
          <TouchableOpacity style={styles.viewerAction} onPress={() => setShowDetailsModal(true)}>
            <Ionicons name="information-circle-outline" size={22} color={Colors.textSecondary} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.viewerAction} onPress={handleDelete}>
            <Ionicons name="trash-outline" size={22} color={Colors.textSecondary} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.viewerAction} onPress={handleShare}>
            <Ionicons name="share-social-outline" size={22} color={Colors.textSecondary} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.viewerAction} onPress={handleToggleFavorite}>
            <Ionicons
              name={file.isFavorite ? 'heart' : 'heart-outline'}
              size={22}
              color={file.isFavorite ? Colors.danger : Colors.textSecondary}
            />
          </TouchableOpacity>
          <TouchableOpacity style={styles.viewerAction} onPress={handleMoreActions}>
            <Ionicons name="ellipsis-vertical" size={22} color={Colors.textSecondary} />
          </TouchableOpacity>
        </View>

        <Modal visible={showDetailsModal} transparent animationType="fade" onRequestClose={() => setShowDetailsModal(false)}>
          <View style={styles.detailsOverlay}>
            <TouchableOpacity style={styles.menuBackdrop} activeOpacity={1} onPress={() => setShowDetailsModal(false)} />
            <View style={styles.detailsSheet}>
              <View style={styles.detailsSheetHeader}>
                <Text style={styles.detailsSheetTitle}>Details</Text>
                <TouchableOpacity onPress={() => setShowDetailsModal(false)}>
                  <Ionicons name="close" size={22} color={Colors.textSecondary} />
                </TouchableOpacity>
              </View>
              <PhotoDetailRow icon="folder-open-outline" label="Category" value={catConfig.label} />
              <PhotoDetailRow icon="document-outline" label="Type" value={file.mimeType} />
              <PhotoDetailRow icon="document-text-outline" label="File size" value={formatFileSize(file.size)} />
              {file.duration ? (
                <PhotoDetailRow icon="time-outline" label="Duration" value={`${Math.round(file.duration)}s`} />
              ) : null}
              <PhotoDetailRow icon="refresh-outline" label="Last replaced" value={new Date(file.updatedAt).toLocaleString()} />
              <PhotoDetailRow icon="calendar-outline" label="Created" value={new Date(file.createdAt).toLocaleString()} />
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBtn}>
          <Ionicons name="arrow-back" size={24} color={Colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>File Details</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity onPress={handleToggleFavorite} style={[styles.headerChip, file.isFavorite && styles.headerChipActive]}>
            <Ionicons
              name={file.isFavorite ? 'heart' : 'heart-outline'}
              size={16}
              color={file.isFavorite ? Colors.danger : Colors.textSecondary}
            />
            <Text style={[styles.headerChipText, file.isFavorite && { color: Colors.danger }]}>
              {file.isFavorite ? 'Saved' : 'Save'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Preview */}
        <View style={styles.previewContainer}>
          {isImage ? (
            <Image
              source={{ uri: file.cloudinaryUrl }}
              style={styles.imagePreview}
              contentFit="contain"
              transition={300}
            />
          ) : isVideo ? (
            <TouchableOpacity style={styles.videoPreview} onPress={handleOpenUrl}>
              {file.thumbnailUrl ? (
                <Image
                  source={{ uri: file.thumbnailUrl }}
                  style={styles.videoThumb}
                  contentFit="cover"
                />
              ) : null}
              <View style={styles.playOverlay}>
                <View style={styles.playButton}>
                  <Ionicons name="play" size={32} color="#FFF" />
                </View>
                <Text style={styles.playText}>Tap to open video</Text>
              </View>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={styles.filePreview} onPress={handleOpenUrl}>
              <View style={[styles.fileIconLarge, { backgroundColor: catConfig.color + '20' }]}>
                <Ionicons name={catConfig.icon as any} size={56} color={catConfig.color} />
              </View>
              <Text style={styles.openText}>Tap to open file</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* File Info */}
        <View style={styles.infoSection}>
          <Text style={styles.sectionLabel}>Information</Text>
          <View style={styles.infoHeader}>
            <View style={[styles.categoryTag, { backgroundColor: catConfig.color + '20' }]}>
              <Ionicons name={catConfig.icon as any} size={14} color={catConfig.color} />
              <Text style={[styles.categoryTagText, { color: catConfig.color }]}>{catConfig.label}</Text>
            </View>
            {file.isFavorite && (
              <View style={[styles.categoryTag, { backgroundColor: Colors.danger + '20' }]}>
                <Ionicons name="heart" size={14} color={Colors.danger} />
                <Text style={[styles.categoryTagText, { color: Colors.danger }]}>Favorite</Text>
              </View>
            )}
          </View>

          <Text style={styles.fileName}>{file.name}</Text>
          <Text style={styles.fileOriginal}>{file.originalName}</Text>
          <View style={styles.overviewRow}>
            <View style={styles.overviewChip}>
              <Ionicons name="document-outline" size={14} color={Colors.textSecondary} />
              <Text style={styles.overviewChipText} numberOfLines={1}>{file.mimeType}</Text>
            </View>
            <View style={styles.overviewChip}>
              <Ionicons name="resize-outline" size={14} color={Colors.textSecondary} />
              <Text style={styles.overviewChipText}>{formatFileSize(file.size)}</Text>
            </View>
            <View style={styles.overviewChip}>
              <Ionicons name="calendar-outline" size={14} color={Colors.textSecondary} />
              <Text style={styles.overviewChipText}>{new Date(file.createdAt).toLocaleDateString()}</Text>
            </View>
          </View>

          {/* Tags */}
          {file.tags.length > 0 && (
            <View style={styles.tagsRow}>
              {file.tags.map((tag, i) => (
                <View key={i} style={styles.tag}>
                  <Text style={styles.tagText}>#{tag}</Text>
                </View>
              ))}
            </View>
          )}

          {/* Details */}
          {isImage ? (
            <View style={styles.photoDetailsCard}>
              <View style={styles.photoDetailsTopImageWrap}>
                <Image source={{ uri: file.thumbnailUrl || file.cloudinaryUrl }} style={styles.photoDetailsTopImage} contentFit="cover" />
              </View>

              <View style={styles.photoDetailsBody}>
                <PhotoDetailRow icon="folder-open-outline" label="Location" value={catConfig.label.toLowerCase()} />
                <PhotoDetailRow icon="image-outline" label="Format" value={fileFormat} />
                <PhotoDetailRow icon="document-text-outline" label="File size" value={formatFileSize(file.size)} />
                <PhotoDetailRow
                  icon="resize-outline"
                  label="Dimensions"
                  value={file.width && file.height ? `${file.width} × ${file.height}` : 'Unknown'}
                />
              </View>

              <View style={styles.photoDetailsDivider} />

              <View style={styles.photoDetailsBody}>
                <PhotoDetailRow icon="refresh-outline" label="Last replaced" value={new Date(file.updatedAt).toLocaleString()} />
                <PhotoDetailRow icon="calendar-outline" label="Created" value={new Date(file.createdAt).toLocaleString()} />
              </View>
            </View>
          ) : (
            <View style={styles.detailsCard}>
              <Text style={styles.detailsTitle}>File Metadata</Text>
              <DetailRow icon="document" label="Type" value={file.mimeType} />
              <DetailRow icon="resize" label="Size" value={formatFileSize(file.size)} />
              {file.width && file.height ? (
                <DetailRow icon="expand" label="Dimensions" value={`${file.width} × ${file.height}`} />
              ) : null}
              {file.duration ? (
                <DetailRow icon="time" label="Duration" value={`${Math.round(file.duration)}s`} />
              ) : null}
              <DetailRow icon="calendar" label="Created" value={new Date(file.createdAt).toLocaleString()} />
              <DetailRow icon="refresh" label="Modified" value={new Date(file.updatedAt).toLocaleString()} />
              <DetailRow icon="key" label="Cloud ID" value={file.cloudinaryPublicId} />
            </View>
          )}

        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const DetailRow: React.FC<{ icon: string; label: string; value: string }> = ({ icon, label, value }) => (
  <View style={detailStyles.row}>
    <View style={detailStyles.labelRow}>
      <Ionicons name={icon as any} size={16} color={Colors.textMuted} />
      <Text style={detailStyles.label}>{label}</Text>
    </View>
    <Text style={detailStyles.value} numberOfLines={1}>{value}</Text>
  </View>
);

const PhotoDetailRow: React.FC<{ icon: string; label: string; value: string }> = ({ icon, label, value }) => (
  <View style={photoDetailStyles.row}>
    <View style={photoDetailStyles.labelWrap}>
      <Ionicons name={icon as any} size={20} color={Colors.textMuted} />
      <Text style={photoDetailStyles.label}>{label}</Text>
    </View>
    <Text style={photoDetailStyles.value} numberOfLines={1}>{value}</Text>
  </View>
);

const detailStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  label: {
    color: Colors.textMuted,
    fontSize: 13,
  },
  value: {
    color: Colors.textPrimary,
    fontSize: 13,
    fontWeight: '500',
    maxWidth: '55%',
    textAlign: 'right',
  },
});

const photoDetailStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
  },
  labelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  label: {
    color: '#2E2E35',
    fontSize: 16,
    fontWeight: '500',
  },
  value: {
    color: '#1D1D22',
    fontSize: 16,
    fontWeight: '600',
    maxWidth: '55%',
    textAlign: 'right',
  },
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bgDark,
  },
  viewerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  viewerImageWrap: {
    flex: 1,
    width,
    backgroundColor: Colors.bgCard,
    overflow: 'hidden',
  },
  viewerImageAnimatedWrap: {
    width: '100%',
    height: '100%',
  },
  viewerImage: {
    width: '100%',
    height: '100%',
  },
  zoomHint: {
    position: 'absolute',
    right: Spacing.md,
    top: Spacing.md,
    backgroundColor: 'rgba(0,0,0,0.38)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  zoomHintText: {
    color: '#FFFFFFE6',
    fontSize: 11,
    fontWeight: '600',
  },
  viewerActionsBar: {
    height: 72,
    backgroundColor: '#F3F3F6',
    borderTopWidth: 1,
    borderTopColor: '#E8E8EF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: Spacing.lg,
  },
  videoPlayerWrap: {
    flex: 1,
    backgroundColor: Colors.bgCard,
  },
  videoPlayer: {
    width: '100%',
    height: '100%',
  },
  videoControlsOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.lg,
    paddingTop: Spacing.xl,
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  videoTimeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  videoTimeText: {
    color: '#FFFFFFD9',
    fontSize: 14,
    fontWeight: '500',
  },
  videoMainControls: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.xxl,
    marginBottom: Spacing.md,
  },
  videoControlBtn: {
    padding: 4,
  },
  videoPlayBtn: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: 'rgba(255,255,255,0.18)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoProgressTrack: {
    height: 14,
    justifyContent: 'center',
  },
  videoProgressBg: {
    position: 'absolute',
    width: '100%',
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FFFFFF80',
  },
  videoProgressFill: {
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FFFFFF',
  },
  viewerAction: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.25)',
    justifyContent: 'flex-end',
  },
  menuBackdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  menuContainer: {
    backgroundColor: '#ECECF2',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xl,
    gap: Spacing.md,
    maxHeight: '78%',
  },
  menuHandle: {
    width: 46,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#C8C8D4',
    alignSelf: 'center',
    marginBottom: Spacing.sm,
  },
  menuCard: {
    backgroundColor: '#F3F3F6',
    borderRadius: BorderRadius.lg,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderWidth: 1,
    borderColor: '#E5E5EC',
  },
  menuCloseBtn: {
    alignSelf: 'flex-end',
    padding: 4,
  },
  menuItem: {
    paddingVertical: 10,
  },
  menuItemText: {
    color: '#4C4C57',
    fontSize: 14,
    fontWeight: '500',
  },
  detailsOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'flex-end',
  },
  detailsSheet: {
    backgroundColor: '#F7F7FA',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xl,
  },
  detailsSheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  detailsSheetTitle: {
    color: '#22222A',
    fontSize: 18,
    fontWeight: '700',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    color: Colors.textPrimary,
    fontSize: 18,
    marginTop: 16,
  },
  backLink: {
    marginTop: 12,
    padding: 12,
  },
  backLinkText: {
    color: Colors.primary,
    fontSize: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  headerTitle: {
    color: Colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
  },
  headerBtn: {
    padding: 8,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 4,
  },
  headerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.bgCard,
    borderRadius: BorderRadius.round,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  headerChipActive: {
    borderColor: Colors.danger + '60',
    backgroundColor: Colors.danger + '12',
  },
  headerChipText: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  scrollContent: {
    paddingBottom: 40,
    paddingHorizontal: Spacing.lg,
  },
  previewContainer: {
    width: '100%',
    height: PREVIEW_HEIGHT,
    backgroundColor: Colors.bgCard,
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
    elevation: 6,
  },
  imagePreview: {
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
  videoThumb: {
    width: '100%',
    height: '100%',
    position: 'absolute',
  },
  playOverlay: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  playButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  playText: {
    color: Colors.textSecondary,
    fontSize: 13,
    marginTop: 8,
  },
  filePreview: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fileIconLarge: {
    width: 100,
    height: 100,
    borderRadius: 50,
    justifyContent: 'center',
    alignItems: 'center',
  },
  openText: {
    color: Colors.textMuted,
    fontSize: 13,
    marginTop: 12,
  },
  infoSection: {
    paddingVertical: Spacing.xl,
  },
  sectionLabel: {
    color: Colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 1,
    fontSize: 11,
    marginBottom: Spacing.sm,
    fontWeight: '700',
  },
  infoHeader: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: Spacing.md,
  },
  categoryTag: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  categoryTagText: {
    fontSize: 12,
    fontWeight: '600',
  },
  fileName: {
    color: Colors.textPrimary,
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 4,
  },
  fileOriginal: {
    color: Colors.textMuted,
    fontSize: 13,
    marginBottom: Spacing.md,
  },
  overviewRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: Spacing.lg,
  },
  overviewChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.bgCard,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  overviewChipText: {
    color: Colors.textSecondary,
    fontSize: 11,
    maxWidth: 180,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: Spacing.xl,
  },
  tag: {
    backgroundColor: Colors.primary + '20',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  tagText: {
    color: Colors.primaryLight,
    fontSize: 12,
    fontWeight: '600',
  },
  detailsCard: {
    backgroundColor: Colors.bgCard,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.xl,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  detailsTitle: {
    color: Colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: Spacing.sm,
  },
  photoDetailsCard: {
    backgroundColor: '#F3F3F6',
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
    marginBottom: Spacing.xl,
    borderWidth: 1,
    borderColor: '#E5E5EC',
  },
  photoDetailsTopImageWrap: {
    width: '100%',
    height: 180,
    backgroundColor: '#DCDCE3',
  },
  photoDetailsTopImage: {
    width: '100%',
    height: '100%',
  },
  photoDetailsBody: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    backgroundColor: '#F7F7FA',
  },
  photoDetailsDivider: {
    height: 1,
    backgroundColor: '#D8D8E0',
    marginHorizontal: Spacing.lg,
  },
});
