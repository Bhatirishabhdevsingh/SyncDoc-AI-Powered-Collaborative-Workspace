import Link from "next/link";

const footerLinks = [
  { label: "About Developer", href: "/developer" },
  { label: "Portfolio", href: "https://rishabhdevsingh.netlify.app", external: true }
];

export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden border-t border-slate-900/10 bg-slate-950 text-white">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-[radial-gradient(circle_at_top,rgba(56,189,248,0.18),transparent_62%)]" />
      <div className="pointer-events-none absolute bottom-0 right-0 h-36 w-36 rounded-full bg-orange-400/10 blur-3xl" />

      <div className="relative mx-auto max-w-7xl px-4 py-5 md:px-8 md:py-6">
        <div
          className="reveal-up rounded-[1.75rem] border border-white/10 bg-white/[0.04] px-4 py-4 backdrop-blur md:px-6"
          style={{ ["--enter-delay" as string]: "80ms" }}
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400 to-cyan-300 text-sm font-semibold text-slate-950 shadow-lg shadow-sky-500/20">
                SD
              </div>
              <div>
                <p className="font-display text-lg font-semibold">SyncDoc</p>
                <p className="text-xs text-slate-400 md:text-sm">
                  Compact workspace footer with direct developer access.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {footerLinks.map((item) =>
                item.external ? (
                  <a
                    key={item.label}
                    className="inline-flex items-center justify-center rounded-full border border-white/10 bg-black/20 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-sky-300 hover:text-white md:text-sm"
                    href={item.href}
                    rel="noreferrer"
                    target="_blank"
                  >
                    {item.label}
                  </a>
                ) : (
                  <Link
                    key={item.label}
                    className={`inline-flex items-center justify-center rounded-full px-3 py-2 text-xs font-medium transition md:text-sm ${
                      item.label === "About Developer"
                        ? "bg-white text-slate-950 hover:bg-slate-100"
                        : "border border-white/10 bg-black/20 text-slate-200 hover:border-sky-300 hover:text-white"
                    }`}
                    href={item.href}
                  >
                    {item.label}
                  </Link>
                )
              )}
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-2 border-t border-white/10 pt-3 text-xs text-slate-400 md:flex-row md:items-center md:justify-between md:text-sm">
            <p>SyncDoc by Rishabhadev Singh</p>
            <p>Realtime docs, chat, and AI in one cleaner flow.</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
