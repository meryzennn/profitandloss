import Link from "next/link";

export default function TermsPage() {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 sm:px-6 py-10 text-neutral-100">
      <h1 className="text-3xl font-semibold tracking-tight">
        Terms of Service
      </h1>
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
          ZenPnL is provided "as-is" for informational and educational purposes
          only.{" "}
          <span className="italic text-neutral-400">
            This is not financial advice.
          </span>
        </p>

        <div className="space-y-2">
          <h2 className="text-lg font-semibold text-neutral-100">
            No Investment Advice
          </h2>
          <p>
            The information displayed may be delayed, incomplete, or differ from
            other sources. Investment decisions are the sole responsibility of
            the user.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-lg font-semibold text-neutral-100">
            Availability
          </h2>
          <p>
            We do not guarantee that the service will be available at all times.
            Third-party APIs may change or impose limits, which could result in
            data unavailability.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-lg font-semibold text-neutral-100">Contact</h2>
          <p>
            Contact:{" "}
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
