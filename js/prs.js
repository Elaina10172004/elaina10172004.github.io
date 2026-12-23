// Pull requests move on after this page is published, so their state is asked for again when the list comes into view.
// Without an answer the list simply stays as written in the page.
export function watchPulls(list, author) {
  const eye = new IntersectionObserver(async seen => {
    if (!seen.some(e => e.isIntersecting)) return;
    eye.disconnect();
    try {
      const answer = await fetch(`https://api.github.com/search/issues?q=is:pr+author:${author}&per_page=100`); if (!answer.ok) return;
      const now = new Map((await answer.json()).items.map(p => [p.html_url.replace(/^https:\/\/github\.com\/|\/pull/g, ''), p.pull_request?.merged_at ? 'merged' : p.state]));
      for (const row of [...list.children]) {
        const state = now.get(row.dataset.pr);
        if (!state || 'keep' in row.dataset) continue;                    // `keep`: landed inside somebody else's merge
        if (state === 'closed') row.remove(); else row.dataset.state = state;
      }
      list.append(...[...list.children].sort((a, b) => (a.dataset.state === 'open') - (b.dataset.state === 'open')));
    } catch { /* offline, or asked too often */ }
  }, { rootMargin: '400px' });
  eye.observe(list);
}
