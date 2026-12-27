// How an app's sign-in went, as the Connectors page shows it.
export const APP_STATUS = {
  connected: { key: 'CONNECTED', color: 'teal' },
  pending: { key: 'PENDING', color: 'amber' },
  failed: { key: 'FAILED', color: 'ruby' },
};

// Apps with a page of their own, where each lookup turns on and off.
export const APPS_WITH_PAGE = ['hubspot'];

// Put in a custom connector's address where the customer's email goes.
export const EMAIL_PLACEHOLDER = '{{verified_email}}';

// The agent service refuses more than this.
export const MAX_CONNECTORS = 30;
export const MAX_CONNECTOR_NAME = 60;
export const MAX_CONNECTOR_PURPOSE = 300;

export const MAX_DONE_MESSAGE = 1000;

// GET reads a record. The others change something, so a teammate approves each one.
export const READ_METHOD = 'GET';
export const METHODS = [READ_METHOD, 'POST', 'PUT', 'PATCH', 'DELETE'];

export const SIGN_INS = ['none', 'bearer', 'header'];
