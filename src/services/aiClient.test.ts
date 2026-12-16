import { afterEach, describe, expect, it, vi } from 'vitest';
import { callAI } from './aiClient';
import { DEFAULT_SETTINGS } from '../types';

const demo = {
  ...DEFAULT_SETTINGS,
  geminiApiKey: 'fake-local-test',
  nvidiaApiKey: 'fake-local-test',
  opencodeApiKey: 'fake-local-test',
};
afterEach(() => vi.unstubAllGlobals());

describe('provider adapters with simulated network', () => {
  it('sends Gemini credentials in the header, with the chosen model, and omits reasoning parts', async () => {
    const request = vi
      .fn()
      .mockResolvedValue({
        ok: true,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [{ text: 'internal', thought: true }, { text: 'Hello ' }, { text: 'world.' }],
              },
            },
          ],
        }),
      });
    vi.stubGlobal('fetch', request);
    const result = await callAI(
      'local test',
      { ...demo, geminiModel: 'models/local-test' },
      { systemPrompt: 'concise', maxTokens: 72 },
    );
    expect(result.text).toBe('Hello world.');
    const [url, options] = request.mock.calls[0];
    expect(url).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/local-test:generateContent',
    );
    expect(options.headers['x-goog-api-key']).toBe('fake-local-test');
    expect(options.body).not.toContain('fake-local-test');
    expect(JSON.parse(options.body).generationConfig.maxOutputTokens).toBe(72);
  });
  it.each(['nvidia', 'opencode'] as const)('uses a native chat request for %s', async (apiProvider) => {
    const request = vi
      .fn()
      .mockResolvedValue({
        ok: true,
        json: async () => ({ choices: [{ message: { content: ' OK ' } }] }),
      });
    vi.stubGlobal('fetch', request);
    const result = await callAI('test', { ...demo, apiProvider });
    expect(result.text).toBe('OK');
    const [url, options] = request.mock.calls[0];
    expect(url).toBe(
      apiProvider === 'nvidia'
        ? 'https://integrate.api.nvidia.com/v1/chat/completions'
        : 'https://opencode.ai/inference/openai/v1/chat/completions',
    );
    expect(options.headers.Authorization).toBe('Bearer fake-local-test');
    expect(JSON.parse(options.body).model).toBe(
      demo[(apiProvider + 'Model') as 'nvidiaModel' | 'opencodeModel'],
    );
  });
  it('does not contact native-only providers on the web and does not send an empty key', async () => {
    const request = vi.fn();
    vi.stubGlobal('fetch', request);
    vi.stubGlobal('document', {});
    expect((await callAI('test', { ...demo, apiProvider: 'opencode' })).error).toContain('Gemini');
    expect((await callAI('test')).error).toContain('密钥');
    expect(request).not.toHaveBeenCalled();
  });
  it('never surfaces raw provider errors and reports empty content', async () => {
    const request = vi
      .fn()
      .mockRejectedValueOnce(new Error('fake-local-test'))
      .mockResolvedValueOnce({
        ok: false,
        status: 403,
        json: async () => ({ error: 'fake-local-test' }),
      })
      .mockResolvedValueOnce({ ok: true, json: async () => ({}) });
    vi.stubGlobal('fetch', request);
    for (const part of ['网络', '无权', '没有返回']) {
      const response = await callAI('test', demo);
      expect(response.error).toContain(part);
      expect(response.error).not.toContain('fake-local-test');
      expect(response.text).toBe('');
    }
  });
});
