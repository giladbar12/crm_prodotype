"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Toast from "../components/Toast";
import Modal from "../components/Modal";
import PageHeader from "../components/PageHeader";
import {
  formatCurrency,
  calcLineEstimatedPay,
  calcLineActualPay,
  payTypeLabel,
  payUnitLabel,
} from "@/data/store";
import type { PayType } from "@/data/store";
import type { Worker, Job } from "@/data/store";
import { createWorker, archiveWorker, unarchiveWorker, updateWorkerRate } from "@/server/actions/workers";
import { assignWorkerToJob, removeWorkerFromJob, updateWorkerJobLine } from "@/server/actions/jobs";

interface Props { initialWorkers: Worker[]; jobs: Job[] }

export default function WorkersClient({ initialWorkers, jobs }: Props) {
  const router = useRouter();

  // Local mirror of the roster. Source of truth lives in the in-memory repo;
  // we keep a copy in state so adds reflect instantly without re-fetching.
  const [workers, setWorkers] = useState<Worker[]>(initialWorkers);
  const [toast, setToast] = useState<string | null>(null);

  // Add-worker modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState("");
  const [newRate, setNewRate] = useState<string>("");
  const [newPayType, setNewPayType] = useState<PayType>("hourly");

  // Worker detail modal state
  const [viewWorker, setViewWorker] = useState<Worker | null>(null);

  // Edit-rate modal state
  const [editRateWorker, setEditRateWorker] = useState<Worker | null>(null);
  const [editRateValue, setEditRateValue] = useState<string>("");
  const [editPayType, setEditPayType] = useState<PayType>("hourly");
  const [rateMode, setRateMode] = useState<"forward" | "retroactive">("forward");

  // Roster view: "active" hides archived workers (the default), "archived"
  // shows only archived ones so you can review or unarchive.
  type RosterView = "active" | "archived";
  const [rosterView, setRosterView] = useState<RosterView>("active");

  // Per-job assignment editing state (inside the worker detail popup)
  const [editingJobLine, setEditingJobLine] = useState<{
    jobId: string;
    rate: string;
    estHrs: string;
    actHrs: string;
    payType: PayType;
  } | null>(null);
  const [assignJobId, setAssignJobId] = useState<string>("");
  const [assignRate, setAssignRate] = useState<string>("");
  const [assignPayType, setAssignPayType] = useState<PayType>("hourly");
  const [assignEstHrs, setAssignEstHrs] = useState<string>("");
  const [assignActHrs, setAssignActHrs] = useState<string>("");

  /**
   * Archive flips a worker into the "archived" set without touching their
   * labor history. The card is removed from the active grid and appears in
   * the archived grid; assignment history at the bottom of the page is
   * unchanged because pay records are real money paid out.
   */
  const handleArchive = async (id: string, name: string) => {
    try {
      const updated = await archiveWorker(id);
      setWorkers((prev) => prev.map((w) => (w.id === id ? updated : w)));
      setToast(`Archived ${name}`);
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Failed to archive worker");
    }
  };

  const handleUnarchive = async (id: string, name: string) => {
    try {
      const updated = await unarchiveWorker(id);
      setWorkers((prev) => prev.map((w) => (w.id === id ? updated : w)));
      setToast(`Restored ${name} to the crew`);
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Failed to unarchive worker");
    }
  };

  const activeWorkers   = workers.filter((w) => !w.archivedAt);
  const archivedWorkers = workers.filter((w) =>  w.archivedAt);
  const visibleWorkers  = rosterView === "active" ? activeWorkers : archivedWorkers;

  /**
   * Aggregate stats for one worker across all jobs.
   * Pay totals are derived from payRate × hours on each labor line.
   *  - estimatedPay: rate × estimatedHours summed across all this worker's lines
   *  - actualPay:    rate × actualHours summed across the same lines
   *  - estimatedHours / actualHours: raw hour totals, surfaced because the partner
   *    asked to see hours alongside dollars.
   */
  const getWorkerStats = (workerId: string) => {
    const jobsWithWorker = jobs.filter((job) =>
      job.laborLines.some((l) => l.workerId === workerId)
    );
    const totalJobs = jobsWithWorker.length;

    let estimatedPay = 0;
    let actualPay = 0;
    let estimatedHours = 0;
    let actualHours = 0;

    jobsWithWorker.forEach((job) => {
      const line = job.laborLines.find((l) => l.workerId === workerId);
      if (!line) return;
      estimatedPay += calcLineEstimatedPay(line);
      actualPay += calcLineActualPay(line);
      estimatedHours += line.estimatedHours;
      actualHours += line.actualHours;
    });

    return { totalJobs, estimatedPay, actualPay, estimatedHours, actualHours };
  };

  /** Flatten all (worker, job) labor lines into a single list for the assignment table. */
  const getAllJobAssignments = () => {
    const assignments: Array<{
      workerId: string;
      workerName: string;
      jobId: string;
      jobName: string;
      jobType: string;
      payRate: number;
      payType: PayType;
      estimatedHours: number;
      actualHours: number;
      estimatedPay: number;
      actualPay: number;
    }> = [];
    jobs.forEach((job) => {
      job.laborLines.forEach((line) => {
        const worker = workers.find((w) => w.id === line.workerId);
        if (worker) {
          assignments.push({
            workerId: worker.id,
            workerName: worker.name,
            jobId: job.id,
            jobName: job.name,
            jobType: job.type,
            payRate: line.payRate,
            payType: line.payType ?? "hourly",
            estimatedHours: line.estimatedHours,
            actualHours: line.actualHours,
            estimatedPay: calcLineEstimatedPay(line),
            actualPay: calcLineActualPay(line),
          });
        }
      });
    });
    return assignments;
  };

  const openEditRate = (worker: Worker) => {
    setEditRateWorker(worker);
    setEditRateValue(String(worker.payRate));
    setEditPayType(worker.payType ?? "hourly");
    setRateMode("forward");
  };

  const handleUpdateRate = async () => {
    if (!editRateWorker) return;
    const rate = parseFloat(editRateValue);
    if (!Number.isFinite(rate) || rate <= 0) {
      setToast("Pay rate must be a positive number");
      return;
    }
    try {
      const updated = await updateWorkerRate(editRateWorker.id, rate, rateMode === "retroactive", editPayType);
      setWorkers((prev) => prev.map((w) => (w.id === updated.id ? updated : w)));
      setEditRateWorker(null);
      setToast(
        rateMode === "retroactive"
          ? `Rate updated for ${updated.name} — all labor lines corrected`
          : `Rate updated for ${updated.name} — applies going forward`,
      );
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Failed to update rate");
    }
  };

  const toNum = (v: string) => { const n = parseFloat(v); return Number.isFinite(n) ? n : 0; };

  const handleSaveJobLine = async (jobId: string, workerId: string) => {
    if (!editingJobLine) return;
    const rate   = toNum(editingJobLine.rate);
    const estHrs = toNum(editingJobLine.estHrs);
    const actHrs = toNum(editingJobLine.actHrs);
    if (rate <= 0) { setToast("Rate must be a positive number"); return; }
    if (estHrs < 0) { setToast("Estimated hours can't be negative"); return; }
    if (actHrs < 0) { setToast("Actual hours can't be negative"); return; }
    try {
      await updateWorkerJobLine(jobId, workerId, { payRate: rate, estimatedHours: estHrs, actualHours: actHrs, payType: editingJobLine!.payType });
      setEditingJobLine(null);
      router.refresh();
      setToast("Labor line updated");
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Failed to save changes");
    }
  };

  const handleRemoveFromJob = async (jobId: string, jobName: string, workerId: string, workerName: string) => {
    if (!window.confirm(`Remove ${workerName} from "${jobName}"?`)) return;
    try {
      await removeWorkerFromJob(jobId, workerId);
      router.refresh();
      setToast(`Removed ${workerName} from ${jobName}`);
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Failed to remove worker from job");
    }
  };

  const handleAssignToJob = async (worker: Worker) => {
    if (!assignJobId) {
      setToast("Please select a job");
      return;
    }
    const rate   = toNum(assignRate || String(worker.payRate));
    const estHrs = toNum(assignEstHrs);
    const actHrs = toNum(assignActHrs);
    if (rate <= 0) {
      setToast("Rate must be a positive number");
      return;
    }
    try {
      await assignWorkerToJob(assignJobId, worker.id, rate, estHrs, actHrs, assignPayType);
      const job = jobs.find((j) => j.id === assignJobId);
      setAssignJobId("");
      setAssignRate("");
      setAssignEstHrs("");
      setAssignActHrs("");
      router.refresh();
      setToast(`Assigned ${worker.name} to ${job?.name ?? "job"}`);
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Failed to assign worker");
    }
  };

  const openWorkerDetail = (worker: Worker) => {
    setViewWorker(worker);
    setAssignJobId("");
    setAssignRate("");
    setAssignPayType(worker.payType ?? "hourly");
    setAssignEstHrs("");
    setAssignActHrs("");
    setEditingJobLine(null);
  };

  const openAddWorker = () => {
    setNewName("");
    setNewRate("");
    setNewPayType("hourly");
    setShowAddModal(true);
  };

  const handleCreateWorker = async () => {
    const name = newName.trim();
    const rate = parseFloat(newRate);
    if (!name) {
      setToast("Worker name is required");
      return;
    }
    if (!Number.isFinite(rate) || rate <= 0) {
      setToast("Pay rate must be a positive number");
      return;
    }
    try {
      // createWorker hits the in-memory repo through the server-action layer.
      // The returned Worker is the persisted record (it has its real id).
      const created = await createWorker({ name, payRate: rate, payType: newPayType });
      setWorkers((prev) => [...prev, created]);
      setShowAddModal(false);
      setToast(`Added ${name} to the crew`);
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Failed to add worker");
    }
  };

  const jobAssignments = getAllJobAssignments();

  return (
    <>
      {/* Title block */}
      <PageHeader
        sheet="A.03"
        sheetOf="03 OF 04"
        crumbs={<>JOBSITE &nbsp;/&nbsp; <span className="amber">CREW</span></>}
        title={<><em>Crew</em> <span className="ink-accent">Roster</span></>}
        meta={[
          { k: "Rev",   v: "A", accent: true },
          { k: "Crew",  v: `${String(activeWorkers.length).padStart(2, "0")} / ${String(workers.length).padStart(2, "0")}` },
          { k: "Scale", v: "1:1" },
        ]}
        action={
          <button className="btn btn-primary" onClick={openAddWorker}>+ Add Worker</button>
        }
      />

      {/* Roster view toggle — Active by default; switch to Archived to manage soft-deleted workers */}
      <div className="tabs" style={{ marginBottom: 14 }}>
        <button
          className={`tab ${rosterView === "active" ? "active" : ""}`}
          onClick={() => setRosterView("active")}
        >
          Active <span style={{ marginLeft: 6, color: "var(--text-muted)" }}>[{activeWorkers.length}]</span>
        </button>
        <button
          className={`tab ${rosterView === "archived" ? "active" : ""}`}
          onClick={() => setRosterView("archived")}
        >
          Archived <span style={{ marginLeft: 6, color: "var(--text-muted)" }}>[{archivedWorkers.length}]</span>
        </button>
      </div>

      {/* Worker cards */}
      <div className="reveal" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16, marginBottom: 40 }}>
        {visibleWorkers.length === 0 && (
          <div className="empty-col" style={{ padding: 24, gridColumn: "1 / -1" }}>
            {rosterView === "active"
              ? "No active workers — switch to Archived or add a new one."
              : "No archived workers."}
          </div>
        )}
        {visibleWorkers.map((worker, idx) => {
          const stats = getWorkerStats(worker.id);
          // Pay progress: actual paid vs originally estimated. The bar visually
          // caps at 100% (it can't render past full), but the label shows the true
          // ratio so an over-budget worker reads as "115%" instead of "100%".
          const payRatioPercent = stats.estimatedPay > 0
            ? (stats.actualPay / stats.estimatedPay) * 100
            : 0;
          const barFillPercent = Math.min(payRatioPercent, 100);
          const utilClass = payRatioPercent > 100 ? "crit" : payRatioPercent > 70 ? "warn" : "";

          return (
            <div key={worker.id} className="worker-card reticle-target" style={{ cursor: "pointer" }} onClick={() => openWorkerDetail(worker)}>
              <span className="reticle-tr" />
              <span className="reticle-bl" />
              <span className="w-badge">CREW / {String(idx + 1).padStart(3, "0")}</span>
              <div className="w-name">{worker.name}</div>
              <span className="w-rate">{formatCurrency(worker.payRate)}<span style={{ color: "var(--text-muted)", fontSize: 13, marginLeft: 4 }}>{payTypeLabel(worker.payType)} ref</span></span>

              <div className="w-stats">
                <div>
                  <div className="k">Jobs</div>
                  <div className="v">{stats.totalJobs}</div>
                </div>
                <div>
                  <div className="k">Est Hrs</div>
                  <div className="v">{stats.estimatedHours}</div>
                </div>
                <div>
                  <div className="k">Act Hrs</div>
                  <div className="v">{stats.actualHours}</div>
                </div>
                <div>
                  <div className="k">Est Pay</div>
                  <div className="v">{formatCurrency(stats.estimatedPay)}</div>
                </div>
                <div>
                  <div className="k">Paid</div>
                  <div className="v">{formatCurrency(stats.actualPay)}</div>
                </div>
              </div>

              <div>
                <div className="w-util-row">
                  <span>Pay Progress</span>
                  <span className={payRatioPercent > 100 ? "val-down" : undefined}>
                    {payRatioPercent.toFixed(0)}%{payRatioPercent > 100 ? " · OVER" : ""}
                  </span>
                </div>
                <div className="util-bar">
                  <div className={`util-fill ${utilClass}`} style={{ width: `${barFillPercent}%` }} />
                </div>
              </div>

              {worker.archivedAt && (
                <div
                  className="label-caps"
                  style={{
                    marginTop: 14,
                    color: "var(--text-dim)",
                    borderTop: "1px dashed var(--border-hairline)",
                    paddingTop: 10,
                  }}
                >
                  Archived · {worker.archivedAt}
                </div>
              )}

              <div style={{ marginTop: 12, display: "flex", justifyContent: "flex-end", gap: 8 }} onClick={(e) => e.stopPropagation()}>
                {worker.archivedAt ? (
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => handleUnarchive(worker.id, worker.name)}
                  >
                    Unarchive
                  </button>
                ) : (
                  <>
                    <button
                      className="btn btn-ghost btn-sm"
                      onClick={() => openEditRate(worker)}
                    >
                      Edit Rate
                    </button>
                    <button
                      className="btn btn-ghost btn-sm"
                      onClick={() => {
                        if (typeof window !== "undefined" &&
                            !window.confirm(`Archive ${worker.name}? Their existing labor lines and pay history will be kept; they just won\'t appear in dropdowns for new jobs.`)) {
                          return;
                        }
                        handleArchive(worker.id, worker.name);
                      }}
                    >
                      Archive
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Assignment history */}
      <div className="section-head">
        <h2>Assignment History</h2>
        <span className="section-hint">{jobAssignments.length} RECORDS</span>
      </div>

      <div className="surface" style={{ padding: 0 }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>Worker</th>
              <th>Job</th>
              <th>Type</th>
              <th className="num">Rate</th>
              <th className="num">Est Hrs</th>
              <th className="num">Act Hrs</th>
              <th className="num">Est Pay</th>
              <th className="num">Actual Pay</th>
            </tr>
          </thead>
          <tbody>
            {jobAssignments.map((assignment, idx) => (
              <tr key={`${assignment.jobId}-${assignment.workerId}-${idx}`}>
                <td style={{ fontWeight: 500 }}>{assignment.workerName}</td>
                <td>{assignment.jobName}</td>
                <td><span className={`tag ${assignment.jobType.toLowerCase()}`}>{assignment.jobType}</span></td>
                <td className="num">{formatCurrency(assignment.payRate)}<span style={{ color: "var(--text-dim)", marginLeft: 2 }}>{payTypeLabel(assignment.payType)}</span></td>
                <td className="num">{assignment.estimatedHours} <span style={{ color: "var(--text-dim)", fontSize: 10 }}>{payUnitLabel(assignment.payType)}</span></td>
                <td className="num">
                  {assignment.actualHours > 0
                    ? <>{assignment.actualHours} <span style={{ color: "var(--text-dim)", fontSize: 10 }}>{payUnitLabel(assignment.payType)}</span></>
                    : <span style={{ color: "var(--text-dim)" }}>—</span>}
                </td>
                <td className="num">{formatCurrency(assignment.estimatedPay)}</td>
                <td className="num" style={{ color: "var(--amber)", fontWeight: 600 }}>
                  {assignment.actualPay > 0
                    ? formatCurrency(assignment.actualPay)
                    : <span style={{ color: "var(--text-dim)" }}>—</span>}
                </td>
              </tr>
            ))}
            {jobAssignments.length === 0 && (
              <tr>
                <td colSpan={8} className="empty-col" style={{ padding: 48 }}>
                  No assignments yet
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Add Worker modal */}
      {showAddModal && (
        <Modal title="Add Worker" onClose={() => setShowAddModal(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleCreateWorker();
            }}
          >
            <div className="label-caps" style={{ color: "var(--text-muted)", marginBottom: 10 }}>
              Crew Member
            </div>

            <div style={{ marginBottom: 14 }}>
              <label className="label">Name</label>
              <input
                className="input"
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g., John Smith"
                required
                autoFocus
              />
            </div>

            <div style={{ marginBottom: 14 }}>
              <label className="label">Pay Type</label>
              <div style={{ display: "flex", gap: 8 }}>
                {(["hourly", "daily"] as const).map((pt) => (
                  <button
                    key={pt}
                    type="button"
                    className={`btn btn-sm ${newPayType === pt ? "btn-primary" : "btn-ghost"}`}
                    onClick={() => setNewPayType(pt)}
                  >
                    {pt === "hourly" ? "Hourly" : "Daily"}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ marginBottom: 18 }}>
              <label className="label">{newPayType === "daily" ? "Daily Rate ($/day)" : "Pay Rate ($/hr)"}</label>
              <input
                className="input"
                type="number"
                inputMode="decimal"
                step="0.01"
                min={0}
                value={newRate}
                onChange={(e) => setNewRate(e.target.value)}
                placeholder={newPayType === "daily" ? "e.g., 320" : "e.g., 45"}
                required
              />
              <div style={{ color: "var(--text-dim)", fontSize: 11, marginTop: 6 }}>
                Reference rate shown on the roster. Per-job rates can be overridden on each labor line.
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button type="button" className="btn btn-ghost" onClick={() => setShowAddModal(false)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary">
                Add Worker
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Worker detail modal */}
      {viewWorker && (() => {
        const stats      = getWorkerStats(viewWorker.id);
        const workerJobs = jobAssignments.filter((a) => a.workerId === viewWorker.id);
        const payRatio   = stats.estimatedPay > 0 ? (stats.actualPay / stats.estimatedPay) * 100 : 0;
        const barFill    = Math.min(payRatio, 100);
        const utilClass  = payRatio > 100 ? "crit" : payRatio > 70 ? "warn" : "";

        const assignedJobIds  = new Set(workerJobs.map((a) => a.jobId));
        const availableJobs   = jobs.filter((j) => !j.archivedAt && !assignedJobIds.has(j.id) && j.stage !== "Completed");

        return (
          <Modal title={viewWorker.name} onClose={() => setViewWorker(null)} className="modal--wide">
            {/* Rate + status badges */}
            <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 20, flexWrap: "wrap" }}>
              <span className="label-caps" style={{ color: "var(--amber)", fontSize: 12 }}>
                {formatCurrency(viewWorker.payRate)}{payTypeLabel(viewWorker.payType)} reference rate
              </span>
              {viewWorker.archivedAt && (
                <span className="stamp stamp-rev">Archived · {viewWorker.archivedAt}</span>
              )}
            </div>

            {/* Stats block — 5-cell grid with full labels */}
            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(5, 1fr)",
              border: "1px solid var(--border-hairline)",
              marginBottom: 20,
            }}>
              {[
                { label: "Total Jobs",     value: String(stats.totalJobs) },
                { label: "Estimated Hrs",  value: String(stats.estimatedHours) },
                { label: "Actual Hrs",     value: String(stats.actualHours) },
                { label: "Estimated Pay",  value: formatCurrency(stats.estimatedPay) },
                { label: "Total Paid",     value: formatCurrency(stats.actualPay) },
              ].map(({ label, value }, i) => (
                <div key={label} style={{
                  padding: "14px 16px",
                  borderLeft: i > 0 ? "1px solid var(--border-hairline)" : "none",
                }}>
                  <div style={{
                    fontFamily: "var(--font-mono), ui-monospace, monospace",
                    fontSize: 9,
                    letterSpacing: "0.18em",
                    textTransform: "uppercase",
                    color: "var(--text-muted)",
                    marginBottom: 6,
                  }}>
                    {label}
                  </div>
                  <div style={{
                    fontFamily: "var(--font-mono), ui-monospace, monospace",
                    fontSize: 16,
                    fontWeight: 600,
                    color: "var(--text-primary)",
                    fontVariantNumeric: "tabular-nums",
                  }}>
                    {value}
                  </div>
                </div>
              ))}
            </div>

            {/* Pay progress */}
            <div style={{ marginBottom: 28 }}>
              <div style={{
                display: "flex",
                justifyContent: "space-between",
                fontFamily: "var(--font-mono), ui-monospace, monospace",
                fontSize: 10,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                color: "var(--text-muted)",
                marginBottom: 8,
              }}>
                <span>Pay Progress</span>
                <span style={{ color: payRatio > 100 ? "var(--danger)" : undefined, fontWeight: payRatio > 100 ? 600 : undefined }}>
                  {payRatio.toFixed(0)}%{payRatio > 100 ? " · Over Budget" : ""}
                </span>
              </div>
              <div className="util-bar">
                <div className={`util-fill ${utilClass}`} style={{ width: `${barFill}%` }} />
              </div>
            </div>

            {/* Per-job breakdown */}
            <div className="section-head" style={{ marginBottom: 8 }}>
              <h2 style={{ fontSize: 12 }}>Job Assignments</h2>
              <span className="section-hint">{workerJobs.length} RECORDS</span>
            </div>

            <div style={{ overflowX: "auto", marginBottom: 24 }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Job</th>
                    <th>Type</th>
                    <th>Stage</th>
                    <th className="num">Rate</th>
                    <th className="num">Est</th>
                    <th className="num">Act</th>
                    <th className="num">Est Pay</th>
                    <th className="num">Actual Pay</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {workerJobs.map((a, i) => {
                    const jobRecord  = jobs.find((j) => j.id === a.jobId);
                    const rowEditing = editingJobLine?.jobId === a.jobId;
                    // Live-calculated pay reflects any in-progress edits
                    const dRate    = rowEditing ? (toNum(editingJobLine!.rate))    : a.payRate;
                    const dEstHrs  = rowEditing ? (toNum(editingJobLine!.estHrs))  : a.estimatedHours;
                    const dActHrs  = rowEditing ? (toNum(editingJobLine!.actHrs))  : a.actualHours;
                    const dEstPay  = dRate * dEstHrs;
                    const dActPay  = dRate * dActHrs;
                    return (
                      <tr key={`${a.jobId}-${i}`} style={rowEditing ? { background: "var(--bg-surface-2)" } : undefined}>
                        <td>
                          <Link
                            href={`/jobs/${a.jobId}`}
                            style={{ color: "var(--text-primary)", borderBottom: "1px solid var(--border-strong)" }}
                            onClick={() => setViewWorker(null)}
                          >
                            {a.jobName}
                          </Link>
                        </td>
                        <td><span className={`tag ${a.jobType.toLowerCase()}`}>{a.jobType}</span></td>
                        <td>
                          <span style={{ fontFamily: "var(--font-mono)", fontSize: 10, color: "var(--text-muted)", letterSpacing: "0.08em", textTransform: "uppercase" }}>
                            {jobRecord?.stage ?? "—"}
                          </span>
                        </td>

                        {/* Rate */}
                        <td className="num">
                          {rowEditing ? (
                            <div style={{ display: "flex", alignItems: "center", gap: 4, justifyContent: "flex-end" }}>
                              <input
                                className="input num"
                                type="number" min={0} step="0.5"
                                value={editingJobLine!.rate}
                                onChange={(e) => setEditingJobLine((p) => p ? { ...p, rate: e.target.value } : p)}
                                style={{ width: 75, textAlign: "right" }}
                                autoFocus
                              />
                              <select
                                className="input"
                                value={editingJobLine!.payType}
                                onChange={(e) => setEditingJobLine((p) => p ? { ...p, payType: e.target.value as PayType } : p)}
                                style={{ width: 60, padding: "4px 6px", fontSize: 11 }}
                              >
                                <option value="hourly">/hr</option>
                                <option value="daily">/day</option>
                              </select>
                            </div>
                          ) : (
                            <>{formatCurrency(a.payRate)}<span style={{ color: "var(--text-dim)", marginLeft: 2 }}>{payTypeLabel(a.payType)}</span></>
                          )}
                        </td>

                        {/* Est */}
                        <td className="num">
                          {rowEditing ? (
                            <input
                              className="input num"
                              type="number" min={0} step="0.5"
                              value={editingJobLine!.estHrs}
                              onChange={(e) => setEditingJobLine((p) => p ? { ...p, estHrs: e.target.value } : p)}
                              style={{ width: 70, textAlign: "right" }}
                            />
                          ) : (
                            <>{dEstHrs} <span style={{ color: "var(--text-dim)", fontSize: 10 }}>{payUnitLabel(a.payType)}</span></>
                          )}
                        </td>

                        {/* Act */}
                        <td className="num">
                          {rowEditing ? (
                            <input
                              className="input num"
                              type="number" min={0} step="0.5"
                              value={editingJobLine!.actHrs}
                              onChange={(e) => setEditingJobLine((p) => p ? { ...p, actHrs: e.target.value } : p)}
                              style={{ width: 70, textAlign: "right" }}
                            />
                          ) : (
                            dActHrs > 0
                              ? <>{dActHrs} <span style={{ color: "var(--text-dim)", fontSize: 10 }}>{payUnitLabel(a.payType)}</span></>
                              : <span style={{ color: "var(--text-dim)" }}>—</span>
                          )}
                        </td>

                        {/* Est Pay — always calculated live */}
                        <td className="num" style={{ color: "var(--text-secondary)" }}>{formatCurrency(dEstPay)}</td>

                        {/* Actual Pay */}
                        <td className="num" style={{ color: "var(--amber)", fontWeight: 600 }}>
                          {dActPay > 0 ? formatCurrency(dActPay) : <span style={{ color: "var(--text-dim)", fontWeight: 400 }}>—</span>}
                        </td>

                        {/* Actions */}
                        <td style={{ whiteSpace: "nowrap" }}>
                          {rowEditing ? (
                            <div style={{ display: "flex", gap: 6 }}>
                              <button
                                className="btn btn-success btn-sm"
                                onClick={() => handleSaveJobLine(a.jobId, viewWorker!.id)}
                              >
                                Save
                              </button>
                              <button
                                className="btn btn-ghost btn-sm"
                                onClick={() => setEditingJobLine(null)}
                              >
                                Cancel
                              </button>
                            </div>
                          ) : jobRecord?.stage === "Completed" ? (
                            <span style={{ fontSize: 10, color: "var(--text-dim)", fontFamily: "var(--font-mono)", letterSpacing: "0.12em" }}>
                              LOCKED
                            </span>
                          ) : (
                            <div style={{ display: "flex", gap: 6 }}>
                              <button
                                className="btn btn-ghost btn-sm"
                                disabled={editingJobLine !== null}
                                onClick={() => setEditingJobLine({
                                  jobId:    a.jobId,
                                  rate:     String(a.payRate),
                                  payType:  a.payType,
                                  estHrs:   String(a.estimatedHours),
                                  actHrs:   String(a.actualHours),
                                })}
                              >
                                Edit
                              </button>
                              <button
                                className="btn btn-ghost btn-sm"
                                style={{ color: "var(--danger)" }}
                                disabled={editingJobLine !== null}
                                onClick={() => handleRemoveFromJob(a.jobId, a.jobName, viewWorker!.id, viewWorker!.name)}
                              >
                                Remove
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {workerJobs.length === 0 && (
                    <tr>
                      <td colSpan={9} className="empty-col" style={{ padding: 32 }}>No assignments yet</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Assign to Job — only for active (non-archived) workers */}
            {!viewWorker.archivedAt && (
              <div style={{ borderTop: "1px solid var(--border-hairline)", paddingTop: 20 }}>
                <div className="section-head" style={{ marginBottom: 12 }}>
                  <h2 style={{ fontSize: 12 }}>Assign to Job</h2>
                </div>
                {availableJobs.length === 0 ? (
                  <div style={{ color: "var(--text-dim)", fontSize: 12, paddingBottom: 4 }}>
                    No available jobs — this worker is already on all active jobs.
                  </div>
                ) : (
                  <div style={{ display: "flex", gap: 10, alignItems: "flex-end", flexWrap: "wrap" }}>
                    <div style={{ flex: "2 1 180px" }}>
                      <label className="label">Job</label>
                      <select
                        className="input"
                        value={assignJobId}
                        onChange={(e) => {
                          setAssignJobId(e.target.value);
                          if (!assignRate) setAssignRate(String(viewWorker.payRate));
                        }}
                      >
                        <option value="">Select a job…</option>
                        {availableJobs.map((j) => (
                          <option key={j.id} value={j.id}>{j.name} · {j.stage}</option>
                        ))}
                      </select>
                    </div>
                    <div style={{ flex: "1 1 120px" }}>
                      <label className="label">Pay Type</label>
                      <div style={{ display: "flex", gap: 6 }}>
                        {(["hourly", "daily"] as const).map((pt) => (
                          <button
                            key={pt}
                            type="button"
                            className={`btn btn-sm ${assignPayType === pt ? "btn-primary" : "btn-ghost"}`}
                            onClick={() => setAssignPayType(pt)}
                            style={{ flex: 1 }}
                          >
                            {pt === "hourly" ? "Hourly" : "Daily"}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div style={{ flex: "1 1 90px" }}>
                      <label className="label">Rate ({assignPayType === "daily" ? "$/day" : "$/hr"})</label>
                      <input
                        className="input"
                        type="number"
                        step="0.01"
                        min={0}
                        value={assignRate}
                        onChange={(e) => setAssignRate(e.target.value)}
                        placeholder={String(viewWorker.payRate)}
                      />
                    </div>
                    <div style={{ flex: "1 1 80px" }}>
                      <label className="label">Est {assignPayType === "daily" ? "Days" : "Hrs"}</label>
                      <input
                        className="input"
                        type="number"
                        step="0.5"
                        min={0}
                        value={assignEstHrs}
                        onChange={(e) => setAssignEstHrs(e.target.value)}
                        placeholder="0"
                      />
                    </div>
                    <div style={{ flex: "1 1 80px" }}>
                      <label className="label">Act {assignPayType === "daily" ? "Days" : "Hrs"}</label>
                      <input
                        className="input"
                        type="number"
                        step="0.5"
                        min={0}
                        value={assignActHrs}
                        onChange={(e) => setAssignActHrs(e.target.value)}
                        placeholder="0"
                      />
                    </div>
                    <button className="btn btn-primary" onClick={() => handleAssignToJob(viewWorker)}>
                      Assign
                    </button>
                  </div>
                )}
              </div>
            )}
          </Modal>
        );
      })()}

      {/* Edit Rate modal */}
      {editRateWorker && (
        <Modal title={`Edit Rate · ${editRateWorker.name}`} onClose={() => setEditRateWorker(null)}>
          <form onSubmit={(e) => { e.preventDefault(); handleUpdateRate(); }}>
            <div style={{ marginBottom: 14 }}>
              <label className="label">Pay Type</label>
              <div style={{ display: "flex", gap: 8 }}>
                {(["hourly", "daily"] as const).map((pt) => (
                  <button
                    key={pt}
                    type="button"
                    className={`btn btn-sm ${editPayType === pt ? "btn-primary" : "btn-ghost"}`}
                    onClick={() => setEditPayType(pt)}
                  >
                    {pt === "hourly" ? "Hourly" : "Daily"}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ marginBottom: 20 }}>
              <label className="label">{editPayType === "daily" ? "Daily Rate ($/day)" : "Pay Rate ($/hr)"}</label>
              <input
                className="input"
                type="number"
                inputMode="decimal"
                step="0.01"
                min={0}
                value={editRateValue}
                onChange={(e) => setEditRateValue(e.target.value)}
                required
                autoFocus
              />
            </div>

            <div style={{ marginBottom: 20 }}>
              <div className="label" style={{ marginBottom: 10 }}>How should this apply?</div>
              {(
                [
                  {
                    value: "forward",
                    label: "From now on",
                    hint: "Raise or pay cut — existing labor lines keep their recorded rates.",
                  },
                  {
                    value: "retroactive",
                    label: "Correct history",
                    hint: "Worker was paid at a different rate than recorded — update all past labor lines.",
                  },
                ] as const
              ).map(({ value, label, hint }) => (
                <label
                  key={value}
                  style={{
                    display: "flex",
                    gap: 10,
                    alignItems: "flex-start",
                    cursor: "pointer",
                    marginBottom: 12,
                  }}
                >
                  <input
                    type="radio"
                    name="rateMode"
                    value={value}
                    checked={rateMode === value}
                    onChange={() => setRateMode(value)}
                    style={{ marginTop: 3, flexShrink: 0 }}
                  />
                  <div>
                    <div style={{ fontSize: 13, color: "var(--text-primary)", fontWeight: 500 }}>{label}</div>
                    <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}>{hint}</div>
                  </div>
                </label>
              ))}
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button type="button" className="btn btn-ghost" onClick={() => setEditRateWorker(null)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Save Rate</button>
            </div>
          </form>
        </Modal>
      )}

      {toast && <Toast message={toast} onClose={() => setToast(null)} />}
    </>
  );
}
