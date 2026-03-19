"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { IndiaDateTime } from "./IndiaDateTime";

const streamPhrases = [
  "Building clean, secure, and practical software.",
  "Designing AI workflows that feel native to the product.",
  "Shipping full-stack systems that stay sharp in production."
];

const focusAreas = [
  "Full-stack web products that stay fast under real-world usage",
  "Security-minded features, threat-aware tooling, and safer workflows",
  "AI-native interfaces with streaming output and grounded UX",
  "Modern product surfaces that feel polished on desktop and tablet"
];

const featuredProjects = [
  {
    name: "SyncDoc Collaborative Workspace",
    badge: "Featured build",
    summary:
      "A real-time document workspace with RBAC, collaborative editing, chat, uploads, and Gemini-powered insight panels.",
    stack: ["Next.js", "TypeScript", "Express", "Socket.io", "PostgreSQL", "Gemini API"],
    highlights: [
      "Owner, editor, and viewer permissions enforced at backend level",
      "Live editing, presence, file sharing, and streamed AI assistance",
      "Built as a multi-surface product with dashboard, workspace, and chat"
    ],
    href: "/login",
    cta: "Open workspace"
  },
  {
    name: "Bharat-Insight - AI-Driven Data Platform",
    badge: "New concept",
    summary:
      "A multi-tenant analytics platform built around Indian public datasets, high-volume data grids, and context-aware Gemini insights.",
    stack: ["React", "TypeScript", "Gemini API", "Virtualized Grid", "Command Palette", "Data.gov.in"],
    highlights: [
      "Designed for 100,000+ rows with filtering, fuzzy search, sticky headers, and keyboard navigation",
      "Department switcher updates theme, data, and UI states instantly without page refresh",
      "Landing page direction includes dark mode, bento sections, reveal animation, and interactive analytics hero"
    ],
    href: "https://bharatinsight.netlify.app",
    cta: "View concept"
  }
];

const projectArchive = [
  {
    name: "AI-Powered Interview Tool",
    summary:
      "Interview simulator with English/Hindi support, speech-to-text, gaze detection, and AI performance feedback.",
    stack: ["Google Gemini API", "Web Speech API", "face-api.js", "Tailwind"]
  },
  {
    name: "Phishing Website Detector",
    summary:
      "Full-stack application that classifies suspicious URLs using heuristic checks and threat intelligence signals.",
    stack: ["Firebase", "Bootstrap", "Threat Intel"]
  },
  {
    name: "Password Strength Checker",
    summary:
      "Security-focused utility for real-time password analysis and third-party threat scanning.",
    stack: ["Python", "Flask", "REST API", "JavaScript"]
  },
  {
    name: "Personal Expense Tracker",
    summary:
      "Native Android application for expense management with low-balance alerts and simple mobile-first tracking.",
    stack: ["Java", "Android Studio", "Local Storage"]
  }
];

const certifications = [
  "Google Cybersecurity Professional",
  "IBM Full Stack Software Developer",
  "IBM Data Analysis using Python",
  "C & C++ Professional Mastery"
];

const milestones = [
  "Top 20 Rank in an intra-university hackathon out of 3000+ participants",
  "1st position in a college chess championship",
  "MCA at Lovely Professional University and BCA from JNVU, Jodhpur"
];

const deploymentSignals = [
  {
    label: "Auth",
    value: "Supabase-ready",
    note: "Cloud-friendly sign-in and sign-up flow"
  },
  {
    label: "Workspace",
    value: "Realtime",
    note: "Live docs, chat, presence, and AI assist"
  },
  {
    label: "Design",
    value: "Responsive",
    note: "Mobile to desktop layouts with clear hierarchy"
  }
];

const signalDeck = [
  "Creative developer identity with stronger presentation polish",
  "Deployment direction that fits hosted frontend and backend flows",
  "Responsive sections built for laptop, tablet, and mobile viewing",
  "Footer-level brand identity and social discovery across all pages"
];

export function DeveloperPageClient() {
  const [streamText, setStreamText] = useState("");

  useEffect(() => {
    const elements = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
          }
        });
      },
      { threshold: 0.18, rootMargin: "0px 0px -10% 0px" }
    );

    elements.forEach((element) => observer.observe(element));

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let phraseIndex = 0;
    let characterIndex = 0;
    let deleting = false;

    const timer = window.setInterval(() => {
      const currentPhrase = streamPhrases[phraseIndex];

      if (!deleting) {
        characterIndex += 1;
        setStreamText(currentPhrase.slice(0, characterIndex));

        if (characterIndex >= currentPhrase.length) {
          deleting = true;
        }
        return;
      }

      characterIndex -= 1;
      setStreamText(currentPhrase.slice(0, Math.max(0, characterIndex)));

      if (characterIndex <= 0) {
        deleting = false;
        phraseIndex = (phraseIndex + 1) % streamPhrases.length;
      }
    }, 58);

    return () => window.clearInterval(timer);
  }, []);

  async function handleCopyEmail() {
    await navigator.clipboard.writeText("rishabsingh7728@gmail.com");
    toast.success("Email copied");
  }

  function handleFormSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    toast.success("Use the email or portfolio links below to connect.");
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#050816] text-white">
      <div className="developer-grid pointer-events-none absolute inset-0 opacity-20" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[34rem] bg-[radial-gradient(circle_at_top,rgba(56,189,248,0.24),transparent_52%)]" />
      <div className="pointer-events-none absolute right-[-6rem] top-24 h-72 w-72 rounded-full bg-cyan-400/15 blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 left-[-8rem] h-80 w-80 rounded-full bg-orange-400/12 blur-3xl" />
      <div className="pointer-events-none absolute left-1/2 top-60 h-48 w-48 -translate-x-1/2 rounded-full bg-amber-200/6 blur-3xl" />

      <div className="relative mx-auto max-w-7xl px-4 py-6 md:px-8 md:py-8">
        <header className="developer-card sticky top-4 z-30 mb-8 px-4 py-4 md:px-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-[10px] uppercase tracking-[0.32em] text-slate-400">Developer Page</p>
              <h1 className="mt-2 font-display text-xl font-semibold text-white md:text-2xl">
                Rishabhadev Singh
              </h1>
              <p className="mt-1 text-sm text-slate-300">
                MCA Student, Full-Stack Developer, and security-focused builder from India.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <IndiaDateTime />
              <div className="flex gap-3">
                <Link className="button-secondary border-white/10 bg-white/[0.04] text-white hover:border-sky-300 hover:text-white" href="/login">
                  Open workspace
                </Link>
                <a
                  className="button-primary bg-sky-500 text-slate-950 hover:bg-sky-400"
                  href="https://rishabhdevsingh.netlify.app"
                  rel="noreferrer"
                  target="_blank"
                >
                  Visit portfolio
                </a>
              </div>
            </div>
          </div>
        </header>

        <section className="grid gap-6 lg:grid-cols-[1.08fr,0.92fr]" data-reveal>
          <div className="developer-card relative overflow-hidden px-6 py-7 md:px-8 md:py-9">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(125,211,252,0.14),transparent_38%),radial-gradient(circle_at_bottom_right,rgba(251,146,60,0.14),transparent_34%)]" />
            <div className="relative">
              <span className="developer-pill text-sky-300">Creative Developer Showcase</span>
              <p className="mt-5 text-sm uppercase tracking-[0.32em] text-slate-400">
                Full-stack systems, AI workflows, and security-aware execution
              </p>
              <h2 className="mt-4 max-w-4xl font-display text-4xl font-semibold leading-tight text-white md:text-6xl">
                Building modern product surfaces that feel alive, usable, and ready to ship online.
              </h2>
              <p className="mt-5 max-w-3xl text-base leading-8 text-slate-300">
                This page is now positioned as a stronger public front for deployment: clearer visual identity,
                sharper storytelling, and a more production-minded path across portfolio, workspace, and AI features.
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <span className="developer-pill text-white">Supabase Auth direction</span>
                <span className="developer-pill text-white">Responsive portfolio surface</span>
                <span className="developer-pill text-white">Realtime workspace product</span>
              </div>

              <div className="mt-8 grid gap-4 md:grid-cols-3">
                {deploymentSignals.map((item) => (
                  <div
                    key={item.label}
                    className="rounded-[1.6rem] border border-white/10 bg-white/[0.04] px-4 py-4 backdrop-blur"
                  >
                    <p className="text-[10px] uppercase tracking-[0.26em] text-slate-400">{item.label}</p>
                    <p className="mt-3 font-display text-2xl font-semibold text-white">{item.value}</p>
                    <p className="mt-2 text-sm leading-6 text-slate-300">{item.note}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="grid gap-6">
            <div className="developer-card relative overflow-hidden px-6 py-6">
              <div className="beam-line absolute inset-x-0 top-0 h-px overflow-hidden opacity-80" />
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.3em] text-slate-400">Launch Deck</p>
                  <h3 className="mt-3 font-display text-2xl font-semibold text-white">
                    Public-facing build direction
                  </h3>
                </div>
                <span className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-300">
                  Online ready
                </span>
              </div>

              <div className="mt-5 space-y-3">
                {signalDeck.map((item, index) => (
                  <div
                    key={item}
                    className="flex items-start gap-3 rounded-[1.35rem] border border-white/8 bg-white/[0.03] px-4 py-3"
                  >
                    <span className="mt-0.5 inline-flex h-6 w-6 flex-none items-center justify-center rounded-full bg-sky-400/15 text-xs font-semibold text-sky-300">
                      {index + 1}
                    </span>
                    <p className="text-sm leading-7 text-slate-300">{item}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="developer-card overflow-hidden px-5 py-5">
                <p className="text-[10px] uppercase tracking-[0.28em] text-slate-400">Navigation</p>
                <div className="mt-4 grid gap-3">
                  <Link className="rounded-[1.25rem] border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white transition hover:border-sky-300" href="/dashboard">
                    Open workspace
                  </Link>
                  <a
                    className="rounded-[1.25rem] border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white transition hover:border-sky-300"
                    href="https://linkedin.com/in/rishabhadevsingh"
                    rel="noreferrer"
                    target="_blank"
                  >
                    Open LinkedIn
                  </a>
                </div>
              </div>

              <div className="developer-card overflow-hidden px-5 py-5">
                <p className="text-[10px] uppercase tracking-[0.28em] text-slate-400">Status</p>
                <div className="mt-4 flex items-end gap-3">
                  {[54, 76, 62, 88, 70].map((height, index) => (
                    <div key={height} className="flex-1">
                      <div
                        className="rounded-t-[1rem] bg-gradient-to-t from-sky-500 via-cyan-300 to-white/90"
                        style={{
                          height: `${height}px`,
                          opacity: 0.7 + index * 0.05
                        }}
                      />
                    </div>
                  ))}
                </div>
                <p className="mt-4 text-sm leading-7 text-slate-300">
                  Visual system tuned to feel more like a launch deck than a basic profile page.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="mt-12 grid gap-6 lg:grid-cols-[1.15fr,0.85fr]">
          <div data-reveal className="space-y-6">
            <div className="space-y-5">
              <span className="developer-pill text-sky-300">Systems Portfolio / Live Showcase</span>
              <div>
                <p className="text-sm uppercase tracking-[0.32em] text-slate-400">
                  Full-Stack and Security-Focused Developer
                </p>
                <h2 className="mt-4 max-w-4xl font-display text-4xl font-semibold leading-tight text-white md:text-6xl">
                  Building product experiences that feel sharp, fast, and grounded in real user problems.
                </h2>
                <p className="mt-5 max-w-3xl text-base leading-8 text-slate-300">
                  I work across modern web stacks, AI features, and security-aware tooling. My focus is
                  on building practical systems that look polished, behave reliably, and solve real
                  workflow problems.
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <span className="developer-pill text-white">MCA at LPU</span>
                <span className="developer-pill text-white">BCA from JNVU, Jodhpur</span>
                <span className="developer-pill text-white">AI + Security + Full Stack</span>
                <span className="developer-pill text-white">Remote-ready builder</span>
              </div>
            </div>

            <div className="developer-card overflow-hidden">
              <div className="border-b border-white/10 px-5 py-4">
                <p className="text-[10px] uppercase tracking-[0.3em] text-slate-400">Live Signal</p>
                <p className="mt-2 font-mono text-sm text-emerald-300">
                  &gt; {streamText}
                  <span className="ml-1 inline-block h-4 w-2 animate-pulse rounded-sm bg-sky-300 align-middle" />
                </p>
              </div>
              <div className="grid gap-4 px-5 py-5 md:grid-cols-2">
                {focusAreas.map((item) => (
                  <div key={item} className="rounded-[1.4rem] border border-white/10 bg-white/[0.03] px-4 py-4 text-sm leading-7 text-slate-300">
                    {item}
                  </div>
                ))}
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {[
                { label: "Projects", value: "6+", note: "Across AI, security, mobile, and analytics" },
                { label: "Core angle", value: "Product + Security", note: "Usable systems with cleaner architecture" },
                { label: "Style", value: "Fast and Practical", note: "Modern UX with real deployment thinking" }
              ].map((item) => (
                <div key={item.label} className="developer-card px-5 py-5" data-reveal>
                  <p className="text-[10px] uppercase tracking-[0.28em] text-slate-400">{item.label}</p>
                  <p className="mt-3 font-display text-2xl font-semibold text-white">{item.value}</p>
                  <p className="mt-2 text-sm leading-6 text-slate-300">{item.note}</p>
                </div>
              ))}
            </div>
          </div>

          <div data-reveal className="space-y-6">
            <div className="developer-card overflow-hidden">
              <div className="border-b border-white/10 px-5 py-4">
                <p className="text-[10px] uppercase tracking-[0.3em] text-slate-400">Interactive Snapshot</p>
                <h3 className="mt-2 font-display text-2xl font-semibold text-white">
                  Product surfaces should look alive before users click anything.
                </h3>
              </div>

              <div className="grid gap-4 px-5 py-5">
                <div className="rounded-[1.6rem] border border-cyan-400/20 bg-slate-950/80 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs uppercase tracking-[0.24em] text-slate-400">System feed</span>
                    <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
                      Online
                    </span>
                  </div>
                  <div className="mt-5 space-y-3">
                    {[
                      ["Gemini stream", "Context-aware insights"],
                      ["Access model", "Owner / Editor / Viewer"],
                      ["Data layer", "Realtime and tenant-aware"],
                      ["UX", "Command palette + polished states"]
                    ].map(([label, value]) => (
                      <div key={label} className="flex items-center justify-between rounded-2xl border border-white/8 bg-white/[0.03] px-4 py-3">
                        <span className="text-sm text-slate-300">{label}</span>
                        <span className="font-mono text-xs text-sky-300">{value}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="developer-card float-soft relative overflow-hidden border-sky-400/15 bg-sky-400/[0.06] px-5 py-5">
                  <div className="beam-line absolute inset-x-0 top-0 h-px overflow-hidden opacity-70" />
                  <div className="flex items-end gap-3">
                    {[48, 72, 38, 84, 64, 92, 56].map((height, index) => (
                      <div key={height} className="flex-1">
                        <div
                          className="rounded-t-[1rem] bg-gradient-to-t from-sky-500 via-cyan-300 to-white/90"
                          style={{
                            height: `${height * 1.4}px`,
                            opacity: 0.72 + index * 0.03
                          }}
                        />
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 flex items-center justify-between text-xs uppercase tracking-[0.22em] text-slate-300">
                    <span>Analytics pulse</span>
                    <span>100k+ rows ready</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="developer-card px-5 py-5">
                <p className="text-[10px] uppercase tracking-[0.28em] text-slate-400">Contact</p>
                <div className="mt-4 space-y-3 text-sm text-slate-300">
                  <div>
                    <p className="text-slate-500">Email</p>
                    <a className="mt-1 inline-block text-white hover:text-sky-300" href="mailto:rishabsingh7728@gmail.com">
                      rishabsingh7728@gmail.com
                    </a>
                  </div>
                  <div>
                    <p className="text-slate-500">GitHub</p>
                    <a className="mt-1 inline-block text-white hover:text-sky-300" href="https://github.com/Bhatirishabhdevsingh" rel="noreferrer" target="_blank">
                      @Bhatirishabhdevsingh
                    </a>
                  </div>
                  <div>
                    <p className="text-slate-500">LinkedIn</p>
                    <a className="mt-1 inline-block text-white hover:text-sky-300" href="https://linkedin.com/in/rishabhadevsingh" rel="noreferrer" target="_blank">
                      in/rishabhadevsingh
                    </a>
                  </div>
                  <div>
                    <p className="text-slate-500">Phone</p>
                    <p className="mt-1 text-white">Available on request</p>
                  </div>
                </div>
                <button className="button-secondary mt-5 w-full border-white/10 bg-white/[0.04] text-white hover:text-white" onClick={() => void handleCopyEmail()} type="button">
                  Copy email
                </button>
              </div>

              <div className="developer-card px-5 py-5">
                <p className="text-[10px] uppercase tracking-[0.28em] text-slate-400">Career Notes</p>
                <div className="mt-4 space-y-3 text-sm leading-7 text-slate-300">
                  {milestones.map((item) => (
                    <div key={item} className="rounded-2xl border border-white/8 bg-white/[0.03] px-4 py-3">
                      {item}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="mt-16" data-reveal>
          <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-[10px] uppercase tracking-[0.32em] text-sky-300">Featured Work</p>
              <h3 className="mt-3 font-display text-3xl font-semibold text-white md:text-4xl">
                Projects that reflect product depth, AI integration, and system thinking.
              </h3>
            </div>
            <a
              className="button-secondary w-fit border-white/10 bg-white/[0.04] text-white hover:text-white"
              href="https://rishabhdevsingh.netlify.app"
              rel="noreferrer"
              target="_blank"
            >
              View original portfolio
            </a>
          </div>

          <div className="grid gap-5 xl:grid-cols-2">
            {featuredProjects.map((project) => (
              <article key={project.name} className="developer-card overflow-hidden">
                <div className="border-b border-white/10 px-6 py-5">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="developer-pill text-sky-300">{project.badge}</span>
                    <span className="text-xs uppercase tracking-[0.22em] text-slate-500">High signal build</span>
                  </div>
                  <h4 className="mt-4 font-display text-3xl font-semibold text-white">{project.name}</h4>
                  <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-300">{project.summary}</p>
                </div>

                <div className="grid gap-6 px-6 py-6">
                  <div className="flex flex-wrap gap-2">
                    {project.stack.map((item) => (
                      <span key={item} className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-slate-200">
                        {item}
                      </span>
                    ))}
                  </div>

                  <div className="space-y-3">
                    {project.highlights.map((item) => (
                      <div key={item} className="rounded-[1.25rem] border border-white/8 bg-white/[0.03] px-4 py-3 text-sm leading-7 text-slate-300">
                        {item}
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-3">
                    {project.href.startsWith("/") ? (
                      <Link className="button-primary bg-sky-500 text-slate-950 hover:bg-sky-400" href={project.href}>
                        {project.cta}
                      </Link>
                    ) : (
                      <a
                        className="button-primary bg-sky-500 text-slate-950 hover:bg-sky-400"
                        href={project.href}
                        rel="noreferrer"
                        target="_blank"
                      >
                        {project.cta}
                      </a>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-16 grid gap-5 lg:grid-cols-[1.05fr,0.95fr]" data-reveal>
          <div className="developer-card px-6 py-6">
            <p className="text-[10px] uppercase tracking-[0.32em] text-slate-400">Project Archive</p>
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {projectArchive.map((project) => (
                <article key={project.name} className="rounded-[1.5rem] border border-white/8 bg-white/[0.03] px-4 py-4">
                  <h4 className="font-display text-xl font-semibold text-white">{project.name}</h4>
                  <p className="mt-3 text-sm leading-7 text-slate-300">{project.summary}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {project.stack.map((item) => (
                      <span key={item} className="rounded-full border border-white/10 px-2.5 py-1 text-[11px] font-medium text-slate-300">
                        {item}
                      </span>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </div>

          <div className="space-y-5">
            <div className="developer-card px-6 py-6">
              <p className="text-[10px] uppercase tracking-[0.32em] text-slate-400">Certifications</p>
              <div className="mt-5 grid gap-3">
                {certifications.map((item) => (
                  <div key={item} className="rounded-[1.35rem] border border-white/8 bg-white/[0.03] px-4 py-3 text-sm text-slate-200">
                    {item}
                  </div>
                ))}
              </div>
            </div>

            <div className="developer-card px-6 py-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.32em] text-slate-400">Reach Out</p>
                  <h4 className="mt-2 font-display text-2xl font-semibold text-white">
                    Pitch a project, role, or collaboration.
                  </h4>
                </div>
                <span className="developer-pill text-emerald-300">Open to build</span>
              </div>

              <form className="mt-5 space-y-4" onSubmit={handleFormSubmit}>
                <input
                  className="w-full rounded-[1.2rem] border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-sky-300"
                  placeholder="Enter your name"
                />
                <input
                  className="w-full rounded-[1.2rem] border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-sky-300"
                  placeholder="Enter your email"
                  type="email"
                />
                <input
                  className="w-full rounded-[1.2rem] border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-sky-300"
                  placeholder="Enter your phone number"
                  type="tel"
                />
                <textarea
                  className="min-h-32 w-full rounded-[1.2rem] border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-sky-300"
                  placeholder="Tell me about your project, role, or idea"
                />
                <button className="button-primary w-full bg-sky-500 text-slate-950 hover:bg-sky-400" type="submit">
                  Send project brief
                </button>
              </form>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
