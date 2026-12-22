const SAFE_PROTOCOLS = ['http:', 'https:'];

// Keeps a link only when it is a web address, so an imported `javascript:` URL renders as plain text.
export const safeUrl = value => {
  try {
    return SAFE_PROTOCOLS.includes(new URL(value).protocol) ? value : null;
  } catch {
    return null;
  }
};
