"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import Toast from "./components/Toast";
import Modal from "./components/Modal";
import {
  initialJobs,
  initialWorkers,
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
  PieChart,
  Pie,
} from "recharts";

type Tab = "dashboard" | "pipeline";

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

  // ── Shared data ──
  const bids = jobs.filter((j) => j.stage === "Bid");
  const activeJobs = jobs.filter((j) => j.stage === "Active");
  const completed = jobs.filter((j) => j.stage === "Completed");
  const totalByStage = (list: Job[]) => list.reduce((s, j) => s + j.projectedCost, 0);

  // ── Pipeline handlers ──
  const handleAcceptBid = useCallback((id: string, name: string) => {
    setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, stage: "Active" as const, startDate: new Date().toISOString().split("T")[0] } : j)));
    setToast(`✓ ${name} moved to Active Jobs`);
  }, []);

  const handleMarkComplete = useCallback((id: string, name: string) => {
    setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, stage: "Completed" as const, completedAt: new Date().toISOString().split("T")[0] } : j)));
    setToast(`✓ ${name} completed — notification sent`);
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
    setToast(`✓ New bid created: ${formData.name}`);
    setShowNewBidModal(false);
    setFormData({ name: "", type: "Commercial", projectedCost: "", estimatedWeeks: "", notes: "" });
  };

  // ── Dashboard data ──
  const projectedTotal = [...activeJobs, ...bids].reduce((s, j) => s + j.projectedCost, 0);
  const actualTotal = activeJobs.reduce((s, j) => s + j.actualCost, 0);
  const avgMargin = activeJobs.length > 0
    ? activeJobs.reduce((s, j) => s + calcMargin(j.projectedCost, j.actualCost), 0) / activeJobs.length
    : 0;

  const typeColors: Record<string, string> = { Commercial: "#1B4F72", Insurance: "#8E44AD", Residential: "#27AE60" };
  const revenueByType = (["Commercial", "Insurance", "Residential"] as JobType[]).map((type) => ({
    type,
    revenue: jobs.filter((j) => j.type === type).reduce((s, j) => s + j.projectedCost, 0),
  }));

  const jobsByType = (["Commercial", "Insurance", "Residential"] as JobType[]).map((type) => ({
    name: type,
    value: jobs.filter((j) => j.type === type).length,
  }));

  const latestNotifications = [...notifications]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5);

  const getJobName = (jobId: string) => jobs.find((j) => j.id === jobId)?.name || "Unknown";

  // ── Tab styles ──
  const tabStyle = (active: boolean): React.CSSProperties => ({
    padding: "10px 24px",
    fontSize: 14,
    fontWeight: 600,
    cursor: "pointer",
    border: "none",
    borderBottom: active ? "3px solid #1B4F72" : "3px solid transparent",
    background: "transparent",
    color: active ? "#1B4F72" : "#7F8C8D",
    transition: "all 0.2s",
  });

  return (
    <>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
        <h1 style={{ margin: 0, fontSize: 28, fontWeight: 700 }}>Home</h1>
        <button className="btn btn-primary" onClick={() => setShowNewBidModal(true)}>
          + New Bid
        </button>
      </div>

      {/* Tabs */}
      <div style={{ borderBottom: "1px solid #E5E7EB", marginBottom: 24 }}>
        <button style={tabStyle(tab === "pipeline")} onClick={() => setTab("pipeline")}>Pipeline</button>
        <button style={tabStyle(tab === "dashboard")} onClick={() => setTab("dashboard")}>Dashboard</button>
      </div>

      {/* ═══════════ PIPELINE TAB ═══════════ */}
      {tab === "pipeline" && (
        <div style={{ display: "flex", gap: 16 }}>
          {/* Bids */}
          <div className="pipeline-col">
            <h2 style={{ color: "#E67E22" }}>Open Bids ({bids.length}) — {formatCurrency(totalByStage(bids))}</h2>
            {bids.map((job) => (
              <Link key={job.id} href={`/jobs/${job.id}`} style={{ textDecoration: "none", color: "inherit" }}>
                <div className={`job-card ${job.type.toLowerCase()}`}>
                  <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 6 }}>{job.name}</div>
                  <div style={{ display: "flex", gap: 6, marginBottom: 6 }}>
                    <span className={`tag ${job.type.toLowerCase()}`}>{job.type}</span>
                  </div>
                  <div style={{ color: "#7F8C8D", fontSize: 13, marginBottom: 10 }}>{formatCurrency(job.projectedCost)}</div>
                  <button className="btn btn-success" style={{ fontSize: 12, padding: "5px 12px" }} onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleAcceptBid(job.id, job.name); }}>
                    Accept Bid
                  </button>
                </div>
              </Link>
            ))}
            {bids.length === 0 && <div style={{ color: "#7F8C8D", fontSize: 13, textAlign: "center", padding: 32 }}>No open bids</div>}
          </div>

          {/* Active */}
          <div className="pipeline-col">
            <h2 style={{ color: "#1B4F72" }}>Active Jobs ({activeJobs.length}) — {formatCurrency(totalByStage(activeJobs))}</h2>
            {activeJobs.map((job) => (
              <Link key={job.id} href={`/jobs/${job.id}`} style={{ textDecoration: "none", color: "inherit" }}>
                <div className={`job-card ${job.type.toLowerCase()}`}>
                  <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 6 }}>{job.name}</div>
                  <div style={{ display: "flex", gap: 6, marginBottom: 6 }}>
                    <span className={`tag ${job.type.toLowerCase()}`}>{job.type}</span>
                  </div>
                  <div style={{ color: "#7F8C8D", fontSize: 13, marginBottom: 10 }}>{formatCurrency(job.projectedCost)}</div>
                  <button className="btn btn-outline" style={{ fontSize: 12, padding: "5px 12px" }} onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleMarkComplete(job.id, job.name); }}>
                    Mark Complete
                  </button>
                </div>
              </Link>
            ))}
            {activeJobs.length === 0 && <div style={{ color: "#7F8C8D", fontSize: 13, textAlign: "center", padding: 32 }}>No active jobs</div>}
          </div>

          {/* Completed */}
          <div className="pipeline-col">
            <h2 style={{ color: "#27AE60" }}>Completed ({completed.length}) — {formatCurrency(totalByStage(completed))}</h2>
            {completed.map((job) => (
              <Link key={job.id} href={`/jobs/${job.id}`} style={{ textDecoration: "none", color: "inherit" }}>
                <div className={`job-card ${job.type.toLowerCase()}`}>
                  <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 6 }}>{job.name}</div>
                  <div style={{ display: "flex", gap: 6, marginBottom: 6 }}>
                    <span className={`tag ${job.type.toLowerCase()}`}>{job.type}</span>
                  </div>
                  <div style={{ color: "#7F8C8D", fontSize: 13 }}>{formatCurrency(job.projectedCost)}</div>
                </div>
              </Link>
            ))}
            {completed.length === 0 && <div style={{ color: "#7F8C8D", fontSize: 13, textAlign: "center", padding: 32 }}>No completed jobs</div>}
          </div>
        </div>
      )}

      {/* ═══════════ DASHBOARD TAB ═══════════ */}
      {tab === "dashboard" && (
        <div>
          {/* Stat cards */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 16, marginBottom: 28 }}>
            <div className="stat-card">
              <h3>Active Jobs</h3>
              <div className="value" style={{ color: "#27AE60" }}>{activeJobs.length}</div>
            </div>
            <div className="stat-card">
              <h3>Open Bids</h3>
              <div className="value" style={{ color: "#E67E22" }}>{bids.length}</div>
            </div>
            <div className="stat-card">
              <h3>Projected Revenue</h3>
              <div className="value" style={{ color: "#1B4F72", fontSize: 20 }}>{formatCurrency(projectedTotal)}</div>
            </div>
            <div className="stat-card">
              <h3>Actual Costs</h3>
              <div className="value" style={{ color: "#27AE60", fontSize: 20 }}>{formatCurrency(actualTotal)}</div>
            </div>
            <div className="stat-card">
              <h3>Avg Margin</h3>
              <div className="value" style={{ color: avgMargin >= 10 ? "#27AE60" : "#E67E22" }}>{formatPercent(avgMargin)}</div>
            </div>
          </div>

          {/* Charts row */}
          <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 20, marginBottom: 28 }}>
            <div style={{ background: "white", borderRadius: 12, padding: 24, boxShadow: "0 1px 3px rgba(0,0,0,0.08)" }}>
              <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 16, marginTop: 0 }}>Revenue by Job Type</h2>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={revenueByType}>
                  <XAxis dataKey="type" />
                  <YAxis />
                  <Tooltip formatter={(v) => formatCurrency(v as number)} />
                  <Bar dataKey="revenue">
                    {revenueByType.map((e, i) => <Cell key={i} fill={typeColors[e.type]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Notifications */}
            <div>
              <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 12, marginTop: 0 }}>Notifications</h2>
              {latestNotifications.map((n) => (
                <div key={n.id} style={{
                  background: "white", borderRadius: 8, padding: 12, marginBottom: 8,
                  borderLeft: `4px solid ${n.type === "success" ? "#27AE60" : n.type === "warning" ? "#E67E22" : "#1B4F72"}`,
                  boxShadow: "0 1px 2px rgba(0,0,0,0.06)",
                }}>
                  <div style={{ display: "flex", gap: 8 }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 500, fontSize: 13, marginBottom: 2 }}>{getJobName(n.jobId)}</div>
                      <div style={{ color: "#7F8C8D", fontSize: 12 }}>{n.message}</div>
                    </div>
                    {!n.read && <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#1B4F72", marginTop: 4 }} />}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Active jobs table */}
          <div style={{ background: "white", borderRadius: 12, padding: 24, boxShadow: "0 1px 3px rgba(0,0,0,0.08)" }}>
            <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 12, marginTop: 0 }}>Active Jobs</h2>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Type</th>
                  <th>Projected</th>
                  <th>Actual</th>
                  <th>Margin</th>
                  <th>Workers</th>
                </tr>
              </thead>
              <tbody>
                {activeJobs.map((j) => {
                  const m = calcMargin(j.projectedCost, j.actualCost);
                  return (
                    <tr key={j.id}>
                      <td><Link href={`/jobs/${j.id}`} style={{ color: "#1B4F72", fontWeight: 500, textDecoration: "none" }}>{j.name}</Link></td>
                      <td><span className={`tag ${j.type.toLowerCase()}`}>{j.type}</span></td>
                      <td>{formatCurrency(j.projectedCost)}</td>
                      <td>{formatCurrency(j.actualCost)}</td>
                      <td style={{ color: m >= 10 ? "#27AE60" : m >= 0 ? "#E67E22" : "#E74C3C", fontWeight: 600 }}>{formatPercent(m)}</td>
                      <td>{j.workers.length}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ═══════════ NEW BID MODAL ═══════════ */}
      {showNewBidModal && (
        <Modal title="New Bid" onClose={() => setShowNewBidModal(false)}>
          <form onSubmit={handleCreateBid}>
            <div style={{ marginBottom: 16 }}>
              <label className="label">Job Name</label>
              <input className="input" type="text" name="name" value={formData.name} onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))} required placeholder="e.g., Smith Residence Renovation" />
            </div>
            <div style={{ marginBottom: 16 }}>
              <label className="label">Job Type</label>
              <select className="input" value={formData.type} onChange={(e) => setFormData((p) => ({ ...p, type: e.target.value as JobType }))}>
                <option value="Commercial">Commercial</option>
                <option value="Insurance">Insurance</option>
                <option value="Residential">Residential</option>
              </select>
            </div>
            <div style={{ marginBottom: 16 }}>
              <label className="label">Projected Cost ($)</label>
              <input className="input" type="number" value={formData.projectedCost} onChange={(e) => setFormData((p) => ({ ...p, projectedCost: e.target.value }))} required placeholder="0" />
            </div>
            <div style={{ marginBottom: 16 }}>
              <label className="label">Estimated Weeks</label>
              <input className="input" type="number" value={formData.estimatedWeeks} onChange={(e) => setFormData((p) => ({ ...p, estimatedWeeks: e.target.value }))} required placeholder="0" />
            </div>
            <div style={{ marginBottom: 20 }}>
              <label className="label">Notes</label>
              <textarea className="input" value={formData.notes} onChange={(e) => setFormData((p) => ({ ...p, notes: e.target.value }))} placeholder="Additional details..." rows={3} />
            </div>
            <button type="submit" className="btn btn-primary">Create Bid</button>
          </form>
        </Modal>
      )}

      {toast && <Toast message={toast} onClose={() => setToast(null)} />}
    </>
  );
}
