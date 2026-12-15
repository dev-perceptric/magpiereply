import { afterEach, describe, expect, it, vi } from 'vitest';
import { createBrainClient, DETECT_TIMEOUT_MS } from '../src/brain.js';

afterEach(() => vi.restoreAllMocks());

describe('detect', () => {
  it('gives up after 15 seconds, not the full minute a reply may take', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout');
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ values: {}, cost_usd: '0' })));
    await createBrainClient('http://brain', 'key').detect({ history: [{ role: 'customer', content: 'Hi' }], attributes: [], spam_guidance: [] });
    expect(DETECT_TIMEOUT_MS).toBe(15_000);
    expect(timeout).toHaveBeenCalledWith(15_000);
    vi.unstubAllGlobals();
  });
});
