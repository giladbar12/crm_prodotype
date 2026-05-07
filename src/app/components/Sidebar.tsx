"use client";
import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { searchJobs } from "@/data/store";
import type { Job } from "@/data/store";
import { logoutAction } from "@/server/actions/auth";

// ── Nav glyphs ─────────────────────────────────────────────────────────
// Minimal 1.4-stroke line glyphs — drafting aesthetic, no emoji.
function GlyphHome() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4">
      <path d="M2 7 L8 2 L14 7 V13 A1 1 0 0 1 13 14 H3 A1 1 0 0 1 2 13 Z" />
      <path d="M6 14 V10 H10 V14" />
    </svg>
  );
}
function GlyphJobs() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4">
      <rect x="2" y="4" width="12" height="10" />
      <path d="M5 4 V2 H11 V4" />
      <path d="M2 8 H14" />
    </svg>
  );
}
function GlyphWorkers() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4">
      <circle cx="5" cy="6" r="2" />
      <circle cx="11" cy="6" r="2" />
      <path d="M2 14 C2 11 3 10 5 10 C7 10 8 11 8 14" />
      <path d="M8 14 C8 11 9 10 11 10 C13 10 14 11 14 14" />
    </svg>
  );
}
function GlyphReports() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4">
      <path d="M2 14 H14" />
      <rect x="3" y="9" width="2" height="5" />
      <rect x="7" y="6" width="2" height="8" />
      <rect x="11" y="3" width="2" height="11" />
    </svg>
  );
}

// ── North arrow ────────────────────────────────────────────────────────
// Tiny compass glyph for the sidebar foot — construction doc convention.
function NorthArrow() {
  return (
    <svg viewBox="0 0 26 26" fill="none" aria-hidden>
      <circle cx="13" cy="13" r="11" stroke="currentColor" strokeWidth="0.8" opacity="0.55" />
      {/* Filled north lobe (amber) */}
      <path d="M13 3 L16 13 L13 11 L10 13 Z" fill="currentColor" />
      {/* Hollow south lobe */}
      <path d="M13 23 L16 13 L13 15 L10 13 Z" stroke="currentColor" strokeWidth="0.8" opacity="0.55" />
      <text x="13" y="2" textAnchor="middle" fontSize="5" fill="currentColor" fontFamily="var(--font-mono)" fontWeight="600">N</text>
    </svg>
  );
}

// ── Scale bar ──────────────────────────────────────────────────────────
function ScaleBar() {
  return (
    <div className="scale-bar" aria-label="scale bar">
      <span>0</span>
      <span className="bar">
        <span className="seg fill" />
        <span className="seg" />
        <span className="seg fill" />
        <span className="seg" />
      </span>
      <span>1:100</span>
    </div>
  );
}

// Nav items get drawing-code indexes. "A" = Architectural series.
const nav = [
  { href: "/", label: "Home", Glyph: GlyphHome, idx: "A.01" },
  { href: "/jobs", label: "All Jobs", Glyph: GlyphJobs, idx: "A.02" },
  { href: "/workers", label: "Workers", Glyph: GlyphWorkers, idx: "A.03" },
  { href: "/reports", label: "Reports", Glyph: GlyphReports, idx: "A.04" },
];

interface Props { jobs: Job[]; userEmail: string }

export default function Sidebar({ jobs, userEmail }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [showResults, setShowResults] = useState(false);

  const results = search.trim() ? searchJobs(jobs, search).slice(0, 6) : [];

  // Current date in drawing-set format (DD-MMM-YY), for the foot stamp.
  const today = new Date();
  const revDate = `${String(today.getDate()).padStart(2, "0")}·${today
    .toLocaleString("en-US", { month: "short" })
    .toUpperCase()}·${String(today.getFullYear()).slice(-2)}`;

  return (
    <aside className="sidebar">
      {/* Title block — brand */}
      <div className="sidebar-brand">
        <h1 className="wordmark">Contractor <span style={{ color: "var(--amber)" }}>CRM</span></h1>
        <span className="tag">BLUEPRINT · MVP</span>
      </div>

      {/* User strip — replaces the project meta block */}
      <div className="sidebar-project-meta">
        <div style={{ minWidth: 0, flex: 1 }}>
          <div className="k">User</div>
          <div className="v" style={{ fontSize: 11, letterSpacing: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {userEmail}
          </div>
        </div>
      </div>

      {/* Search */}
      <div className="sidebar-search">
        <input
          type="text"
          placeholder="Search jobs..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setShowResults(true); }}
          onFocus={() => setShowResults(true)}
          onBlur={() => setTimeout(() => setShowResults(false), 200)}
        />
        {showResults && results.length > 0 && (
          <div className="sidebar-results">
            {results.map((job) => (
              <a
                key={job.id}
                onMouseDown={(e) => {
                  e.preventDefault();
                  router.push(`/jobs/${job.id}`);
                  setSearch("");
                  setShowResults(false);
                }}
              >
                <div className="r-name">{job.name}</div>
                <div className="r-meta">{job.type} · {job.stage}</div>
              </a>
            ))}
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="sidebar-nav">
        {nav.map(({ href, label, Glyph, idx }) => {
          const isActive = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link key={href} href={href} className={isActive ? "active" : ""}>
              <span className="idx">{idx}</span>
              <span className="glyph"><Glyph /></span>
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Sign out */}
      <div className="sidebar-signout-wrap">
        <form action={logoutAction}>
          <button type="submit" className="btn btn-rust" style={{ display: "flex", justifyContent: "center", width: "100%" }}>Sign out</button>
        </form>
      </div>

      {/* Foot — north arrow + scale bar + rev stamp, like a real title block */}
      <div className="sidebar-foot">
        <div className="north-arrow" aria-hidden>
          <NorthArrow />
        </div>
        <div className="foot-col">
          <ScaleBar />
          <span className="rev">REV A · {revDate}</span>
        </div>
      </div>
    </aside>
  );
}
