import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../types';
import { getAIProviderCapability, resolveAIProvider } from './aiProvider';

describe('AI provider configuration', () => {
  it('maps the selected provider to its key and model', () => {
    expect(
      resolveAIProvider({
        ...DEFAULT_SETTINGS,
        apiProvider: 'nvidia',
        nvidiaApiKey: 'nvidia-key',
        nvidiaModel: 'nvidia-model',
      })
    ).toMatchObject({
      id: 'nvidia',
      apiKey: 'nvidia-key',
      model: 'nvidia-model',
    });
  });

  it('reports browser support without attempting to construct a blocked SDK client', () => {
    expect(getAIProviderCapability('gemini', 'web')).toEqual({ supported: true });
    expect(getAIProviderCapability('nvidia', 'web')).toMatchObject({ supported: false });
    expect(getAIProviderCapability('opencode', 'web')).toMatchObject({ supported: false });
    expect(getAIProviderCapability('nvidia', 'ios')).toEqual({ supported: true });
  });
});
