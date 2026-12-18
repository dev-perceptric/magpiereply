import { afterEach, describe, expect, test, vi } from 'vitest';
import { createReaderClient, MAX_HTML_CHARS } from '../src/reader.js';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('htmlToMarkdown', () => {
  test('leaves out a document over the reader limit so the rest of its batch still converts', async () => {
    const sent: Array<Array<{ id: string; html: string }>> = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_input, init) => {
      const { documents } = JSON.parse(String(init?.body)) as { documents: Array<{ id: string; html: string }> };
      sent.push(documents);
      return new Response(JSON.stringify({ documents: documents.map(document => ({ id: document.id, markdown: `MD ${document.id}` })) }));
    });
    const reader = createReaderClient('http://reader.test', 'key');

    const markdown = await reader.htmlToMarkdown([
      { id: 'small', html: '<p>Hi</p>' },
      { id: 'huge', html: 'x'.repeat(MAX_HTML_CHARS + 1) },
      { id: 'edge', html: 'x'.repeat(MAX_HTML_CHARS) },
    ]);

    expect(sent.map(batch => batch.map(document => document.id))).toEqual([['small', 'edge']]);
    expect([...markdown.entries()]).toEqual([
      ['small', 'MD small'],
      ['edge', 'MD edge'],
    ]);
  });

  test('sends 100 documents per call', async () => {
    const sizes: number[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_input, init) => {
      const { documents } = JSON.parse(String(init?.body)) as { documents: Array<{ id: string }> };
      sizes.push(documents.length);
      return new Response(JSON.stringify({ documents: [] }));
    });
    const reader = createReaderClient('http://reader.test', 'key');

    await reader.htmlToMarkdown(Array.from({ length: 250 }, (_, n) => ({ id: String(n), html: '<p>x</p>' })));

    expect(sizes).toEqual([100, 100, 50]);
  });
});
