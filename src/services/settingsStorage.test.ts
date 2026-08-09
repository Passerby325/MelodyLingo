import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS, UserSettings } from '../types';
import { createSettingsStorage } from './settingsStorage';

vi.mock('@react-native-async-storage/async-storage', () => ({ default: {} }));
vi.mock('expo-secure-store', () => ({}));
vi.mock('react-native', () => ({ Platform: { OS: 'ios' } }));

const SETTINGS_KEY = '@melody_settings';

const createStorageHarness = (
  settings: Partial<UserSettings>,
  options: {
    secureAvailable?: boolean;
    failSecureWrite?: boolean;
    platformOS?: string;
  } = {}
) => {
  const asyncValues: Record<string, string> = {
    [SETTINGS_KEY]: JSON.stringify({ ...DEFAULT_SETTINGS, ...settings }),
  };
  const secureValues: Record<string, string> = {};
  let secureAvailable = options.secureAvailable ?? true;
  let failSecureWrite = options.failSecureWrite ?? false;

  const storage = createSettingsStorage({
    asyncStorage: {
      getItem: async (key: string) => asyncValues[key] ?? null,
      setItem: async (key: string, value: string) => {
        asyncValues[key] = value;
      },
    },
    secureStore: {
      isAvailableAsync: async () => secureAvailable,
      getItemAsync: async (key: string) => secureValues[key] ?? null,
      setItemAsync: async (key: string, value: string) => {
        if (failSecureWrite) throw new Error('secure write failed');
        secureValues[key] = value;
      },
      deleteItemAsync: async (key: string) => {
        delete secureValues[key];
      },
    },
    platform: { OS: options.platformOS ?? 'ios' },
  });

  return {
    storage,
    clearSecureValues: () => {
      Object.keys(secureValues).forEach((key) => delete secureValues[key]);
    },
    setSecureAvailable: (available: boolean) => {
      secureAvailable = available;
    },
    setSecureWriteFailure: (fails: boolean) => {
      failSecureWrite = fails;
    },
  };
};

describe('settings storage', () => {
  it('returns legacy Web API keys once while removing their plaintext copy', async () => {
    const { storage } = createStorageHarness(
      {
        geminiApiKey: 'legacy-gemini-key',
        nvidiaApiKey: 'legacy-nvidia-key',
        opencodeApiKey: 'legacy-opencode-key',
      },
      { platformOS: 'web' }
    );

    await expect(storage.load()).resolves.toMatchObject({
      geminiApiKey: 'legacy-gemini-key',
      nvidiaApiKey: 'legacy-nvidia-key',
      opencodeApiKey: 'legacy-opencode-key',
    });

    await expect(storage.load()).resolves.toMatchObject({
      geminiApiKey: '',
      nvidiaApiKey: '',
      opencodeApiKey: '',
    });
  });

  it('keeps a legacy mobile API key recoverable when its secure migration fails', async () => {
    const { storage, setSecureWriteFailure } = createStorageHarness(
      { geminiApiKey: 'legacy-gemini-key' },
      { failSecureWrite: true }
    );

    await expect(storage.load()).rejects.toThrow('secure write failed');

    setSecureWriteFailure(false);

    await expect(storage.load()).resolves.toMatchObject({
      geminiApiKey: 'legacy-gemini-key',
    });
  });

  it('defers legacy cleanup until secure storage becomes available', async () => {
    const { storage, clearSecureValues, setSecureAvailable } = createStorageHarness(
      { geminiApiKey: 'legacy-gemini-key' },
      { secureAvailable: false }
    );

    await expect(storage.load()).resolves.toMatchObject({ geminiApiKey: '' });

    setSecureAvailable(true);

    await expect(storage.load()).resolves.toMatchObject({
      geminiApiKey: 'legacy-gemini-key',
    });

    clearSecureValues();

    await expect(storage.load()).resolves.toMatchObject({ geminiApiKey: '' });
  });

  it('does not commit preferences when saving a secret fails', async () => {
    const { storage, setSecureWriteFailure } = createStorageHarness(
      { apiProvider: 'gemini' },
      { failSecureWrite: true }
    );

    await expect(
      storage.save({
        ...DEFAULT_SETTINGS,
        apiProvider: 'nvidia',
        nvidiaApiKey: 'new-nvidia-key',
      })
    ).rejects.toThrow('secure write failed');

    setSecureWriteFailure(false);

    await expect(storage.load()).resolves.toMatchObject({ apiProvider: 'gemini' });
  });

  it('rejects a mobile save while secure storage is unavailable', async () => {
    const { storage, setSecureAvailable } = createStorageHarness(
      { apiProvider: 'gemini', geminiApiKey: 'legacy-gemini-key' },
      { secureAvailable: false }
    );

    await expect(
      storage.save({
        ...DEFAULT_SETTINGS,
        apiProvider: 'nvidia',
        nvidiaApiKey: 'new-nvidia-key',
      })
    ).rejects.toThrow('Secure storage is unavailable');

    setSecureAvailable(true);

    await expect(storage.load()).resolves.toMatchObject({
      apiProvider: 'gemini',
      geminiApiKey: 'legacy-gemini-key',
    });
  });
});
