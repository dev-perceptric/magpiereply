// The blog. The list: tabs, search and a button for more posts. A post: where you are in it, and the copy buttons.
// Everything is already on the page, so without this script people still see every post.
(() => {
  const all = (selector, root = document) => [...root.querySelectorAll(selector)];
  const one = selector => document.querySelector(selector);
  const POSTS_AT_ONCE = 25;

  const finder = one('.finder');
  if (finder) {
    const cards = all('.post-card').map(card => ({ card, words: card.textContent.toLowerCase() }));
    const tabs = all('[data-show]');
    const search = one('.finder input');
    const more = one('.more');
    let kind = 'all';
    let limit = POSTS_AT_ONCE;

    const show = () => {
      const wanted = search.value.toLowerCase().split(/\s+/).filter(Boolean);
      const matches = cards.filter(({ card, words }) => (kind === 'all' || card.dataset.kind === kind) && wanted.every(word => words.includes(word)));
      cards.forEach(({ card }) => {
        card.hidden = true;
        card.classList.remove('wide');
      });
      matches.slice(0, limit).forEach(({ card }) => (card.hidden = false));
      if (!wanted.length) matches[0]?.card.classList.add('wide');
      tabs.forEach(tab => tab.setAttribute('aria-pressed', tab.dataset.show === kind));
      more.hidden = matches.length <= limit;
      one('.none').hidden = matches.length > 0;
      one('.blog-list [role="status"]').textContent = `${matches.length} posts`;
    };
    const showKind = () => {
      const named = location.hash.slice(1);
      kind = tabs.some(tab => tab.dataset.show === named) ? named : 'all';
      limit = POSTS_AT_ONCE;
      show();
    };

    tabs.forEach(tab =>
      tab.addEventListener('click', () => {
        history.replaceState(null, '', tab.dataset.show === 'all' ? location.pathname : `#${tab.dataset.show}`);
        showKind();
      })
    );
    search.addEventListener('input', () => {
      limit = POSTS_AT_ONCE;
      show();
    });
    more.addEventListener('click', () => {
      const firstNew = limit;
      limit += POSTS_AT_ONCE - 1;
      show();
      cards.filter(({ card }) => !card.hidden)[firstNew]?.card.focus({ preventScroll: true });
    });
    addEventListener('hashchange', showKind);
    finder.hidden = false;
    showKind();
  }

  const jump = one('.jump');
  if (jump) {
    const isNarrow = matchMedia('(max-width: 1000px)');
    const fold = () => (jump.open = !isNarrow.matches);
    isNarrow.addEventListener('change', fold);
    fold();
    jump.addEventListener('click', event => {
      if (isNarrow.matches && event.target.closest('a')) jump.open = false;
    });

    const links = all('a', jump);
    const headings = links.map(link => document.getElementById(link.hash.slice(1)));
    let current = null;
    const mark = () => {
      const passed = headings.filter(heading => heading.getBoundingClientRect().top < innerHeight * 0.3).length;
      const link = links[Math.max(0, passed - 1)];
      if (link === current) return;
      current?.removeAttribute('aria-current');
      link.setAttribute('aria-current', 'true');
      current = link;
      const isOut = link.offsetTop < jump.scrollTop || link.offsetTop + link.offsetHeight > jump.scrollTop + jump.clientHeight;
      if (!isNarrow.matches && isOut) jump.scrollTop = link.offsetTop - jump.clientHeight / 2;
    };
    addEventListener('scroll', mark, { passive: true });
    mark();
  }

  all('.copy-btn').forEach(button =>
    button.addEventListener('click', async () => {
      const label = button.textContent;
      try {
        await navigator.clipboard.writeText(button.previousElementSibling.textContent);
        button.textContent = 'Copied';
      } catch {
        button.textContent = 'Select the text to copy it';
      }
      setTimeout(() => (button.textContent = label), 1800);
    })
  );
})();
