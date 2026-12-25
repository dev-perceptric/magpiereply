import type { AppsDeps } from '../apps.js';
import { runTool } from '../composio.js';

// HubSpot for a verified customer, read through Composio. Every lookup starts from the contact whose email is exactly
// the customer's, so deals and tickets can only be that contact's.

export const HUBSPOT_LOOKUPS = ['contact', 'tickets', 'deals'] as const;
export type HubspotLookup = (typeof HUBSPOT_LOOKUPS)[number];

// Deals are the sales team's own notes on a customer, so a team turns them on itself.
const ON_BY_DEFAULT: HubspotLookup[] = ['contact', 'tickets'];

export const HUBSPOT_TOOLS: Record<HubspotLookup, { title: string; description: string }> = {
  contact: {
    title: 'HubSpot contact',
    description: "The signed-in customer's HubSpot contact: their name, company and account owner. Takes no input.",
  },
  tickets: {
    title: 'HubSpot tickets',
    description: "The signed-in customer's 10 most recent HubSpot tickets: subject, status and dates. Takes no input.",
  },
  deals: {
    title: 'HubSpot deals',
    description: "The signed-in customer's 10 most recent HubSpot deals: name, status, amount and close date. Takes no input.",
  },
};

export function isHubspotLookup(value: string): value is HubspotLookup {
  return (HUBSPOT_LOOKUPS as readonly string[]).includes(value);
}

export function enabledHubspotLookups(saved: string[] | null): HubspotLookup[] {
  return HUBSPOT_LOOKUPS.filter(key => (saved ?? ON_BY_DEFAULT).includes(key));
}

export function hubspotSwitches(saved: string[] | null): Array<{ key: HubspotLookup; enabled: boolean }> {
  const enabled = enabledHubspotLookups(saved);
  return HUBSPOT_LOOKUPS.map(key => ({ key, enabled: enabled.includes(key) }));
}

type Account = { teamId: number; accountId: string };
interface CrmObject {
  id: string;
  properties: Record<string, string | null | undefined>;
}

const MAX_ROWS = 10;
// The names of the stages every HubSpot support pipeline starts with. A team's own stages have only a number here.
const TICKET_STAGES: Record<string, string> = { '1': 'New', '2': 'Waiting on contact', '3': 'Waiting on us', '4': 'Closed' };
const DEFAULT_PIPELINE = '0';

// Composio returns HubSpot's answer either as it is or one level down.
function resultsOf(data: Record<string, unknown>): CrmObject[] {
  const nested = data.response_data as { results?: unknown } | undefined;
  const results = data.results ?? nested?.results;
  if (!Array.isArray(results)) throw new Error('HubSpot answered something unexpected.');
  return results.map(row => ({ id: String(row.id), properties: row.properties ?? {} }));
}

async function search(deps: AppsDeps, account: Account, tool: string, filter: { propertyName: string; value: string }, properties: string[]): Promise<CrmObject[]> {
  const data = await runTool(deps, account, tool, {
    filterGroups: [{ filters: [{ ...filter, operator: 'EQ' }] }],
    properties,
    limit: MAX_ROWS,
  });
  return resultsOf(data);
}

async function contactFor(deps: AppsDeps, account: Account, email: string): Promise<CrmObject | null> {
  const found = await search(deps, account, 'HUBSPOT_SEARCH_CONTACTS_BY_CRITERIA', { propertyName: 'email', value: email }, [
    'email',
    'firstname',
    'lastname',
    'company',
    'hubspot_owner_id',
  ]);
  // HubSpot does the search; only an exact match on the contact's own email is this customer.
  return found.find(contact => contact.properties.email?.toLowerCase() === email.toLowerCase()) ?? null;
}

async function ownerName(deps: AppsDeps, account: Account, ownerId: string | null | undefined): Promise<string | null> {
  if (!ownerId) return null;
  const data = await runTool(deps, account, 'HUBSPOT_RETRIEVE_OWNER_BY_ID_OR_USER_ID', { ownerId: Number(ownerId) });
  const owner = (data.response_data ?? data) as { firstName?: string; lastName?: string };
  return [owner.firstName, owner.lastName].filter(Boolean).join(' ') || null;
}

function newestFirst(rows: CrmObject[]): CrmObject[] {
  return [...rows].sort((a, b) => String(b.properties.createdate ?? '').localeCompare(String(a.properties.createdate ?? '')));
}

function ticketStatus(ticket: CrmObject): string {
  const { hs_pipeline: pipeline, hs_pipeline_stage: stage, closed_date: closed } = ticket.properties;
  const known = pipeline === DEFAULT_PIPELINE && stage ? TICKET_STAGES[stage] : undefined;
  return known ?? (closed ? 'Closed' : 'Open');
}

function dealStatus(deal: CrmObject): string {
  if (deal.properties.hs_is_closed_won === 'true') return 'Won';
  return deal.properties.hs_is_closed === 'true' ? 'Lost' : 'Open';
}

// The customer's record, or null when HubSpot has no contact with their email.
export async function runHubspotLookup(deps: AppsDeps, account: Account, lookup: HubspotLookup, email: string): Promise<unknown> {
  const contact = await contactFor(deps, account, email);
  if (!contact) return null;
  if (lookup === 'contact') {
    const { firstname, lastname, company, hubspot_owner_id: ownerId } = contact.properties;
    return {
      name: [firstname, lastname].filter(Boolean).join(' ') || null,
      company: company ?? null,
      account_owner: await ownerName(deps, account, ownerId),
    };
  }
  const ofContact = { propertyName: 'associations.contact', value: contact.id };
  if (lookup === 'tickets') {
    const tickets = await search(deps, account, 'HUBSPOT_SEARCH_TICKETS', ofContact, ['subject', 'hs_pipeline', 'hs_pipeline_stage', 'createdate', 'closed_date']);
    return {
      tickets: newestFirst(tickets).map(ticket => ({
        subject: ticket.properties.subject ?? null,
        status: ticketStatus(ticket),
        opened: ticket.properties.createdate ?? null,
        closed: ticket.properties.closed_date ?? null,
      })),
    };
  }
  const deals = await search(deps, account, 'HUBSPOT_SEARCH_DEALS', ofContact, ['dealname', 'amount', 'createdate', 'closedate', 'hs_is_closed', 'hs_is_closed_won']);
  return {
    deals: newestFirst(deals).map(deal => ({
      name: deal.properties.dealname ?? null,
      status: dealStatus(deal),
      amount: deal.properties.amount ?? null,
      close_date: deal.properties.closedate ?? null,
    })),
  };
}
