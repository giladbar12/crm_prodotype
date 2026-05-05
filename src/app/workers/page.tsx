"use client";

import { useState } from "react";
import Toast from "../components/Toast";
import Modal from "../components/Modal";
import PageHeader from "../components/PageHeader";
import {
  initialWorkers,
  initialJobs,
  formatCurrency,
  generateId,
  calcLineEstimatedPay,
  calcLineActualPay,
} from "@/data/store";
import type { Worker } from "@/data/store";

export default function Workers() {
  // Mutable in-memory roster. TODO[backend]: persist new workers via Supabase once auth/DB is wired.
  const [workers, setWorkers] = useState<Worker[]>(initialWorkers);
  const [toast, setToast] = useState<string | null>(null);

  // Add-worker modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState("");
  const [newRate, setNewRate] = useState<string>("");

  /**
   * Aggregate stats for one worker across all jobs.
   * Pay totals are derived from hourlyRate × hours on each labor line.
   *  - estimatedPay: rate × estimatedHours summed across all this worker's lines
   *  - actualPay:    rate × actualHours summed across the same lines
   *  - estimatedHours / actualHours: raw hour totals, surfaced because the partner
   *    asked to see hours alongside dollars.
   */
  const getWorkerStats = (workerId: string) => {
    const jobsWithWorker = initialJobs.filter((job) =>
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
      hourlyRate: number;
      estimatedHours: number;
      actualHours: number;
      estimatedPay: number;
      actualPay: number;
    }> = [];
    initialJobs.forEach((job) => {
      job.laborLines.forEach((line) => {
        const worker = workers.find((w) => w.id === line.workerId);
        if (worker) {
          assignments.push({
            workerId: worker.id,
            workerName: worker.name,
            jobId: job.id,
            jobName: job.name,
            jobType: job.type,
            hourlyRate: line.hourlyRate,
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

  const openAddWorker = () => {
    setNewName("");
    setNewRate("");
    setShowAddModal(true);
  };

  const handleCreateWorker = () => {
    const name = newName.trim();
    const rate = parseFloat(newRate);
    if (!name) {
      setToast("Worker name is required");
      return;
    }
    if (!Number.isFinite(rate) || rate <= 0) {
      setToast("Hourly rate must be a positive number");
      return;
    }
    const newWorker: Worker = {
      id: generateId(),
      name,
      hourlyRate: rate,
    };
    setWorkers((prev) => [...prev, newWorker]);
    setShowAddModal(false);
    setToast(`Added ${name} to the crew`);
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
          { k: "Crew",  v: String(workers.length).padStart(2, "0") },
          { k: "Scale", v: "1:1" },
        ]}
        action={
          <button className="btn btn-primary" onClick={openAddWorker}>+ Add Worker</button>
        }
      />

      {/* Worker cards */}
      <div className="reveal" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16, marginBottom: 40 }}>
        {workers.map((worker, idx) => {
          const stats = getWorkerStats(worker.id);
          // Pay progress: actual paid out vs originally estimated. Caps at 100% on the bar.
          const utilizationPercent = stats.estimatedPay > 0
            ? Math.min((stats.actualPay / stats.estimatedPay) * 100, 100)
            : 0;
          const utilClass = utilizationPercent > 90 ? "crit" : utilizationPercent > 70 ? "warn" : "";

          return (
            <div key={worker.id} className="worker-card reticle-target">
              <span className="reticle-tr" />
              <span className="reticle-bl" />
              <span className="w-badge">CREW / {String(idx + 1).padStart(3, "0")}</span>
              <div className="w-name">{worker.name}</div>
              <span className="w-rate">{formatCurrency(worker.hourlyRate)}<span style={{ color: "var(--text-muted)", fontSize: 13, marginLeft: 4 }}>/hr ref</span></span>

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
                  <span>{utilizationPercent.toFixed(0)}%</span>
                </div>
                <div className="util-bar">
                  <div className={`util-fill ${utilClass}`} style={{ width: `${utilizationPercent}%` }} />
                </div>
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
                <td className="num">{formatCurrency(assignment.hourlyRate)}<span style={{ color: "var(--text-dim)", marginLeft: 2 }}>/hr</span></td>
                <td className="num">{assignment.estimatedHours}</td>
                <td className="num">
                  {assignment.actualHours > 0
                    ? assignment.actualHours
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

            <div style={{ marginBottom: 18 }}>
              <label className="label">Hourly Rate ($/hr)</label>
              <input
                className="input"
                type="number"
                inputMode="decimal"
                step="0.01"
                min={0}
                value={newRate}
                onChange={(e) => setNewRate(e.target.value)}
                placeholder="e.g., 45"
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

      {toast && <Toast message={toast} onClose={() => setToast(null)} />}
    </>
  );
}
