# NEO News release pipeline

This folder publishes the daily NEO news feed used by the wallet's 学院/新闻 pages.

- Sources: public RSS feeds plus public Telegram channels, covering Chinese and English blockchain and AI-computing news.
- Selection: a keyless free LLM via `llmf` by default, with optional Gemini/Pollinations keys and a deterministic keyword fallback. The AI only selects and classifies items; it does not rewrite or translate titles or summaries. GitHub Models was retired in July 2026 and is not used.
- Storage: one GitHub Release per run (tag prefix `news-`) holds the feed metadata and a readable digest. Full article text and downloaded article images are committed to the `news-assets` branch and referenced by CORS-friendly raw GitHub URLs; the wallet reads those assets on demand and can cache them offline.
- Images: RSS/Telegram images are kept where present; article page metadata is used only for non-Google/non-Telegram links. Items without a usable image get a local category fallback in the app.
- Safety: news releases use `make_latest=false`, so they never replace the wallet update release and never appear in the wallet announcement feed.

The workflow runs every 3 hours (8 times a day) and can also be started from the Actions tab. It works without any extra secrets using the repository `GITHUB_TOKEN`. The keyless LLM uses public no-key endpoints, so only public news titles/summaries are sent to it; if those endpoints are unavailable the pipeline automatically falls back to keyword classification. No Gemini key is required. Optional environment values:

- `NEWS_AI_KEYLESS_ENABLED` (default `1`) and `NEWS_AI_KEYLESS_MODEL` (default `fast`)
- `GEMINI_API_KEY` / `NEWS_GEMINI_MODEL` (optional, default `gemini-2.0-flash`)
- `POLLINATIONS_API_KEY` / `NEWS_POLLINATIONS_MODEL` (optional, default `openai/gpt-5.4-nano`)
- `NEWS_AI_ENDPOINT` and `NEWS_AI_API_KEY` for any OpenAI-compatible provider
- `NEWS_MAX_ITEMS` (default `10`)
- `NEWS_MAX_AGE_DAYS` (default `14`)
