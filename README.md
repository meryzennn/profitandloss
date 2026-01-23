
# ZenDash

ZenDash is a lightweight dashboard for Indonesian stocks (IDX) that combines an embedded TradingView chart, a PnL calculator, and a news feed in one place.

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

```bash
pnpm install
## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
