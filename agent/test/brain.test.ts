import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ASK_TIMEOUT_MS, BUILD_TIMEOUT_MS, createBrainClient, DETECT_TIMEOUT_MS, DRAFT_TIMEOUT_MS } from '../src/brain.js';
import { startStubBrain } from './helpers.js';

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

describe('runTurn', () => {
  const request = { team_id: '1', customer: { id: 'c', name: 'Ann', email: null, verified: false }, history: [] };
  const base = { reply: 'Hi', sources: [], check: null, handoff_note: null, tools: [], proposals: [], handoff: null, seconds: 1, cost_usd: '0', tokens: {} };

  it('sends the budget', async () => {
    let body: unknown;
    vi.stubGlobal('fetch', async (_url: unknown, init: RequestInit) => {
      body = JSON.parse(String(init.body));
      return new Response(JSON.stringify(base));
    });
    await createBrainClient('http://brain', 'key').runTurn({ ...request, budget: { spent_usd: '0.42', cap_usd: '1.00' } });
    expect(body).toMatchObject({ budget: { spent_usd: '0.42', cap_usd: '1.00' } });
    vi.unstubAllGlobals();
  });

  it('fills defaults when an older brain leaves the new keys out', async () => {
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify(base)));
    const result = await createBrainClient('http://brain', 'key').runTurn(request);
    expect(result).toMatchObject({ matched: [], tool_results: [], usage: [], stopped: null, engine: 'magpie' });
    vi.unstubAllGlobals();
  });

  it('reads the engine that answered', async () => {
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ ...base, engine: 'parlant' })));
    const result = await createBrainClient('http://brain', 'key').runTurn(request);
    expect(result.engine).toBe('parlant');
    vi.unstubAllGlobals();
  });

  it('fills defaults when the brain sends null for the new keys', async () => {
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ ...base, matched: null, tool_results: null, usage: null, stopped: null })));
    const result = await createBrainClient('http://brain', 'key').runTurn(request);
    expect(result).toMatchObject({ matched: [], tool_results: [], usage: [], stopped: null });
    vi.unstubAllGlobals();
  });

  it('keeps the new keys when the brain sends them', async () => {
    const full = {
      ...base,
      matched: [{ id: 'p1', title: 'Refunds', kind: 'policy', method: 'quick', selected: true, rationale: 'Asked about a refund' }],
      tool_results: [{ name: 'lookup_order', arguments: { id: 1 }, result: { ok: true }, refused: false }],
      usage: [{ model: 'm', input_tokens: 10, cached_input_tokens: 2, output_tokens: 3, cost_usd: '0.001' }],
      stopped: 'budget',
    };
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify(full)));
    const result = await createBrainClient('http://brain', 'key').runTurn(request);
    expect(result).toMatchObject({ matched: full.matched, tool_results: full.tool_results, usage: full.usage, stopped: 'budget' });
    vi.unstubAllGlobals();
  });
});

describe('drafting calls', () => {
  const result = { changes: [], usage: [], cost_usd: '0.00100' };
  const train = {
    basics: { name: 'Pip', tone: 'formal' as const, length: 'standard' as const },
    agent: { persona: '', company_summary: '' },
    guidance: [],
    observations: [],
    saved_replies: [],
    glossary: [],
    escalation: [],
    procedures: [],
    tests: [],
  };

  it('sends ask, draft and build with their timeouts', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout');
    const stub = await startStubBrain({ '/magpie/ask': result, '/magpie/draft': result, '/magpie/build': result });
    const brain = createBrainClient(stub.url, 'key');
    await brain.ask({ team_id: '1', request: 'Hi', page: null, train, turn: null });
    await brain.draft({ team_id: '1', section: 'guidance', instructions: '', train, conversations: [] });
    await brain.build({ team_id: '1', train, conversations: [] });
    await stub.stop();
    expect(stub.requests.map(call => call.path)).toEqual(['/magpie/ask', '/magpie/draft', '/magpie/build']);
    expect(timeout.mock.calls.map(args => args[0])).toEqual([ASK_TIMEOUT_MS, DRAFT_TIMEOUT_MS, BUILD_TIMEOUT_MS]);
    expect([ASK_TIMEOUT_MS, DRAFT_TIMEOUT_MS, BUILD_TIMEOUT_MS]).toEqual([50_000, 75_000, 900_000]);
  });

  it('throws a brain error when the brain answers 502', async () => {
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ detail: 'drafting failed' }), { status: 502 }));
    const brain = createBrainClient('http://brain', 'key');
    await expect(brain.ask({ team_id: '1', request: 'Hi', page: null, train, turn: null })).rejects.toMatchObject({ status: 502 });
    vi.unstubAllGlobals();
  });

  it('fills defaults the brain leaves out', async () => {
    const stub = await startStubBrain({ '/magpie/build': { changes: [], cost_usd: '0.1' } });
    const built = await createBrainClient(stub.url, 'key').build({ team_id: '1', train, conversations: [] });
    await stub.stop();
    expect(built).toMatchObject({ usage: [], failed_sections: [] });
  });
});

describe('a slow build', () => {
  const DISPATCHER = Symbol.for('undici.globalDispatcher.1');
  const holder = globalThis as unknown as Record<symbol, { constructor: new (options: object) => unknown }>;
  const ANSWER_AFTER_MS = 2500;

  it('waits past the limit fetch puts on a quiet answer', async () => {
    const seen: Array<{ url?: string; auth?: string; body: string }> = [];
    const server = createServer((req, res) => {
      let body = '';
      req.on('data', chunk => (body += chunk));
      req.on('end', () => {
        seen.push({ url: req.url, auth: req.headers.authorization, body });
        setTimeout(() => res.end(JSON.stringify({ changes: [], cost_usd: '0.70' })), ANSWER_AFTER_MS);
      });
    });
    await new Promise<void>(done => server.listen(0, '127.0.0.1', done));
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    await fetch('data:,').then(answer => answer.text()); // the first fetch puts the dispatcher in place
    const usual = holder[DISPATCHER]!;
    // Node's own limit is 5 minutes, so this stands in for a build that takes longer.
    holder[DISPATCHER] = new usual.constructor({ headersTimeout: 200 }) as typeof usual;
    try {
      const request = { team_id: '1', train: {}, conversations: [] } as never;
      expect(await createBrainClient(url, 'key').build(request)).toMatchObject({ cost_usd: '0.70', failed_sections: [] });
      expect(seen).toEqual([{ url: '/magpie/build', auth: 'Bearer key', body: JSON.stringify(request) }]);
    } finally {
      holder[DISPATCHER] = usual;
      server.closeAllConnections();
      server.close();
    }
  });

  it('says so when the brain refuses the build', async () => {
    const stub = await startStubBrain({});
    await expect(createBrainClient(stub.url, 'key').build({} as never)).rejects.toMatchObject({ status: 404 });
    await stub.stop();
  });
});
