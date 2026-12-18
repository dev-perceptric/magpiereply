import { describe, expect, test } from 'vitest';
import { ImportError, type ImportContext } from '../src/imports/types.js';
import { IMPORT_READERS } from '../src/imports/index.js';
import { shopify } from '../src/imports/shopify.js';
import type { ReaderClient } from '../src/reader.js';
import type { KnowledgeSource } from '../src/sources.js';

const SHOP = 'shop.myshopify.com';
const URL = `https://${SHOP}/admin/api/2026-10/graphql.json`;

const product = (id: number, extra: Record<string, unknown> = {}) => ({
  id: `gid://shopify/Product/${id}`,
  title: `Product ${id}`,
  handle: `product-${id}`,
  status: 'ACTIVE',
  productType: '',
  vendor: '',
  tags: [],
  onlineStoreUrl: null,
  updatedAt: '2026-12-01T10:00:00Z',
  descriptionHtml: '<p>text</p>',
  priceRangeV2: { minVariantPrice: { amount: '5.0', currencyCode: 'USD' }, maxVariantPrice: { amount: '5.0', currencyCode: 'USD' } },
  variants: { nodes: [] },
  ...extra,
});

const mug = product(8123, {
  title: 'Blue mug',
  handle: 'blue-mug',
  productType: 'Mugs',
  vendor: 'Acme',
  tags: ['kitchen', 'gift'],
  onlineStoreUrl: 'https://shop.example.com/products/blue-mug',
  descriptionHtml: '<p>A mug that is blue.</p>',
  priceRangeV2: { minVariantPrice: { amount: '12.0', currencyCode: 'USD' }, maxVariantPrice: { amount: '15.0', currencyCode: 'USD' } },
  variants: {
    nodes: [
      { title: '12 oz', price: '12.00', availableForSale: true },
      { title: '16 oz', price: '15.00', availableForSale: false },
    ],
  },
});

function answer(products: unknown[], hasNext = false, cursor: string | null = null) {
  return new Response(JSON.stringify({ data: { products: { nodes: products, pageInfo: { hasNextPage: hasNext, endCursor: cursor } } } }), { status: 200 });
}

function setup(respond: (body: { query: string; variables: Record<string, unknown> }, headers: Headers) => Response) {
  const calls: Array<{ query: string; variables: Record<string, unknown>; headers: Headers }> = [];
  const reader = {
    htmlToMarkdown: async (docs: Array<{ id: string; html: string }>) => new Map(docs.map(d => [d.id, d.html.replace(/<[^>]+>/g, '')])),
  } as unknown as ReaderClient;
  const fetcher = (async (input: string | URL | Request, init?: RequestInit) => {
    expect(String(input)).toBe(URL);
    const headers = new Headers(init?.headers);
    const body = JSON.parse(String(init?.body));
    calls.push({ ...body, headers });
    return respond(body, headers);
  }) as typeof fetch;
  const ctx: ImportContext = { source: { id: 1, teamId: 1, kind: 'shopify' } as unknown as KnowledgeSource, token: 'tok', site: SHOP, reader, fetch: fetcher };
  return { ctx, calls };
}

describe('shopify', () => {
  test('is registered', () => {
    expect(IMPORT_READERS.shopify).toBe(shopify);
  });

  test('one page per active product', async () => {
    const { ctx, calls } = setup(() => answer([mug]));
    const pages = await shopify(ctx);
    expect(pages[0]).toEqual({
      id: '8123',
      url: 'https://shop.example.com/products/blue-mug',
      title: 'Blue mug',
      updatedAt: '2026-12-01T10:00:00Z',
      body: '# Blue mug\n\nType: Mugs · Vendor: Acme · Tags: kitchen, gift\nPrice: $12.00 to $15.00\n\n## Variants\n- 12 oz: $12.00, in stock\n- 16 oz: $15.00, out of stock\n\nA mug that is blue.',
    });
    expect(calls[0]!.headers.get('x-shopify-access-token')).toBe('tok');
    expect(calls[0]!.query).toContain('status:active');
    expect(calls[0]!.query).toContain('UPDATED_AT');
  });

  test('falls back to the handle url, and a single price', async () => {
    const { ctx } = setup(() => answer([product(2)]));
    const [page] = await shopify(ctx);
    expect(page!.url).toBe(`https://${SHOP}/products/product-2`);
    expect(page!.body).toBe('# Product 2\n\nPrice: $5.00\n\ntext');
  });

  test('draft and archived products are skipped', async () => {
    const { ctx } = setup(() => answer([product(1), product(2, { status: 'DRAFT' }), product(3, { status: 'ARCHIVED' })]));
    expect((await shopify(ctx)).map(p => p.id)).toEqual(['1']);
  });

  test('follows the cursor and stops after 1,000 products', async () => {
    const { ctx, calls } = setup((_body, _h) => answer([product(calls_n())], true, 'c'));
    let n = 0;
    function calls_n() {
      n += 1;
      return n;
    }
    const pages = await shopify(ctx);
    expect(calls).toHaveLength(4);
    expect(calls[1]!.variables.after).toBe('c');
    expect(pages).toHaveLength(4);
  });

  test('THROTTLED, 429 and 5xx are plain retryable errors', async () => {
    for (const response of [
      new Response(JSON.stringify({ errors: [{ message: 'slow', extensions: { code: 'THROTTLED' } }] }), { status: 200 }),
      new Response('', { status: 429 }),
      new Response('', { status: 503 }),
    ]) {
      const { ctx } = setup(() => response.clone());
      const error = await shopify(ctx).catch(e => e);
      expect(error).toBeInstanceOf(Error);
      expect(error).not.toBeInstanceOf(ImportError);
    }
  });

  test('401 and 403 ask for a new sign-in', async () => {
    for (const status of [401, 403]) {
      const { ctx } = setup(() => new Response('', { status }));
      const error = await shopify(ctx).catch(e => e);
      expect(error).toBeInstanceOf(ImportError);
      expect(error.message).toBe('Sign in to Shopify again.');
    }
  });
});
