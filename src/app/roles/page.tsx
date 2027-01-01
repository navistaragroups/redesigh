import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { COPY } from "@/lib/copy";

export const metadata: Metadata = {
  title: COPY.titles.team,
  description: COPY.FAVES.body,
};

export default function RolesPage() {
  return (
    <main className="notion-sheet min-h-screen px-6 py-16 md:px-12">
      <div className="mx-auto max-w-4xl space-y-10">
        <Link
          href="/"
          className="mono inline-flex items-center gap-2 text-xs uppercase tracking-widest text-[var(--n-lilac)] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Break The Frame</span>
        </Link>

        <header className="space-y-3">
          <p className="mono text-xs uppercase tracking-[0.22em] text-[var(--n-lilac)]">
            {COPY.FAVES.kicker}
          </p>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
            People Building <span className="serif-em font-normal text-[var(--n-lilac)]">Navistara.</span>
          </h1>
          <p className="max-w-2xl text-sm text-[var(--n-muted)] sm:text-base">
            {COPY.FAVES.body}
          </p>
        </header>

        <div className="grid gap-6 sm:grid-cols-2">
          {COPY.TEAM.map((member) => (
            <article
              key={member.id}
              className="overflow-hidden rounded-2xl border border-[var(--n-line)] bg-[var(--n-raise)] shadow-sm"
            >
              <img
                src={member.photo}
                alt={member.name}
                className="h-72 w-full object-cover"
              />
              <div className="space-y-2 p-6">
                <span
                  className="mono inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-white"
                  style={{ backgroundColor: member.accent }}
                >
                  {member.department}
                </span>
                <h2 className="text-2xl font-bold">{member.name}</h2>
                <p className="text-sm font-medium text-[var(--n-lilac)]">{member.role}</p>
                <p className="text-sm leading-relaxed text-[var(--n-muted)]">
                  {member.intro}
                </p>
              </div>
            </article>
          ))}
        </div>

        <footer className="flex items-center gap-2 border-t border-[var(--n-line)] pt-6 text-xs text-[var(--n-muted)]">
          <ShieldCheck className="h-4 w-4 text-[var(--n-lilac)]" />
          <span>
            {COPY.SITE.name} · {COPY.SITE.udyam} · {COPY.SITE.address}
          </span>
        </footer>
      </div>
    </main>
  );
}
