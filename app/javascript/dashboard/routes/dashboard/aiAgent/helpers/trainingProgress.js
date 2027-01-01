// The app someone trains with and the jobs they ticked, kept in this browser for each account.
const keyFor = accountId => `magpie-ai-app-training-${accountId}`;

export const readTrainingProgress = accountId => {
  try {
    const saved = JSON.parse(localStorage.getItem(keyFor(accountId)));
    return {
      app: saved?.app ?? null,
      done: Array.isArray(saved?.done) ? saved.done : [],
    };
  } catch {
    return { app: null, done: [] };
  }
};

export const saveTrainingProgress = (accountId, progress) =>
  localStorage.setItem(keyFor(accountId), JSON.stringify(progress));
