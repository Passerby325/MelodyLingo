import { ApiProvider, UserSettings } from '../types';

interface ProviderDefinition {
  label: string;
  apiKeyField: 'geminiApiKey' | 'nvidiaApiKey' | 'opencodeApiKey';
  modelField: 'geminiModel' | 'nvidiaModel' | 'opencodeModel';
  supportsWeb: boolean;
}

const PROVIDERS: Record<ApiProvider, ProviderDefinition> = {
  gemini: {
    label: 'Google Gemini',
    apiKeyField: 'geminiApiKey',
    modelField: 'geminiModel',
    supportsWeb: true,
  },
  nvidia: {
    label: 'NVIDIA',
    apiKeyField: 'nvidiaApiKey',
    modelField: 'nvidiaModel',
    supportsWeb: false,
  },
  opencode: {
    label: 'OpenCode',
    apiKeyField: 'opencodeApiKey',
    modelField: 'opencodeModel',
    supportsWeb: false,
  },
};

export interface ResolvedAIProvider {
  id: ApiProvider;
  label: string;
  apiKey: string;
  model: string;
}

export type AIProviderCapability =
  | { supported: true }
  | { supported: false; reason: string };

export const resolveAIProvider = (settings: UserSettings): ResolvedAIProvider => {
  const definition = PROVIDERS[settings.apiProvider];

  return {
    id: settings.apiProvider,
    label: definition.label,
    apiKey: settings[definition.apiKeyField],
    model: settings[definition.modelField],
  };
};

export const getAIProviderCapability = (
  provider: ApiProvider,
  platform: string
): AIProviderCapability => {
  if (platform !== 'web' || PROVIDERS[provider].supportsWeb) {
    return { supported: true };
  }

  return {
    supported: false,
    reason: `${PROVIDERS[provider].label} is available in the native app only. Use Gemini for the web preview.`,
  };
};

export const getAIProviderLabel = (provider: ApiProvider): string =>
  PROVIDERS[provider].label;
