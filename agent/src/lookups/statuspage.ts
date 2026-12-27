import type { KeyApp } from './key-apps.js';

// The team's public status page. Pages made with Atlassian Statuspage, and services that copy its format, answer at
// /api/v2/summary.json without a key. It's about the team, so Magpie may read it for anyone.

const SUMMARY = '/api/v2/summary.json';
const MAX_COMPONENTS = 20;
const MAX_EVENTS = 5;
const MAX_UPDATE_CHARS = 400;

interface StatusEvent {
  name: string;
  status: string;
  impact?: string;
  shortlink?: string;
  started_at?: string | null;
  created_at?: string;
  scheduled_for?: string;
  scheduled_until?: string;
  // Newest first.
  incident_updates?: Array<{ body?: string | null; created_at?: string }>;
}
interface Summary {
  status: { indicator: string; description: string };
  components?: Array<{ name: string; status: string; group?: boolean }>;
  incidents?: StatusEvent[];
  scheduled_maintenances?: StatusEvent[];
}

const latestUpdate = ({ incident_updates: updates }: StatusEvent) => updates?.[0]?.body?.slice(0, MAX_UPDATE_CHARS) ?? null;

export const statuspage: KeyApp = {
  lookups: {
    summary: {
      title: 'Status page',
      description:
        "The team's public status page right now: what is down or slow, open incidents with their latest update, and planned maintenance. Use it when something seems down or broken for the customer. Takes no input.",
      for_everyone: true,
    },
  },
  async check(get) {
    const summary = (await get(SUMMARY)) as Partial<Summary> | null;
    if (!summary?.status?.indicator) throw new Error('not a status page');
  },
  async run(get) {
    const { status, components = [], incidents = [], scheduled_maintenances: maintenances = [] } = (await get(SUMMARY)) as Summary;
    return {
      overall: status.description,
      affected: components
        .filter(component => !component.group && component.status !== 'operational')
        .slice(0, MAX_COMPONENTS)
        .map(({ name, status: state }) => ({ name, status: state })),
      incidents: incidents.slice(0, MAX_EVENTS).map(incident => ({
        name: incident.name,
        status: incident.status,
        impact: incident.impact,
        since: incident.started_at ?? incident.created_at,
        latest_update: latestUpdate(incident),
        link: incident.shortlink,
      })),
      planned_maintenance: maintenances
        .slice(0, MAX_EVENTS)
        .map(({ name, status: state, scheduled_for: from, scheduled_until: until }) => ({ name, status: state, from, until })),
    };
  },
};
