(() => {
  const feed = document.querySelector('main > .projects');
  const latest = document.getElementById('latest');
  if (!feed || !latest) return;

  const stories = [...feed.querySelectorAll(':scope > .project')];
  const archive = new URLSearchParams(location.search).get('archive');
  const homeLimit = 12;
  const archivePageSize = 20;
  const lastPage = Math.max(1, Math.ceil(stories.length / archivePageSize));
  const page = Math.min(lastPage, Math.max(1, Number.parseInt(archive, 10) || 1));
  const start = archive === null ? 0 : (page - 1) * archivePageSize;
  const end = start + (archive === null ? homeLimit : archivePageSize);

  for (const [index, story] of stories.entries()) {
    story.hidden = index < start || index >= end;
    if (story.hidden || archive !== null) continue;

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

  if (archive === null) {
    if (stories.length <= homeLimit) return;
    const allStories = document.createElement('a');
    allStories.href = '?archive=1';
    allStories.textContent = 'Browse all stories →';
    nav.append(allStories);
    feed.after(nav);
    return;
  }

  feed.classList.add('story-archive');
  feed.setAttribute('aria-label', 'All stories');
  document.title = 'All stories — CORE';
  const latestLink = document.querySelector('.header-inner a[href="#latest"]');
  if (latestLink) {
    latestLink.href = './#latest';
    latestLink.removeAttribute('aria-current');
  }

  const title = document.createElement('h1');
  title.textContent = 'All stories';
  latest.replaceWith(title);
  feed.prepend(title);

  for (const story of stories.slice(start, end)) {
    const heading = story.querySelector('h1, h2, h3');
    if (!heading || heading.tagName === 'H2') continue;
    const archiveHeading = document.createElement('h2');
    archiveHeading.append(...heading.childNodes);
    heading.replaceWith(archiveHeading);
  }

  const status = document.createElement('span');
  status.textContent = `Page ${page} of ${lastPage}`;
  nav.append(status);

  for (const [target, label] of [[page - 1, '← Newer stories'], [page + 1, 'Older stories →']]) {
    if (target < 1 || target > lastPage) continue;
    const link = document.createElement('a');
    link.href = `?archive=${target}`;
    link.textContent = label;
    nav.append(link);
  }
  feed.after(nav);
})();
