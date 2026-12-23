import { hostOf, toWebsiteUrl } from '../helpers/websiteAddress';

describe('toWebsiteUrl', () => {
  it.each([
    ['shop.com', 'https://shop.com'],
    ['  shop.com/help  ', 'https://shop.com/help'],
    ['http://shop.com', 'http://shop.com'],
    ['HTTPS://Www.Shop.com/about', 'https://www.shop.com/about'],
    ['shop.co.uk:8443', 'https://shop.co.uk:8443'],
  ])('reads %s as %s', (typed, url) => {
    expect(toWebsiteUrl(typed)).toBe(url);
  });

  it.each([
    '',
    '   ',
    'shop',
    'my shop.com',
    'me@shop.com',
    'ftp://shop.com',
    'mailto:me@shop.com',
  ])('turns down %j', typed => {
    expect(toWebsiteUrl(typed)).toBe('');
  });
});

describe('hostOf', () => {
  it('is the same for every way to type one site', () => {
    ['shop.com', 'https://www.shop.com/', 'HTTP://SHOP.com/a?b=1'].forEach(
      typed => expect(hostOf(typed)).toBe('shop.com')
    );
  });

  it('is empty without a real address', () => {
    expect(hostOf('')).toBe('');
    expect(hostOf(undefined)).toBe('');
  });
});
