import Link from "next/link";

/**
 * Reached only by requests the locale proxy does not handle, such as a missing file-like path.
 * Localized "page not found" screens live in `app/[locale]/not-found.tsx`.
 */
export default function GlobalNotFound() {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#f7f5f0", color: "#1c1b19" }}>
        <main style={{ textAlign: "center", padding: "2rem" }}>
          <p style={{ fontSize: "0.75rem", letterSpacing: "0.14em", textTransform: "uppercase", color: "#6b675f" }}>404</p>
          <h1 style={{ fontWeight: 500 }}>Page not found</h1>
          <Link href="/" style={{ color: "#a8340d" }}>MallByte home</Link>
        </main>
      </body>
    </html>
  );
}
