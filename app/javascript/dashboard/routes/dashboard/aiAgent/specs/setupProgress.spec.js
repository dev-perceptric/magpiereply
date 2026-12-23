import {
  clearSetupProgress,
  readSetupProgress,
  rememberSetupReturn,
  saveSetupProgress,
  takeSetupReturn,
} from '../helpers/setupProgress';

describe('setup progress', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('keeps one place for each account', () => {
    saveSetupProgress(1, { step: 'voice', inboxId: 7 });
    expect(readSetupProgress(1)).toEqual({ step: 'voice', inboxId: 7 });
    expect(readSetupProgress(2)).toEqual({});
  });

  it('adds to what was saved before', () => {
    saveSetupProgress(1, { step: 'voice', inboxId: 7 });
    saveSetupProgress(1, { step: 'try' });
    expect(readSetupProgress(1)).toEqual({ step: 'try', inboxId: 7 });
  });

  it('forgets the place once setup is finished', () => {
    saveSetupProgress(1, { step: 'try' });
    clearSetupProgress(1);
    expect(readSetupProgress(1)).toEqual({});
  });

  it('starts over when the saved place cannot be read', () => {
    localStorage.setItem('magpie-setup-1', '{oops');
    expect(readSetupProgress(1)).toEqual({});
  });

  it('gives back a sign-in return once', () => {
    expect(takeSetupReturn()).toBe(false);
    rememberSetupReturn();
    expect(takeSetupReturn()).toBe(true);
    expect(takeSetupReturn()).toBe(false);
  });
});
