(() => {
  const root = document.documentElement;
  const themeKey = 'core.appearance';
  const savedKey = 'core.saved-stories';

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

  document.addEventListener('DOMContentLoaded', () => {
    const footer = document.querySelector('.site-footer .footer-inner');
    if (footer) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'reader-action';
      button.dataset.appearanceToggle = '';
      button.textContent = 'Light theme';
      footer.append(button);
    }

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
    const list = document.createElement('a');
    list.href = new URL('../index.html?archive=1&topic=saved', location.href).href;
    list.textContent = 'Saved stories';
    const notice = document.createElement('span');
    notice.setAttribute('role', 'status');
    actions.append(save, list, notice);
    byline.after(actions);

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
