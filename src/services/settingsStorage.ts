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

interface AsyncStorageAdapter {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

interface SecureStoreAdapter {
  isAvailableAsync(): Promise<boolean>;
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
}

interface PlatformAdapter {
  OS: string;
}

interface SettingsStorageDependencies {
  asyncStorage: AsyncStorageAdapter;
  secureStore: SecureStoreAdapter;
  platform: PlatformAdapter;
}

const toPreferences = (settings: UserSettings): StoredPreferences => {
  const {
    geminiApiKey: _geminiApiKey,
    nvidiaApiKey: _nvidiaApiKey,
    opencodeApiKey: _opencodeApiKey,
    ...preferences
  } = settings;
  return preferences;
};

export const createSettingsStorage = ({
  asyncStorage,
  secureStore,
  platform,
}: SettingsStorageDependencies) => {
  const canUseSecureStore = async (): Promise<boolean> => {
    if (platform.OS === 'web') return false;
    return secureStore.isAvailableAsync();
  };

  const readSecrets = async (): Promise<Pick<UserSettings, SecretField>> => {
    if (!(await canUseSecureStore())) {
      return { geminiApiKey: '', nvidiaApiKey: '', opencodeApiKey: '' };
    }

    const [geminiApiKey, nvidiaApiKey, opencodeApiKey] = await Promise.all([
      secureStore.getItemAsync(SECRET_KEYS.geminiApiKey),
      secureStore.getItemAsync(SECRET_KEYS.nvidiaApiKey),
      secureStore.getItemAsync(SECRET_KEYS.opencodeApiKey),
    ]);

    return {
      geminiApiKey: geminiApiKey ?? '',
      nvidiaApiKey: nvidiaApiKey ?? '',
      opencodeApiKey: opencodeApiKey ?? '',
    };
  };

  const writeSecret = async (field: SecretField, value: string): Promise<void> => {
    if (value) {
      await secureStore.setItemAsync(SECRET_KEYS[field], value);
    } else {
      await secureStore.deleteItemAsync(SECRET_KEYS[field]);
    }
  };

  return {
    async load(): Promise<UserSettings> {
      const rawSettings = await asyncStorage.getItem(SETTINGS_KEY);
      const stored = rawSettings ? (JSON.parse(rawSettings) as Partial<UserSettings>) : {};

      const legacySecrets: Pick<UserSettings, SecretField> = {
        geminiApiKey: stored.geminiApiKey ?? '',
        nvidiaApiKey: stored.nvidiaApiKey ?? '',
        opencodeApiKey: stored.opencodeApiKey ?? '',
      };
      const legacySecretFields = (Object.keys(legacySecrets) as SecretField[]).filter(
        (field) => legacySecrets[field]
      );
      const preferences = toPreferences({ ...DEFAULT_SETTINGS, ...stored });

      const secureStoreAvailable = await canUseSecureStore();
      if (secureStoreAvailable) {
        await Promise.all(
          legacySecretFields.map((field) => writeSecret(field, legacySecrets[field]))
        );
      }

      // Keep the only recoverable copy on mobile until every secure write succeeds.
      const canRemoveLegacySecrets =
        platform.OS === 'web' || secureStoreAvailable || legacySecretFields.length === 0;
      if (canRemoveLegacySecrets) {
        await asyncStorage.setItem(SETTINGS_KEY, JSON.stringify(preferences));
      }

      const secrets = platform.OS === 'web' ? legacySecrets : await readSecrets();
      return { ...DEFAULT_SETTINGS, ...preferences, ...secrets };
    },

    async save(settings: UserSettings): Promise<void> {
      const secureStoreAvailable = await canUseSecureStore();
      if (platform.OS !== 'web' && !secureStoreAvailable) {
        throw new Error('Secure storage is unavailable. Settings were not saved.');
      }

      if (secureStoreAvailable) {
        await Promise.all(
          (Object.keys(SECRET_KEYS) as SecretField[]).map((field) =>
            writeSecret(field, settings[field])
          )
        );
      }

      await asyncStorage.setItem(SETTINGS_KEY, JSON.stringify(toPreferences(settings)));
    },
  };
};

export const SettingsStorage = createSettingsStorage({
  asyncStorage: {
    getItem: (key) => AsyncStorage.getItem(key),
    setItem: (key, value) => AsyncStorage.setItem(key, value),
  },
  secureStore: {
    isAvailableAsync: () => SecureStore.isAvailableAsync(),
    getItemAsync: (key) => SecureStore.getItemAsync(key),
    setItemAsync: (key, value) => SecureStore.setItemAsync(key, value),
    deleteItemAsync: (key) => SecureStore.deleteItemAsync(key),
  },
  platform: Platform,
});
