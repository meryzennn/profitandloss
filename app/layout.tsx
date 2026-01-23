import "./globals.css";
import CookieBanner from "@/app/components/CookieBanner";
import SiteFooter from "@/app/components/SiteFooter";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="id"
      className="dark"
      style={{ colorScheme: "dark" }}
      suppressHydrationWarning
    >
      <body className="min-h-screen bg-neutral-950 text-neutral-100 antialiased">
        {children}
        <SiteFooter />
        <CookieBanner />
      </body>
    </html>
  );
}
