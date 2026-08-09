import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { DEFAULT_SETTINGS, UserSettings } from '../types';

const SETTINGS_KEY = '@melody_settings';

type SecretField = 'geminiApiKey' | 'nvidiaApiKey' | 'opencodeApiKey';
type StoredPreferences = Omit<UserSettings, SecretField>;

const SECRET_KEYS: Record<SecretField, string> = {
  geminiApiKey: 'melodylingo.gemini-api-key',
  nvidiaApiKey: 'melodylingo.nvidia-api-key',
  opencodeApiKey: 'melodylingo.opencode-api-key',
};

const toPreferences = (settings: UserSettings): StoredPreferences => {
  const {
    geminiApiKey: _geminiApiKey,
    nvidiaApiKey: _nvidiaApiKey,
    opencodeApiKey: _opencodeApiKey,
    ...preferences
  } = settings;
  return preferences;
};

const canUseSecureStore = async (): Promise<boolean> => {
  if (Platform.OS === 'web') return false;
  return SecureStore.isAvailableAsync();
};

const readSecrets = async (): Promise<Pick<UserSettings, SecretField>> => {
  if (!(await canUseSecureStore())) {
    return { geminiApiKey: '', nvidiaApiKey: '', opencodeApiKey: '' };
  }

  const [geminiApiKey, nvidiaApiKey, opencodeApiKey] = await Promise.all([
    SecureStore.getItemAsync(SECRET_KEYS.geminiApiKey),
    SecureStore.getItemAsync(SECRET_KEYS.nvidiaApiKey),
    SecureStore.getItemAsync(SECRET_KEYS.opencodeApiKey),
  ]);

  return {
    geminiApiKey: geminiApiKey ?? '',
    nvidiaApiKey: nvidiaApiKey ?? '',
    opencodeApiKey: opencodeApiKey ?? '',
  };
};

const writeSecret = async (field: SecretField, value: string): Promise<void> => {
  if (!(await canUseSecureStore())) return;

  if (value) {
    await SecureStore.setItemAsync(SECRET_KEYS[field], value);
  } else {
    await SecureStore.deleteItemAsync(SECRET_KEYS[field]);
  }
};

export const SettingsStorage = {
  async load(): Promise<UserSettings> {
    const rawSettings = await AsyncStorage.getItem(SETTINGS_KEY);
    const stored = rawSettings ? (JSON.parse(rawSettings) as Partial<UserSettings>) : {};

    // Migrate keys written by older versions, then immediately sanitize AsyncStorage.
    const legacySecrets: Pick<UserSettings, SecretField> = {
      geminiApiKey: stored.geminiApiKey ?? '',
      nvidiaApiKey: stored.nvidiaApiKey ?? '',
      opencodeApiKey: stored.opencodeApiKey ?? '',
    };
    const preferences = toPreferences({ ...DEFAULT_SETTINGS, ...stored });
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(preferences));

    if (await canUseSecureStore()) {
      await Promise.all(
        (Object.keys(legacySecrets) as SecretField[])
          .filter((field) => legacySecrets[field])
          .map((field) => writeSecret(field, legacySecrets[field]))
      );
    }

    const secrets = await readSecrets();
    return { ...DEFAULT_SETTINGS, ...preferences, ...secrets };
  },

  async save(settings: UserSettings): Promise<void> {
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(toPreferences(settings)));
    await Promise.all(
      (Object.keys(SECRET_KEYS) as SecretField[]).map((field) =>
        writeSecret(field, settings[field])
      )
    );
  },
};
