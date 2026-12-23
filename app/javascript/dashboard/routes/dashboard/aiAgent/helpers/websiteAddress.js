// Reads a website address the way people type it, with or without https:// and www.
// Gives '' for anything that isn't a public website, so a form can ask again before calling the server.
export const toWebsiteUrl = typed => {
  const text = (typed || '').trim();
  if (!text || /\s/.test(text)) return '';
  const withScheme = /^[a-z][a-z\d+.-]*:\/\//i.test(text)
    ? text
    : `https://${text}`;
  try {
    const url = new URL(withScheme);
    const isWebsite =
      ['http:', 'https:'].includes(url.protocol) &&
      url.hostname.includes('.') &&
      !url.username;
    if (!isWebsite) return '';
    return url.pathname === '/' && !url.search
      ? url.origin
      : url.origin + url.pathname + url.search;
  } catch {
    return '';
  }
};

// The site's name without www., so two ways of typing one address match.
export const hostOf = typed => {
  const url = toWebsiteUrl(typed);
  return url ? new URL(url).host.replace(/^www\./, '') : '';
};
