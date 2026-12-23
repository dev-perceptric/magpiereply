// Where someone got to in the setup wizard, kept in this browser for each account so they can stop and come back.
const keyFor = accountId => `magpie-setup-${accountId}`;

export const readSetupProgress = accountId => {
  try {
    return JSON.parse(localStorage.getItem(keyFor(accountId))) || {};
  } catch {
    return {};
  }
};

export const saveSetupProgress = (accountId, value) => {
  localStorage.setItem(
    keyFor(accountId),
    JSON.stringify({ ...readSetupProgress(accountId), ...value })
  );
};

export const clearSetupProgress = accountId =>
  localStorage.removeItem(keyFor(accountId));

// An import's sign-in page always comes back to Content. The wizard leaves this mark first, so Content knows to
// send the person back to where they were.
const RETURN_KEY = 'magpie.setupReturn';

export const rememberSetupReturn = () =>
  sessionStorage.setItem(RETURN_KEY, 'true');

export const takeSetupReturn = () => {
  const isReturning = sessionStorage.getItem(RETURN_KEY) === 'true';
  sessionStorage.removeItem(RETURN_KEY);
  return isReturning;
};
