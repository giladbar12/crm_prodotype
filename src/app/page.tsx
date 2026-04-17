"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import Toast from "./components/Toast";
import Modal from "./components/Modal";
import PageHeader from "./components/PageHeader";
import {
  initialJobs,
  initialNotifications,
  formatCurrency,
  formatPercent,
  calcMargin,
  generateId,
  type Job,
  type JobType,
  type Notification,
} from "@/data/store";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  CartesianGrid,
} from "recharts";

type Tab = "dashboard" | "pipeline";

// Chart colors pulled from CSS variables so recharts matches the design system.
const CHART_COLORS = {
  commercial: "#4ECDC4",
  insurance: "#C792EA",
  residential: "#95D5B2",
  amber: "#FFB300",
  axis: "#6A6E79",
  grid: "#262A33",
  surface: "#15181E",
  surfaceHi: "#242934",
  text: "#EDE9DC",
};

const typeChartColors: Record<string, string> = {
  Commercial: CHART_COLORS.commercial,
  Insurance: CHART_COLORS.insurance,
  Residential: CHART_COLORS.residential,
};

export default function Home() {
  const [tab, setTab] = useState<Tab>("pipeline");
  const [jobs, setJobs] = useState<Job[]>(initialJobs);
  const [notifications] = useState<Notification[]>(initialNotifications);
  const [toast, setToast] = useState<string | null>(null);
  const [showNewBidModal, setShowNewBidModal] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    type: "Commercial" as JobType,
    projectedCost: "",
    estimatedWeeks: "",
    notes: "",
  });

  // ── Derived data ──
  const bids = jobs.filter((j) => j.stage === "Bid");
  const activeJobs = jobs.filter((j) => j.stage === "Active");
  const completed = jobs.filter((j) => j.stage === "Completed");
  const totalByStage = (list: Job[]) => list.reduce((s, j) => s + j.projectedCost, 0);

  // ── Pipeline handlers ──
  const handleAcceptBid = useCallback((id: string, name: string) => {
    setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, stage: "Active" as const, startDate: new Date().toISOString().split("T")[0] } : j)));
    setToast(`${name} moved to Active`);
  }, []);

  const handleMarkComplete = useCallback((id: string, name: string) => {
    setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, stage: "Completed" as const, completedAt: new Date().toISOString().split("T")[0] } : j)));
    setToast(`${name} complete — notification logged`);
  }, []);

  const handleCreateBid = (e: React.FormEvent) => {
    e.preventDefault();
    const newJob: Job = {
      id: generateId(),
      name: formData.name,
      type: formData.type,
      stage: "Bid",
      projectedCost: parseFloat(formData.projectedCost) || 0,
      actualCost: 0,
      estimatedWeeks: parseInt(formData.estimatedWeeks) || 0,
      startDate: "",
      workers: [],
      materials: [],
      files: [],
      notes: formData.notes,
      contact: {},
      createdAt: new Date().toISOString().split("T")[0],
    };
    setJobs((prev) => [...prev, newJob]);
    setToast(`New bid logged — ${formData.name}`);
    setShowNewBidModal(false);
    setFormData({ name: "", type: "Commercial", projectedCost: "", estimatedWeeks: "", notes: "" });
  };

  // ── Dashboard data ──
  const projectedTotal = [...activeJobs, ...bids].reduce((s, j) => s + j.projectedCost, 0);
  const actualTotal = activeJobs.reduce((s, j) => s + j.actualCost, 0);
  const avgMargin = activeJobs.length > 0
    ? activeJobs.reduce((s, j) => s + calcMargin(j.projectedCost, j.actualCost), 0) / activeJobs.length
    : 0;

  const revenueByType = (["Commercial", "Insurance", "Residential"] as JobType[]).map((type) => ({
    type,
    revenue: jobs.filter((j) => j.type === type).reduce((s, j) => s + j.projectedCost, 0),
  }));

  const latestNotifications = [...notifications]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5);

  const getJobName = (jobId: string) => jobs.find((j) => j.id === jobId)?.name || "Unknown";

  return (
    <>
      {/* Title block — drawing-set header */}
      <PageHeader
        sheet="A.01"
        sheetOf="01 OF 04"
        crumbs={<>JOBSITE &nbsp;/&nbsp; <span className="amber">HOME</span></>}
        title={<><em>Operations</em> <span className="ink-accent">Overview</span></>}
        meta={[
          { k: "Rev",   v: "A", accent: true },
          { k: "Stage", v: `${activeJobs.length} ACT · ${bids.length} BID` },
          { k: "Scale", v: "1:1" },
        ]}
        action={
          <button className="btn btn-primary" onClick={() => setShowNewBidModal(true)}>
            + New Bid
          </button>
        }
      />

      {/* Tabs */}
      <div className="tabs">
        <button className={`tab ${tab === "pipeline" ? "active" : ""}`} onClick={() => setTab("pipeline")}>
          Pipeline
        </button>
        <button className={`tab ${tab === "dashboard" ? "active" : ""}`} onClick={() => setTab("dashboard")}>
          Dashboard
        </button>
      </div>

      {/* ═════════════ PIPELINE ═════════════ */}
      {tab === "pipeline" && (
        <div className="pipeline-grid reveal">
          <PipelineCol
            kind="bids"
            title="Open Bids"
            count={bids.length}
            total={totalByStage(bids)}
          >
            {bids.map((job) => (
              <Link key={job.id} href={`/jobs/${job.id}`}>
                <div className={`job-card reticle-target ${job.type.toLowerCase()}`}>
                  <span className="reticle-tr" /><span className="reticle-bl" />
                  <span className="job-id">SHEET {job.id.toUpperCase()}</span>
                  <div className="job-name">{job.name}</div>
                  <div style={{ display: "flex", gap: 6, marginBottom: 10, alignItems: "center", flexWrap: "wrap" }}>
                    <span className={`tag ${job.type.toLowerCase()}`}>{job.type}</span>
                    <span className="stamp stamp-rev">Pending Rev</span>
                  </div>
                  <div className="job-row">
                    <span className="job-cost">{formatCurrency(job.projectedCost)}</span>
                    <button
                      className="btn btn-success btn-sm"
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleAcceptBid(job.id, job.name); }}
                    >
                      Accept
                    </button>
                  </div>
                </div>
              </Link>
            ))}
            {bids.length === 0 && <div className="empty-col">No open bids</div>}
          </PipelineCol>

          <PipelineCol
            kind="active"
            title="Active Jobs"
            count={activeJobs.length}
            total={totalByStage(activeJobs)}
          >
            {activeJobs.map((job) => (
              <Link key={job.id} href={`/jobs/${job.id}`}>
                <div className={`job-card reticle-target ${job.type.toLowerCase()}`}>
                  <span className="reticle-tr" /><span className="reticle-bl" />
                  <span className="job-id">SHEET {job.id.toUpperCase()}</span>
                  <div className="job-name">{job.name}</div>
                  <div style={{ display: "flex", gap: 6, marginBottom: 10, alignItems: "center", flexWrap: "wrap" }}>
                    <span className={`tag ${job.type.toLowerCase()}`}>{job.type}</span>
                    <span className="stamp stamp-info">Issued</span>
                  </div>
                  <div className="job-row">
                    <span className="job-cost">{formatCurrency(job.projectedCost)}</span>
                    <button
                      className="btn btn-ghost btn-sm"
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleMarkComplete(job.id, job.name); }}
                    >
                      Complete
                    </button>
                  </div>
                </div>
              </Link>
            ))}
            {activeJobs.length === 0 && <div className="empty-col">No active jobs</div>}
          </PipelineCol>

          <PipelineCol
            kind="completed"
            title="Completed"
            count={completed.length}
            total={totalByStage(completed)}
          >
            {completed.map((job) => (
              <Link key={job.id} href={`/jobs/${job.id}`}>
                <div className={`job-card reticle-target ${job.type.toLowerCase()}`}>
                  <span className="reticle-tr" /><span className="reticle-bl" />
                  <span className="job-id">SHEET {job.id.toUpperCase()}</span>
                  <div className="job-name">{job.name}</div>
                  <div style={{ display: "flex", gap: 6, marginBottom: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <span className={`tag ${job.type.toLowerCase()}`}>{job.type}</span>
                    <span className="stamp stamp-ok">Approved</span>
                  </div>
                  <div className="job-cost">{formatCurrency(job.projectedCost)}</div>
                </div>
              </Link>
            ))}
            {completed.length === 0 && <div className="empty-col">No completed jobs</div>}
          </PipelineCol>
        </div>
      )}

      {/* ═════════════ DASHBOARD ═════════════ */}
      {tab === "dashboard" && (
        <div className="reveal">
          {/* Hero metric — projected revenue, set against a dimension-line background */}
          <div className="surface halftone" style={{ marginBottom: 24, padding: "28px 32px 26px", position: "relative" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 24, flexWrap: "wrap" }}>
              <div>
                <div className="label-caps" style={{ color: "var(--text-muted)", marginBottom: 10 }}>
                  Portfolio · Projected Revenue
                </div>
                <div className="hero-numeric">
                  {formatCurrency(projectedTotal)}
                  <span className="unit">USD</span>
                </div>
                <div className="fig-caption" style={{ marginTop: 14 }}>
                  <span className="amber">FIG 01 —</span> Active + Bids, total projected value across the active sheet set.
                </div>
              </div>
              <div style={{ display: "flex", gap: 14, alignItems: "flex-end", flexWrap: "wrap" }}>
                <MiniStat k="Active" v={String(activeJobs.length).padStart(2, "0")} accent="cyan" />
                <MiniStat k="Bids"   v={String(bids.length).padStart(2, "0")}       accent="amber" />
                <MiniStat k="Margin" v={formatPercent(avgMargin)} accent={avgMargin >= 10 ? "green" : "amber"} />
              </div>
            </div>
          </div>

          {/* Dimension-line stats row */}
          <div className="grid-cols-auto" style={{ marginBottom: 32 }}>
            <div className="stat stat-dim stat-cyan">
              <span className="dim-right-tick" />
              <span className="dim-label">A · Active</span>
              <span className="stat-label">Active Jobs</span>
              <span className="stat-value val-cyan">{String(activeJobs.length).padStart(2, "0")}</span>
              <div className="stat-meta">IN PROGRESS</div>
            </div>
            <div className="stat stat-dim stat-primary">
              <span className="dim-right-tick" />
              <span className="dim-label">B · Bids</span>
              <span className="stat-label">Open Bids</span>
              <span className="stat-value val-amber">{String(bids.length).padStart(2, "0")}</span>
              <div className="stat-meta">AWAITING APPROVAL</div>
            </div>
            <div className="stat">
              <span className="stat-label">Projected Revenue</span>
              <span className="stat-value" style={{ fontSize: 20 }}>{formatCurrency(projectedTotal)}</span>
              <div className="stat-meta">ACTIVE + BIDS</div>
            </div>
            <div className="stat">
              <span className="stat-label">Actual Costs</span>
              <span className="stat-value" style={{ fontSize: 20 }}>{formatCurrency(actualTotal)}</span>
              <div className="stat-meta">BOOKED TO DATE</div>
            </div>
            <div className="stat">
              <span className="stat-label">Avg Margin</span>
              <span className={`stat-value ${avgMargin >= 10 ? "val-green" : "val-amber"}`}>{formatPercent(avgMargin)}</span>
              <div className="stat-meta">ACTIVE JOBS</div>
            </div>
          </div>

          {/* Chart + Notifications */}
          <div className="grid-2-1" style={{ marginBottom: 32 }}>
            <div className="surface">
              <div className="section-head" style={{ margin: "0 0 20px", paddingBottom: 12 }}>
                <h2>Revenue by Type</h2>
                <span className="section-hint">USD · PROJECTED</span>
              </div>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={revenueByType} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke={CHART_COLORS.grid} vertical={false} />
                  <XAxis
                    dataKey="type"
                    stroke={CHART_COLORS.axis}
                    tick={{ fill: CHART_COLORS.axis, fontSize: 11, fontFamily: "var(--font-mono)", letterSpacing: 2 }}
                    axisLine={{ stroke: CHART_COLORS.grid }}
                    tickLine={false}
                  />
                  <YAxis
                    stroke={CHART_COLORS.axis}
                    tick={{ fill: CHART_COLORS.axis, fontSize: 10, fontFamily: "var(--font-mono)" }}
                    axisLine={{ stroke: CHART_COLORS.grid }}
                    tickLine={false}
                    tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(255,179,0,0.06)" }}
                    contentStyle={{
                      background: CHART_COLORS.surfaceHi,
                      border: `1px solid ${CHART_COLORS.grid}`,
                      fontFamily: "var(--font-mono)",
                      fontSize: 11,
                      color: CHART_COLORS.text,
                    }}
                    formatter={(v) => formatCurrency(v as number)}
                  />
                  <Bar dataKey="revenue">
                    {revenueByType.map((e, i) => <Cell key={i} fill={typeChartColors[e.type]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div>
              <div className="section-head" style={{ margin: "0 0 14px", paddingBottom: 10 }}>
                <h2>Notifications</h2>
                <span className="section-hint">{latestNotifications.filter(n => !n.read).length} NEW</span>
              </div>
              {latestNotifications.map((n) => (
                <div key={n.id} className={`notif type-${n.type}`}>
                  {!n.read && <span className="n-dot" />}
                  <div className="n-title">{getJobName(n.jobId)}</div>
                  <div className="n-body">{n.message}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Active jobs table */}
          <div className="surface">
            <div className="section-head" style={{ margin: "0 0 10px", paddingBottom: 12 }}>
              <h2>Active Jobs</h2>
              <span className="section-hint">{activeJobs.length} IN PROGRESS</span>
            </div>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Type</th>
                  <th className="num">Projected</th>
                  <th className="num">Actual</th>
                  <th className="num">Margin</th>
                  <th className="num">Workers</th>
                </tr>
              </thead>
              <tbody>
                {activeJobs.map((j) => {
                  const m = calcMargin(j.projectedCost, j.actualCost);
                  return (
                    <tr key={j.id}>
                      <td><Link href={`/jobs/${j.id}`} className="link">{j.name}</Link></td>
                      <td><span className={`tag ${j.type.toLowerCase()}`}>{j.type}</span></td>
                      <td className="num">{formatCurrency(j.projectedCost)}</td>
                      <td className="num">{formatCurrency(j.actualCost)}</td>
                      <td className="num">
                        <span className={m >= 10 ? "val-up" : m >= 0 ? "val-flat" : "val-down"} style={{ fontWeight: 600 }}>
                          {formatPercent(m)}
                        </span>
                      </td>
                      <td className="num">{j.workers.length}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ═════════════ MODAL ═════════════ */}
      {showNewBidModal && (
        <Modal title="New Bid" onClose={() => setShowNewBidModal(false)}>
          <form onSubmit={handleCreateBid}>
            <div style={{ marginBottom: 18 }}>
              <label className="label">Job Name</label>
              <input
                className="input"
                type="text"
                value={formData.name}
                onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
                required
                placeholder="e.g., Smith Residence Renovation"
              />
            </div>
            <div style={{ marginBottom: 18 }}>
              <label className="label">Job Type</label>
              <select className="input" value={formData.type} onChange={(e) => setFormData((p) => ({ ...p, type: e.target.value as JobType }))}>
                <option value="Commercial">Commercial</option>
                <option value="Insurance">Insurance</option>
                <option value="Residential">Residential</option>
              </select>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 18 }}>
              <div>
                <label className="label">Projected Cost ($)</label>
                <input className="input" type="number" value={formData.projectedCost} onChange={(e) => setFormData((p) => ({ ...p, projectedCost: e.target.value }))} required placeholder="0" />
              </div>
              <div>
                <label className="label">Weeks</label>
                <input className="input" type="number" value={formData.estimatedWeeks} onChange={(e) => setFormData((p) => ({ ...p, estimatedWeeks: e.target.value }))} required placeholder="0" />
              </div>
            </div>
            <div style={{ marginBottom: 24 }}>
              <label className="label">Notes</label>
              <textarea className="input" value={formData.notes} onChange={(e) => setFormData((p) => ({ ...p, notes: e.target.value }))} placeholder="Additional details..." rows={3} />
            </div>
            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
              <button type="button" className="btn btn-ghost" onClick={() => setShowNewBidModal(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Create Bid</button>
            </div>
          </form>
        </Modal>
      )}

      {toast && <Toast message={toast} onClose={() => setToast(null)} />}
    </>
  );
}

/* ── Pipeline column subcomponent ──────────────────────────────────────── */

const SHEET_CODES: Record<"bids" | "active" | "completed", string> = {
  bids: "P.01",
  active: "P.02",
  completed: "P.03",
};

function PipelineCol({
  kind,
  title,
  count,
  total,
  children,
}: {
  kind: "bids" | "active" | "completed";
  title: string;
  count: number;
  total: number;
  children: React.ReactNode;
}) {
  return (
    <div className={`pipeline-col col-${kind}`}>
      <div className="col-head">
        <div className="col-title">
          {title}
          <span className="col-count">[{String(count).padStart(2, "0")}]</span>
        </div>
        <span className="col-total">{formatCurrency(total)}</span>
      </div>
      <div className="col-sheet">
        <span>SHEET <span className="amber">{SHEET_CODES[kind]}</span></span>
        <span>PIPELINE · REV A</span>
      </div>
      {children}
    </div>
  );
}

/* ── MiniStat — compact KV callout used beside the hero metric ────────── */

function MiniStat({ k, v, accent }: { k: string; v: string; accent: "cyan" | "amber" | "green" }) {
  const color =
    accent === "cyan"  ? "var(--cyan)"    :
    accent === "green" ? "var(--success)" :
                         "var(--amber)";
  return (
    <div style={{
      borderLeft: `2px solid ${color}`,
      paddingLeft: 12,
      minWidth: 88,
    }}>
      <div style={{
        fontFamily: "var(--font-mono)",
        fontSize: 9,
        letterSpacing: "0.24em",
        textTransform: "uppercase",
        color: "var(--text-muted)",
      }}>{k}</div>
      <div style={{
        fontFamily: "var(--font-mono)",
        fontSize: 20,
        fontVariantNumeric: "tabular-nums",
        fontWeight: 600,
        color,
        letterSpacing: "-0.01em",
        marginTop: 4,
      }}>{v}</div>
    </div>
  );
}
