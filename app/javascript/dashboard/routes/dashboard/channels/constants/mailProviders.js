// Where people keep their support mailbox, with the servers each provider publishes in its help pages.
// `imap` and `smtp` are [host, port]. Microsoft has none, because it only takes its own sign-in.
export const MAIL_PROVIDERS = {
  google: {
    icon: 'i-logos-google-gmail',
    domains: ['gmail.com', 'googlemail.com'],
    servers: /(^|\.)gmail\.com$/,
    imap: ['imap.gmail.com', 993],
    smtp: ['smtp.gmail.com', 587],
    passwordPage: 'https://myaccount.google.com/apppasswords',
  },
  zoho: {
    icon: 'i-lucide-mail',
    domains: ['zohomail.com', 'zoho.com'],
    servers: /(^|\.)zoho(cloud)?\.[a-z.]+$/,
    imap: ['imappro.zoho.com', 993],
    smtp: ['smtppro.zoho.com', 465],
    // Zoho's own addresses use other servers than a business's domain.
    ownDomain: {
      imap: ['imap.zoho.com', 993],
      smtp: ['smtp.zoho.com', 465],
    },
  },
  hostinger: {
    icon: 'i-lucide-mail',
    domains: [],
    servers: /(^|\.)hostinger\.com$/,
    imap: ['imap.hostinger.com', 993],
    smtp: ['smtp.hostinger.com', 465],
  },
  other: {
    icon: 'i-lucide-server',
    domains: [],
    imap: ['', 993],
    smtp: ['', 465],
  },
  microsoft: {
    icon: 'i-woot-outlook-color',
    domains: ['outlook.com', 'hotmail.com', 'live.com', 'msn.com'],
    servers: /(^|\.)(office365|outlook)\.com$/,
  },
};
