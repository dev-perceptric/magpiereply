import { SHOPIFY_API_VERSION, SHOPIFY_SIGN_IN_AGAIN, shopifyAdminUrl } from '../shopify-auth.js';
import { ImportError, type ImportContext, type ImportedPage } from './types.js';

const PAGE_SIZE = 250;
const MAX_PAGES = 4; // 1,000 products; only 500 are kept
const VARIANTS_PER_PRODUCT = 25;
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

async function fetchPage(context: ImportContext, site: string, after: string | null): Promise<NonNullable<NonNullable<Answer['data']>['products']>> {
  const response = await context.fetch(shopifyAdminUrl(site), {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-shopify-access-token': context.token ?? '' },
    body: JSON.stringify({ query: QUERY, variables: { after } }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (response.status === 401 || response.status === 403) throw new ImportError(SHOPIFY_SIGN_IN_AGAIN);
  // 429 and 5xx are plain errors so the queue retries.
  if (!response.ok) throw new Error(`Shopify answered ${response.status}.`);
  const answer = (await response.json()) as Answer;
  if (answer.errors?.some(error => error.extensions?.code === 'THROTTLED')) throw new Error('Shopify is rate limiting this store.');
  if (answer.errors?.length || !answer.data?.products) throw new Error(`Shopify (API ${SHOPIFY_API_VERSION}) refused the products query: ${answer.errors?.[0]?.message ?? 'no data'}`);
  return answer.data.products;
}

export async function shopify(context: ImportContext): Promise<ImportedPage[]> {
  const site = context.site;
  if (!site || !context.token) throw new ImportError(SHOPIFY_SIGN_IN_AGAIN);

  const products: Product[] = [];
  let after: string | null = null;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const result = await fetchPage(context, site, after);
    products.push(...(result.nodes ?? []).filter(product => (product.status ?? 'ACTIVE') === 'ACTIVE'));
    if (!result.pageInfo?.hasNextPage || !result.pageInfo.endCursor) break;
    after = result.pageInfo.endCursor;
  }

  const markdown = await context.reader.htmlToMarkdown(products.map(product => ({ id: product.id, html: product.descriptionHtml ?? '' })));
  return products.map(product => ({
    id: product.id.split('/').pop() ?? product.id,
    url: product.onlineStoreUrl ?? (product.handle ? `https://${site}/products/${product.handle}` : null),
    title: product.title ?? '',
    body: productBody(product, markdown.get(product.id) ?? ''),
    updatedAt: product.updatedAt ?? new Date(0).toISOString(),
  }));
}
