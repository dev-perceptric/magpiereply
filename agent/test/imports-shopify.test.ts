import { describe, expect, test } from 'vitest';
import { ImportError, SignInLostError, type ImportContext } from '../src/imports/types.js';
import { IMPORT_READERS } from '../src/imports/index.js';
import {
  createShopify,
  estimatedQueryCost,
  MAX_QUERY_COST,
  shopify,
} from '../src/imports/shopify.js';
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
  priceRangeV2: {
    minVariantPrice: { amount: '5.0', currencyCode: 'USD' },
    maxVariantPrice: { amount: '5.0', currencyCode: 'USD' },
  },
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
  priceRangeV2: {
    minVariantPrice: { amount: '12.0', currencyCode: 'USD' },
    maxVariantPrice: { amount: '15.0', currencyCode: 'USD' },
  },
  variants: {
    nodes: [
      { title: '12 oz', price: '12.00', availableForSale: true },
      { title: '16 oz', price: '15.00', availableForSale: false },
    ],
  },
});

function answer(
  products: unknown[],
  hasNext = false,
  cursor: string | null = null,
  extensions?: unknown
) {
  return new Response(
    JSON.stringify({
      data: {
        products: {
          nodes: products,
          pageInfo: { hasNextPage: hasNext, endCursor: cursor },
        },
      },
      extensions,
    }),
    { status: 200 }
  );
}

function setup(
  respond: (
    body: { query: string; variables: Record<string, unknown> },
    headers: Headers
  ) => Response
) {
  const calls: Array<{
    query: string;
    variables: Record<string, unknown>;
    headers: Headers;
  }> = [];
  const reader = {
    htmlToMarkdown: async (docs: Array<{ id: string; html: string }>) =>
      new Map(docs.map(d => [d.id, d.html.replace(/<[^>]+>/g, '')])),
  } as unknown as ReaderClient;
  const fetcher = (async (
    input: string | URL | Request,
    init?: RequestInit
  ) => {
    expect(String(input)).toBe(URL);
    const headers = new Headers(init?.headers);
    const body = JSON.parse(String(init?.body));
    calls.push({ ...body, headers });
    return respond(body, headers);
  }) as typeof fetch;
  const ctx: ImportContext = {
    source: { id: 1, teamId: 1, kind: 'shopify' } as unknown as KnowledgeSource,
    token: 'tok',
    site: SHOP,
    reader,
    fetch: fetcher,
  };
  return { ctx, calls };
}

describe('shopify', () => {
  test('is registered', () => {
    expect(IMPORT_READERS.shopify).toBe(shopify);
  });

  test('one page per active product', async () => {
    const { ctx, calls } = setup(() => answer([mug]));
    const { pages } = await shopify(ctx);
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
    const [page] = (await shopify(ctx)).pages;
    expect(page!.url).toBe(`https://${SHOP}/products/product-2`);
    expect(page!.body).toBe('# Product 2\n\nPrice: $5.00\n\ntext');
  });

  test('draft and archived products are skipped', async () => {
    const { ctx } = setup(() =>
      answer([
        product(1),
        product(2, { status: 'DRAFT' }),
        product(3, { status: 'ARCHIVED' }),
      ])
    );
    expect((await shopify(ctx)).pages.map(p => p.id)).toEqual(['1']);
  });

  test('follows the cursor, stops after 1,000 products and converts only the newest 500', async () => {
    let n = 0;
    const { ctx, calls } = setup(() =>
      answer(
        Array.from({ length: 25 }, () => ({
          ...product((n += 1)),
          updatedAt: new Date(Date.UTC(2026, 0, 1) + n * 60_000).toISOString(),
        })),
        true,
        'c'
      )
    );
    const converted: string[] = [];
    ctx.reader = {
      htmlToMarkdown: async (docs: Array<{ id: string; html: string }>) => {
        converted.push(...docs.map(d => d.id));
        return new Map(docs.map(d => [d.id, d.html]));
      },
    } as unknown as ReaderClient;
    const { pages, found } = await shopify(ctx);
    expect(calls).toHaveLength(40);
    expect(calls[1]!.variables.after).toBe('c');
    expect(found).toBe(1000);
    expect(converted).toHaveLength(500);
    expect(pages).toHaveLength(500);
    expect(pages[0]!.id).toBe('1000');
    expect(pages.at(-1)!.id).toBe('501');
  });

  test('the query stays under the 1,000 point limit', () => {
    expect(estimatedQueryCost()).toBe(777);
    expect(estimatedQueryCost()).toBeLessThan(MAX_QUERY_COST);
  });

  const cost = (available: number) => ({
    cost: {
      requestedQueryCost: 700,
      throttleStatus: { currentlyAvailable: available, restoreRate: 100 },
    },
  });

  test('pages through without waiting when the bucket is full', async () => {
    let n = 0;
    const waits: number[] = [];
    const { ctx } = setup(() =>
      n++ < 2
        ? answer([product(n)], true, 'c', cost(1000))
        : answer([product(9)], false, null, cost(1000))
    );
    await createShopify(async ms => void waits.push(ms))(ctx);
    expect(waits).toEqual([]);
  });

  test('waits for the bucket to refill when it is low', async () => {
    let n = 0;
    const waits: number[] = [];
    const { ctx } = setup(() =>
      n++ < 1
        ? answer([product(1)], true, 'c', cost(200))
        : answer([product(2)], false, null, cost(1000))
    );
    await createShopify(async ms => void waits.push(ms))(ctx);
    expect(waits).toEqual([5000]);
  });

  test('other GraphQL errors are not retried', async () => {
    const withCode = (code: string, message: string) => () =>
      new Response(
        JSON.stringify({ errors: [{ message, extensions: { code } }] }),
        { status: 200 }
      );
    const denied = await shopify(
      setup(withCode('ACCESS_DENIED', 'no')).ctx
    ).catch(e => e);
    expect(denied).toBeInstanceOf(SignInLostError);
    expect(denied.message).toBe('Sign in to Shopify again.');
    for (const code of ['MAX_COST_EXCEEDED', 'INTERNAL_SERVER_ERROR']) {
      const error = await shopify(
        setup(withCode(code, 'Query cost is too high')).ctx
      ).catch(e => e);
      expect(error).toBeInstanceOf(ImportError);
      expect(error).not.toBeInstanceOf(SignInLostError);
      expect(error.message).toContain('Query cost is too high');
    }
  });

  test('THROTTLED, 429 and 5xx are plain retryable errors', async () => {
    for (const response of [
      new Response(
        JSON.stringify({
          errors: [{ message: 'slow', extensions: { code: 'THROTTLED' } }],
        }),
        { status: 200 }
      ),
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
      expect(error).toBeInstanceOf(SignInLostError);
      expect(error.message).toBe('Sign in to Shopify again.');
    }
  });
});
