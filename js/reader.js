(() => {
  const root = document.documentElement;
  const themeKey = 'core.appearance';
  const savedKey = 'core.saved-stories';
  const sizeKey = 'core.article-text';

  function read(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function savedStories() {
    try {
      const items = JSON.parse(read(savedKey) || '[]');
      return new Set(Array.isArray(items) ? items.filter(item => typeof item === 'string') : []);
    } catch {
      return new Set();
    }
  }

  function applyTheme(light) {
    root.dataset.appearance = light ? 'light' : 'midnight';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#f4f7fb' : '#080d17');
    for (const image of document.querySelectorAll('.brand img')) {
      const source = new URL(light ? 'core-blue.webp' : 'core-white.webp', image.src);
      if (image.src !== source.href) image.src = source.href;
    }
    for (const button of document.querySelectorAll('[data-appearance-toggle]')) {
      button.setAttribute('aria-pressed', String(light));
    }
  }

  window.coreReader = { savedStories };
  applyTheme(read(themeKey) === 'light');

  const appearanceButton = () => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'reader-action';
    button.dataset.appearanceToggle = '';
    button.textContent = 'Light theme';
    return button;
  };

  function addRelatedStories(article) {
    const topicLink = article.querySelector('.page-heading .overline a');
    if (!topicLink) return;
    const topic = new URL(topicLink.href).searchParams.get('topic');
    if (!topic) return;
    const footer = article.querySelector('footer.reading');
    const sentinel = footer || article.lastElementChild;
    if (!sentinel) return;

    async function load() {
      try {
        const index = new URL('../index.html', location.href);
        const response = await fetch(index);
        if (!response.ok) return;
        const page = new DOMParser().parseFromString(await response.text(), 'text/html');
        const list = document.createElement('ul');
        const seen = new Set([location.pathname]);
        for (const story of page.querySelectorAll('main .project[data-topic]')) {
          if (story.dataset.topic !== topic) continue;
          const headline = story.querySelector('h1 a, h2 a, h3 a');
          const href = headline?.getAttribute('href');
          if (!href) continue;
          const url = new URL(href, index);
          if (url.origin !== index.origin || seen.has(url.pathname)) continue;
          seen.add(url.pathname);
          const item = document.createElement('li');
          const link = document.createElement('a');
          link.href = url.href;
          link.textContent = headline.textContent;
          item.append(link);
          const sourceDate = story.querySelector('time');
          if (sourceDate) {
            const date = document.createElement('time');
            date.dateTime = sourceDate.dateTime;
            date.textContent = sourceDate.textContent;
            item.append(date);
          }
          list.append(item);
          if (list.children.length === 3) break;
        }
        if (!list.children.length) return;
        const section = document.createElement('section');
        section.className = 'related-stories reading';
        section.setAttribute('aria-labelledby', 'related-stories-title');
        const title = document.createElement('h2');
        title.id = 'related-stories-title';
        title.textContent = 'More on this topic';
        section.append(title, list);
        if (footer) footer.before(section);
        else article.append(section);
      } catch {
        // The article remains readable if the story index cannot be loaded.
      }
    }

    if (!('IntersectionObserver' in window)) {
      void load();
      return;
    }
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      void load();
    }, { rootMargin: '450px 0px' });
    observer.observe(sentinel);
  }

  root.dataset.articleText = read(sizeKey) === 'large' ? 'large' : 'standard';

  document.addEventListener('DOMContentLoaded', () => {
    const about = document.querySelector('.midnight-about .page-heading');
    if (about) about.append(appearanceButton());

    document.addEventListener('click', event => {
      if (!event.target.closest('[data-appearance-toggle]')) return;
      const light = root.dataset.appearance !== 'light';
      try {
        localStorage.setItem(themeKey, light ? 'light' : 'midnight');
      } catch {
        // The toggle still applies to this page when storage is unavailable.
      }
      applyTheme(light);
    });
    applyTheme(root.dataset.appearance === 'light');

    const byline = document.querySelector('.midnight-post .page-heading .byline');
    if (!byline) return;

    const actions = document.createElement('div');
    actions.className = 'article-reader-actions';
    const save = document.createElement('button');
    save.type = 'button';
    save.className = 'reader-action';
    save.textContent = 'Save story';
    const notice = document.createElement('span');
    notice.setAttribute('role', 'status');
    const largeText = document.createElement('button');
    largeText.type = 'button';
    largeText.className = 'reader-action';
    largeText.textContent = 'Large text';
    const updateSize = () => {
      largeText.setAttribute('aria-pressed', String(root.dataset.articleText === 'large'));
    };
    updateSize();
    largeText.addEventListener('click', () => {
      const size = root.dataset.articleText === 'large' ? 'standard' : 'large';
      root.dataset.articleText = size;
      try {
        localStorage.setItem(sizeKey, size);
      } catch {
        // Text size still applies to this page when storage is unavailable.
      }
      updateSize();
    });
    addEventListener('pageshow', event => {
      if (!event.persisted) return;
      root.dataset.articleText = read(sizeKey) === 'large' ? 'large' : 'standard';
      updateSize();
    });

    const settings = document.createElement('details');
    settings.className = 'reading-settings';
    const summary = document.createElement('summary');
    summary.textContent = 'Reading settings';
    const options = document.createElement('div');
    options.className = 'reading-options';
    options.append(largeText, appearanceButton());
    settings.append(summary, options);
    actions.append(save, settings, notice);
    byline.after(actions);
    applyTheme(root.dataset.appearance === 'light');
    addRelatedStories(byline.closest('article'));

    const story = location.pathname;
    const update = () => save.setAttribute('aria-pressed', String(savedStories().has(story)));
    update();
    addEventListener('pageshow', update);
    save.addEventListener('click', () => {
      const items = savedStories();
      const wasSaved = items.delete(story);
      if (!wasSaved) items.add(story);
      try {
        localStorage.setItem(savedKey, JSON.stringify([...items]));
        update();
        notice.textContent = wasSaved ? 'Removed from Saved stories.' : 'Saved in this browser.';
      } catch {
        notice.textContent = 'This browser could not save the story.';
      }
    });
  });

  addEventListener('pageshow', event => {
    if (event.persisted) applyTheme(read(themeKey) === 'light');
  });
})();
