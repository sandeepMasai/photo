import * as SecureStore from 'expo-secure-store';

const SETTINGS_PASSCODE_KEY = 'settings_passcode';

export const getSettingsPasscode = async (): Promise<string | null> => {
  try {
    return await SecureStore.getItemAsync(SETTINGS_PASSCODE_KEY);
  } catch {
    return null;
  }
};

export const hasSettingsPasscode = async (): Promise<boolean> => {
  const passcode = await getSettingsPasscode();
  return !!passcode;
};

export const setSettingsPasscode = async (passcode: string): Promise<void> => {
  await SecureStore.setItemAsync(SETTINGS_PASSCODE_KEY, passcode);
};

export const verifySettingsPasscode = async (passcode: string): Promise<boolean> => {
  const saved = await getSettingsPasscode();
  if (!saved) return false;
  return saved === passcode;
};

export const clearSettingsPasscode = async (): Promise<void> => {
  await SecureStore.deleteItemAsync(SETTINGS_PASSCODE_KEY);
};
