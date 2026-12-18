import { describe, expect, it } from 'vitest';
import { callTool, listTools, McpError } from '../src/mcp.js';

// An MCP server over Streamable HTTP: answers initialize with a session id, accepts the initialized notice, then
// answers each call with the given result (as server-sent events, like most hosted servers).
function fakeServer(answer: (method: string, params: any) => unknown) {
  const calls: Array<{ method: string; params: unknown; session: string | null; token: string | null }> = [];
  const fetchFn = (async (_input: string | URL | Request, init?: RequestInit) => {
    const message = JSON.parse(String(init?.body));
    const headers = new Headers(init?.headers);
    calls.push({ method: message.method, params: message.params, session: headers.get('mcp-session-id'), token: headers.get('authorization') });
    if (message.method === 'initialize') {
      return new Response(JSON.stringify({ jsonrpc: '2.0', id: message.id, result: { protocolVersion: '2025-06-18' } }), {
        headers: { 'content-type': 'application/json', 'mcp-session-id': 'session-1' },
      });
    }
    if (message.method === 'notifications/initialized') return new Response(null, { status: 202 });
    const body = `event: message\ndata: ${JSON.stringify({ jsonrpc: '2.0', id: message.id, ...(answer(message.method, message.params) as object) })}\n\n`;
    return new Response(body, { headers: { 'content-type': 'text/event-stream' } });
  }) as typeof fetch;
  return { fetchFn, calls };
}

describe('callTool', () => {
  it('starts a session, calls the tool and returns its structured content', async () => {
    const { fetchFn, calls } = fakeServer(() => ({ result: { content: [{ type: 'text', text: '{}' }], structuredContent: { articles: [{ id: 1 }] } } }));

    const result = await callTool('https://mcp.example.com/mcp', 'team-key', 'list_articles', { page: 2 }, fetchFn);

    expect(result).toEqual({ articles: [{ id: 1 }] });
    expect(calls.map(call => call.method)).toEqual(['initialize', 'notifications/initialized', 'tools/call']);
    expect(calls[2]).toEqual({ method: 'tools/call', params: { name: 'list_articles', arguments: { page: 2 } }, session: 'session-1', token: 'Bearer team-key' });
  });

  it('returns the content when the tool gives no structured content', async () => {
    const { fetchFn } = fakeServer(() => ({ result: { content: [{ type: 'text', text: '# Returns' }] } }));

    expect(await callTool('https://mcp.example.com/mcp', 'team-key', 'notion-fetch', { id: 'page-1' }, fetchFn)).toEqual([{ type: 'text', text: '# Returns' }]);
  });

  it('throws on a tool error and on an error answer', async () => {
    const toolError = fakeServer(() => ({ result: { isError: true, content: [{ type: 'text', text: 'rate_limited' }] } }));
    await expect(callTool('https://mcp.example.com/mcp', 'team-key', 'notion-search', {}, toolError.fetchFn)).rejects.toThrow(McpError);

    const rpcError = fakeServer(() => ({ error: { code: -32602, message: 'Unknown tool: nope' } }));
    await expect(callTool('https://mcp.example.com/mcp', 'team-key', 'nope', {}, rpcError.fetchFn)).rejects.toThrow('Unknown tool: nope');
  });
});

describe('listTools', () => {
  it('lists the tools after the same handshake', async () => {
    const { fetchFn, calls } = fakeServer(() => ({ result: { tools: [{ name: 'list_articles' }] } }));

    expect(await listTools('https://mcp.example.com/mcp', 'team-key', fetchFn)).toEqual([{ name: 'list_articles' }]);
    expect(calls.map(call => call.method)).toEqual(['initialize', 'notifications/initialized', 'tools/list']);
  });
});
