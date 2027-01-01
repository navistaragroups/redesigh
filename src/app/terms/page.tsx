import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";
import { COPY } from "@/lib/copy";

export const metadata: Metadata = {
  title: `Terms & Conditions - ${COPY.SITE.name}`,
  description: `Terms and conditions for ${COPY.SITE.name}.`,
};

export default function TermsPage() {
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
            <FileText className="h-3.5 w-3.5" />
            <span>Terms &amp; Conditions</span>
          </span>
          <h1 className="text-4xl font-bold tracking-tight">Terms &amp; Conditions</h1>

          <section className="space-y-2 text-sm leading-relaxed text-[var(--n-muted)]">
            <h2 className="text-lg font-semibold text-[var(--n-fg)]">1. Enterprise Information</h2>
            <p>
              This website is operated by {COPY.SITE.name} ({COPY.SITE.udyam}), a registered Micro Enterprise (Services) located in {COPY.SITE.address}.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[var(--n-muted)]">
            <h2 className="text-lg font-semibold text-[var(--n-fg)]">2. Conceptual Visualizations &amp; Initiatives</h2>
            <p>
              3D studio, tower, and regional visualizations represent the creative and architectural vision of {COPY.SITE.name}. Initiative statuses (such as JORA and Navistara Visuals) reflect published enterprise milestones.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[var(--n-muted)]">
            <h2 className="text-lg font-semibold text-[var(--n-fg)]">3. Inquiries</h2>
            <p>
              Direct all official inquiries to{" "}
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
