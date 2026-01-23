import Link from "next/link";

export default function TermsPage() {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 sm:px-6 py-10 text-neutral-100">
      <h1 className="text-3xl font-semibold tracking-tight">
        Terms of Service
      </h1>
      <p className="mt-2 text-sm text-neutral-400">
        Terakhir diperbarui: {new Date().toLocaleDateString("id-ID")}
      </p>

      <div className="mt-8 space-y-6 text-sm text-neutral-300 leading-relaxed">
        <p>
          ZenDash disediakan “as-is” untuk tujuan informasi dan edukasi.{" "}
          <span className="italic text-neutral-400">
            Bukan financial advice.
          </span>
        </p>

        <div className="space-y-2">
          <h2 className="text-lg font-semibold text-neutral-100">
            No Investment Advice
          </h2>
          <p>
            Informasi yang ditampilkan dapat terlambat, tidak lengkap, atau
            berbeda dari sumber lain. Keputusan investasi sepenuhnya tanggung
            jawab pengguna.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-lg font-semibold text-neutral-100">
            Availability
          </h2>
          <p>
            Kami tidak menjamin layanan selalu tersedia. API pihak ketiga dapat
            berubah/limit dan menyebabkan data tidak muncul.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-lg font-semibold text-neutral-100">Contact</h2>
          <p>
            Kontak:{" "}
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
            ← Back to ZenDash
          </Link>
        </p>
      </div>
    </main>
  );
}
