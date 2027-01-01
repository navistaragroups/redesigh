"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Lenis from "lenis";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ExternalLink,
  Mail,
  MapPin,
  Menu,
  Moon,
  RotateCcw,
  ShieldCheck,
  Sun,
  X,
} from "lucide-react";
import {
  COPY,
  ComputedSegment,
  ROUTE_SPOTS,
  SEGMENT_INDEX,
  SegmentId,
  computeSegments,
  locateSegment,
} from "@/lib/copy";
import { NavistaraSceneEngine, detectGpu } from "@/lib/sceneEngine";
import { NotionSheet } from "./NotionSheet";

interface ExperienceShellProps {
  initialSlug?: string | null;
}

export function ExperienceShell({ initialSlug = null }: ExperienceShellProps) {
  const [dark, setDark] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [contactModal, setContactModal] = useState(false);
  const [seg, setSeg] = useState<SegmentId>("page");
  const [progress, setProgress] = useState(0);
  const [lap, setLap] = useState(1);
  const [activePill, setActivePill] = useState<"red" | "blue" | null>(null);
  const [selectedTeam, setSelectedTeam] = useState(0);
  const [glFailed, setGlFailed] = useState(false);
  const [glDiag, setGlDiag] = useState<string>("");

  // Contact form state
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [division, setDivision] = useState("Navistara Technologies");
  const [message, setMessage] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const formLoadedAtRef = useRef<number>(Date.now());

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<NavistaraSceneEngine | null>(null);
  const lenisRef = useRef<Lenis | null>(null);
  const segsRef = useRef<ComputedSegment[]>([]);
  const totalHeightRef = useRef<number>(12000);
  const togetherSentRef = useRef<boolean>(false);

  // Sync theme with sessionStorage + <html data-theme>
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem("navistara-dark");
      if (saved === "false") {
        setDark(false);
        document.documentElement.dataset.theme = "light";
      } else {
        setDark(true);
        document.documentElement.dataset.theme = "dark";
      }
    } catch {
      document.documentElement.dataset.theme = "dark";
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setDark((prev) => {
      const next = !prev;
      document.documentElement.dataset.theme = next ? "dark" : "light";
      try {
        sessionStorage.setItem("navistara-dark", String(next));
      } catch {
        // ignore
      }
      engineRef.current?.applyTheme(next);
      return next;
    });
  }, []);

  const recomputeTimeline = useCallback(() => {
    const pageH = sheetRef.current?.offsetHeight || window.innerHeight * 2.2;
    const unitPx = Math.max(420, Math.round(window.innerHeight * 0.62));
    const segs = computeSegments(pageH, unitPx);
    segsRef.current = segs;
    totalHeightRef.current = segs[segs.length - 1]?.end || 12000;
    return segs;
  }, []);

  const jumpToSegment = useCallback(
    (targetSeg: SegmentId, fraction = 0.25) => {
      const segs = segsRef.current.length ? segsRef.current : recomputeTimeline();
      const found = segs.find((s) => s.id === targetSeg);
      if (!found) return;
      const y = found.start + (found.end - found.start) * fraction;
      setMenuOpen(false);
      if (lenisRef.current) {
        lenisRef.current.scrollTo(y, { duration: 1.3 });
      } else {
        window.scrollTo({ top: y, behavior: "smooth" });
      }
    },
    [recomputeTimeline]
  );

  // Initialize WebGL Scene Engine
  useEffect(() => {
    if (!canvasRef.current) return;
    const gpu = detectGpu();
    if (gpu.soft) {
      setGlFailed(true);
      return;
    }

    let engine: NavistaraSceneEngine | null = null;
    try {
      engine = new NavistaraSceneEngine(canvasRef.current, dark, {
        onFailed: () => setGlFailed(true),
        onPillClick: (pill) => setActivePill(pill),
        onTeamSelect: (idx) => setSelectedTeam(idx),
      });
      engineRef.current = engine;
    } catch {
      setGlFailed(true);
      return;
    }

    const onResize = () => {
      recomputeTimeline();
      engine?.resize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener("resize", onResize);

    // Optional ?gl live diagnostics HUD
    let diagTimer = 0;
    if (new URLSearchParams(window.location.search).has("gl")) {
      diagTimer = window.setInterval(() => {
        const st = (
          window as unknown as Record<
            string,
            { frames: number; drawn: number; readyAt: number; max: number }
          >
        ).__glStat;
        if (st) {
          setGlDiag(
            `webgl2 yes | ${gpu.name || "GPU"} | maxTex ${gpu.maxTex} | frames ${st.frames} | slowest ${st.max}ms`
          );
        }
      }, 600);
    }

    return () => {
      if (diagTimer) clearInterval(diagTimer);
      window.removeEventListener("resize", onResize);
      engine?.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Initialize Lenis smooth scroll & scroll-to-segment choreography
  useEffect(() => {
    recomputeTimeline();
    const lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });
    lenisRef.current = lenis;

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    const onScroll = () => {
      const segs = segsRef.current;
      if (!segs.length) return;
      const y = window.scrollY;
      const total = Math.max(1, totalHeightRef.current - window.innerHeight);
      setProgress(Math.min(1, Math.max(0, y / total)));

      const loc = locateSegment(y, segs);
      setSeg(loc.id);
      engineRef.current?.updateScroll(loc.id, loc.t);

      // Presence lights fetch once user reaches building/earth
      if (
        !togetherSentRef.current &&
        SEGMENT_INDEX[loc.id] >= SEGMENT_INDEX.building
      ) {
        togetherSentRef.current = true;
        fetch("/api/together", { method: "POST" }).catch(() => {});
        fetch("/api/together")
          .then((r) => (r.ok ? r.json() : null))
          .then((data) => {
            if (Array.isArray(data)) {
              engineRef.current?.setVisitorLights(data);
            }
          })
          .catch(() => {});
      }

      // Infinite lap loop at end of "loop" segment
      if (loc.id === "loop" && loc.t >= 0.985) {
        setLap((l) => l + 1);
        lenis.scrollTo(0, { immediate: true });
      }
    };

    lenis.on("scroll", onScroll);
    window.addEventListener("scroll", onScroll, { passive: true });

    // Jump to initial route spot if visiting /about, /philosophy, /team, /projects, etc.
    if (initialSlug) {
      const spot = ROUTE_SPOTS.find((r) => r.slug === initialSlug);
      if (spot && spot.seg !== "page") {
        setTimeout(() => jumpToSegment(spot.seg, spot.at), 120);
      }
    }

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
      lenisRef.current = null;
      window.removeEventListener("scroll", onScroll);
    };
  }, [initialSlug, jumpToSegment, recomputeTimeline]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitResult(null);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          phone,
          companyName,
          division,
          message,
          website: honeypot,
          formLoadedAt: formLoadedAtRef.current,
        }),
      });
      const json = (await res.json()) as { ok: boolean; message: string };
      setSubmitResult({ ok: json.ok, text: json.message });
      if (json.ok) {
        setFullName("");
        setEmail("");
        setPhone("");
        setCompanyName("");
        setMessage("");
      }
    } catch {
      setSubmitResult({
        ok: false,
        text: `Unable to send right now. Please email ${COPY.SITE.email} directly.`,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const isPagePhase = seg === "page" || glFailed;
  const pageSegmentEnd = segsRef.current[0]?.end || 1400;
  const activeLevel =
    seg === "page" || seg === "break"
      ? "page"
      : seg === "building" || seg === "exit"
      ? "building"
      : seg === "rise" || seg === "zoomout"
      ? "district"
      : seg === "earth" || seg === "loop"
      ? "earth"
      : "office";

  return (
    <div className="relative min-h-screen">
      {/* Scroll height spacer for the 3D journey after the 2D sheet */}
      {!glFailed && (
        <div
          aria-hidden="true"
          style={{
            height: `${Math.max(10000, totalHeightRef.current)}px`,
          }}
        />
      )}

      {/* Fixed WebGL 3D Canvas Stage */}
      {!glFailed && (
        <div
          className="stage-canvas-wrap transition-opacity duration-500"
          style={{
            opacity: isPagePhase ? 0 : 1,
            pointerEvents: isPagePhase ? "none" : "auto",
          }}
        >
          <canvas ref={canvasRef} className="block h-full w-full" />
        </div>
      )}

      {/* 2D Notion-style Workspace Page (visible at scroll = 0 or WebGL fallback) */}
      <div
        ref={sheetRef}
        className={glFailed ? "relative z-20" : "absolute left-0 right-0 top-0 z-20"}
        style={
          !glFailed
            ? {
                opacity: seg === "page" ? 1 : 0,
                pointerEvents: seg === "page" ? "auto" : "none",
                minHeight: `${pageSegmentEnd}px`,
              }
            : undefined
        }
      >
        <NotionSheet
          onJumpTo3D={(target) => jumpToSegment((target as SegmentId) || "office", 0.35)}
          onOpenContact={() => setContactModal(true)}
        />
      </div>

      {/* Fixed Top Chrome Header */}
      <header
        className={`fixed left-0 right-0 top-0 z-50 flex items-center justify-between px-[var(--pad)] py-3.5 transition-colors duration-300 ${
          menuOpen
            ? "t-brand text-white"
            : "bg-[var(--bg)]/65 backdrop-blur-md border-b border-[var(--line)]/50"
        }`}
      >
        <button
          type="button"
          onClick={() => {
            setMenuOpen(false);
            lenisRef.current?.scrollTo(0, { duration: 1.2 });
          }}
          className="flex items-center gap-2.5 text-left"
          aria-label="NAVISTARA GROUPS — back to top"
        >
          <img
            src="/images/navistara-logo.webp"
            alt="Navistara"
            className="h-8 w-8 rounded-full border border-[var(--line)] object-cover"
          />
          <span className="text-sm font-bold tracking-tight">NAVISTARA®</span>
        </button>

        <p
          className="mono hidden text-xs uppercase tracking-[0.2em] text-[var(--muted)] md:block"
          aria-hidden="true"
        >
          Break the frame
        </p>

        <div className="mono flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => {
              if (glFailed) setContactModal(true);
              else jumpToSegment("earth", 0.72);
            }}
            className="hidden rounded-full border border-[var(--line)] bg-[var(--bg-2)]/85 px-3.5 py-1.5 text-[11px] font-medium uppercase tracking-wider text-[var(--fg)] backdrop-blur-md transition hover:border-[var(--accent)] sm:inline-flex"
          >
            {COPY.UI.startProject}
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-pressed={dark}
            aria-label={dark ? COPY.UI.toLight : COPY.UI.toDark}
            title={dark ? COPY.UI.toLight : COPY.UI.toDark}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--bg-2)]/85 text-[var(--fg)] backdrop-blur-md transition hover:border-[var(--accent)]"
          >
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-expanded={menuOpen}
            className="inline-flex h-9 items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--bg-2)]/85 px-3.5 text-[11px] font-medium uppercase tracking-wider text-[var(--fg)] backdrop-blur-md transition hover:border-[var(--accent)]"
          >
            {menuOpen ? <X className="h-3.5 w-3.5" /> : <Menu className="h-3.5 w-3.5" />}
            <span>{menuOpen ? COPY.UI.close : COPY.UI.menu}</span>
          </button>
        </div>
      </header>

      {/* Fullscreen Brand Violet Navigation Overlay */}
      {menuOpen && (
        <nav
          aria-label="Primary Navigation"
          className="t-brand fixed inset-0 z-40 flex flex-col justify-between bg-[var(--bg)] px-[var(--pad)] pt-24 pb-10 text-white"
        >
          <div className="mx-auto grid w-full max-w-5xl gap-3 sm:grid-cols-2">
            {COPY.NAV.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => jumpToSegment(item.id as SegmentId, 0.35)}
                className="group flex items-baseline justify-between rounded-2xl border border-white/15 bg-white/5 px-6 py-4 text-left transition hover:bg-white/15"
              >
                <span className="text-2xl font-bold tracking-tight sm:text-3xl">
                  {item.label}
                </span>
                <span className="serif-em text-base text-white/75 group-hover:text-white">
                  {item.scene.replace("\n", " ")}
                </span>
              </button>
            ))}
          </div>

          <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-4 border-t border-white/20 pt-6 text-xs">
            <div className="mono flex flex-wrap gap-5">
              <Link href="/roles" className="hover:underline">Company Roles</Link>
              <Link href="/careers" className="hover:underline">Careers</Link>
              <Link href="/privacy" className="hover:underline">Privacy Policy</Link>
              <Link href="/terms" className="hover:underline">Terms &amp; Conditions</Link>
            </div>
            <span className="mono text-white/80">
              {COPY.SITE.udyam} · {COPY.SITE.email}
            </span>
          </div>
        </nav>
      )}

      {/* Contextual Floating 3D Chapter Overlays */}
      {!glFailed && !isPagePhase && !menuOpen && (
        <div className="pointer-events-none fixed inset-0 z-30 flex items-end justify-start p-[var(--pad)] pb-20">
          {/* Break */}
          {seg === "break" && (
            <div className="max-w-md rounded-2xl border border-[var(--line)] bg-[var(--bg-2)]/80 p-5 backdrop-blur-md">
              <p className="mono text-[11px] uppercase tracking-widest text-[var(--accent)]">
                01 → 02 · Breaking The Frame
              </p>
              <h2 className="mt-1.5 text-xl font-bold">{COPY.BREAK.monitor}</h2>
              <p className="mt-1 text-sm text-[var(--muted)]">
                {COPY.BREAK.wheel} — {COPY.BREAK.sub}
              </p>
            </div>
          )}

          {/* Table: Red & Blue Pills */}
          {(seg === "toTable" || seg === "table") && (
            <div className="pointer-events-auto max-w-md rounded-2xl border border-[var(--line)] bg-[var(--bg-2)]/85 p-5 backdrop-blur-md">
              <p className="mono text-[11px] uppercase tracking-widest text-[var(--accent)]">
                Studio Desk · Choose a Pill
              </p>
              <div className="mt-3 flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setActivePill("red")}
                  className="mono rounded-full bg-[#c0264f] px-4 py-1.5 text-xs font-semibold text-white transition hover:opacity-90"
                >
                  Red Pill
                </button>
                <button
                  type="button"
                  onClick={() => setActivePill("blue")}
                  className="mono rounded-full bg-[#397bff] px-4 py-1.5 text-xs font-semibold text-white transition hover:opacity-90"
                >
                  Blue Pill
                </button>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[var(--fg)]">
                {activePill
                  ? COPY.PILLS[activePill].join(" ")
                  : "Click either pill on the studio table—or keep scrolling."}
              </p>
            </div>
          )}

          {/* About */}
          {(seg === "toAbout" || seg === "about") && (
            <div className="max-w-lg rounded-2xl border border-[var(--line)] bg-[var(--bg-2)]/85 p-6 backdrop-blur-md">
              <p className="mono text-[11px] uppercase tracking-widest text-[var(--accent)]">
                {COPY.ABOUT.kicker}
              </p>
              <h2 className="mt-1 text-2xl font-bold">
                One Group. Many <span className="serif-em font-normal text-[var(--accent)]">Possibilities.</span>
              </h2>
              <p className="mt-2 text-sm text-[var(--muted)]">{COPY.ABOUT.paragraphs[0]}</p>
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                {COPY.ABOUT.stats.map((st) => (
                  <div key={st.n} className="rounded-xl border border-[var(--line)] bg-[var(--bg)]/60 p-2.5">
                    <div className="text-lg font-bold text-[var(--accent)]">{st.n}</div>
                    <div className="text-[11px] text-[var(--muted)]">{st.l}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Philosophy: Vision, Mission & Values */}
          {(seg === "toPeople" || seg === "people" || seg === "toDifferent" || seg === "different") && (
            <div className="max-w-lg rounded-2xl border border-[var(--line)] bg-[var(--bg-2)]/85 p-6 backdrop-blur-md">
              <p className="mono text-[11px] uppercase tracking-widest text-[var(--accent)]">
                {COPY.PHILOSOPHY_COPY.kicker}
              </p>
              <h2 className="mt-1 text-2xl font-bold">
                Guided by Purpose. Driven by <span className="serif-em font-normal text-[var(--accent)]">Principles.</span>
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">
                <strong className="text-[var(--fg)]">Vision:</strong> {COPY.PHILOSOPHY_COPY.vision}
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted)]">
                <strong className="text-[var(--fg)]">Mission:</strong> {COPY.PHILOSOPHY_COPY.mission}
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {COPY.VALUES.map((v) => (
                  <span
                    key={v.name}
                    className="mono rounded-full border border-[var(--line)] bg-[var(--bg)]/70 px-2.5 py-1 text-[10px] text-[var(--fg)]"
                  >
                    {v.name}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Team: Player Select */}
          {seg === "faves" && (
            <div className="pointer-events-auto max-w-md rounded-2xl border border-[var(--line)] bg-[var(--bg-2)]/88 p-5 backdrop-blur-md">
              <p className="mono text-[11px] uppercase tracking-widest text-[var(--accent)]">
                {COPY.FAVES.kicker} · {COPY.FAVES.select}
              </p>
              <div className="mt-3 flex gap-2">
                {COPY.TEAM.map((m, idx) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedTeam(idx)}
                    className={`mono rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                      selectedTeam === idx
                        ? "bg-[var(--accent)] text-[var(--on-accent)]"
                        : "border border-[var(--line)] text-[var(--fg)]"
                    }`}
                  >
                    {m.name}
                  </button>
                ))}
              </div>
              <div className="mt-3.5 flex items-center gap-3.5">
                <img
                  src={COPY.TEAM[selectedTeam].photo}
                  alt={COPY.TEAM[selectedTeam].name}
                  className="h-16 w-16 rounded-xl object-cover"
                />
                <div>
                  <div className="text-base font-bold">{COPY.TEAM[selectedTeam].name}</div>
                  <div className="text-xs font-medium text-[var(--accent)]">
                    {COPY.TEAM[selectedTeam].role} · {COPY.TEAM[selectedTeam].department}
                  </div>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    {COPY.TEAM[selectedTeam].intro}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Projects & Active Divisions */}
          {(seg === "toPro" || seg === "pro" || seg === "projects") && (
            <div className="pointer-events-auto max-w-lg rounded-2xl border border-[var(--line)] bg-[var(--bg-2)]/88 p-5 backdrop-blur-md">
              <p className="mono text-[11px] uppercase tracking-widest text-[var(--accent)]">
                {COPY.PROJECTS_COPY.kicker}
              </p>
              <h2 className="mt-1 text-xl font-bold">
                The future is what we <span className="serif-em font-normal text-[var(--accent)]">build.</span>
              </h2>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                {COPY.PROJECTS.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-xl border border-[var(--line)] bg-[var(--bg)]/70 p-3"
                  >
                    <div className="mono text-[10px] uppercase text-[var(--accent)]">
                      {p.year} · {p.division}
                    </div>
                    <div className="mt-1 text-sm font-bold">{p.name}</div>
                    <p className="mt-1 text-xs text-[var(--muted)]">{p.subtitle}</p>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
                {COPY.DIVISIONS.map((d) => (
                  <span
                    key={d.id}
                    className="mono rounded-full border border-[var(--line)] px-2.5 py-0.5 text-[var(--fg)]"
                  >
                    {d.name} ({d.classifications[0]})
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Building: Verified UDYAM Registration */}
          {(seg === "exit" || seg === "building") && (
            <div className="pointer-events-auto max-w-md rounded-2xl border border-[var(--line)] bg-[var(--bg-2)]/88 p-5 backdrop-blur-md">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent)]">
                <ShieldCheck className="h-4 w-4" />
                <span className="mono">{COPY.SITE.udyam}</span>
              </div>
              <h2 className="mt-1.5 text-xl font-bold">{COPY.CONTACT.kicker}</h2>
              <p className="mt-1 text-xs text-[var(--muted)]">
                {COPY.SITE.classification} · Registered {COPY.SITE.registeredDate} · Udyam {COPY.SITE.udyamDate}
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-[var(--muted)]">
                <MapPin className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span>{COPY.SITE.address}</span>
              </p>
              <a
                href={COPY.SITE.verificationUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mono mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)] hover:underline"
              >
                <span>Verify on Udyam Portal</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          )}

          {/* District: Tamil Nadu */}
          {(seg === "rise" || seg === "zoomout") && (
            <div className="max-w-md rounded-2xl border border-[var(--line)] bg-[var(--bg-2)]/85 p-5 backdrop-blur-md">
              <p className="mono text-[11px] uppercase tracking-widest text-[var(--accent)]">
                {COPY.DISTRICT.kicker}
              </p>
              <h2 className="mt-1 text-2xl font-bold">
                {COPY.SEOUL.lines[0]}
              </h2>
              <p className="serif-em mt-1 text-base text-[var(--accent)]">
                {COPY.SEOUL.lines[1]}
              </p>
            </div>
          )}

          {/* Earth: Contact Form + Loop */}
          {(seg === "earth" || seg === "loop") && (
            <div className="pointer-events-auto w-full max-w-md rounded-2xl border border-[var(--line)] bg-[var(--bg-2)]/90 p-5 shadow-2xl backdrop-blur-lg">
              <div className="flex items-center justify-between">
                <p className="mono text-[11px] uppercase tracking-widest text-[var(--accent)]">
                  {COPY.EARTH.kicker}
                </p>
                <button
                  type="button"
                  onClick={() => lenisRef.current?.scrollTo(0, { duration: 1.4 })}
                  className="mono inline-flex items-center gap-1 text-[11px] text-[var(--accent)] hover:underline"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>{COPY.EARTH.once}</span>
                </button>
              </div>
              <h2 className="mt-1 text-2xl font-bold">
                Let&apos;s <span className="serif-em font-normal text-[var(--accent)]">talk.</span>
              </h2>
              <p className="mt-1 text-xs text-[var(--muted)]">{COPY.EARTH.drag}</p>

              <form onSubmit={handleSubmit} className="mt-3 space-y-2.5">
                <input
                  type="text"
                  name="website"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                  className="hidden"
                  tabIndex={-1}
                  autoComplete="off"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={COPY.FORM.name}
                    className="rounded-lg border border-[var(--line)] bg-[var(--bg)]/70 px-3 py-2 text-xs text-[var(--fg)] outline-none focus:border-[var(--accent)]"
                  />
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={COPY.FORM.email}
                    className="rounded-lg border border-[var(--line)] bg-[var(--bg)]/70 px-3 py-2 text-xs text-[var(--fg)] outline-none focus:border-[var(--accent)]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder={COPY.FORM.company}
                    className="rounded-lg border border-[var(--line)] bg-[var(--bg)]/70 px-3 py-2 text-xs text-[var(--fg)] outline-none focus:border-[var(--accent)]"
                  />
                  <select
                    value={division}
                    onChange={(e) => setDivision(e.target.value)}
                    className="rounded-lg border border-[var(--line)] bg-[var(--bg)]/70 px-3 py-2 text-xs text-[var(--fg)] outline-none focus:border-[var(--accent)]"
                  >
                    <option value="Navistara Technologies">Navistara Technologies</option>
                    <option value="Navistara Logistics">Navistara Logistics</option>
                    <option value="JORA / Navistara Visuals">JORA / Navistara Visuals</option>
                    <option value="Ecosystem Partnership">Ecosystem Partnership</option>
                  </select>
                </div>
                <textarea
                  required
                  rows={2}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={COPY.FORM.message}
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)]/70 px-3 py-2 text-xs text-[var(--fg)] outline-none focus:border-[var(--accent)]"
                />
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="mono inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--on-accent)] transition hover:opacity-90 disabled:opacity-60"
                  >
                    <span>{submitting ? COPY.FORM.sending : COPY.FORM.submit}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                  <a
                    href={`mailto:${COPY.SITE.email}`}
                    className="mono inline-flex items-center gap-1 text-[11px] text-[var(--muted)] hover:text-[var(--accent)]"
                  >
                    <Mail className="h-3 w-3" />
                    <span>{COPY.SITE.email}</span>
                  </a>
                </div>
                {submitResult && (
                  <div
                    className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs ${
                      submitResult.ok
                        ? "bg-emerald-500/15 text-emerald-300"
                        : "bg-rose-500/15 text-rose-300"
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    <span>{submitResult.text}</span>
                  </div>
                )}
              </form>
            </div>
          )}
        </div>
      )}

      {/* Contact Modal for 2D / Fallback Mode */}
      {contactModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-[var(--line)] bg-[var(--bg-2)] p-6 text-[var(--fg)] shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">{COPY.FORM.title}</h3>
              <button
                type="button"
                onClick={() => setContactModal(false)}
                className="rounded-full p-1 text-[var(--muted)] hover:text-[var(--fg)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-[var(--muted)]">{COPY.FORM.sub}</p>
            <form onSubmit={handleSubmit} className="mt-4 space-y-3">
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={COPY.FORM.name}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-xs"
              />
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={COPY.FORM.email}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-xs"
              />
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={COPY.FORM.phone}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-xs"
              />
              <textarea
                required
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={COPY.FORM.message}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={submitting}
                className="mono w-full rounded-full bg-[var(--accent)] py-2.5 text-xs font-semibold text-[var(--on-accent)]"
              >
                {submitting ? COPY.FORM.sending : COPY.FORM.submit}
              </button>
              {submitResult && (
                <p className="text-xs text-[var(--accent)]">{submitResult.text}</p>
              )}
            </form>
          </div>
        </div>
      )}

      {/* Bottom Fixed HUD (Progress Bar, Lap Counter, Scroll Hint + SKIP TO 3D, Altitude Levels) */}
      <div className="hud-progress-track">
        <div
          className="hud-progress-bar"
          style={{ transform: `scaleX(${progress})` }}
        />
      </div>

      {!glFailed && (
        <div className="pointer-events-none fixed bottom-4 left-[var(--pad)] right-[var(--pad)] z-40 flex items-end justify-between gap-4">
          <div className="mono hidden text-[11px] text-[var(--muted)] lg:block">
            {lap > 1 ? `Lap ${lap} · ` : ""}
            NAVISTARA GROUPS © {COPY.SITE.udyam}
          </div>

          {seg === "page" && (
            <div className="t-brand pointer-events-auto mx-auto flex items-center gap-3 rounded-full bg-[var(--bg)] px-4 py-2 text-xs text-white shadow-lg shadow-[#6835fc]/35">
              <span className="flex h-5 w-3.5 justify-center rounded-full border border-white/60 p-0.5">
                <span className="wheel-dot h-1.5 w-1 rounded-full bg-white" />
              </span>
              <span className="mono text-[11px] uppercase tracking-wider">
                {COPY.UI.scrollHint}
              </span>
              <button
                type="button"
                onClick={() => jumpToSegment("office", 0.35)}
                className="mono inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider hover:bg-white/25"
              >
                <span>{COPY.UI.skip}</span>
                <ArrowUpRight className="h-3 w-3" />
              </button>
            </div>
          )}

          <nav
            aria-label={COPY.HUDCOPY.frames}
            className="pointer-events-auto ml-auto hidden items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--bg-2)]/80 px-2 py-1 backdrop-blur-md md:flex"
          >
            {COPY.LEVELS.map((lv) => {
              const target =
                lv.id === "district"
                  ? "zoomout"
                  : (lv.id as SegmentId);
              const isActive = activeLevel === lv.id;
              return (
                <button
                  key={lv.id}
                  type="button"
                  onClick={() => jumpToSegment(target, lv.id === "page" ? 0 : 0.4)}
                  className={`mono rounded-full px-2.5 py-1 text-[10px] uppercase tracking-wider transition ${
                    isActive
                      ? "bg-[var(--accent)] text-[var(--on-accent)] font-semibold"
                      : "text-[var(--muted)] hover:text-[var(--fg)]"
                  }`}
                >
                  {lv.lv} {lv.label}
                </button>
              );
            })}
          </nav>
        </div>
      )}

      {/* ?gl live WebGL telemetry overlay */}
      {glDiag && (
        <div className="mono fixed left-4 top-16 z-50 rounded-lg border border-[var(--line)] bg-black/75 px-3 py-1.5 text-[11px] text-[#a084ff]">
          {glDiag}
        </div>
      )}
    </div>
  );
}
