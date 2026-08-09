import OpenAI from 'openai';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { getAIProviderCapability, resolveAIProvider } from '../domain/aiProvider';
import { DEFAULT_SETTINGS, UserSettings } from '../types';

const createNvidiaClient = (apiKey: string) => {
  return new OpenAI({
    baseURL: 'https://integrate.api.nvidia.com/v1',
    apiKey: apiKey,
  });
};

const createOpenCodeClient = (apiKey: string) => {
  return new OpenAI({
    baseURL: 'https://opencode.ai/zen/v1',
    apiKey: apiKey,
  });
};

const createGeminiClient = (apiKey: string) => {
  return new GoogleGenerativeAI(apiKey);
};

export interface AIResponse {
  text: string;
  error?: string;
}

export interface AIOptions {
  temperature?: number;
  maxTokens?: number;
  systemPrompt?: string;
}

export const callAI = async (
  prompt: string,
  settings?: UserSettings,
  options: AIOptions = {}
): Promise<AIResponse> => {
  const { temperature = 0.3, maxTokens = 4096, systemPrompt } = options;
  const provider = resolveAIProvider(settings ?? DEFAULT_SETTINGS);
  const isWebRuntime = typeof window !== 'undefined' && typeof document !== 'undefined';
  const capability = getAIProviderCapability(provider.id, isWebRuntime ? 'web' : 'native');

  if (!capability.supported) {
    return { text: '', error: capability.reason };
  }

  if (!provider.apiKey) {
    return { text: '', error: `${provider.label} API key is missing` };
  }

  try {
    if (provider.id === 'gemini') {
      const genAI = createGeminiClient(provider.apiKey);
      const model = genAI.getGenerativeModel({ model: provider.model });

      const result = await model.generateContent(prompt);
      const response = result.response.text();

      return { text: response };
    } else if (provider.id === 'nvidia') {
      const client = createNvidiaClient(provider.apiKey);

      const messages = systemPrompt
        ? [
            { role: 'system' as const, content: systemPrompt },
            { role: 'user' as const, content: prompt },
          ]
        : [{ role: 'user' as const, content: prompt }];

      const completion = await client.chat.completions.create({
        model: provider.model,
        messages,
        temperature,
        max_tokens: maxTokens,
      });

      const response = completion.choices[0]?.message?.content || '';
      return { text: response };
    } else if (provider.id === 'opencode') {
      const client = createOpenCodeClient(provider.apiKey);

      const messages = systemPrompt
        ? [
            { role: 'system' as const, content: systemPrompt },
            { role: 'user' as const, content: prompt },
          ]
        : [{ role: 'user' as const, content: prompt }];

      const completion = await client.chat.completions.create({
        model: provider.model,
        messages,
        temperature,
        max_tokens: maxTokens,
      });

      const response = completion.choices[0]?.message?.content || '';
      return { text: response };
    }

    return { text: '', error: 'Unknown API provider' };
  } catch (error: unknown) {
    console.error('AI API error:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return { text: '', error: `API请求失败: ${errorMessage}` };
  }
};

export const testAIConnection = async (settings: UserSettings): Promise<AIResponse> =>
  callAI('Reply with only OK.', settings, { temperature: 0, maxTokens: 8 });
