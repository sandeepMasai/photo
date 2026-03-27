import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  ScrollView,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { Colors, BorderRadius, Spacing } from '../lib/theme';
import { uploadToCloudinary, getResourceType, getCloudinaryThumbnail } from '../lib/cloudinary';
import { saveFile, getFileCategory, GalleryFile } from '../lib/storage';

interface UploadModalProps {
  visible: boolean;
  onClose: () => void;
  onUploaded: (file: GalleryFile) => void;
}

export const UploadModal: React.FC<UploadModalProps> = ({ visible, onClose, onUploaded }) => {
  const navigation = useNavigation<any>();
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState('');
  const [multiSelect, setMultiSelect] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<Array<{
    uri: string;
    name: string;
    mimeType: string;
    size: number;
  }>>([]);

  const reset = () => {
    setSelectedFiles([]);
    setMultiSelect(false);
    setProgress('');
    setUploading(false);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const pickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images', 'videos'],
        allowsMultipleSelection: multiSelect,
        selectionLimit: multiSelect ? 50 : 1,
        allowsEditing: false,
        quality: 0.8,
      });
      if (!result.canceled && result.assets.length > 0) {
        const picked = result.assets.map((asset) => {
          const name = asset.fileName || asset.uri.split('/').pop() || 'file';
          return {
            uri: asset.uri,
            name,
            mimeType: asset.mimeType || (asset.type === 'video' ? 'video/mp4' : 'image/jpeg'),
            size: asset.fileSize || 0,
          };
        });
        setSelectedFiles(picked);
      }
    } catch (err: any) {
      Alert.alert('Error', err.message);
    }
  };

  const pickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: true,
      });
      if (!result.canceled && result.assets && result.assets[0]) {
        const asset = result.assets[0];
        setSelectedFiles([{
          uri: asset.uri,
          name: asset.name,
          mimeType: asset.mimeType || 'application/octet-stream',
          size: asset.size || 0,
        }]);
      }
    } catch (err: any) {
      Alert.alert('Error', err.message);
    }
  };

  const takePhoto = async () => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permission needed', 'Camera permission is required');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        quality: 0.8,
      });
      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        const name = asset.fileName || `photo_${Date.now()}.jpg`;
        setSelectedFiles([{
          uri: asset.uri,
          name,
          mimeType: asset.mimeType || 'image/jpeg',
          size: asset.fileSize || 0,
        }]);
      }
    } catch (err: any) {
      Alert.alert('Error', err.message);
    }
  };

  const handleUpload = async () => {
    if (selectedFiles.length === 0) return;
    setUploading(true);
    setProgress(`Uploading 1/${selectedFiles.length}...`);

    try {
      let successCount = 0;
      let failCount = 0;
      for (let i = 0; i < selectedFiles.length; i++) {
        const selectedFile = selectedFiles[i];
        setProgress(`Uploading ${i + 1}/${selectedFiles.length}...`);
        try {
          const resourceType = getResourceType(selectedFile.mimeType);
          const result = await uploadToCloudinary(
            selectedFile.uri,
            selectedFile.name,
            selectedFile.mimeType,
            resourceType
          );

          setProgress(`Saving ${i + 1}/${selectedFiles.length}...`);
          const category = getFileCategory(selectedFile.mimeType, selectedFile.name);
          const tagList: string[] = [];

          let thumbnailUrl = result.secure_url;
          if (category === 'images') {
            thumbnailUrl = getCloudinaryThumbnail(result.secure_url, 300);
          } else if (category === 'videos') {
            thumbnailUrl = result.secure_url
              .replace('/video/upload/', '/video/upload/w_300,h_200,c_fill,so_1/')
              .replace(/\.[^.]+$/, '.jpg');
          }

          const savedFile = await saveFile({
            name: selectedFile.name,
            originalName: selectedFile.name,
            category,
            mimeType: selectedFile.mimeType,
            size: result.bytes || selectedFile.size,
            cloudinaryUrl: result.secure_url,
            cloudinaryPublicId: result.public_id,
            thumbnailUrl,
            width: result.width,
            height: result.height,
            duration: result.duration,
            tags: tagList,
            isFavorite: false,
          });
          onUploaded(savedFile);
          successCount++;
        } catch {
          failCount++;
        }
      }
      if (failCount > 0) {
        Alert.alert('Upload Complete', `${successCount} uploaded, ${failCount} failed.`);
      }
      handleClose();
    } catch (err: any) {
      const errorMessage = err?.message || 'Something went wrong';
      if (errorMessage.includes('Cloudinary not configured')) {
        Alert.alert(
          'Cloudinary Not Configured',
          'Please set up your Cloudinary credentials in Settings before uploading.',
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Open Settings',
              onPress: () => {
                handleClose();
                navigation.navigate('Settings');
              },
            },
          ]
        );
      } else {
        Alert.alert('Upload Failed', errorMessage);
      }
    } finally {
      setUploading(false);
      setProgress('');
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent statusBarTranslucent>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <Text style={styles.title}>Upload File</Text>
            <TouchableOpacity onPress={handleClose} style={styles.closeBtn}>
              <Ionicons name="close" size={24} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            {selectedFiles.length === 0 ? (
              <View style={styles.pickerSection}>
                <Text style={styles.sectionLabel}>Choose Source</Text>
                <View style={styles.modeRow}>
                  <TouchableOpacity
                    style={[styles.modeChip, !multiSelect && styles.modeChipActive]}
                    onPress={() => setMultiSelect(false)}
                  >
                    <Ionicons name={!multiSelect ? 'checkmark-circle' : 'ellipse-outline'} size={16} color={!multiSelect ? Colors.primary : Colors.textMuted} />
                    <Text style={[styles.modeChipText, !multiSelect && styles.modeChipTextActive]}>Single</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.modeChip, multiSelect && styles.modeChipActive]}
                    onPress={() => setMultiSelect(true)}
                  >
                    <Ionicons name={multiSelect ? 'checkmark-circle' : 'ellipse-outline'} size={16} color={multiSelect ? Colors.primary : Colors.textMuted} />
                    <Text style={[styles.modeChipText, multiSelect && styles.modeChipTextActive]}>Multiple (up to 50)</Text>
                  </TouchableOpacity>
                </View>
                <View style={styles.pickerGrid}>
                  <TouchableOpacity style={styles.pickerBtn} onPress={pickImage}>
                    <View style={[styles.pickerIcon, { backgroundColor: Colors.categoryImages + '20' }]}>
                      <Ionicons name="image" size={28} color={Colors.categoryImages} />
                    </View>
                    <Text style={styles.pickerText}>Gallery</Text>
                    <Text style={styles.pickerSub}>{multiSelect ? 'Select many photos/videos' : 'Photos & Videos'}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity style={styles.pickerBtn} onPress={takePhoto}>
                    <View style={[styles.pickerIcon, { backgroundColor: Colors.accent + '20' }]}>
                      <Ionicons name="camera" size={28} color={Colors.accent} />
                    </View>
                    <Text style={styles.pickerText}>Camera</Text>
                    <Text style={styles.pickerSub}>Take Photo</Text>
                  </TouchableOpacity>

                  <TouchableOpacity style={styles.pickerBtn} onPress={pickDocument}>
                    <View style={[styles.pickerIcon, { backgroundColor: Colors.categoryDocuments + '20' }]}>
                      <Ionicons name="document" size={28} color={Colors.categoryDocuments} />
                    </View>
                    <Text style={styles.pickerText}>Files</Text>
                    <Text style={styles.pickerSub}>Any File Type</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <View style={styles.formSection}>
                <View style={styles.selectedFileCard}>
                  <Ionicons name="checkmark-circle" size={24} color={Colors.success} />
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={styles.selectedFileName} numberOfLines={1}>
                      {selectedFiles.length === 1 ? selectedFiles[0].name : `${selectedFiles.length} files selected`}
                    </Text>
                    <Text style={styles.selectedFileMeta} numberOfLines={2}>
                      {selectedFiles.slice(0, 3).map(f => f.name).join(' • ')}
                      {selectedFiles.length > 3 ? ' ...' : ''}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => setSelectedFiles([])}>
                    <Ionicons name="close-circle" size={24} color={Colors.textMuted} />
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  style={[styles.uploadBtn, uploading && styles.uploadBtnDisabled]}
                  onPress={handleUpload}
                  disabled={uploading}
                >
                  {uploading ? (
                    <View style={styles.uploadingRow}>
                      <ActivityIndicator color="#FFF" size="small" />
                      <Text style={styles.uploadBtnText}>{progress}</Text>
                    </View>
                  ) : (
                    <>
                      <Ionicons name="cloud-upload" size={22} color="#FFF" />
                      <Text style={styles.uploadBtnText}>Upload to Cloudinary</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: Colors.overlay,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.bgSurface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingBottom: 40,
    maxHeight: '85%',
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.textMuted,
    alignSelf: 'center',
    marginTop: 12,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.lg,
  },
  title: {
    color: Colors.textPrimary,
    fontSize: 22,
    fontWeight: '700',
  },
  closeBtn: {
    padding: 4,
  },
  pickerSection: {
    paddingHorizontal: Spacing.xl,
  },
  sectionLabel: {
    color: Colors.textSecondary,
    fontSize: 14,
    fontWeight: '600',
    marginBottom: Spacing.lg,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  pickerGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: Spacing.lg,
  },
  modeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: Colors.bgCard,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  modeChipActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primary + '15',
  },
  modeChipText: {
    color: Colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  modeChipTextActive: {
    color: Colors.primary,
  },
  pickerBtn: {
    flex: 1,
    backgroundColor: Colors.bgCard,
    borderRadius: BorderRadius.lg,
    padding: Spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  pickerIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  pickerText: {
    color: Colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  pickerSub: {
    color: Colors.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  formSection: {
    paddingHorizontal: Spacing.xl,
  },
  selectedFileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.bgCard,
    borderRadius: BorderRadius.md,
    padding: Spacing.lg,
    marginBottom: Spacing.xl,
    borderWidth: 1,
    borderColor: Colors.success + '40',
  },
  selectedFileName: {
    color: Colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  selectedFileMeta: {
    color: Colors.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  uploadBtn: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
    padding: Spacing.lg,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: Spacing.xxl,
    gap: 10,
  },
  uploadBtnDisabled: {
    opacity: 0.7,
  },
  uploadBtnText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700',
  },
  uploadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
});
