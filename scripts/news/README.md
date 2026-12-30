# NEO News release pipeline

This folder publishes the daily NEO news feed used by the wallet's 学院/新闻 pages.

- Sources: public RSS feeds plus public Telegram channels, covering Chinese and English blockchain and AI-computing news.
- Selection: OpenAI-compatible/GitHub Models free endpoint when available, with a deterministic keyword fallback. The AI only selects and classifies items; it does not rewrite or translate titles or summaries.
- Storage: one GitHub Release per run (tag prefix `news-`). The release body contains a readable digest and an HTML-comment JSON block. The wallet reads the JSON block and keeps every historical item.
- Images: RSS/Telegram images are kept where present; article page metadata is used only for non-Google/non-Telegram links. Items without a usable image get a local category fallback in the app.
- Safety: news releases use `make_latest=false`, so they never replace the wallet update release and never appear in the wallet announcement feed.

The workflow runs twice a day at 08:17 and 20:17 Beijing time and can also be started from the Actions tab. No extra secrets are required; the workflow uses the repository `GITHUB_TOKEN`. Optional environment values:

- `NEWS_AI_MODEL` (default `openai/gpt-4o-mini`)
- `NEWS_AI_ENDPOINT` (default `https://models.github.ai/inference`)
- `NEWS_MAX_ITEMS` (default `10`)
- `NEWS_MAX_AGE_DAYS` (default `14`)
