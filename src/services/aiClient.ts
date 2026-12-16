import { getAIProviderCapability, resolveAIProvider } from '../domain/aiProvider';
import { DEFAULT_SETTINGS, UserSettings } from '../types';

export interface AIResponse {
  text: string;
  error?: string;
}
export interface AIOptions {
  temperature?: number;
  maxTokens?: number;
  systemPrompt?: string;
}
const missing = '请先在设置中填写 API 密钥和模型。';
const failed = '无法连接 AI，请检查网络后重试。';

function failure(status: number) {
  if ([401, 403].includes(status)) return '密钥无效或无权访问该模型，请检查设置。';
  if (status === 404) return '此模型不可用，请检查模型名称。';
  if (status === 429) return '请求过于频繁或额度不足，请稍后再试。';
  if (status === 400) return '服务未接受请求，请检查密钥、模型或输入内容。';
  return 'AI 请求失败（' + status + '），请稍后再试。';
}

export const callAI = async (
  prompt: string,
  settings = DEFAULT_SETTINGS,
  options: AIOptions = {},
): Promise<AIResponse> => {
  const { temperature = 0.3, maxTokens = 4096, systemPrompt } = options;
  const provider = resolveAIProvider(settings);
  const web = typeof document !== 'undefined';
  if (!getAIProviderCapability(provider.id, web ? 'web' : 'native').supported) {
    return { text: '', error: '网页版仅支持 Gemini。' };
  }
  const model = provider.model.trim();
  const key = provider.apiKey.trim();
  if (!key || !model) return { text: '', error: missing };
  const gemini = provider.id === 'gemini';
  const url = gemini
    ? 'https://generativelanguage.googleapis.com/v1beta/models/' +
      encodeURIComponent(model.replace(/^models\//, '')) +
      ':generateContent'
    : provider.id === 'nvidia'
      ? 'https://integrate.api.nvidia.com/v1/chat/completions'
      : 'https://opencode.ai/inference/openai/v1/chat/completions';
  const body = gemini
    ? {
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        ...(systemPrompt && { systemInstruction: { parts: [{ text: systemPrompt }] } }),
        // New Gemini models no longer accept sampling parameters.
        generationConfig: {
          ...(/^(models\/)?gemini-2\./.test(model) ? { temperature } : {}),
          maxOutputTokens: maxTokens,
        },
      }
    : {
        model,
        temperature,
        max_tokens: maxTokens,
        messages: [
          ...(systemPrompt ? [{ role: 'system', content: systemPrompt }] : []),
          { role: 'user', content: prompt },
        ],
      };
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 75000);
  try {
    const result = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(gemini ? { 'x-goog-api-key': key } : { Authorization: 'Bearer ' + key }),
      },
      signal: controller.signal,
      body: JSON.stringify(body),
    });
    if (!result.ok) return { text: '', error: failure(result.status) };
    const data = await result.json();
    const text = gemini
      ? data.candidates?.[0]?.content?.parts
          ?.filter((part: { thought?: boolean }) => !part.thought)
          .map((part: { text?: string }) => part.text)
          .join('')
      : data.choices?.[0]?.message?.content;
    if (typeof text !== 'string' || !text.trim())
      return { text: '', error: 'AI 没有返回内容，请重试或更换模型。' };
    return { text: text.trim() };
  } catch {
    // Provider error bodies and URLs must never reach logs or UI.
    return { text: '', error: controller.signal.aborted ? '请求超时，请重试。' : failed };
  } finally {
    clearTimeout(timeout);
  }
};

export const testAIConnection = (settings: UserSettings) =>
  callAI('Reply with only OK.', settings, { temperature: 0, maxTokens: 512 });
