import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Shield } from "lucide-react";
import { COPY } from "@/lib/copy";

export const metadata: Metadata = {
  title: `Privacy Policy - ${COPY.SITE.name}`,
  description: `Privacy policy for ${COPY.SITE.name} (${COPY.SITE.address}).`,
};

export default function PrivacyPage() {
  return (
    <main className="notion-sheet min-h-screen px-6 py-16 md:px-12">
      <div className="mx-auto max-w-3xl space-y-8">
        <Link
          href="/"
          className="mono inline-flex items-center gap-2 text-xs uppercase tracking-widest text-[var(--n-lilac)] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Home</span>
        </Link>

        <article className="space-y-6 rounded-3xl border border-[var(--n-line)] bg-[var(--n-raise)] p-8 md:p-12">
          <span className="mono inline-flex items-center gap-2 rounded-full bg-[var(--n-chip)] px-3 py-1 text-xs font-medium uppercase tracking-widest text-[var(--n-lilac)]">
            <Shield className="h-3.5 w-3.5" />
            <span>Privacy Policy</span>
          </span>
          <h1 className="text-4xl font-bold tracking-tight">Privacy Policy</h1>
          <p className="text-sm text-[var(--n-muted)]">
            Effective for {COPY.SITE.name} ({COPY.SITE.udyam} · {COPY.SITE.address})
          </p>

          <section className="space-y-2 text-sm leading-relaxed text-[var(--n-muted)]">
            <h2 className="text-lg font-semibold text-[var(--n-fg)]">1. Information We Collect</h2>
            <p>
              When you submit an inquiry through our contact portal, we collect your name, email address, optional phone number, company name, selected division, and inquiry message solely to respond to your request.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[var(--n-muted)]">
            <h2 className="text-lg font-semibold text-[var(--n-fg)]">2. Local Preferences &amp; Telemetry</h2>
            <p>
              Your light/dark display preference is stored locally in session storage (<code>navistara-dark</code>). When viewing the Earth globe stage, anonymous aggregate presence coordinates may be exchanged with <code>/api/together</code> without personal identifiers.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[var(--n-muted)]">
            <h2 className="text-lg font-semibold text-[var(--n-fg)]">3. Contact</h2>
            <p>
              For privacy questions, write to{" "}
              <a href={`mailto:${COPY.SITE.email}`} className="text-[var(--n-lilac)] hover:underline">
                {COPY.SITE.email}
              </a>.
            </p>
          </section>
        </article>
      </div>
    </main>
  );
}
