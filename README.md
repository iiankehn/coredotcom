# CORE

[CORE](https://core.iiankehn.com/) is Iian Kehn's independent consumer technology publication. It covers phones, computers, software, services, and the technology people use every day.

The site is built with plain HTML, CSS, and JavaScript. It runs on GitHub Pages without a server, database, framework, or build step.

## Explore the source

- `index.html` is the story feed. The first story is featured, followed by recent coverage.
- `posts/` contains the individual articles, each with its own permanent URL.
- `about.html` introduces the publication.
- `templates/post-template.html` is the starting point for new articles.
- `css/` and `js/` control the layout, appearance, feed, and reading settings.
- `assets/brand/` and `assets/images/` contain brand assets and story illustrations.
- `scripts/prepare_feed_images.py` generates smaller story image previews.
- `scripts/social_publish.py`, `tests/`, and `.github/workflows/` support the Threads publishing workflow.

CORE defaults to Midnight, with an optional light theme. Readers can explore topics, search the archive, save stories, choose preferred topics, and adjust article text size. Preferences are stored in their own browser.

## Preview locally

From the repository root:

```sh
python3 -m http.server 8000
```

Open http://localhost:8000 in a browser.

## Publish a story

Read [the publishing guide](BUILD_NOTES.md) before adding an article. It explains how to select and credit sources, use the article template, prepare artwork and keep the homepage consistent.

GitHub Pages publishes from `main`. Changes to article files can also trigger the existing Threads integration. See [Threads publishing](docs/threads.md) for the account validation, activation and retry process. Do not create a second social post manually for an article already recorded by the integration.

## Content and licensing

Written content is © Iian Kehn unless otherwise stated. Site code may be adapted for personal use. Original source links and image credits remain with the articles.
