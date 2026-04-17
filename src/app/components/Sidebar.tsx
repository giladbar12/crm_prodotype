"use client";
import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { initialJobs, searchJobs } from "@/data/store";

const nav = [
  { href: "/", label: "Home", icon: "🏠" },
  { href: "/jobs", label: "All Jobs", icon: "📁" },
  { href: "/workers", label: "Workers", icon: "👷" },
  { href: "/reports", label: "Reports", icon: "📈" },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [showResults, setShowResults] = useState(false);

  const results = search.trim() ? searchJobs(initialJobs, search).slice(0, 6) : [];

  return (
    <div className="sidebar" style={{ display: "flex", flexDirection: "column", position: "relative" }}>
      <div style={{ padding: "24px 20px 20px", borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
        <h1 style={{ color: "white", fontSize: 18, fontWeight: 700, margin: 0 }}>Contractor CRM</h1>
        <p style={{ color: "rgba(255,255,255,0.5)", fontSize: 12, margin: "4px 0 0" }}>Job Management</p>
      </div>

      {/* Search */}
      <div style={{ padding: "16px 16px 8px", position: "relative" }}>
        <input
          type="text"
          placeholder="Search jobs..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setShowResults(true); }}
          onFocus={() => setShowResults(true)}
          onBlur={() => setTimeout(() => setShowResults(false), 200)}
          style={{
            width: "100%",
            padding: "8px 12px",
            borderRadius: 8,
            border: "1px solid rgba(255,255,255,0.2)",
            background: "rgba(255,255,255,0.1)",
            color: "white",
            fontSize: 13,
            outline: "none",
            boxSizing: "border-box",
          }}
        />
        {showResults && results.length > 0 && (
          <div style={{
            position: "absolute",
            top: "100%",
            left: 16,
            right: 16,
            background: "white",
            borderRadius: 8,
            boxShadow: "0 8px 30px rgba(0,0,0,0.2)",
            zIndex: 50,
            overflow: "hidden",
          }}>
            {results.map((job) => (
              <div
                key={job.id}
                onClick={() => { router.push(`/jobs/${job.id}`); setSearch(""); setShowResults(false); }}
                style={{
                  padding: "10px 14px",
                  cursor: "pointer",
                  borderBottom: "1px solid #F0F0F0",
                  fontSize: 13,
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = "#F8F9FA")}
                onMouseLeave={(e) => (e.currentTarget.style.background = "white")}
              >
                <div style={{ fontWeight: 600, color: "#2C3E50", marginBottom: 2 }}>{job.name}</div>
                <div style={{ display: "flex", gap: 8 }}>
                  <span style={{ fontSize: 11, color: "#1B4F72" }}>{job.type}</span>
                  <span style={{ fontSize: 11, color: "#7F8C8D" }}>{job.stage}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <nav style={{ marginTop: 4 }}>
        {nav.map((item) => {
          const isActive = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link key={item.href} href={item.href} className={isActive ? "active" : ""}>
              <span style={{ fontSize: 18 }}>{item.icon}</span>
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div style={{ marginTop: "auto", padding: "16px 20px", borderTop: "1px solid rgba(255,255,255,0.1)" }}>
        <p style={{ color: "rgba(255,255,255,0.4)", fontSize: 11, margin: 0 }}>MVP Prototype</p>
        <p style={{ color: "rgba(255,255,255,0.3)", fontSize: 10, margin: "2px 0 0" }}>Local — No Backend</p>
      </div>
    </div>
  );
}
