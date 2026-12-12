(() => {
  const feed = document.querySelector('main > .projects');
  const latest = document.getElementById('latest');
  if (!feed || !latest) return;

  const stories = [...feed.querySelectorAll(':scope > .project')];
  const labels = new Map([
    ['phones-tablets', 'Phones & Tablets'],
    ['computers', 'Computers'],
    ['apps-software', 'Apps & Software'],
    ['ai', 'AI'],
    ['privacy-security', 'Privacy & Security'],
    ['smart-home-gear', 'Smart Home & Gear'],
    ['entertainment-gaming', 'Entertainment & Gaming'],
    ['cars-mobility', 'Cars & Mobility'],
    ['general-tech', 'General Tech'],
  ]);
  const storageKey = 'core.preferred-topics';
  let preferred = [];
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
    if (Array.isArray(saved)) preferred = saved.filter(key => labels.has(key));
  } catch {
    // Browsing and filters are available when local storage is unavailable.
  }

  const params = new URLSearchParams(location.search);
  const requested = params.get('topic');
  const views = new Map([['', 'Latest'], ['for-you', 'For you'], ['saved', 'Saved']]);
  const requestedView = params.get('view') ?? requested;
  const view = views.has(requestedView) ? requestedView : '';
  const topic = labels.has(requested) ? requested : '';
  const search = (params.get('q') || '').trim().slice(0, 120);
  const isArchive = params.has('archive') || Boolean(topic || view || search);
  const explore = isArchive && !view;
  const normalize = value => value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
  const terms = normalize(search).split(/\s+/).filter(Boolean);
  const savedStories = window.coreReader?.savedStories() || new Set();
  const headlineOf = story => story.querySelector('h1 a, h2 a, h3 a');
  const topicOf = story => labels.has(story.dataset.topic) ? story.dataset.topic : 'general-tech';
  const matches = stories.filter(story => {
    const key = topicOf(story);
    const headline = headlineOf(story);
    if (view === 'for-you' && !preferred.includes(key)) return false;
    if (view === 'saved' && !savedStories.has(headline?.pathname)) return false;
    if (labels.has(topic) && topic !== key) return false;
    if (!terms.length) return true;
    const summary = story.querySelector('p:not(.tag)')?.textContent || '';
    const text = normalize(`${headline?.textContent || ''} ${summary} ${labels.get(key)}`);
    return terms.every(term => text.includes(term));
  });
  const homeLimit = 12;
  const archivePageSize = 20;
  const lastPage = Math.max(1, Math.ceil(matches.length / archivePageSize));
  const page = Math.min(lastPage, Math.max(1, Number.parseInt(params.get('archive'), 10) || 1));
  const start = isArchive ? (page - 1) * archivePageSize : 0;
  const visible = matches.slice(start, start + (isArchive ? archivePageSize : homeLimit));

  function archiveUrl(number, filter = topic, term = search, feedView = view) {
    const query = new URLSearchParams({ archive: number });
    if (filter) query.set('topic', filter);
    if (feedView) query.set('view', feedView);
    if (term) query.set('q', term);
    return `?${query}`;
  }

  const controls = document.createElement('div');
  controls.className = 'feed-controls';
  controls.innerHTML = `
    <nav class="feed-views" aria-label="Story views"></nav>
    <div class="topic-strip">
      <nav class="topic-filter" aria-label="Filter stories by topic"></nav>
    </div>
    <details>
      <summary>Preferred topics</summary>
      <form class="topic-preferences">
        <fieldset><legend>Choose topics for your For you feed</legend></fieldset>
        <button type="submit">Save topics</button>
        <p role="status"></p>
      </form>
    </details>
`;
  const modes = controls.querySelector('.feed-views');
  for (const [key, label] of views) {
    const link = document.createElement('a');
    link.href = !isArchive && !key ? '#latest' : archiveUrl(1, topic, search, key);
    link.textContent = label;
    if (key === view) link.setAttribute('aria-current', 'true');
    modes.append(link);
  }

  const strip = controls.querySelector('.topic-strip');
  const filters = controls.querySelector('.topic-filter');
  for (const [key, label] of [['', 'All topics'], ...labels]) {
    const link = document.createElement('a');
    link.href = archiveUrl(1, key);
    link.textContent = label;
    if (key === topic) link.setAttribute('aria-current', 'true');
    filters.append(link);
  }

  if (!isArchive) {
    const shortcut = document.createElement('a');
    shortcut.className = 'archive-shortcut';
    shortcut.href = archiveUrl(1, '', '') + '#archive-query';
    shortcut.textContent = 'Search archive';
    controls.append(shortcut);
  }

  if (isArchive) {
    const form = document.createElement('form');
    form.className = 'archive-search';
    form.setAttribute('role', 'search');
    form.innerHTML = `
      <label for="archive-query">Search stories</label>
      <input id="archive-query" name="q" type="search" maxlength="120">
      <button type="submit">Search</button>`;
    form.querySelector('input').value = search;
    form.addEventListener('submit', event => {
      event.preventDefault();
      location.assign(archiveUrl(1, topic, form.querySelector('input').value.trim()));
    });
    controls.prepend(form);
  }

  const preferences = controls.querySelector('.topic-preferences');
  if (explore) {
    modes.hidden = true;
    preferences.closest('details').hidden = true;
  }
  const fieldset = preferences.querySelector('fieldset');
  for (const [key, label] of labels) {
    const option = document.createElement('label');
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.name = 'preferred';
    checkbox.value = key;
    checkbox.checked = preferred.includes(key);
    option.append(checkbox, label);
    fieldset.append(option);
  }
  if (view === 'for-you' && !preferred.length) controls.querySelector('details').open = true;
  preferences.addEventListener('submit', event => {
    event.preventDefault();
    const keys = new FormData(preferences).getAll('preferred');
    try {
      localStorage.setItem(storageKey, JSON.stringify(keys));
      location.assign(archiveUrl(1, '', '', keys.length ? 'for-you' : ''));
    } catch {
      preferences.querySelector('[role="status"]').textContent =
        'This browser could not save your topics. You can still filter by topic.';
    }
  });
  latest.after(controls);
  function updateTopicEdges() {
    strip.toggleAttribute('data-start', filters.scrollLeft > 2);
    strip.toggleAttribute('data-end', filters.scrollWidth - filters.clientWidth - filters.scrollLeft > 2);
  }
  filters.addEventListener('scroll', updateTopicEdges, { passive: true });
  if ('ResizeObserver' in window) new ResizeObserver(updateTopicEdges).observe(filters);

  requestAnimationFrame(() => {
    const active = filters.querySelector('[aria-current]');
    if (active) {
      const row = filters.getBoundingClientRect();
      const item = active.getBoundingClientRect();
      if (item.left < row.left || item.right > row.right) {
        filters.scrollLeft += (item.left + item.right - row.left - row.right) / 2;
      }
    }
    updateTopicEdges();
  });

  for (const story of stories) {
    story.hidden = !visible.includes(story);
    if (!story.hidden) {
      const meta = story.querySelector('.tag');
      const key = topicOf(story);
      const category = document.createElement('a');
      category.href = archiveUrl(1, key, '', '');
      category.textContent = labels.get(key);
      meta?.append(' · ', category);
    }
    if (story.hidden || (isArchive && !explore)) continue;

    const image = story.querySelector(':scope > .tile-image');
    const headlineLink = headlineOf(story);
    if (!image || !headlineLink) continue;

    const imageLink = document.createElement('a');
    imageLink.className = 'story-image-link';
    imageLink.href = headlineLink.href;
    imageLink.tabIndex = -1;
    imageLink.setAttribute('aria-hidden', 'true');
    image.before(imageLink);
    imageLink.append(image);
  }

  const nav = document.createElement('nav');
  nav.className = 'feed-pagination';
  nav.setAttribute('aria-label', 'Story archive');

  if (!isArchive) {
    if (stories.length <= homeLimit) return;
    const allStories = document.createElement('a');
    allStories.href = archiveUrl(1, '', '');
    allStories.textContent = 'Explore all stories →';
    nav.append(allStories);
    feed.after(nav);
    return;
  }

  feed.classList.add('story-archive');
  if (explore) feed.classList.add('story-explore');
  feed.setAttribute('aria-label', 'All stories');
  const selectedView = ({ 'for-you': 'For you', saved: 'Saved stories' })[view];
  const titleText = explore ? 'Explore' : [selectedView, labels.get(topic)].filter(Boolean).join(' · ');
  document.title = `${titleText} — CORE`;
  const latestLink = document.querySelector('.header-inner a[href="#latest"]');
  if (latestLink) {
    latestLink.href = './#latest';
    latestLink.removeAttribute('aria-current');
  }
  if (explore) document.querySelector('[data-explore-nav]')?.setAttribute('aria-current', 'page');

  const title = document.createElement('h1');
  title.textContent = titleText;
  latest.remove();
  const searchForm = controls.querySelector('.archive-search');
  if (explore) {
    feed.prepend(title, searchForm, controls);
  } else {
    feed.prepend(title, controls);
  }
  if (location.hash === '#archive-query') searchForm.querySelector('input').focus();

  const results = document.createElement('div');
  results.className = 'archive-results';
  const count = document.createElement('span');
  const quantity = `${matches.length} ${matches.length === 1 ? 'story' : 'stories'}`;
  count.textContent = [search ? `${quantity} for “${search}”` : quantity, labels.get(topic)]
    .filter(Boolean).join(' · ');
  results.append(count);
  if (topic || search) {
    const reset = document.createElement('a');
    reset.href = archiveUrl(1, '', '');
    reset.textContent = 'Clear filters';
    results.append(reset);
  }
  controls.after(results);

  for (const story of visible) {
    const heading = story.querySelector('h1, h2, h3');
    if (!heading) continue;
    const archiveHeading = document.createElement('h2');
    archiveHeading.append(...heading.childNodes);
    heading.remove();
    story.prepend(archiveHeading);
    if (explore) {
      const meta = story.querySelector('.tag');
      if (meta) story.append(meta);
    }
  }

  if (!visible.length) {
    const empty = document.createElement('p');
    empty.className = 'archive-empty';
    empty.textContent = view === 'for-you' && !preferred.length
      ? 'Choose your preferred topics to see stories here.'
      : view === 'saved' && !savedStories.size
        ? 'Open any article and select Save story to add it here.'
        : 'No stories match this selection.';
    if (topic && search) {
      const broaden = document.createElement('a');
      broaden.href = archiveUrl(1, '', search);
      broaden.textContent = 'Search all topics';
      empty.append(' ', broaden);
    }
    results.after(empty);
    return;
  }

  const status = document.createElement('span');
  status.textContent = `Page ${page} of ${lastPage}`;
  nav.append(status);

  for (const [target, label] of [[page - 1, '← Newer stories'], [page + 1, 'Older stories →']]) {
    if (target < 1 || target > lastPage) continue;
    const link = document.createElement('a');
    link.href = archiveUrl(target);
    link.textContent = label;
    nav.append(link);
  }
  feed.after(nav);
})();
