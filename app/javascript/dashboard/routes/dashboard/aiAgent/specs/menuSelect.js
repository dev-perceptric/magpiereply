// Helpers for MenuSelect, the AI Agent's own dropdown, in specs.

// The dropdown named by its aria-label (or name), inside an optional scope.
export const menuSelect = (scope, label) =>
  scope.find(label ? `[data-select="${label}"]` : '[data-select]');

export const menuSelects = (scope, label) =>
  scope.findAll(label ? `[data-select="${label}"]` : '[data-select]');

// The value the dropdown shows, as a string.
export const selectValue = select => select.attributes('data-value');

// Opens the dropdown and lists its option labels.
export const optionLabels = async select => {
  await select.find('button').trigger('click');
  const labels = select.findAll('[role="option"]').map(o => o.text());
  await select.find('button').trigger('click');
  return labels;
};

// Opens the dropdown and picks the option with this value.
export const pickOption = async (select, value) => {
  await select.find('button').trigger('click');
  await select.find(`[role="option"][data-value="${value}"]`).trigger('click');
};
