import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Mail } from "lucide-react";
import { COPY } from "@/lib/copy";

export const metadata: Metadata = {
  title: `Careers - ${COPY.SITE.name}`,
  description:
    "Grow with the Navistara Groups ecosystem across technology, creative media, and logistics from Tamil Nadu.",
};

export default function CareersPage() {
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
          <span className="mono inline-block rounded-full bg-[var(--n-chip)] px-3 py-1 text-xs font-medium uppercase tracking-widest text-[var(--n-lilac)]">
            Careers &amp; Collaboration
          </span>
          <h1 className="text-4xl font-bold tracking-tight">
            Grow With the <span className="serif-em font-normal text-[var(--n-lilac)]">Ecosystem.</span>
          </h1>
          <p className="text-base leading-relaxed text-[var(--n-muted)]">
            As {COPY.SITE.name} expands across software engineering (Navistara Technologies), logistics (Navistara Logistics), and emerging visual media initiatives (JORA &amp; Navistara Visuals), we welcome inquiries from builders, designers, and strategic collaborators.
          </p>
          <div className="rounded-2xl border border-[var(--n-line)] bg-[var(--n-bg)] p-5 text-sm">
            <div className="font-semibold">Send your portfolio or inquiry</div>
            <p className="mt-1 text-[var(--n-muted)]">
              Include your area of interest (Software Engineering, WebGL/3D, Visual Design, or Logistics Operations).
            </p>
            <a
              href={`mailto:${COPY.SITE.email}?subject=${encodeURIComponent("[Careers / Collaboration] ")}`}
              className="mono mt-3 inline-flex items-center gap-2 text-xs font-semibold text-[var(--n-lilac)] hover:underline"
            >
              <Mail className="h-3.5 w-3.5" />
              <span>{COPY.SITE.email}</span>
            </a>
          </div>
        </article>
      </div>
    </main>
  );
}
