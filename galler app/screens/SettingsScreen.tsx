import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Colors, BorderRadius, Spacing } from '../lib/theme';
import { getCloudinaryConfig, saveCloudinaryConfig } from '../lib/cloudinary';
import { formatFileSize, getStorageStats } from '../lib/storage';
import {
  hasSettingsPasscode,
  setSettingsPasscode,
  verifySettingsPasscode,
  clearSettingsPasscode,
} from '../lib/settingsSecurity';

const CLOUDINARY_CONFIG_UPDATED_AT_KEY = 'cloudinary_config_updated_at';

export const SettingsScreen: React.FC = () => {
  const [savedConfig, setSavedConfig] = useState<{ cloudName: string; uploadPreset: string; apiKey: string } | null>(null);
  const [savedConfigUpdatedAt, setSavedConfigUpdatedAt] = useState<string | null>(null);
  const [cloudName, setCloudName] = useState('');
  const [uploadPreset, setUploadPreset] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [saved, setSaved] = useState(false);
  const [stats, setStats] = useState<{ totalFiles: number; totalSize: number } | null>(null);
  const [passcodeEnabled, setPasscodeEnabled] = useState(false);
  const [isConfigUnlocked, setIsConfigUnlocked] = useState(true);
  const [showCloudinarySecrets, setShowCloudinarySecrets] = useState(false);
  const [unlockPasscode, setUnlockPasscode] = useState('');
  const [newPasscode, setNewPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [currentPasscode, setCurrentPasscode] = useState('');

  useEffect(() => {
    loadConfig();
    loadStats();
    loadSecurity();
  }, []);

  const loadConfig = async () => {
    const config = await getCloudinaryConfig();
    let updatedAt = await AsyncStorage.getItem(CLOUDINARY_CONFIG_UPDATED_AT_KEY);
    if (config) {
      // Backfill timestamp for older installs that had config saved without date metadata.
      if (!updatedAt) {
        updatedAt = new Date().toISOString();
        await AsyncStorage.setItem(CLOUDINARY_CONFIG_UPDATED_AT_KEY, updatedAt);
      }
      setSavedConfigUpdatedAt(updatedAt);
      setSavedConfig(config);
      setCloudName(config.cloudName);
      setUploadPreset(config.uploadPreset);
      setApiKey(config.apiKey);
    } else {
      setSavedConfigUpdatedAt(null);
    }
  };

  const loadStats = async () => {
    const s = await getStorageStats();
    setStats(s);
  };

  const loadSecurity = async () => {
    const enabled = await hasSettingsPasscode();
    setPasscodeEnabled(enabled);
    setIsConfigUnlocked(!enabled);
  };

  const handleUnlockConfig = async () => {
    if (!unlockPasscode.trim()) {
      Alert.alert('Passcode Required', 'Enter passcode to unlock configuration editing.');
      return;
    }
    const valid = await verifySettingsPasscode(unlockPasscode.trim());
    if (!valid) {
      Alert.alert('Invalid Passcode', 'The passcode is incorrect.');
      return;
    }
    setIsConfigUnlocked(true);
    setUnlockPasscode('');
  };

  const handleSave = async () => {
    if (passcodeEnabled && !isConfigUnlocked) {
      Alert.alert('Locked', 'Unlock configuration with passcode before saving changes.');
      return;
    }
    if (!cloudName.trim() || !uploadPreset.trim()) {
      Alert.alert('Required', 'Cloud Name and Upload Preset are required.');
      return;
    }
    await saveCloudinaryConfig({
      cloudName: cloudName.trim(),
      uploadPreset: uploadPreset.trim(),
      apiKey: apiKey.trim(),
    });
    const nextSavedConfig = {
      cloudName: cloudName.trim(),
      uploadPreset: uploadPreset.trim(),
      apiKey: apiKey.trim(),
    };
    const nowIso = new Date().toISOString();
    await AsyncStorage.setItem(CLOUDINARY_CONFIG_UPDATED_AT_KEY, nowIso);
    setSavedConfig(nextSavedConfig);
    setSavedConfigUpdatedAt(nowIso);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
    if (passcodeEnabled) {
      setIsConfigUnlocked(false);
    }
    Alert.alert('Saved!', 'Cloudinary configuration saved successfully.');
  };

  const handleSetupPasscode = async () => {
    if (newPasscode.length < 4) {
      Alert.alert('Invalid Passcode', 'Passcode must be at least 4 digits/characters.');
      return;
    }
    if (newPasscode !== confirmPasscode) {
      Alert.alert('Mismatch', 'New passcode and confirm passcode do not match.');
      return;
    }
    await setSettingsPasscode(newPasscode);
    setPasscodeEnabled(true);
    setIsConfigUnlocked(false);
    setUnlockPasscode('');
    setNewPasscode('');
    setConfirmPasscode('');
    setCurrentPasscode('');
    Alert.alert('Security Enabled', 'Configuration changes are now protected by passcode.');
  };

  const handleChangePasscode = async () => {
    if (!currentPasscode) {
      Alert.alert('Required', 'Enter current passcode.');
      return;
    }
    const isValidCurrent = await verifySettingsPasscode(currentPasscode);
    if (!isValidCurrent) {
      Alert.alert('Invalid Passcode', 'Current passcode is incorrect.');
      return;
    }
    if (newPasscode.length < 4) {
      Alert.alert('Invalid Passcode', 'New passcode must be at least 4 digits/characters.');
      return;
    }
    if (newPasscode !== confirmPasscode) {
      Alert.alert('Mismatch', 'New passcode and confirm passcode do not match.');
      return;
    }
    await setSettingsPasscode(newPasscode);
    setNewPasscode('');
    setConfirmPasscode('');
    setCurrentPasscode('');
    Alert.alert('Updated', 'Settings passcode changed successfully.');
  };

  const handleRemovePasscode = async () => {
    if (!currentPasscode) {
      Alert.alert('Required', 'Enter current passcode to disable protection.');
      return;
    }
    const isValidCurrent = await verifySettingsPasscode(currentPasscode);
    if (!isValidCurrent) {
      Alert.alert('Invalid Passcode', 'Current passcode is incorrect.');
      return;
    }
    await clearSettingsPasscode();
    setPasscodeEnabled(false);
    setIsConfigUnlocked(true);
    setCurrentPasscode('');
    setNewPasscode('');
    setConfirmPasscode('');
    setUnlockPasscode('');
    Alert.alert('Disabled', 'Passcode protection for configuration is disabled.');
  };

  const handleClearAll = () => {
    Alert.alert(
      'Clear All Data',
      'This will delete all file records from local storage. Files on Cloudinary will remain. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: async () => {
            await AsyncStorage.removeItem('gallery_files');
            loadStats();
            Alert.alert('Done', 'All local file records cleared.');
          },
        },
      ]
    );
  };

  const handleOpenCloudinary = () => {
    Linking.openURL('https://cloudinary.com/console');
  };

  const maskValue = (value: string, keepLast: number = 3) => {
    if (!value) return 'Not set';
    if (showCloudinarySecrets) return value;
    if (value.length <= keepLast) return '*'.repeat(value.length);
    return `${'*'.repeat(Math.max(4, value.length - keepLast))}${value.slice(-keepLast)}`;
  };

  const visibleConfig = savedConfig || { cloudName: '', uploadPreset: '', apiKey: '' };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <Text style={styles.headerTitle}>Settings</Text>
        <Text style={styles.headerSub}>Configure your CloudVault</Text>

        {/* Cloudinary Config */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="cloud" size={22} color={Colors.primary} />
            <Text style={styles.sectionTitle}>Cloudinary Configuration</Text>
          </View>
          <Text style={styles.sectionDesc}>
            Connect your Cloudinary account to upload and manage files. Create a free account at cloudinary.com.
          </Text>

          <TouchableOpacity style={styles.linkBtn} onPress={handleOpenCloudinary}>
            <Ionicons name="open-outline" size={16} color={Colors.accent} />
            <Text style={styles.linkBtnText}>Open Cloudinary Console</Text>
          </TouchableOpacity>

          <View style={styles.configList}>
            <View style={styles.configListHeader}>
              <Text style={styles.configListTitle}>Configured Values</Text>
              <TouchableOpacity style={styles.showHideBtn} onPress={() => setShowCloudinarySecrets(v => !v)}>
                <Ionicons name={showCloudinarySecrets ? 'eye-off-outline' : 'eye-outline'} size={16} color={Colors.primary} />
                <Text style={styles.showHideBtnText}>{showCloudinarySecrets ? 'Hide' : 'Show'}</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.configRow}>
              <Text style={styles.configKey}>Cloud Name</Text>
              <Text style={styles.configValue} numberOfLines={1}>{maskValue(visibleConfig.cloudName, 2)}</Text>
            </View>
            <View style={styles.configRow}>
              <Text style={styles.configKey}>Upload Preset</Text>
              <Text style={styles.configValue} numberOfLines={1}>{maskValue(visibleConfig.uploadPreset, 2)}</Text>
            </View>
            <View style={styles.configRow}>
              <Text style={styles.configKey}>API Key</Text>
              <Text style={styles.configValue} numberOfLines={1}>{maskValue(visibleConfig.apiKey, 4)}</Text>
            </View>
            <View style={styles.configRow}>
              <Text style={styles.configKey}>Updated</Text>
              <Text style={styles.configValue} numberOfLines={1}>
                {savedConfigUpdatedAt ? new Date(savedConfigUpdatedAt).toLocaleString() : 'Not saved yet'}
              </Text>
            </View>
          </View>
          {passcodeEnabled && !isConfigUnlocked && (
            <>
              <Text style={styles.inputLabel}>Unlock With Passcode *</Text>
              <TextInput
                style={styles.input}
                value={unlockPasscode}
                onChangeText={setUnlockPasscode}
                placeholder="Enter passcode to edit configuration"
                placeholderTextColor={Colors.textMuted}
                secureTextEntry
                autoCorrect={false}
              />
              <TouchableOpacity style={styles.unlockBtn} onPress={handleUnlockConfig}>
                <Ionicons name="lock-open" size={18} color="#FFF" />
                <Text style={styles.unlockBtnText}>Unlock Configuration</Text>
              </TouchableOpacity>
              <Text style={styles.inputHint}>Configuration is locked. Fields and save action are hidden until unlocked.</Text>
            </>
          )}

          <Text style={styles.inputLabel}>Cloud Name *</Text>
          <TextInput
            style={styles.input}
            value={cloudName}
            onChangeText={setCloudName}
            placeholder="e.g. my-cloud-name"
            placeholderTextColor={Colors.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
            editable={!passcodeEnabled || isConfigUnlocked}
          />

          <Text style={styles.inputLabel}>Upload Preset *</Text>
          <TextInput
            style={styles.input}
            value={uploadPreset}
            onChangeText={setUploadPreset}
            placeholder="e.g. ml_default"
            placeholderTextColor={Colors.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
            editable={!passcodeEnabled || isConfigUnlocked}
          />
          <Text style={styles.inputHint}>Create an unsigned upload preset in Cloudinary Settings → Upload</Text>

          <Text style={styles.inputLabel}>API Key (optional)</Text>
          <TextInput
            style={styles.input}
            value={apiKey}
            onChangeText={setApiKey}
            placeholder="e.g. 123456789012345"
            placeholderTextColor={Colors.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry={!showCloudinarySecrets}
            editable={!passcodeEnabled || isConfigUnlocked}
          />
          {(!passcodeEnabled || isConfigUnlocked) && (
            <TouchableOpacity
              style={[styles.saveBtn, saved && styles.saveBtnSaved]}
              onPress={handleSave}
            >
              <Ionicons name={saved ? 'checkmark-circle' : 'save'} size={20} color="#FFF" />
              <Text style={styles.saveBtnText}>{saved ? 'Saved!' : 'Save Configuration'}</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Configuration Security */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="lock-closed" size={22} color={Colors.warning} />
            <Text style={styles.sectionTitle}>Configuration Security</Text>
          </View>
          <Text style={styles.sectionDesc}>
            Protect Cloudinary configuration so other people cannot change it without your passcode.
          </Text>

          {passcodeEnabled && (
            <>
              <Text style={styles.inputLabel}>Current Passcode *</Text>
              <TextInput
                style={styles.input}
                value={currentPasscode}
                onChangeText={setCurrentPasscode}
                placeholder="Enter current passcode"
                placeholderTextColor={Colors.textMuted}
                secureTextEntry
                autoCorrect={false}
              />
            </>
          )}

          <Text style={styles.inputLabel}>{passcodeEnabled ? 'New Passcode *' : 'Set Passcode *'}</Text>
          <TextInput
            style={styles.input}
            value={newPasscode}
            onChangeText={setNewPasscode}
            placeholder="Minimum 4 characters"
            placeholderTextColor={Colors.textMuted}
            secureTextEntry
            autoCorrect={false}
          />

          <Text style={styles.inputLabel}>Confirm Passcode *</Text>
          <TextInput
            style={styles.input}
            value={confirmPasscode}
            onChangeText={setConfirmPasscode}
            placeholder="Re-enter passcode"
            placeholderTextColor={Colors.textMuted}
            secureTextEntry
            autoCorrect={false}
          />

          <View style={styles.securityActions}>
            <TouchableOpacity
              style={[styles.securityBtn, { backgroundColor: Colors.primary }]}
              onPress={passcodeEnabled ? handleChangePasscode : handleSetupPasscode}
            >
              <Ionicons name={passcodeEnabled ? 'create' : 'shield-checkmark'} size={18} color="#FFF" />
              <Text style={styles.securityBtnText}>{passcodeEnabled ? 'Change Passcode' : 'Enable Passcode'}</Text>
            </TouchableOpacity>
            {passcodeEnabled && (
              <TouchableOpacity style={[styles.securityBtn, styles.disableSecurityBtn]} onPress={handleRemovePasscode}>
                <Ionicons name="lock-open" size={18} color={Colors.danger} />
                <Text style={[styles.securityBtnText, { color: Colors.danger }]}>Disable Protection</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Storage Info */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="server" size={22} color={Colors.accent} />
            <Text style={styles.sectionTitle}>Storage</Text>
          </View>

          <View style={styles.storageRow}>
            <Text style={styles.storageLabel}>Total Files</Text>
            <Text style={styles.storageValue}>{stats?.totalFiles || 0}</Text>
          </View>
          <View style={styles.storageRow}>
            <Text style={styles.storageLabel}>Total Size</Text>
            <Text style={styles.storageValue}>{formatFileSize(stats?.totalSize || 0)}</Text>
          </View>
        </View>

        {/* Danger Zone */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="warning" size={22} color={Colors.danger} />
            <Text style={[styles.sectionTitle, { color: Colors.danger }]}>Danger Zone</Text>
          </View>

          <TouchableOpacity style={styles.dangerBtn} onPress={handleClearAll}>
            <Ionicons name="trash" size={20} color={Colors.danger} />
            <Text style={styles.dangerBtnText}>Clear All Local Data</Text>
          </TouchableOpacity>
        </View>

        {/* About */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="information-circle" size={22} color={Colors.info} />
            <Text style={styles.sectionTitle}>About</Text>
          </View>
          <Text style={styles.aboutText}>
            CloudVault is a powerful file manager with Cloudinary integration. Upload, organize, and manage all your files — images, videos, audio, documents, and more — with category-wise organization.
          </Text>
          <Text style={styles.versionText}>Version 1.0.0</Text>
        </View>

        {/* Setup Guide */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="book" size={22} color={Colors.warning} />
            <Text style={styles.sectionTitle}>Setup Guide</Text>
          </View>
          <View style={styles.guideStep}>
            <View style={styles.stepNumber}><Text style={styles.stepNumberText}>1</Text></View>
            <Text style={styles.stepText}>Create a free Cloudinary account at cloudinary.com</Text>
          </View>
          <View style={styles.guideStep}>
            <View style={styles.stepNumber}><Text style={styles.stepNumberText}>2</Text></View>
            <Text style={styles.stepText}>Find your Cloud Name on the Dashboard</Text>
          </View>
          <View style={styles.guideStep}>
            <View style={styles.stepNumber}><Text style={styles.stepNumberText}>3</Text></View>
            <Text style={styles.stepText}>Go to Settings → Upload → Add upload preset (set to Unsigned)</Text>
          </View>
          <View style={styles.guideStep}>
            <View style={styles.stepNumber}><Text style={styles.stepNumberText}>4</Text></View>
            <Text style={styles.stepText}>Enter your Cloud Name and Upload Preset above, then Save</Text>
          </View>
          <View style={styles.guideStep}>
            <View style={styles.stepNumber}><Text style={styles.stepNumberText}>5</Text></View>
            <Text style={styles.stepText}>Start uploading! Supports JPG, PNG, MP4, MP3, PDF, ZIP, and more</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bgDark,
  },
  scrollContent: {
    padding: Spacing.xl,
    paddingBottom: 100,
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
    marginBottom: Spacing.xxl,
  },
  section: {
    backgroundColor: Colors.bgCard,
    borderRadius: BorderRadius.lg,
    padding: Spacing.xl,
    marginBottom: Spacing.xl,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: Spacing.md,
  },
  sectionTitle: {
    color: Colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
  },
  sectionDesc: {
    color: Colors.textMuted,
    fontSize: 13,
    lineHeight: 18,
    marginBottom: Spacing.lg,
  },
  linkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: Spacing.lg,
  },
  linkBtnText: {
    color: Colors.accent,
    fontSize: 13,
    fontWeight: '600',
  },
  configList: {
    backgroundColor: Colors.bgSurface,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: Spacing.md,
  },
  configListHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  configListTitle: {
    color: Colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  showHideBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  showHideBtnText: {
    color: Colors.primary,
    fontSize: 12,
    fontWeight: '600',
  },
  configRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  configKey: {
    color: Colors.textMuted,
    fontSize: 12,
  },
  configValue: {
    color: Colors.textPrimary,
    fontSize: 12,
    fontWeight: '600',
    maxWidth: '58%',
    textAlign: 'right',
  },
  inputLabel: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
    marginTop: Spacing.md,
  },
  input: {
    backgroundColor: Colors.bgSurface,
    borderRadius: BorderRadius.md,
    padding: Spacing.lg,
    color: Colors.textPrimary,
    fontSize: 15,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  inputHint: {
    color: Colors.textMuted,
    fontSize: 11,
    marginTop: 4,
    fontStyle: 'italic',
  },
  saveBtn: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
    padding: Spacing.lg,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
    marginTop: Spacing.xxl,
  },
  saveBtnSaved: {
    backgroundColor: Colors.success,
  },
  saveBtnText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700',
  },
  unlockBtn: {
    marginTop: Spacing.md,
    backgroundColor: Colors.primaryDark,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  unlockBtnText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700',
  },
  securityActions: {
    marginTop: Spacing.xl,
    gap: Spacing.md,
  },
  securityBtn: {
    borderRadius: BorderRadius.md,
    padding: Spacing.lg,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  disableSecurityBtn: {
    backgroundColor: Colors.danger + '18',
    borderWidth: 1,
    borderColor: Colors.danger + '50',
  },
  securityBtnText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700',
  },
  storageRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  storageLabel: {
    color: Colors.textMuted,
    fontSize: 14,
  },
  storageValue: {
    color: Colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  dangerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.danger + '15',
    borderRadius: BorderRadius.md,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.danger + '40',
  },
  dangerBtnText: {
    color: Colors.danger,
    fontSize: 15,
    fontWeight: '600',
  },
  aboutText: {
    color: Colors.textMuted,
    fontSize: 13,
    lineHeight: 20,
  },
  versionText: {
    color: Colors.textMuted,
    fontSize: 12,
    marginTop: Spacing.md,
    fontStyle: 'italic',
  },
  guideStep: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: Spacing.md,
  },
  stepNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepNumberText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '700',
  },
  stepText: {
    color: Colors.textSecondary,
    fontSize: 13,
    lineHeight: 20,
    flex: 1,
  },
});
