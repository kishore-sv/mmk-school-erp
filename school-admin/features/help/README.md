# School Admin — Help & Documentation (front-end)

```
help/
  api.ts                 # Help CMS API client
  index.ts               # Page exports for Next.js routes
  config/
    article-media.config.ts   # Per-article video/media (add mediaSource per slug)
    category-order.ts         # Help landing category card order
    school-setup-article-order.ts
  lib/
    article-media.ts          # Resolve config → video block props
    resolve-media-url.ts      # mediaSource → playable URL
    video-playback.ts         # HTML5 vs Google Drive
  components/
    help-center.tsx
    help-article-page.tsx
    help-category-page.tsx
    help-article-video.tsx
    help-video-player.tsx
    help-markdown.tsx
```

To attach a tutorial video to an article, set `mediaSource` (and optional `videoTitle`, `videoDescription`, `posterSource`) in `config/article-media.config.ts` under `MEDIA_OVERRIDES`. Articles without `mediaSource` do not show a video block.