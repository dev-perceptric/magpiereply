import { SHOPIFY_API_VERSION, SHOPIFY_SIGN_IN_AGAIN, shopifyAdminUrl } from '../shopify-auth.js';
import { ImportError, newestDocuments, SignInLostError, type ImportContext, type ImportResult } from './types.js';

// Shopify refuses a query whose estimated cost is over 1,000 points; see estimatedQueryCost.
export const PAGE_SIZE = 25;
export const VARIANTS_PER_PRODUCT = 25;
const MAX_PAGES = 40; // 1,000 products; only 500 are kept
export const MAX_QUERY_COST = 1000;
const MAX_PRODUCTS = 1000;

// 2 for the query, then per product: 1 for the node, 3 for the price range, 2 for the variants connection, and one point per variant.
export function estimatedQueryCost(): number {
  return 2 + PAGE_SIZE * (1 + 3 + 2 + VARIANTS_PER_PRODUCT);
}

type Sleep = (ms: number) => Promise<void>;
const realSleep: Sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const TIMEOUT_MS = 30_000;

const QUERY = `query Products($after: String) {
  products(first: ${PAGE_SIZE}, after: $after, query: "status:active", sortKey: UPDATED_AT, reverse: true) {
    pageInfo { hasNextPage endCursor }
    nodes {
      id title handle status productType vendor tags onlineStoreUrl updatedAt descriptionHtml
      priceRangeV2 { minVariantPrice { amount currencyCode } maxVariantPrice { amount currencyCode } }
      variants(first: ${VARIANTS_PER_PRODUCT}) { nodes { title price availableForSale } }
    }
  }
}`;

interface Money {
  amount: string;
  currencyCode: string;
}

interface Product {
  id: string;
  title?: string;
  handle?: string;
  status?: string;
  productType?: string;
  vendor?: string;
  tags?: string[];
  onlineStoreUrl?: string | null;
  updatedAt?: string;
  descriptionHtml?: string;
  priceRangeV2?: { minVariantPrice?: Money; maxVariantPrice?: Money };
  variants?: { nodes?: Array<{ title?: string; price?: string; availableForSale?: boolean }> };
}

interface Answer {
  data?: { products?: { nodes?: Product[]; pageInfo?: { hasNextPage?: boolean; endCursor?: string | null } } };
  errors?: Array<{ message?: string; extensions?: { code?: string } }>;
  extensions?: { cost?: { requestedQueryCost?: number; throttleStatus?: { currentlyAvailable?: number; restoreRate?: number } } };
}

interface Bucket {
  cost: number;
  available: number;
  restoreRate: number;
}

function money(amount: string, currency: string): string {
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(Number(amount));
  } catch {
    return `${amount} ${currency}`;
  }
}

function productBody(product: Product, description: string): string {
  const facts = [
    product.productType && `Type: ${product.productType}`,
    product.vendor && `Vendor: ${product.vendor}`,
    product.tags?.length && `Tags: ${product.tags.join(', ')}`,
  ].filter(Boolean);
  const { minVariantPrice: low, maxVariantPrice: high } = product.priceRangeV2 ?? {};
  let price = '';
  if (low) {
    const lowText = money(low.amount, low.currencyCode);
    const highText = high ? money(high.amount, high.currencyCode) : lowText;
    price = lowText === highText ? `Price: ${lowText}` : `Price: ${lowText} to ${highText}`;
  }
  const currency = low?.currencyCode;
  const variants = (product.variants?.nodes ?? []).map(variant => {
    const cost = variant.price && currency ? `${money(variant.price, currency)}, ` : '';
    return `- ${variant.title ?? ''}: ${cost}${variant.availableForSale ? 'in stock' : 'out of stock'}`;
  });

  const blocks = [`# ${product.title ?? ''}`, [facts.join(' · '), price].filter(Boolean).join('\n')];
  if (variants.length > 0) blocks.push(`## Variants\n${variants.join('\n')}`);
  blocks.push(description);
  return blocks.filter(Boolean).join('\n\n');
}

type Products = NonNullable<NonNullable<Answer['data']>['products']>;

async function fetchPage(context: ImportContext, site: string, after: string | null): Promise<{ products: Products; bucket: Bucket | null }> {
  const response = await context.fetch(shopifyAdminUrl(site), {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-shopify-access-token': context.token ?? '' },
    body: JSON.stringify({ query: QUERY, variables: { after } }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (response.status === 401 || response.status === 403) throw new SignInLostError(SHOPIFY_SIGN_IN_AGAIN);
  // 429 and 5xx are plain errors so the queue retries.
  if (!response.ok) throw new Error(`Shopify answered ${response.status}.`);
  const answer = (await response.json()) as Answer;
  const codes = (answer.errors ?? []).map(error => error.extensions?.code);
  if (codes.includes('THROTTLED')) throw new Error('Shopify is rate limiting this store.');
  if (codes.includes('ACCESS_DENIED')) throw new SignInLostError(SHOPIFY_SIGN_IN_AGAIN);
  // Anything else (MAX_COST_EXCEEDED included) won't change on a retry.
  if (answer.errors?.length) throw new ImportError(`Shopify (API ${SHOPIFY_API_VERSION}) refused the products query: ${answer.errors[0]?.message ?? 'unknown error'}`);
  if (!answer.data?.products) throw new Error('Shopify answered without products.');

  const cost = answer.extensions?.cost;
  const status = cost?.throttleStatus;
  const bucket =
    cost?.requestedQueryCost !== undefined && status?.currentlyAvailable !== undefined && status.restoreRate
      ? { cost: cost.requestedQueryCost, available: status.currentlyAvailable, restoreRate: status.restoreRate }
      : null;
  return { products: answer.data.products, bucket };
}

export function createShopify(sleep: Sleep = realSleep) {
  return async function shopify(context: ImportContext): Promise<ImportResult> {
    const site = context.site;
    if (!site || !context.token) throw new SignInLostError(SHOPIFY_SIGN_IN_AGAIN);

    const products: Product[] = [];
    let after: string | null = null;
    let wait = 0;
    for (let page = 0; page < MAX_PAGES && products.length < MAX_PRODUCTS; page += 1) {
      if (wait > 0) await sleep(wait);
      const { products: result, bucket } = await fetchPage(context, site, after);
      products.push(...(result.nodes ?? []).filter(product => (product.status ?? 'ACTIVE') === 'ACTIVE'));
      if (!result.pageInfo?.hasNextPage || !result.pageInfo.endCursor) break;
      after = result.pageInfo.endCursor;
      // Wait until the bucket holds enough points for another page of the same cost.
      wait = bucket && bucket.available < bucket.cost ? Math.ceil(((bucket.cost - bucket.available) / bucket.restoreRate) * 1000) : 0;
    }

    // Only the products that will be kept are converted.
    const newest = newestDocuments(products, product => product.updatedAt);
    const markdown = await context.reader.htmlToMarkdown(newest.map(product => ({ id: product.id, html: product.descriptionHtml ?? '' })));
    const pages = newest.map(product => ({
      id: product.id.split('/').pop() ?? product.id,
      url: product.onlineStoreUrl ?? (product.handle ? `https://${site}/products/${product.handle}` : null),
      title: product.title ?? '',
      body: productBody(product, markdown.get(product.id) ?? ''),
      updatedAt: product.updatedAt ?? new Date(0).toISOString(),
    }));
    return { pages, found: products.length };
  };
}

export const shopify = createShopify();
