import { MAIL_PROVIDERS } from '../constants/mailProviders';

export const domainOf = email =>
  (email || '').trim().toLowerCase().split('@')[1] ?? '';

export const isEmailAddress = typed =>
  /^[^\s@]+@[^\s@]+\.[^\s@.]+$/.test((typed || '').trim());

// Gives '' for a business address, since its mailbox could be anywhere.
export const guessProvider = (email, imapServer = '') => {
  const entries = Object.entries(MAIL_PROVIDERS);
  if (imapServer) {
    const known = entries.find(([, item]) => item.servers?.test(imapServer));
    return known?.[0] ?? 'other';
  }
  const domain = domainOf(email);
  return entries.find(([, item]) => item.domains.includes(domain))?.[0] ?? '';
};

export const mailServersFor = (provider, email) => {
  const known = MAIL_PROVIDERS[provider];
  const isOwnDomain = known.domains.includes(domainOf(email));
  const { imap, smtp } = (isOwnDomain && known.ownDomain) || known;
  return {
    login: email,
    imapHost: imap[0],
    imapPort: imap[1],
    smtpHost: smtp[0],
    smtpPort: smtp[1],
  };
};

// The server turns down names with an @ in them, or a symbol at either end.
export const inboxNameFor = email => {
  const words = email
    .split('@')[0]
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
  if (!words) return 'Email';
  return `${words[0].toUpperCase()}${words.slice(1)} email`;
};
