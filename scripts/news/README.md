# NEO News release pipeline

This folder publishes the daily NEO news feed used by the wallet's 学院/新闻 pages.

- Sources: public RSS feeds plus public Telegram channels, covering Chinese and English blockchain and AI-computing news.
- Selection: optional AI via Gemini or Pollinations free tiers, with a deterministic keyword fallback. The AI only selects and classifies items; it does not rewrite or translate titles or summaries. GitHub Models was retired in July 2026 and is not used.
- Storage: one GitHub Release per run (tag prefix `news-`). The release body contains a readable digest and an HTML-comment JSON block. The wallet reads the JSON block and keeps every historical item.
- Images: RSS/Telegram images are kept where present; article page metadata is used only for non-Google/non-Telegram links. Items without a usable image get a local category fallback in the app.
- Safety: news releases use `make_latest=false`, so they never replace the wallet update release and never appear in the wallet announcement feed.

The workflow runs twice a day at 08:17 and 20:17 Beijing time and can also be started from the Actions tab. It works without any extra secrets using the repository `GITHUB_TOKEN`; the AI selector is optional and falls back to keyword classification. To enable free AI selection, add a repository secret `GEMINI_API_KEY` (Google AI Studio free tier) or `POLLINATIONS_API_KEY`. Optional environment values:

- `NEWS_GEMINI_MODEL` (default `gemini-2.0-flash`)
- `NEWS_POLLINATIONS_MODEL` (default `openai/gpt-5.4-nano`)
- `NEWS_AI_ENDPOINT` and `NEWS_AI_API_KEY` for any OpenAI-compatible provider
- `NEWS_MAX_ITEMS` (default `10`)
- `NEWS_MAX_AGE_DAYS` (default `14`)
