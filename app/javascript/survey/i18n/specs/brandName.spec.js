const locales = import.meta.glob('../locale/*.json', {
  eager: true,
  query: '?raw',
  import: 'default',
});

describe('survey translations', () => {
  it('never show the upstream product name', () => {
    const files = Object.keys(locales);
    const upstream = files.filter(file => /\bwoot\b/i.test(locales[file]));

    expect(files.length).toBeGreaterThan(30);
    expect(upstream).toEqual([]);
  });
});
