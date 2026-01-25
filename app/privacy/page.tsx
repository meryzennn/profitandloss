import Link from "next/link";

export default function PrivacyPage() {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 sm:px-6 py-10 text-neutral-100">
      <h1 className="text-3xl font-semibold tracking-tight">Privacy Policy</h1>
      <p className="mt-2 text-sm text-neutral-400">
        Last updated:{" "}
        {new Date().toLocaleDateString("en-US", {
          year: "numeric",
          month: "long",
          day: "numeric",
        })}
      </p>

      <div className="mt-8 space-y-6 text-sm text-neutral-300 leading-relaxed">
        <p>
          ZenPnL is a web tool for viewing charts, calculating PnL, and reading
          news. We do not request sensitive personal data (such as government
          IDs, bank accounts, etc.).
        </p>

        <div className="space-y-2">
          <h2 className="text-lg font-semibold text-neutral-100">Cookies</h2>
          <p>
            We use cookies to store preferences, such as your cookie consent
            status. ZenPnL also sends requests to third-party services for
            market and news data; these services may have their own privacy
            policies.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-lg font-semibold text-neutral-100">
            Third-party Services
          </h2>
          <p>
            Market data and news are sourced from third parties. We do not
            control how these third parties process their data. ZenPnL displays
            these results for informational purposes only.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-lg font-semibold text-neutral-100">Contact</h2>
          <p>
            If you have any questions, please contact:{" "}
            <a
              className="text-sky-300 hover:underline"
              href="mailto:me.ryzennn@gmail.com"
            >
              me.ryzennn@gmail.com
            </a>
            .
          </p>
        </div>

        <p className="text-neutral-500">
          <Link href="/" className="text-sky-300 hover:underline">
            ← Back to ZenPnL
          </Link>
        </p>
      </div>
    </main>
  );
}
