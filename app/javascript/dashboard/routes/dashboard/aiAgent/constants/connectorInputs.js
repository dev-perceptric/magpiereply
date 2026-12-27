import { EMAIL_PLACEHOLDER } from './connectors';

// The {{details}} in a connector's address or body that Magpie asks the customer for. The agent service reads the same
// pattern (agent/src/lookups/inputs.ts).
const PLACEHOLDER = /\{\{\s*([a-z][a-z0-9_]{0,39})\s*\}\}/g;
const EMAIL = EMAIL_PLACEHOLDER.replace(/[{}]/g, '');

export const INPUT_KINDS = ['text', 'number', 'date'];

export const inputNamesIn = text => [
  ...new Set(
    [...text.matchAll(PLACEHOLDER)]
      .map(match => match[1])
      .filter(name => name !== EMAIL)
  ),
];

export const inputLabel = name => {
  const words = name.replaceAll('_', ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
};
