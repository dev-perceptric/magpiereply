// Copy buttons, the contents list on small screens, links to one endpoint, and the button that opens the chat.
(() => {
  const all = selector => document.querySelectorAll(selector);

  all('.copy').forEach(button =>
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(button.closest('.code').querySelector('code').textContent);
        button.textContent = 'Copied';
      } catch {
        button.textContent = 'Select the text to copy it';
      }
      setTimeout(() => (button.textContent = 'Copy'), 1800);
    })
  );

  // On a phone the list is long, so it starts closed.
  if (matchMedia('(max-width: 1000px)').matches) all('.toc').forEach(list => (list.open = false));

  const openLinked = () => {
    const target = document.getElementById(location.hash.slice(1));
    if (target?.matches('.op')) target.open = true;
  };
  addEventListener('hashchange', openLinked);
  openLinked();

  all('[data-open-chat]').forEach(button =>
    button.addEventListener('click', () => {
      if (window.$magpieReply?.hasLoaded) window.$magpieReply.toggle('open');
      else location.href = 'mailto:hello@magpiereply.com';
    })
  );
})();
