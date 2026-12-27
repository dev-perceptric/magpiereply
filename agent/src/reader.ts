// The client for the reader (brain/magpie_reader in this repo): turns a website or a file into plain pages.

export interface ReaderPage {
  url: string | null;
  title: string;
  markdown: string;
}

export interface ReaderClient {
  readWebsite(url: string, maxPages: number): Promise<ReaderPage[]>;
  readFile(file: { name: string; type: string; data: Buffer }): Promise<ReaderPage[]>;
  // Converts imported HTML (help articles, product descriptions) to Markdown, 100 documents per call. A document
  // over MAX_HTML_CHARS is skipped and has no entry in the answer.
  htmlToMarkdown(documents: Array<{ id: string; html: string }>): Promise<Map<string, string>>;
}

// A reader error that says what went wrong in words a teammate can act on ("That address isn't reachable").
export class ReaderError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

// A big website stops after 10 minutes with the pages it has. A long PDF takes a few minutes.
const READER_TIMEOUT_MS = 15 * 60_000;

async function pagesFrom(response: Response): Promise<ReaderPage[]> {
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { detail?: unknown } | null;
    const detail = typeof body?.detail === 'string' ? body.detail : `The reader answered ${response.status}.`;
    throw new ReaderError(detail, response.status);
  }
  return ((await response.json()) as { pages: ReaderPage[] }).pages;
}

const HTML_BATCH = 100;
// The reader refuses a whole batch when one document's HTML is longer than this (MAX_HTML_CHARS in
// brain/magpie_reader/main.py), so longer ones are left out and come back without Markdown.
export const MAX_HTML_CHARS = 2 * 1024 * 1024;

export function createReaderClient(baseUrl: string, apiKey: string): ReaderClient {
  return {
    async readWebsite(url, maxPages) {
      const response = await fetch(new URL('/read/website', baseUrl), {
        method: 'POST',
        headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
        body: JSON.stringify({ url, max_pages: maxPages }),
        signal: AbortSignal.timeout(READER_TIMEOUT_MS),
      });
      return pagesFrom(response);
    },
    async readFile(file) {
      const form = new FormData();
      form.append('file', new Blob([new Uint8Array(file.data)], { type: file.type }), file.name);
      const response = await fetch(new URL('/read/file', baseUrl), {
        method: 'POST',
        headers: { authorization: `Bearer ${apiKey}` },
        body: form,
        signal: AbortSignal.timeout(READER_TIMEOUT_MS),
      });
      return pagesFrom(response);
    },
    async htmlToMarkdown(documents) {
      const markdown = new Map<string, string>();
      const convertible = documents.filter(document => document.html.length <= MAX_HTML_CHARS);
      for (let start = 0; start < convertible.length; start += HTML_BATCH) {
        const response = await fetch(new URL('/html', baseUrl), {
          method: 'POST',
          headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
          body: JSON.stringify({ documents: convertible.slice(start, start + HTML_BATCH) }),
          signal: AbortSignal.timeout(READER_TIMEOUT_MS),
        });
        if (!response.ok) throw new ReaderError(`The reader answered ${response.status}.`, response.status);
        const answer = (await response.json()) as { documents: Array<{ id: string; markdown: string }> };
        for (const document of answer.documents) markdown.set(document.id, document.markdown);
      }
      return markdown;
    },
  };
}
