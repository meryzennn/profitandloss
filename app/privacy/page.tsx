import Link from "next/link";

export default function PrivacyPage() {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 sm:px-6 py-10 text-neutral-100">
      <h1 className="text-3xl font-semibold tracking-tight">Privacy Policy</h1>
      <p className="mt-2 text-sm text-neutral-400">
        Terakhir diperbarui: {new Date().toLocaleDateString("id-ID")}
      </p>

      <div className="mt-8 space-y-6 text-sm text-neutral-300 leading-relaxed">
        <p>
          ZenDash adalah web tools untuk melihat chart, menghitung PnL, dan
          membaca berita. Kami tidak meminta data sensitif (KTP, rekening, dsb).
        </p>

        <div className="space-y-2">
          <h2 className="text-lg font-semibold text-neutral-100">Cookies</h2>
          <p>
            Kami menggunakan cookies untuk menyimpan preferensi seperti status
            persetujuan cookie (cookie consent). ZenDash juga melakukan request
            ke layanan pihak ketiga untuk data market/news; layanan tersebut
            mungkin memiliki kebijakan sendiri.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-lg font-semibold text-neutral-100">
            Third-party Services
          </h2>
          <p>
            Data market & berita dapat berasal dari pihak ketiga. Kami tidak
            mengontrol bagaimana pihak ketiga memproses data mereka. ZenDash
            hanya menampilkan hasil untuk tujuan informasi.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-lg font-semibold text-neutral-100">Contact</h2>
          <p>
            Jika ada pertanyaan, kontak:{" "}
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
