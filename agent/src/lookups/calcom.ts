import { MissingDetail, readValues, schemaOf, type ConnectorInputField } from './inputs.js';
import { type GetJson, type KeyApp } from './key-apps.js';

// Cal.com: the customer's own upcoming bookings, and open times for one of the team's public meetings. Magpie shares the
// booking link and never books by itself. Cal.com versions each endpoint by date, in a header.

const API = 'https://api.cal.com/v2';
const VERSION = { bookings: '2026-05-01', eventTypes: '2026-06-12', slots: '2024-09-04' };
const version = (value: string) => ({ 'cal-api-version': value });

const MAX_BOOKINGS = 10;
const DAYS_SHOWN = 7;
const MAX_TIMES_A_DAY = 8;
const DAY_MS = 24 * 60 * 60_000;

const INPUTS: ConnectorInputField[] = [
  { name: 'meeting', kind: 'text', ask: 'what kind of meeting they want' },
  { name: 'from_day', kind: 'date', ask: 'the first day that suits them' },
];

interface Booking {
  title?: string;
  status?: string;
  start: string;
  end?: string;
  location?: string;
  attendees?: Array<{ email?: string }>;
}
interface EventType {
  id: number;
  title: string;
  slug?: string;
  lengthInMinutes?: number;
  bookingUrl?: string;
  hidden?: boolean;
}

async function openTimes(get: GetJson, details: Record<string, unknown>): Promise<unknown> {
  const read = readValues(INPUTS, details);
  if ('ask' in read) throw new MissingDetail(read.ask);
  const { meeting, from_day: from } = read.values as { meeting: string; from_day: string };
  const { data } = (await get(`${API}/event-types`, version(VERSION.eventTypes))) as { data: EventType[] };
  // A hidden meeting is one the team doesn't offer in public.
  const offered = data.filter(type => !type.hidden);
  if (offered.length === 0) return null;
  const wanted = meeting.toLowerCase();
  const type = offered.find(({ title, slug }) => title.toLowerCase() === wanted || slug === wanted) ?? (offered.length === 1 ? offered[0] : undefined);
  if (!type) throw new MissingDetail(`Ask the customer which meeting they want: ${offered.map(({ title }) => title).join(', ')}.`);

  const until = new Date(Date.parse(`${from}T00:00:00Z`) + (DAYS_SHOWN - 1) * DAY_MS).toISOString().slice(0, 10);
  const query = new URLSearchParams({ eventTypeId: String(type.id), start: from, end: until, timeZone: 'UTC' });
  const slots = (await get(`${API}/slots?${query}`, version(VERSION.slots))) as { data: Record<string, Array<{ start: string }>> };
  return {
    meeting: type.title,
    minutes: type.lengthInMinutes ?? null,
    book_here: type.bookingUrl ?? null,
    open_times_utc: Object.fromEntries(Object.entries(slots.data).map(([day, times]) => [day, times.slice(0, MAX_TIMES_A_DAY).map(({ start }) => start.slice(11, 16))])),
  };
}

export const calcom: KeyApp = {
  lookups: {
    bookings: {
      title: 'Cal.com bookings',
      description: "The signed-in customer's upcoming Cal.com bookings: title, status, times in UTC and where. Takes no input.",
    },
    times: {
      title: 'Cal.com open times',
      description:
        "Open times for one of the team's meetings in the week from a day, in UTC, with the link to book. Share the link so the customer books it themselves; you can't book.",
      input_schema: schemaOf(INPUTS),
    },
  },
  check: get => get(`${API}/event-types`, version(VERSION.eventTypes)),
  async run(get, lookup, email, details) {
    if (lookup === 'times') return openTimes(get, details);
    const query = new URLSearchParams({ attendeeEmail: email, status: 'upcoming', limit: String(MAX_BOOKINGS) });
    const { data } = (await get(`${API}/bookings?${query}`, version(VERSION.bookings))) as { data: Booking[] };
    // Cal.com does the search; only an exact match on an attendee's email is this customer.
    const theirs = data.filter(({ attendees }) => attendees?.some(attendee => attendee.email?.toLowerCase() === email.toLowerCase()));
    if (theirs.length === 0) return null;
    return { bookings: theirs.map(({ title, status, start, end, location }) => ({ title, status, start, end, location })) };
  },
};
