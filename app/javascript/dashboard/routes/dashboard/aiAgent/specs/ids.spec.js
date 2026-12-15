import { newId } from '../constants/ids';

describe('newId', () => {
  const pattern = /^[A-Za-z0-9_-]{12}$/;

  it('makes 12 safe characters', () => {
    expect(newId()).toMatch(pattern);
    expect(newId()).not.toBe(newId());
  });

  it('falls back to getRandomValues without randomUUID', () => {
    const original = crypto.randomUUID;
    Object.defineProperty(crypto, 'randomUUID', {
      value: undefined,
      configurable: true,
    });
    try {
      expect(newId()).toMatch(pattern);
    } finally {
      Object.defineProperty(crypto, 'randomUUID', {
        value: original,
        configurable: true,
      });
    }
  });
});
