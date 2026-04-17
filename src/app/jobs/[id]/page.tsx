"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import Toast from "../../components/Toast";
import PageHeader from "../../components/PageHeader";
import {
  initialJobs,
  initialWorkers,
  Job,
  formatCurrency,
  formatPercent,
  calcMargin,
  calcLaborCost,
  calcMaterialsCost,
  getWorkerById,
} from "@/data/store";

export default function JobDetail() {
  const params = useParams();
  const jobId = params?.id as string;

  const initialJob = initialJobs.find((j) => j.id === jobId);
  const [job, setJob] = useState<Job | null>(initialJob || null);
  const [workers] = useState(initialWorkers);
  const [toast, setToast] = useState<string | null>(null);

  if (!job) {
    return (
      <>
        <PageHeader
          sheet="A.02.X"
          crumbs={<>JOBSITE &nbsp;/&nbsp; <span className="amber">NOT FOUND</span></>}
          title={<><em>Job</em> <span className="ink-accent">Not Found</span></>}
          meta={[
            { k: "Rev",   v: "—" },
            { k: "ID",    v: jobId, accent: true },
            { k: "Scale", v: "1:1" },
          ]}
        />
        <div className="surface" style={{ textAlign: "center", padding: 64 }}>
          <p className="label-caps" style={{ marginBottom: 18 }}>Drawing ID {jobId} is not filed in this sheet set.</p>
          <Link href="/" className="btn btn-ghost">← Back to Home</Link>
        </div>
      </>
    );
  }

  const laborCost = calcLaborCost(job, workers);
  const materialsCost = calcMaterialsCost(job);
  const margin = calcMargin(job.projectedCost, job.actualCost);
  const profit = job.projectedCost - laborCost - materialsCost;

  const handleUploadBlueprint = () => setToast("File upload simulated — stub");
  const handleAddMaterial = () => setToast("Add material flow — stub");
  const handleAssignWorker = () => setToast("Assign worker flow — stub");

  const handleMaterialStatusChange = (materialId: string, newStatus: "Needed" | "Ordered" | "Delivered") => {
    setJob((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        materials: prev.materials.map((m) => (m.id === materialId ? { ...m, status: newStatus } : m)),
      };
    });
    const material = job.materials.find((m) => m.id === materialId);
    if (material && newStatus === "Delivered") setToast(`${material.name} marked delivered`);
  };

  return (
    <>
      {/* Title block — per-job drawing header */}
      <PageHeader
        sheet={`J.${job.id.toUpperCase()}`}
        crumbs={
          <>
            <Link href="/" style={{ color: "var(--text-muted)" }}>◂ JOBSITE</Link>
            &nbsp;/&nbsp;
            <Link href="/jobs" style={{ color: "var(--text-muted)" }}>ALL JOBS</Link>
            &nbsp;/&nbsp;
            <span className="amber">{job.id.toUpperCase()}</span>
          </>
        }
        title={<em>{job.name}</em>}
        meta={[
          { k: "Type",  v: job.type, accent: true },
          { k: "Stage", v: job.stage },
          { k: "Start", v: job.startDate || "—" },
        ]}
      />

      {/* Sub-badges row under the title block */}
      <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 24, flexWrap: "wrap" }}>
        <span className={`tag ${job.type.toLowerCase()}`}>{job.type}</span>
        <span className={`tag ${job.stage.toLowerCase()}`}>{job.stage}</span>
        {job.stage === "Completed" && <span className="stamp stamp-ok">Approved</span>}
        {job.stage === "Active"    && <span className="stamp stamp-info">Issued</span>}
        {job.stage === "Bid"       && <span className="stamp stamp-rev">Rev · Pending</span>}
        {job.startDate && (
          <span className="label-caps" style={{ marginLeft: 6 }}>
            {job.startDate}{job.endDate ? ` → ${job.endDate}` : ""}
          </span>
        )}
      </div>

      <div className="reveal">
        {job.notes && (
          <p style={{ color: "var(--text-secondary)", fontStyle: "italic", fontSize: 14, margin: "0 0 24px", paddingLeft: 16, borderLeft: "2px solid var(--border-hairline)" }}>
            {job.notes}
          </p>
        )}

        {/* Point of contact */}
        {job.contact && (job.contact.name || job.contact.phone || job.contact.email) && (
          <div className="poc-card">
            <h3>Point of Contact</h3>
            <div className="poc-grid">
              {job.contact.name && <div><span className="poc-label">Name</span><span className="poc-val">{job.contact.name}</span></div>}
              {job.contact.phone && <div><span className="poc-label">Phone</span><span className="poc-val mono">{job.contact.phone}</span></div>}
              {job.contact.email && <div><span className="poc-label">Email</span><span className="poc-val mono">{job.contact.email}</span></div>}
              {job.contact.company && <div><span className="poc-label">Company</span><span className="poc-val">{job.contact.company}</span></div>}
              {job.contact.address && <div style={{ gridColumn: "1 / -1" }}><span className="poc-label">Address</span><span className="poc-val">{job.contact.address}</span></div>}
              {job.contact.notes && <div className="poc-notes">{job.contact.notes}</div>}
            </div>
          </div>
        )}

        {/* Financials row */}
        <div className="grid-cols-auto" style={{ marginBottom: 40 }}>
          <div className="stat stat-primary">
            <span className="stat-label">Projected Cost</span>
            <span className="stat-value val-amber" style={{ fontSize: 22 }}>{formatCurrency(job.projectedCost)}</span>
          </div>
          <div className="stat">
            <span className="stat-label">Actual Cost</span>
            <span
              className={`stat-value ${job.actualCost > job.projectedCost ? "val-red" : job.actualCost > 0 ? "val-green" : ""}`}
              style={{ fontSize: 22 }}
            >
              {job.actualCost > 0 ? formatCurrency(job.actualCost) : "—"}
            </span>
          </div>
          <div className="stat">
            <span className="stat-label">Margin</span>
            <span className={`stat-value ${margin >= 10 ? "val-green" : margin >= 0 ? "val-amber" : "val-red"}`}>
              {formatPercent(margin)}
            </span>
          </div>
          <div className="stat stat-cyan">
            <span className="stat-label">Timeline</span>
            <span className="stat-value val-cyan">{job.estimatedWeeks}<span style={{ fontSize: 14, color: "var(--text-muted)", marginLeft: 6 }}>wks</span></span>
            {job.startDate && (
              <div className="stat-meta">{job.startDate} → {job.endDate || "TBD"}</div>
            )}
          </div>
        </div>

        {/* Project files */}
        <div className="section-head">
          <h2>Project Files</h2>
          <span className="section-hint">{job.files.length} ATTACHED</span>
        </div>
        <div className="surface" style={{ marginBottom: 40 }}>
          {job.files.length > 0 ? (
            <div>
              {job.files.map((file) => (
                <div
                  key={file.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 14,
                    padding: "12px 0",
                    borderBottom: "1px solid var(--border-hairline)",
                  }}
                >
                  <span className="mono" style={{ fontSize: 11, color: "var(--amber)", letterSpacing: "0.2em" }}>[PDF]</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 500, marginBottom: 2, color: "var(--text-primary)" }}>{file.name}</div>
                    <div className="label-caps" style={{ fontSize: 10 }}>UPLOADED · {file.uploadedAt}</div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-col" style={{ padding: "24px 0" }}>No files uploaded</div>
          )}
          <button className="btn btn-ghost" onClick={handleUploadBlueprint} style={{ marginTop: 18 }}>
            Upload Blueprint
          </button>
        </div>

        {/* Materials */}
        <div className="section-head">
          <h2>Materials Tracking</h2>
          <span className="section-hint">TOTAL · {formatCurrency(materialsCost)}</span>
        </div>
        <div className="surface" style={{ marginBottom: 40, padding: job.materials.length > 0 ? 0 : 22 }}>
          {job.materials.length > 0 ? (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Material</th>
                  <th className="num">Qty</th>
                  <th className="num">Unit Cost</th>
                  <th className="num">Total</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {job.materials.map((material) => (
                  <tr key={material.id}>
                    <td>{material.name}</td>
                    <td className="num">{material.quantity}</td>
                    <td className="num">{formatCurrency(material.unitCost)}</td>
                    <td className="num">{formatCurrency(material.quantity * material.unitCost)}</td>
                    <td>
                      <select
                        className="input"
                        style={{ width: 120, padding: "4px 10px", fontSize: 10, letterSpacing: "0.14em", textTransform: "uppercase", fontFamily: "var(--font-mono)" }}
                        value={material.status}
                        onChange={(e) => handleMaterialStatusChange(material.id, e.target.value as "Needed" | "Ordered" | "Delivered")}
                      >
                        <option value="Needed">Needed</option>
                        <option value="Ordered">Ordered</option>
                        <option value="Delivered">Delivered</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="empty-col" style={{ padding: "24px 0" }}>No materials tracked</div>
          )}
          <div style={{ padding: "16px 22px 4px" }}>
            <button className="btn btn-ghost" onClick={handleAddMaterial}>Add Material</button>
          </div>
        </div>

        {/* Labor */}
        <div className="section-head">
          <h2>Labor</h2>
          <span className="section-hint">TOTAL · {formatCurrency(laborCost)}</span>
        </div>
        <div className="surface" style={{ marginBottom: 40, padding: job.workers.length > 0 ? 0 : 22 }}>
          {job.workers.length > 0 ? (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Worker</th>
                  <th className="num">Rate</th>
                  <th className="num">Hours</th>
                  <th className="num">Cost</th>
                </tr>
              </thead>
              <tbody>
                {job.workers.map((jw) => {
                  const worker = getWorkerById(workers, jw.workerId);
                  const cost = worker ? worker.hourlyRate * jw.hoursWorked : 0;
                  return (
                    <tr key={jw.workerId}>
                      <td>{worker?.name || "Unknown"}</td>
                      <td className="num">{formatCurrency(worker?.hourlyRate || 0)}/hr</td>
                      <td className="num">{jw.hoursWorked}</td>
                      <td className="num">{formatCurrency(cost)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <div className="empty-col" style={{ padding: "24px 0" }}>No workers assigned</div>
          )}
          <div style={{ padding: "16px 22px 4px" }}>
            <button className="btn btn-ghost" onClick={handleAssignWorker}>Assign Worker</button>
          </div>
        </div>

        {/* Profitability summary */}
        <div className="section-head">
          <h2>Profitability Summary</h2>
        </div>
        <div className="profit-summary">
          <div className="profit-row">
            <span className="label-txt">Revenue (Projected)</span>
            <span className="val">{formatCurrency(job.projectedCost)}</span>
          </div>
          <div className="profit-row cost">
            <span className="label-txt">Materials</span>
            <span className="val">−{formatCurrency(materialsCost)}</span>
          </div>
          <div className="profit-row cost">
            <span className="label-txt">Labor</span>
            <span className="val">−{formatCurrency(laborCost)}</span>
          </div>
          <div className="profit-row net">
            <span className="label-txt">Net Profit</span>
            <span className="val" style={{ color: profit >= 0 ? "var(--amber)" : "var(--danger)" }}>{formatCurrency(profit)}</span>
          </div>
          <div className="profit-row">
            <span className="label-txt" style={{ fontSize: 10 }}>Margin</span>
            <span className={`val ${margin >= 10 ? "val-up" : margin >= 0 ? "val-flat" : "val-down"}`} style={{ fontSize: 14 }}>
              {formatPercent(margin)}
            </span>
          </div>
        </div>
      </div>

      {toast && <Toast message={toast} onClose={() => setToast(null)} />}
    </>
  );
}
