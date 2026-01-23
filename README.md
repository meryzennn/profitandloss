# ZenPnL

ZenPnL is a lightweight dashboard for Indonesian stocks (IDX) that combines an embedded TradingView chart, a PnL calculator, and a news feed in one place.

This project is built for convenience and UI/UX experimentation. It is not financial advice.

## Features

- TradingView chart embed (IDX symbols)
- Realtime-ish quotes (polling) and key stats panel
- Market ticker marquee with auto-refresh
- PnL calculator (basic buy/sell inputs)
- News feed (sorted by newest)
- Responsive layout optimized for desktop and mobile
- Cookie banner + Privacy/Terms pages support
- SEO-ready metadata, OpenGraph/Twitter images, sitemap, robots

## Tech Stack

- Next.js (App Router) + TypeScript
- Tailwind CSS
- SWR (data fetching + refresh)
- TradingView Widget
- Yahoo Finance endpoints (unofficial, best-effort)

## Getting Started

### 1) Install dependencies

Using pnpm:

    pnpm install

Or npm:

    npm install

### 2) Run the dev server

    pnpm dev
    # or
    npm run dev

Open http://localhost:3000

## Environment Variables

Create a .env.local file (optional, recommended for correct canonical URLs):

    NEXT_PUBLIC_SITE_URL=http://localhost:3000

On Vercel, set:

    NEXT_PUBLIC_SITE_URL=https://your-domain.vercel.app

## Deployment (Vercel)

1. Push the repo to GitHub
2. Import the project in Vercel
3. Add environment variable NEXT_PUBLIC_SITE_URL
4. Deploy

### Notes about Yahoo Finance

This app uses public Yahoo endpoints. They are unofficial and can sometimes throttle or block requests in serverless environments.

What ZenPnL does to reduce issues:
- Uses polling intervals instead of aggressive streaming
- Uses caching where appropriate
- Uses fallback UI states when data is temporarily unavailable

If you see empty ticker data or intermittent failures on Vercel:
- Reduce refresh frequency
- Ensure routes are dynamic where needed
- Consider adding your own proxy or a paid market data provider for reliability

## SEO / Social Preview

ZenPnL uses Next.js Metadata API:
- app/layout.tsx defines metadata, OpenGraph, Twitter, icons
- app/opengraph-image.tsx generates a dynamic OG image
- app/sitemap.ts and app/robots.ts enable indexing

## Disclaimer

ZenPnL is provided “as is” for educational and informational purposes only.
It does not provide financial, investment, or trading advice.

## Author

Built by **0x5zen**  
Website: https://0x5zen.vercel.app/

## License
MIT