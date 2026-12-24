import {
  guessProvider,
  inboxNameFor,
  isEmailAddress,
  mailServersFor,
} from '../helpers/mailProviders';

describe('mailProviders', () => {
  it('knows the big providers by their address', () => {
    expect(guessProvider('shop@gmail.com')).toBe('google');
    expect(guessProvider('shop@Hotmail.com')).toBe('microsoft');
    expect(guessProvider('shop@zohomail.com')).toBe('zoho');
  });

  it('does not guess for a business address', () => {
    expect(guessProvider('help@shop.com')).toBe('');
  });

  it('recognises a mailbox by its saved server', () => {
    expect(guessProvider('help@shop.com', 'imap.hostinger.com')).toBe(
      'hostinger'
    );
    expect(guessProvider('help@shop.com', 'imappro.zoho.eu')).toBe('zoho');
    expect(guessProvider('help@shop.com', 'mail.shop.com')).toBe('other');
  });

  it('fills in the servers', () => {
    expect(mailServersFor('google', 'help@shop.com')).toEqual({
      login: 'help@shop.com',
      imapHost: 'imap.gmail.com',
      imapPort: 993,
      smtpHost: 'smtp.gmail.com',
      smtpPort: 587,
    });
    expect(mailServersFor('zoho', 'me@zohomail.com').imapHost).toBe(
      'imap.zoho.com'
    );
    expect(mailServersFor('zoho', 'me@shop.com').imapHost).toBe(
      'imappro.zoho.com'
    );
  });

  it('leaves unknown servers for the person to fill in', () => {
    expect(mailServersFor('other', 'help@shop.com')).toMatchObject({
      imapHost: '',
      smtpHost: '',
      imapPort: 993,
      smtpPort: 465,
    });
  });

  it('checks an address the way people type it', () => {
    expect(isEmailAddress(' help@shop.com ')).toBe(true);
    expect(isEmailAddress('help@shop')).toBe(false);
    expect(isEmailAddress('shop.com')).toBe(false);
  });

  // Inbox names can't hold @ or start or end with a symbol.
  it('names the inbox after the address', () => {
    expect(inboxNameFor('support@shop.com')).toBe('Support email');
    expect(inboxNameFor('_jo.smith-@shop.com')).toBe('Jo smith email');
    expect(inboxNameFor('+@shop.com')).toBe('Email');
  });
});
