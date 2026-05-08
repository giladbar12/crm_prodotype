"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import Toast from "./components/Toast";
import Modal from "./components/Modal";
import PageHeader from "./components/PageHeader";
import NewJobForm from "./components/NewJobForm";
import {
  formatCurrency,
  formatPercent,
  calcMargin,
  type Job,
  type JobType,
  type Notification,
} from "@/data/store";
import { createJob, acceptBid, markComplete, revertToBid, revertToActive } from "@/server/actions/jobs";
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

interface Props { initialJobs: Job[]; initialNotifications: Notification[] }

export default function HomeClient({ initialJobs, initialNotifications }: Props) {
  const [tab, setTab] = useState<Tab>("pipeline");
  const [jobs, setJobs] = useState<Job[]>(initialJobs);
  const [notifications] = useState<Notification[]>(initialNotifications);
  const [toast, setToast] = useState<string | null>(null);
  const [showNewJobModal, setShowNewJobModal] = useState(false);

  // ── Derived data ──
  const bids = jobs.filter((j) => j.stage === "Bid" && !j.archivedAt);
  const activeJobs = jobs.filter((j) => j.stage === "Active");
  const completed = jobs.filter((j) => j.stage === "Completed");

  /** Roll-up totals per stage column — both revenue (bidSize) and internal cost. */
  const sumBidSize = (list: Job[]) => list.reduce((s, j) => s + j.bidSize, 0);
  const sumEstCost = (list: Job[]) => list.reduce((s, j) => s + j.estimatedTotalCost, 0);
  const sumActualCost = (list: Job[]) => list.reduce((s, j) => s + j.actualCost, 0);

  // ── Pipeline handlers ──
  const handleAcceptBid = useCallback(async (id: string, name: string) => {
    try {
      const updated = await acceptBid(id);
      setJobs((prev) => prev.map((j) => (j.id === id ? updated : j)));
      setToast(`${name} moved to Active`);
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Failed to accept bid");
    }
  }, []);

  const handleMarkComplete = useCallback(async (id: string, name: string) => {
    try {
      const updated = await markComplete(id);
      setJobs((prev) => prev.map((j) => (j.id === id ? updated : j)));
      setToast(`${name} complete — notification logged`);
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Failed to mark complete");
    }
  }, []);

  const handleRevertToBid = useCallback(async (id: string, name: string) => {
    try {
      const updated = await revertToBid(id);
      setJobs((prev) => prev.map((j) => (j.id === id ? updated : j)));
      setToast(`${name} moved back to Bid`);
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Failed to revert to bid");
    }
  }, []);

  const handleRevertToActive = useCallback(async (id: string, name: string) => {
    try {
      const updated = await revertToActive(id);
      setJobs((prev) => prev.map((j) => (j.id === id ? updated : j)));
      setToast(`${name} moved back to Active`);
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Failed to revert to active");
    }
  }, []);

  const handleCreateJob = async (formJob: Job) => {
    try {
      const created = await createJob({
        name: formJob.name,
        type: formJob.type,
        stage: formJob.stage,
        constructionCompany: formJob.constructionCompany,
        location: formJob.location,
        bidSize: formJob.bidSize,
        estimatedTotalCost: formJob.estimatedTotalCost,
        marginPercent: formJob.marginPercent,
        actualCost: formJob.actualCost,
        estimatedWeeks: formJob.estimatedWeeks,
        startDate: formJob.startDate,
        endDate: formJob.endDate,
        completedAt: formJob.completedAt,
        notes: formJob.notes,
        contacts: formJob.contacts,
        files: formJob.files,
      });
      setJobs((prev) => [...prev, created]);
      setToast(
        created.stage === "Bid"
          ? `New bid logged — ${created.name}`
          : `${created.name} added — ${created.stage}`,
      );
      setShowNewJobModal(false);
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Failed to create job");
    }
  };

  // ── Dashboard data ──
  // Projected revenue uses bidSize (top-line revenue), not estimatedTotalCost.
  const projectedRevenue = [...activeJobs, ...bids].reduce((s, j) => s + j.bidSize, 0);
  const actualCostsToDate = activeJobs.reduce((s, j) => s + j.actualCost, 0);
  const avgMargin = activeJobs.length > 0
    ? activeJobs.reduce((s, j) => s + calcMargin(j.bidSize, j.actualCost), 0) / activeJobs.length
    : 0;

  const revenueByType = (["Commercial", "Insurance", "Residential"] as JobType[]).map((type) => ({
    type,
    revenue: jobs.filter((j) => j.type === type).reduce((s, j) => s + j.bidSize, 0),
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

      {/* Primary CTA — anchored under the Pipeline tab so it's the obvious next click. */}
      <div style={{ display: "flex", justifyContent: "flex-start", marginBottom: 18 }}>
        <button className="btn btn-primary" onClick={() => setShowNewJobModal(true)}>
          + New Job
        </button>
      </div>

      {/* ═════════════ PIPELINE ═════════════ */}
      {tab === "pipeline" && (
        <div className="pipeline-grid reveal">
          <PipelineCol
            kind="bids"
            title="Open Bids"
            count={bids.length}
            totalBid={sumBidSize(bids)}
            totalCost={sumEstCost(bids)}
          >
            {bids.map((job) => (
              <Link key={job.id} href={`/jobs/${job.id}`}>
                <div className={`job-card reticle-target ${job.type.toLowerCase()}`}>
                  <span className="reticle-tr" /><span className="reticle-bl" />
                  <span className="job-id">SHEET {job.id.toUpperCase()}</span>
                  <div className="job-name">{job.name}</div>
                  {job.constructionCompany && (
                    <div style={{ fontSize: 12, color: "var(--text-secondary)", marginBottom: 6 }}>
                      {job.constructionCompany}
                    </div>
                  )}
                  <div style={{ display: "flex", gap: 6, marginBottom: 10, alignItems: "center", flexWrap: "wrap" }}>
                    <span className={`tag ${job.type.toLowerCase()}`}>{job.type}</span>
                    <span className="stamp stamp-rev">Pending Rev</span>
                  </div>
                  <div className="job-row">
                    <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                      <span className="job-cost">{formatCurrency(job.bidSize)}</span>
                      <span style={{ fontSize: 10, color: "var(--text-muted)", fontFamily: "var(--font-mono)", letterSpacing: 1 }}>
                        EST COST {formatCurrency(job.estimatedTotalCost)} · {job.marginPercent.toFixed(1)}%
                      </span>
                    </div>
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
            totalBid={sumBidSize(activeJobs)}
            totalCost={sumEstCost(activeJobs)}
          >
            {activeJobs.map((job) => (
              <Link key={job.id} href={`/jobs/${job.id}`}>
                <div className={`job-card reticle-target ${job.type.toLowerCase()}`}>
                  <span className="reticle-tr" /><span className="reticle-bl" />
                  <span className="job-id">SHEET {job.id.toUpperCase()}</span>
                  <div className="job-name">{job.name}</div>
                  {job.constructionCompany && (
                    <div style={{ fontSize: 12, color: "var(--text-secondary)", marginBottom: 6 }}>
                      {job.constructionCompany}
                    </div>
                  )}
                  <div style={{ display: "flex", gap: 6, marginBottom: 10, alignItems: "center", flexWrap: "wrap" }}>
                    <span className={`tag ${job.type.toLowerCase()}`}>{job.type}</span>
                    <span className="stamp stamp-info">Issued</span>
                  </div>
                  <div className="job-row">
                    <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                      <span className="job-cost">{formatCurrency(job.bidSize)}</span>
                      <span style={{ fontSize: 10, color: "var(--text-muted)", fontFamily: "var(--font-mono)", letterSpacing: 1 }}>
                        ACTUAL {formatCurrency(job.actualCost)}
                      </span>
                    </div>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        className="btn btn-ghost btn-sm"
                        style={{ color: "var(--text-muted)" }}
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleRevertToBid(job.id, job.name); }}
                      >
                        ← Bid
                      </button>
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleMarkComplete(job.id, job.name); }}
                      >
                        Complete
                      </button>
                    </div>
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
            totalBid={sumBidSize(completed)}
            totalCost={sumActualCost(completed)}
          >
            {completed.map((job) => (
              <Link key={job.id} href={`/jobs/${job.id}`}>
                <div className={`job-card reticle-target ${job.type.toLowerCase()}`}>
                  <span className="reticle-tr" /><span className="reticle-bl" />
                  <span className="job-id">SHEET {job.id.toUpperCase()}</span>
                  <div className="job-name">{job.name}</div>
                  {job.constructionCompany && (
                    <div style={{ fontSize: 12, color: "var(--text-secondary)", marginBottom: 6 }}>
                      {job.constructionCompany}
                    </div>
                  )}
                  <div style={{ display: "flex", gap: 6, marginBottom: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <span className={`tag ${job.type.toLowerCase()}`}>{job.type}</span>
                    <span className="stamp stamp-ok">Approved</span>
                  </div>
                  <div className="job-row">
                    <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                      <span className="job-cost">{formatCurrency(job.actualCost > 0 ? job.actualCost : job.bidSize)}</span>
                      <span style={{ fontSize: 10, color: "var(--text-muted)", fontFamily: "var(--font-mono)", letterSpacing: 1 }}>
                        {job.actualCost > 0 ? `BID ${formatCurrency(job.bidSize)}` : "ACTUAL —"}
                      </span>
                    </div>
                    <button
                      className="btn btn-ghost btn-sm"
                      style={{ color: "var(--text-muted)" }}
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleRevertToActive(job.id, job.name); }}
                    >
                      ← Active
                    </button>
                  </div>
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
                  {formatCurrency(projectedRevenue)}
                  <span className="unit">USD</span>
                </div>
                <div className="fig-caption" style={{ marginTop: 14 }}>
                  <span className="amber">FIG 01 —</span> Active + Bids, total bid value across the active sheet set.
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
              <span className="stat-value" style={{ fontSize: 20 }}>{formatCurrency(projectedRevenue)}</span>
              <div className="stat-meta">ACTIVE + BIDS</div>
            </div>
            <div className="stat">
              <span className="stat-label">Actual Costs</span>
              <span className="stat-value" style={{ fontSize: 20 }}>{formatCurrency(actualCostsToDate)}</span>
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
                <span className="section-hint">USD · BID VALUE</span>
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
                  <th className="num">Bid Size</th>
                  <th className="num">Est Cost</th>
                  <th className="num">Actual</th>
                  <th className="num">Margin</th>
                  <th className="num">Crew</th>
                </tr>
              </thead>
              <tbody>
                {activeJobs.map((j) => {
                  const m = calcMargin(j.bidSize, j.actualCost);
                  return (
                    <tr key={j.id}>
                      <td><Link href={`/jobs/${j.id}`} className="link">{j.name}</Link></td>
                      <td><span className={`tag ${j.type.toLowerCase()}`}>{j.type}</span></td>
                      <td className="num">{formatCurrency(j.bidSize)}</td>
                      <td className="num">{formatCurrency(j.estimatedTotalCost)}</td>
                      <td className="num">{formatCurrency(j.actualCost)}</td>
                      <td className="num">
                        <span className={m >= 10 ? "val-up" : m >= 0 ? "val-flat" : "val-down"} style={{ fontWeight: 600 }}>
                          {formatPercent(m)}
                        </span>
                      </td>
                      <td className="num">{j.laborLines.length}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ═════════════ NEW JOB MODAL ═════════════ */}
      {showNewJobModal && (
        <Modal title="New Job" onClose={() => setShowNewJobModal(false)}>
          <NewJobForm
            onCreate={handleCreateJob}
            onCancel={() => setShowNewJobModal(false)}
          />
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
  totalBid,
  totalCost,
  children,
}: {
  kind: "bids" | "active" | "completed";
  title: string;
  count: number;
  totalBid: number;
  totalCost: number;
  children: React.ReactNode;
}) {
  return (
    <div className={`pipeline-col col-${kind}`}>
      <div className="col-head">
        <div className="col-title">
          {title}
          <span className="col-count">[{String(count).padStart(2, "0")}]</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 2 }}>
          <span className="col-total">{formatCurrency(totalBid)}</span>
          <span style={{ fontSize: 9, fontFamily: "var(--font-mono)", letterSpacing: 1.5, color: "var(--text-muted)", textTransform: "uppercase" }}>
            {kind === "completed" ? "ACT" : "EST"} {formatCurrency(totalCost)}
          </span>
        </div>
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
