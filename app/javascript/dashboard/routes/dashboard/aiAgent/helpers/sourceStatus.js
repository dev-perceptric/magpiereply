// How far Magpie is with reading a content source, in words.
export const sourceStatusText = (t, source) => {
  if (source.status === 'reading') return t('AI_AGENT.CONTENT.SOURCES.READING');
  if (source.status === 'failed') {
    return source.error
      ? t('AI_AGENT.CONTENT.SOURCES.FAILED', { error: source.error })
      : t('AI_AGENT.CONTENT.SOURCES.FAILED_UNKNOWN');
  }
  if (source.kind === 'snippet') {
    return t('AI_AGENT.CONTENT.SOURCES.READY_SHORT');
  }
  if (source.found > source.pages) {
    return t('AI_AGENT.CONTENT.IMPORT.COUNT', {
      pages: source.pages,
      found: source.found,
    });
  }
  return t('AI_AGENT.CONTENT.SOURCES.READY', { n: source.pages }, source.pages);
};
