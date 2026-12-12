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
  const topic = labels.has(requested) || requested === 'for-you' ? requested : '';
  const isArchive = params.has('archive') || Boolean(topic);
  const topicOf = story => labels.has(story.dataset.topic) ? story.dataset.topic : 'general-tech';
  const matches = stories.filter(story => {
    if (topic === 'for-you') return preferred.includes(topicOf(story));
    return !topic || topicOf(story) === topic;
  });
  const homeLimit = 12;
  const archivePageSize = 20;
  const lastPage = Math.max(1, Math.ceil(matches.length / archivePageSize));
  const page = Math.min(lastPage, Math.max(1, Number.parseInt(params.get('archive'), 10) || 1));
  const start = isArchive ? (page - 1) * archivePageSize : 0;
  const visible = matches.slice(start, start + (isArchive ? archivePageSize : homeLimit));

  function archiveUrl(number, filter = topic) {
    const query = new URLSearchParams({ archive: number });
    if (filter) query.set('topic', filter);
    return `?${query}`;
  }

  const controls = document.createElement('div');
  controls.className = 'feed-controls';
  controls.innerHTML = `
    <form class="topic-filter">
      <input type="hidden" name="archive" value="1">
      <label for="story-topic">Topic</label>
      <select id="story-topic" name="topic"></select>
      <button type="submit">Apply filter</button>
    </form>
    <details>
      <summary>Preferred topics</summary>
      <form class="topic-preferences">
        <fieldset><legend>Choose topics for your For you feed</legend></fieldset>
        <button type="submit">Save topics</button>
        <p role="status"></p>
      </form>
    </details>`;
  const select = controls.querySelector('select');
  for (const [key, label] of [['', 'All topics'], ['for-you', 'For you'], ...labels]) {
    select.append(new Option(label, key, false, key === topic));
  }

  const preferences = controls.querySelector('.topic-preferences');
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
  if (topic === 'for-you' && !preferred.length) controls.querySelector('details').open = true;
  preferences.addEventListener('submit', event => {
    event.preventDefault();
    const keys = new FormData(preferences).getAll('preferred');
    try {
      localStorage.setItem(storageKey, JSON.stringify(keys));
      location.assign(archiveUrl(1, keys.length ? 'for-you' : ''));
    } catch {
      preferences.querySelector('[role="status"]').textContent =
        'This browser could not save your topics. You can still filter by topic.';
    }
  });
  latest.after(controls);

  for (const story of stories) {
    story.hidden = !visible.includes(story);
    if (!story.hidden) {
      const meta = story.querySelector('.tag');
      const key = topicOf(story);
      const category = document.createElement('a');
      category.href = archiveUrl(1, key);
      category.textContent = labels.get(key);
      meta?.append(' · ', category);
    }
    if (story.hidden || isArchive) continue;

    const image = story.querySelector(':scope > .tile-image');
    const headlineLink = story.querySelector('h1 a, h2 a, h3 a');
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
    allStories.href = archiveUrl(1);
    allStories.textContent = 'Browse all stories →';
    nav.append(allStories);
    feed.after(nav);
    return;
  }

  feed.classList.add('story-archive');
  feed.setAttribute('aria-label', 'All stories');
  const titleText = topic === 'for-you' ? 'For you' : (labels.get(topic) || 'All stories');
  document.title = `${titleText} — CORE`;
  const latestLink = document.querySelector('.header-inner a[href="#latest"]');
  if (latestLink) {
    latestLink.href = './#latest';
    latestLink.removeAttribute('aria-current');
  }

  const title = document.createElement('h1');
  title.textContent = titleText;
  latest.remove();
  feed.prepend(title, controls);

  for (const story of visible) {
    const heading = story.querySelector('h1, h2, h3');
    if (!heading || heading.tagName === 'H2') continue;
    const archiveHeading = document.createElement('h2');
    archiveHeading.append(...heading.childNodes);
    heading.replaceWith(archiveHeading);
  }

  if (!visible.length) {
    const empty = document.createElement('p');
    empty.textContent = topic === 'for-you' && !preferred.length
      ? 'Choose your preferred topics to see stories here.'
      : 'No stories in this selection yet.';
    controls.after(empty);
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
