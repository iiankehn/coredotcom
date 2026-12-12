# CORE publishing and development guide

This guide describes the current site, not an earlier design. CORE is a static publication at https://core.iiankehn.com/. It uses HTML, CSS and small JavaScript modules, and GitHub Pages publishes the repository root from `main`.

## Editorial standards

Cover distinct consumer technology developments that matter to readers. The established recurring sources are The Verge, Thurrott, AppleInsider, 9to5Mac, Windows Central, 9to5Google, and Apple Newsroom. Verify important claims against official announcements or primary documentation where possible. A one-off source doesn't automatically become a recurring source.

- Check the published archive for duplicate coverage before writing.
- Use the original source's publication date, not the date of posting to CORE.
- Write original headlines and body copy. Explain what happened, who it affects, and why it matters. Label rumors or unverified reports clearly.
- Link the original reporting and any primary sources in a Sources section.
- Use relevant, appropriately licensed press art or original artwork. Give each article a meaningful image description and an accurate image credit.

## Add an article

1. Copy `templates/post-template.html` to `posts/<descriptive-slug>.html`. Never rename published article paths.
2. Use the next unused field-note number in the topic line and end note. Check existing posts numerically, not by filename:

   ```sh
   grep -ho 'Field note [0-9]*' posts/*.html | sort -t' ' -k3 -n | tail -1
   ```

3. Replace the title, meta description, headline, deck, byline, original publication date and reading time. The readable date must match the `datetime` value. Keep the description and deck concise.
4. Use a topic key from `js/feed.js` in the topic link and matching homepage card. Add the featured image after the article header with meaningful alt text. New illustrations use optimized, wide 1672 × 941 WebP artwork where practical; retain existing article assets and their credits.
5. Write the article in the `.reading` container. Include a Sources aside before the end note and an image credit where appropriate.
6. Add an `article.project.has-image` card in `index.html`, newest first. Keep its headline, deck, date, reading time, topic, image and article links consistent with the post. The first story uses the featured headline; later cards appear under Latest. Keep the former first image lazy-loaded when it moves down.
7. Regenerate responsive image previews:

   ```sh
   python3 scripts/prepare_feed_images.py
   ```

   This script uses Pillow and writes the 320px and 768px WebP previews and the corresponding `srcset`/ `sizes` attributes.

## Site design

- `css/style.css`: shared layout, typography and base components.
- `css/midnight.css`: current Midnight layout, background and blue accent.
- `css/feed.css`: feed, topic discovery, archive and search.
- `css/reader.css`: light appearance, saved stories and reading controls.
- `js/feed.js`: Latest, For you, Saved and Explore views, topic filters, search and pagination.
- `js/reader.js`: light/Midnight appearance, saved stories, article text size and related stories. Reader choices stay in local browser storage.

Use the existing responsive layout and wordmarks. The default Midnight theme is not a fixed-dark-only site; preserve the available light appearance. Keep existing skip links, focus states, form labels, semantic landmarks, image descriptions and reduced-motion behavior. Change stylesheet or script version query strings consistently where relevant.

## Verify and publish

Preview with `python3 -m http.server 8000`. Check the homepage, Explore, About and the affected articles at narrow and wide widths. Verify links, image loading, topic navigation, field-note numbers and source credits. Ensure newer content is first and its homepage card matches the article.

The social publishing workflow runs the standard-library unit tests:

```sh
python3 -m unittest discover -s tests -v
```

Its CI runner installs ImageMagick and librsvg2-bin for image preparation. These are publishing tools, not site runtime requirements.

GitHub Pages deploys from `main` at `core.iiankehn.com`. Preserve `CNAME`. Verify that any new article is live after deployment. Only new article changes trigger automatic Threads distribution; don't duplicate those posts or change the integration's settings as routine site work. Use [Threads publishing](docs/threads.md) for validation, token handling and safe retries.
