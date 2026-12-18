// Just enough of MCP's Streamable HTTP transport to check a team's app connection (list the tools) and to read an
// import (call a tool). The brain does the tool calls in conversations (brain/magpie_brain/apps.py).

const PROTOCOL_VERSION = '2025-06-18';
const TIMEOUT_MS = 20_000;

export interface McpTool {
  name: string;
  description?: string;
  annotations?: { readOnlyHint?: boolean };
}

export class McpError extends Error {}

async function rpc(url: string, token: string, body: unknown, sessionId: string | null, fetchFn: typeof fetch) {
  const response = await fetchFn(url, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      'mcp-protocol-version': PROTOCOL_VERSION,
      ...(sessionId ? { 'mcp-session-id': sessionId } : {}),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (response.status === 401 || response.status === 403) throw new McpError('The app refused the sign-in.');
  if (!response.ok && response.status !== 202) throw new McpError(`The app answered ${response.status}.`);
  const text = await response.text();
  // A JSON answer, or server-sent events whose data lines carry the answer.
  const payload = (response.headers.get('content-type') ?? '').includes('text/event-stream')
    ? text
        .split('\n')
        .filter(line => line.startsWith('data:'))
        .map(line => line.slice(5).trim())
        .filter(Boolean)
        .pop()
    : text;
  return { sessionId: response.headers.get('mcp-session-id') ?? sessionId, message: payload ? (JSON.parse(payload) as { result?: any; error?: { message?: string } }) : null };
}

// Starts a session: initialize, then the initialized notice. Returns the session id, if the server gave one.
async function initialize(url: string, token: string, fetchFn: typeof fetch): Promise<string | null> {
  const init = await rpc(
    url,
    token,
    { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: PROTOCOL_VERSION, capabilities: {}, clientInfo: { name: 'MagpieReply', version: '1' } } },
    null,
    fetchFn,
  );
  if (init.message?.error) throw new McpError(init.message.error.message ?? 'The app refused to start.');
  await rpc(url, token, { jsonrpc: '2.0', method: 'notifications/initialized' }, init.sessionId, fetchFn);
  return init.sessionId;
}

export async function listTools(url: string, token: string, fetchFn: typeof fetch = fetch): Promise<McpTool[]> {
  const sessionId = await initialize(url, token, fetchFn);
  const listed = await rpc(url, token, { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }, sessionId, fetchFn);
  if (listed.message?.error) throw new McpError(listed.message.error.message ?? "The app wouldn't list its tools.");
  return (listed.message?.result?.tools ?? []) as McpTool[];
}

export interface McpSession {
  // Calls one tool and returns its structured content, or its content blocks when it gives none.
  call(name: string, args: Record<string, unknown>): Promise<unknown>;
}

// Starts one session and reuses it for every call, so a long import doesn't start a new session per page.
export async function openSession(url: string, token: string, fetchFn: typeof fetch = fetch): Promise<McpSession> {
  const sessionId = await initialize(url, token, fetchFn);
  let nextId = 2;
  return {
    async call(name, args) {
      const id = nextId;
      nextId += 1;
      const called = await rpc(url, token, { jsonrpc: '2.0', id, method: 'tools/call', params: { name, arguments: args } }, sessionId, fetchFn);
      if (called.message?.error) throw new McpError(called.message.error.message ?? `The app refused ${name}.`);
      const result = called.message?.result;
      if (result?.isError) throw new McpError(`${name} failed: ${JSON.stringify(result.content)}`);
      return result?.structuredContent ?? result?.content;
    },
  };
}

// One tool call in a session of its own.
export async function callTool(url: string, token: string, name: string, args: Record<string, unknown>, fetchFn: typeof fetch = fetch): Promise<unknown> {
  const session = await openSession(url, token, fetchFn);
  return session.call(name, args);
}
