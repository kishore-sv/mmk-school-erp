# MMK School ERP Blog (`blogs.mmkerp.com)

Fumadocs MDX-powered blog for school ERP articles, linked from [mmkerp.com](https://mmkerp.com).

## Development

```bash
bun install
bun dev
```

Open [http://localhost:3000](http://localhost:3000). Dev and production builds use **webpack** (`next dev --webpack` / `next build --webpack`) so Fumadocs MDX loaders work reliably on this stack.

## Environment

Copy `.env.example` to `.env.local`:

- `NEXT_PUBLIC_BLOG_URL=https://blogs.mmkerp.com` for canonical URLs, RSS, and sitemap in production.

## Content

Posts live in `content/blog/` as MDX with frontmatter (`title`, `description`, `date`, `author`). Order on the home page is controlled by `meta.json` and `date`.

## Features

- Fumadocs UI with the project **shadcn** theme (`fumadocs-ui/css/shadcn.css`)
- Page feedback on articles (`components/feedback`)
- `/rss.xml`, `/sitemap.xml`, `/robots.txt`
- Search API at `/api/search`