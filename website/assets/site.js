// Every page except the homepage: lines inside product screens arrive in turn, and the pricing period switch.
// Menus, feathers and reveals come from base.js, which loads first.
(() => {
  const { all } = window.magpieSite;

  // Numbers the lines of each screen, so site.css can bring them in one after another.
  const LISTS = '.ui-lines, .ui-msgs, .ui-widget-b, .ui-phone-msgs, .ui-trace, .ui-list, .ui-chans, .ui-rule, .ui-chart';
  all(LISTS).forEach(list => [...list.children].forEach((line, index) => line.style.setProperty('--n', index)));

  all('[data-period-switch]').forEach(group => {
    const buttons = [...group.querySelectorAll('button')];
    buttons.forEach(button =>
      button.addEventListener('click', () => {
        const { period } = button.dataset;
        buttons.forEach(other => other.setAttribute('aria-pressed', String(other === button)));
        all('[data-monthly]').forEach(price => (price.textContent = price.dataset[period]));
        all('[data-period-note]').forEach(note => (note.hidden = note.dataset.periodNote !== period));
      })
    );
  });
})();
