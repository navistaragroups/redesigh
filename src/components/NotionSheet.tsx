"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight, CheckCircle2, ExternalLink, MapPin, ShieldCheck } from "lucide-react";
import { COPY } from "@/lib/copy";

interface NotionSheetProps {
  onJumpTo3D: (segId?: string) => void;
  onOpenContact: () => void;
}

export function NotionSheet({ onJumpTo3D, onOpenContact }: NotionSheetProps) {
  return (
    <div className="notion-sheet relative z-20 min-h-screen transition-colors duration-300">
      {/* Curved Violet Horizon Hero matching FAVE's opening 2D frame */}
      <section className="relative overflow-hidden px-6 pt-28 pb-20 md:px-12">
        <div
          aria-hidden="true"
          className="horizon-pulse pointer-events-none absolute inset-x-0 -top-24 h-[440px] bg-[radial-gradient(ellipse_85%_60%_at_50%_68%,rgba(104,53,252,0.52),rgba(67,29,182,0.18)_52%,transparent_75%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-[290px] h-[900px] w-[200vw] -translate-x-1/2 rounded-[100%] border-t-2 border-[var(--n-lilac)]/70 shadow-[0_-18px_60px_rgba(104,53,252,0.45)]"
        />

        <div className="relative mx-auto max-w-4xl text-center">
          <p className="mono text-xs uppercase tracking-[0.26em] text-[var(--n-muted)]">
            NAVISTARA GROUPS · COIMBATORE, TAMIL NADU, INDIA
          </p>
          <h1 className="serif-em mt-5 text-5xl leading-[1.03] tracking-tight sm:text-7xl">
            Scroll to
            <br />
            Break The Frame.
          </h1>

          {/* Circular emblem overlapping horizon like FAVE's hero badge */}
          <div className="mt-10 flex flex-col items-center gap-5 sm:flex-row sm:justify-center sm:gap-8">
            <div className="flex h-24 w-24 items-center justify-center rounded-full border border-[var(--n-line)] bg-white p-2 shadow-xl">
              <img
                src="/images/navistara-logo.webp"
                alt="NAVISTARA GROUPS logo"
                className="h-full w-full rounded-full object-cover"
              />
            </div>
            <div className="max-w-md text-center sm:text-left">
              <p className="text-xl font-bold tracking-tight sm:text-2xl">
                One Vision. Infinite <span className="serif-em font-normal text-[var(--n-lilac)]">Possibilities.</span>
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--n-muted)]">
                Building Tomorrow, Beyond Boundaries. Scroll down to break out of this 2D page into the Navistara 3D Studio, Tamil Nadu, and Earth.
              </p>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onJumpTo3D("office")}
              className="mono inline-flex items-center gap-2 rounded-full bg-[#6835fc] px-5 py-2.5 text-xs font-medium uppercase tracking-widest text-white shadow-lg shadow-[#6835fc]/30 transition hover:bg-[#431db6]"
            >
              <span>Enter 3D Studio</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onOpenContact}
              className="mono inline-flex items-center gap-2 rounded-full border border-[var(--n-line)] bg-[var(--n-raise)] px-5 py-2.5 text-xs font-medium uppercase tracking-widest text-[var(--n-fg)] transition hover:border-[var(--n-lilac)]"
            >
              <span>Partner With Us</span>
            </button>
          </div>

          {/* FAVE-style monochrome editorial team illustration anchored below hero */}
          <div className="mx-auto mt-10 max-w-md overflow-hidden rounded-2xl border border-[var(--n-line)]/50">
            <img
              src="/images/navistara-team-art.jpg"
              alt="Navistara Groups monochrome team illustration"
              className="w-full object-cover transition duration-300 [html[data-theme=light]_&]:invert"
            />
          </div>
        </div>
      </section>

      {/* Notion-style Structured Enterprise Document */}
      <div className="mx-auto max-w-4xl space-y-14 px-6 pb-28 md:px-10">
        {/* Callout Quote */}
        <blockquote className="rounded-2xl border border-[var(--n-line)] bg-[var(--n-raise)] p-6 shadow-sm">
          <div className="flex items-start gap-3">
            <span className="text-xl" aria-hidden="true">💡</span>
            <p className="text-base leading-relaxed text-[var(--n-fg)]">
              <span className="font-medium">
                {COPY.FOUNDER_NOTE.message}
              </span>{" "}
              <span className="text-[var(--n-muted)]">
                — {COPY.FOUNDER_NOTE.name}, {COPY.FOUNDER_NOTE.designation}
              </span>
            </p>
          </div>
        </blockquote>

        {/* About & Verified Stats */}
        <section id="about-sheet" className="space-y-5">
          <div className="flex items-center justify-between border-b border-[var(--n-line)] pb-2">
            <h2 className="text-xl font-bold tracking-tight">About Navistara Groups 👀</h2>
            <button
              type="button"
              onClick={() => onJumpTo3D("about")}
              className="mono text-xs text-[var(--n-lilac)] hover:underline"
            >
              View in 3D →
            </button>
          </div>
          <div className="space-y-3 text-sm leading-relaxed text-[var(--n-muted)] sm:text-base">
            {COPY.ABOUT.paragraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {COPY.ABOUT.stats.map((s) => (
              <div
                key={s.n}
                className="rounded-xl border border-[var(--n-line)] bg-[var(--n-raise)] p-4"
              >
                <div className="text-2xl font-bold text-[var(--n-lilac)]">{s.n}</div>
                <div className="mt-1 text-xs leading-snug text-[var(--n-muted)]">{s.l}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Published Business Divisions */}
        <section id="divisions-sheet" className="space-y-5">
          <div className="flex items-center justify-between border-b border-[var(--n-line)] pb-2">
            <h2 className="text-xl font-bold tracking-tight">Business Ecosystem 🧩</h2>
            <span className="mono text-xs text-[var(--n-muted)]">2 Published Divisions</span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {COPY.DIVISIONS.map((div) => (
              <div
                key={div.id}
                className="rounded-2xl border border-[var(--n-line)] bg-[var(--n-raise)] p-5 transition hover:border-[var(--n-lilac)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="mono text-xs font-semibold text-[var(--n-lilac)]">
                    DIVISION {div.code}
                  </span>
                  <span className="mono rounded-full bg-[var(--n-chip)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--n-lilac)]">
                    {div.classifications.join(" · ")}
                  </span>
                </div>
                <h3 className="mt-3 text-lg font-bold">{div.name}</h3>
                <p className="serif-em text-sm text-[var(--n-lilac)]">{div.tagline}</p>
                <p className="mt-2 text-sm text-[var(--n-muted)]">{div.description}</p>
                <ul className="mt-3 space-y-1.5 text-xs text-[var(--n-fg)]">
                  {div.highlights.map((h) => (
                    <li key={h} className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--n-lilac)]" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* Published Initiatives & Projects */}
        <section id="projects-sheet" className="space-y-5">
          <div className="flex items-center justify-between border-b border-[var(--n-line)] pb-2">
            <h2 className="text-xl font-bold tracking-tight">Innovation &amp; Projects 🚀</h2>
            <button
              type="button"
              onClick={() => onJumpTo3D("projects")}
              className="mono text-xs text-[var(--n-lilac)] hover:underline"
            >
              Inspect in 3D →
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {COPY.PROJECTS.map((proj) => (
              <div
                key={proj.id}
                className="rounded-2xl border border-[var(--n-line)] bg-[var(--n-raise)] p-5"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="mono rounded bg-[var(--n-chip)] px-2 py-0.5 text-[11px] font-semibold text-[var(--n-lilac)]">
                    #{proj.year}
                  </span>
                  <span className="mono text-[11px] text-[var(--n-muted)]">
                    {proj.division}
                  </span>
                </div>
                <h3 className="mt-2.5 text-lg font-bold">{proj.name}</h3>
                <p className="text-xs font-medium text-[var(--n-lilac)]">{proj.subtitle}</p>
                <p className="mt-2 text-sm text-[var(--n-muted)]">{proj.desc}</p>
                <ul className="mt-3 space-y-1 text-xs text-[var(--n-muted)]">
                  {proj.objectives.map((obj) => (
                    <li key={obj}>• {obj}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* Vision, Mission & Core Values */}
        <section id="vision-sheet" className="space-y-5">
          <div className="flex items-center justify-between border-b border-[var(--n-line)] pb-2">
            <h2 className="text-xl font-bold tracking-tight">Vision, Mission &amp; Core Values ✨</h2>
            <button
              type="button"
              onClick={() => onJumpTo3D("people")}
              className="mono text-xs text-[var(--n-lilac)] hover:underline"
            >
              View 3D Monument →
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-[var(--n-line)] bg-[var(--n-raise)] p-5">
              <div className="mono text-xs uppercase tracking-wider text-[var(--n-lilac)]">
                Our Vision
              </div>
              <p className="mt-2 text-sm leading-relaxed">{COPY.PHILOSOPHY_COPY.vision}</p>
            </div>
            <div className="rounded-xl border border-[var(--n-line)] bg-[var(--n-raise)] p-5">
              <div className="mono text-xs uppercase tracking-wider text-[var(--n-lilac)]">
                Our Mission
              </div>
              <p className="mt-2 text-sm leading-relaxed">{COPY.PHILOSOPHY_COPY.mission}</p>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {COPY.VALUES.map((val) => (
              <div
                key={val.name}
                className="rounded-xl border border-[var(--n-line)] bg-[var(--n-raise)] p-4"
              >
                <div className="text-sm font-semibold">{val.name}</div>
                <p className="mt-1 text-xs leading-relaxed text-[var(--n-muted)]">
                  {val.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Leadership & Team */}
        <section id="team-sheet" className="space-y-5">
          <div className="flex items-center justify-between border-b border-[var(--n-line)] pb-2">
            <h2 className="text-xl font-bold tracking-tight">People Building Navistara 🙌</h2>
            <Link href="/roles" className="mono text-xs text-[var(--n-lilac)] hover:underline">
              All Roles →
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {COPY.TEAM.map((member) => (
              <div
                key={member.id}
                className="flex items-center gap-4 rounded-2xl border border-[var(--n-line)] bg-[var(--n-raise)] p-4"
              >
                <img
                  src={member.photo}
                  alt={member.name}
                  className="h-20 w-20 shrink-0 rounded-xl object-cover"
                />
                <div>
                  <span
                    className="mono inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white"
                    style={{ backgroundColor: member.accent }}
                  >
                    {member.department}
                  </span>
                  <h3 className="mt-1.5 text-base font-bold">{member.name}</h3>
                  <p className="text-xs font-medium text-[var(--n-lilac)]">{member.role}</p>
                  <p className="mt-1 text-xs text-[var(--n-muted)]">{member.intro}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Verified Enterprise Registration & Contact */}
        <section id="registration-sheet" className="space-y-5">
          <div className="flex items-center justify-between border-b border-[var(--n-line)] pb-2">
            <h2 className="text-xl font-bold tracking-tight">
              Verified Registration &amp; Contact 🏛️
            </h2>
          </div>
          <div className="grid gap-4 rounded-2xl border border-[var(--n-line)] bg-[var(--n-raise)] p-6 sm:grid-cols-2">
            <div className="space-y-2 text-sm">
              <div className="flex items-center gap-2 font-semibold text-[var(--n-lilac)]">
                <ShieldCheck className="h-4 w-4" />
                <span>{COPY.SITE.udyam}</span>
              </div>
              <p className="text-[var(--n-muted)]">
                {COPY.SITE.classification} · Registered {COPY.SITE.registeredDate} · Udyam {COPY.SITE.udyamDate}
              </p>
              <p className="flex items-center gap-1.5 text-xs text-[var(--n-muted)]">
                <MapPin className="h-3.5 w-3.5 text-[var(--n-lilac)]" />
                <span>{COPY.SITE.address}</span>
              </p>
              <a
                href={COPY.SITE.verificationUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mono inline-flex items-center gap-1.5 pt-1 text-xs text-[var(--n-lilac)] hover:underline"
              >
                <span>Verify on Udyam Portal</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <div className="flex flex-col justify-between gap-3 sm:items-end sm:text-right">
              <div>
                <div className="mono text-xs uppercase tracking-wider text-[var(--n-muted)]">
                  Direct Email
                </div>
                <a
                  href={`mailto:${COPY.SITE.email}`}
                  className="text-base font-semibold text-[var(--n-fg)] hover:text-[var(--n-lilac)]"
                >
                  {COPY.SITE.email}
                </a>
              </div>
              <div className="flex flex-wrap gap-3 text-xs text-[var(--n-muted)]">
                <Link href="/careers" className="hover:text-[var(--n-lilac)]">Careers</Link>
                <Link href="/privacy" className="hover:text-[var(--n-lilac)]">Privacy</Link>
                <Link href="/terms" className="hover:text-[var(--n-lilac)]">Terms</Link>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
