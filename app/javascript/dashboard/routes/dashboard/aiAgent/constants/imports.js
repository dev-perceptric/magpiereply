// What each import signs in to. Zendesk reads a public help center and needs no sign-in.
export const IMPORT_KINDS = [
  { kind: 'shopify', icon: 'i-lucide-shopping-bag', provider: 'shopify' },
  { kind: 'zendesk', icon: 'i-lucide-life-buoy', provider: null },
  { kind: 'intercom', icon: 'i-lucide-message-circle', provider: 'intercom' },
  { kind: 'notion', icon: 'i-lucide-notebook-text', provider: 'notion' },
  { kind: 'confluence', icon: 'i-lucide-book-marked', provider: 'atlassian' },
];

// Imports where the team picks what to read, and the setting that holds the picks.
export const PICK_SETTING = {
  notion: 'page_ids',
  confluence: 'space_keys',
};

// The import a finished sign-in belongs to: the callback names the provider (Atlassian for Confluence).
export const kindForProvider = provider =>
  IMPORT_KINDS.find(item => item.provider === provider)?.kind ?? null;

// Sign-in lost or missing: the agent words these "Sign in to {Name} again." or "Sign in to {Name} first."
export const isSignInMessage = message => /^Sign in to /.test(message || '');

// Set right before leaving for a sign-in started on Content (the Import dialog, or a row's "Sign in again"), so
// the return knows to finish that import. The same sign-in started on the Data page only connects the app.
const IMPORT_SIGN_IN_KEY = 'magpie.importSignIn';

export const rememberImportSignIn = kind => {
  sessionStorage.setItem(IMPORT_SIGN_IN_KEY, kind);
};

// A sign-in started on the Data page drops any mark left by a Content sign-in the admin backed out of.
export const forgetImportSignIn = () => {
  sessionStorage.removeItem(IMPORT_SIGN_IN_KEY);
};

// Whether the sign-in for this import kind was started on Content.
export const isImportSignIn = kind =>
  !!kind && sessionStorage.getItem(IMPORT_SIGN_IN_KEY) === kind;

// Like isImportSignIn, and forgets the sign-in so it is acted on once.
export const takeImportSignIn = kind => {
  const started = isImportSignIn(kind);
  if (started) sessionStorage.removeItem(IMPORT_SIGN_IN_KEY);
  return started;
};
