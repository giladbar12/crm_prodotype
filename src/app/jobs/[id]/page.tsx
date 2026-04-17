"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import Toast from "../../components/Toast";
import {
  initialJobs,
  initialWorkers,
  Job,
  Material,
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

  // Find job from initialJobs
  const initialJob = initialJobs.find((j) => j.id === jobId);
  const [job, setJob] = useState<Job | null>(initialJob || null);
  const [workers] = useState(initialWorkers);
  const [toast, setToast] = useState<string | null>(null);

  if (!job) {
    return (
      <div style={{ padding: "32px", textAlign: "center" }}>
        <h1 style={{ marginBottom: 16 }}>Job not found</h1>
        <Link href="/" style={{ color: "var(--accent)", textDecoration: "underline" }}>
          Back to Home
        </Link>
      </div>
    );
  }

  // Calculate costs
  const laborCost = calcLaborCost(job, workers);
  const materialsCost = calcMaterialsCost(job);
  const margin = calcMargin(job.projectedCost, job.actualCost);
  const profit = job.projectedCost - laborCost - materialsCost;

  // Handlers
  const handleUploadBlueprint = () => {
    setToast("📁 File upload simulated — would connect to Supabase Storage");
  };

  const handleAddMaterial = () => {
    setToast("Would open add material form — dummy function");
  };

  const handleAssignWorker = () => {
    setToast("Would open worker assignment form — dummy function");
  };

  const handleMaterialStatusChange = (materialId: string, newStatus: "Needed" | "Ordered" | "Delivered") => {
    setJob((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        materials: prev.materials.map((m) =>
          m.id === materialId ? { ...m, status: newStatus } : m
        ),
      };
    });

    const material = job.materials.find((m) => m.id === materialId);
    if (material && newStatus === "Delivered") {
      setToast(`✓ ${material.name} marked as delivered`);
    }
  };

  return (
    <>
      {/* Back link and header */}
      <div style={{ marginBottom: 32 }}>
        <Link href="/" style={{ color: "var(--accent)", textDecoration: "none", marginBottom: 16, display: "inline-block" }}>
          ← Back to Home
        </Link>
        <div style={{ marginBottom: 12 }}>
          <h1 style={{ margin: "0 0 12px 0", fontSize: 32, fontWeight: 700 }}>
            {job.name}
          </h1>
          <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8 }}>
            <span className={`tag ${job.type.toLowerCase()}`}>{job.type}</span>
            <span className={`tag ${job.stage.toLowerCase()}`}>{job.stage}</span>
          </div>
        </div>
        {job.notes && (
          <p style={{ color: "var(--gray)", fontStyle: "italic", fontSize: 14, margin: 0 }}>
            {job.notes}
          </p>
        )}
      </div>

      {/* Point of Contact */}
      {job.contact && (job.contact.name || job.contact.phone || job.contact.email) && (
        <div style={{ background: "white", borderRadius: 12, padding: 20, marginBottom: 24, boxShadow: "0 1px 3px rgba(0,0,0,0.08)", borderLeft: "4px solid #8E44AD" }}>
          <h3 style={{ margin: "0 0 12px", fontSize: 15, fontWeight: 600, color: "#8E44AD" }}>Point of Contact</h3>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px 24px", fontSize: 14 }}>
            {job.contact.name && <div><span style={{ color: "#7F8C8D" }}>Name: </span><span style={{ fontWeight: 500 }}>{job.contact.name}</span></div>}
            {job.contact.phone && <div><span style={{ color: "#7F8C8D" }}>Phone: </span><span style={{ fontWeight: 500 }}>{job.contact.phone}</span></div>}
            {job.contact.email && <div><span style={{ color: "#7F8C8D" }}>Email: </span><span style={{ fontWeight: 500 }}>{job.contact.email}</span></div>}
            {job.contact.company && <div><span style={{ color: "#7F8C8D" }}>Company: </span><span style={{ fontWeight: 500 }}>{job.contact.company}</span></div>}
            {job.contact.address && <div style={{ gridColumn: "1 / -1" }}><span style={{ color: "#7F8C8D" }}>Address: </span><span style={{ fontWeight: 500 }}>{job.contact.address}</span></div>}
            {job.contact.notes && <div style={{ gridColumn: "1 / -1", fontStyle: "italic", color: "#7F8C8D", marginTop: 4 }}>{job.contact.notes}</div>}
          </div>
        </div>
      )}

      {/* Financials row — 4 stat cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16, marginBottom: 32 }}>
        {/* Projected Cost */}
        <div className="stat-card">
          <h3 style={{ color: "var(--gray)", fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 8 }}>
            Projected Cost
          </h3>
          <div style={{ fontSize: 24, fontWeight: 700, color: "var(--accent)" }}>
            {formatCurrency(job.projectedCost)}
          </div>
        </div>

        {/* Actual Cost */}
        <div className="stat-card">
          <h3 style={{ color: "var(--gray)", fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 8 }}>
            Actual Cost
          </h3>
          <div
            style={{
              fontSize: 24,
              fontWeight: 700,
              color: job.actualCost > job.projectedCost ? "var(--red)" : "var(--green)",
            }}
          >
            {formatCurrency(job.actualCost)}
          </div>
        </div>

        {/* Margin % */}
        <div className="stat-card">
          <h3 style={{ color: "var(--gray)", fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 8 }}>
            Margin %
          </h3>
          <div
            style={{
              fontSize: 24,
              fontWeight: 700,
              color:
                margin >= 10 ? "var(--green)" : margin >= 0 ? "var(--orange)" : "var(--red)",
            }}
          >
            {formatPercent(margin)}
          </div>
        </div>

        {/* Estimated Timeline */}
        <div className="stat-card">
          <h3 style={{ color: "var(--gray)", fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 8 }}>
            Estimated Timeline
          </h3>
          <div style={{ fontSize: 24, fontWeight: 700, color: "var(--dark)" }}>
            {job.estimatedWeeks} weeks
          </div>
          {job.startDate && (
            <div style={{ fontSize: 12, color: "var(--gray)", marginTop: 4 }}>
              {job.startDate} to {job.endDate || "TBD"}
            </div>
          )}
        </div>
      </div>

      {/* Project Files section */}
      <div style={{ background: "white", borderRadius: 12, padding: 24, marginBottom: 32, boxShadow: "0 1px 3px rgba(0,0,0,0.08)" }}>
        <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 16, marginTop: 0 }}>
          Project Files
        </h2>
        {job.files.length > 0 ? (
          <div>
            {job.files.map((file) => (
              <div
                key={file.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  padding: 12,
                  borderBottom: "1px solid #ECF0F1",
                }}
              >
                <span style={{ fontSize: 18 }}>📄</span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 500, marginBottom: 2 }}>{file.name}</div>
                  <div style={{ fontSize: 12, color: "var(--gray)" }}>
                    Uploaded {file.uploadedAt}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ color: "var(--gray)", fontSize: 14, padding: 12 }}>
            No files uploaded yet
          </div>
        )}
        <button className="btn btn-outline" onClick={handleUploadBlueprint} style={{ marginTop: 16 }}>
          Upload Blueprint
        </button>
      </div>

      {/* Materials Tracking section */}
      <div style={{ background: "white", borderRadius: 12, padding: 24, marginBottom: 32, boxShadow: "0 1px 3px rgba(0,0,0,0.08)" }}>
        <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 16, marginTop: 0 }}>
          Materials Tracking
        </h2>
        {job.materials.length > 0 ? (
          <>
            <table className="data-table" style={{ marginBottom: 16 }}>
              <thead>
                <tr>
                  <th>Material</th>
                  <th>Qty</th>
                  <th>Unit Cost</th>
                  <th>Total</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {job.materials.map((material) => (
                  <tr key={material.id}>
                    <td>{material.name}</td>
                    <td>{material.quantity}</td>
                    <td>{formatCurrency(material.unitCost)}</td>
                    <td>{formatCurrency(material.quantity * material.unitCost)}</td>
                    <td>
                      <select
                        className="input"
                        style={{
                          width: "120px",
                          padding: "4px 8px",
                          fontSize: 12,
                          borderRadius: 4,
                        }}
                        value={material.status}
                        onChange={(e) =>
                          handleMaterialStatusChange(
                            material.id,
                            e.target.value as "Needed" | "Ordered" | "Delivered"
                          )
                        }
                      >
                        <option value="Needed">Needed</option>
                        <option value="Ordered">Ordered</option>
                        <option value="Delivered">Delivered</option>
                      </select>
                    </td>
                  </tr>
                ))}
                {/* Total materials cost row */}
                <tr style={{ background: "#F8F9FA", fontWeight: 600 }}>
                  <td colSpan={3} style={{ textAlign: "right" }}>
                    Total Materials Cost:
                  </td>
                  <td colSpan={2}>{formatCurrency(materialsCost)}</td>
                </tr>
              </tbody>
            </table>
          </>
        ) : (
          <div style={{ color: "var(--gray)", fontSize: 14, padding: 12, marginBottom: 16 }}>
            No materials tracked yet
          </div>
        )}
        <button className="btn btn-outline" onClick={handleAddMaterial}>
          Add Material
        </button>
      </div>

      {/* Labor section */}
      <div style={{ background: "white", borderRadius: 12, padding: 24, marginBottom: 32, boxShadow: "0 1px 3px rgba(0,0,0,0.08)" }}>
        <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 16, marginTop: 0 }}>
          Labor
        </h2>
        {job.workers.length > 0 ? (
          <>
            <table className="data-table" style={{ marginBottom: 16 }}>
              <thead>
                <tr>
                  <th>Worker</th>
                  <th>Rate</th>
                  <th>Hours</th>
                  <th>Cost</th>
                </tr>
              </thead>
              <tbody>
                {job.workers.map((jw) => {
                  const worker = getWorkerById(workers, jw.workerId);
                  const cost = worker ? worker.hourlyRate * jw.hoursWorked : 0;
                  return (
                    <tr key={jw.workerId}>
                      <td>{worker?.name || "Unknown Worker"}</td>
                      <td>{formatCurrency(worker?.hourlyRate || 0)}/hr</td>
                      <td>{jw.hoursWorked}</td>
                      <td>{formatCurrency(cost)}</td>
                    </tr>
                  );
                })}
                {/* Total labor cost row */}
                <tr style={{ background: "#F8F9FA", fontWeight: 600 }}>
                  <td colSpan={3} style={{ textAlign: "right" }}>
                    Total Labor Cost:
                  </td>
                  <td>{formatCurrency(laborCost)}</td>
                </tr>
              </tbody>
            </table>
          </>
        ) : (
          <div style={{ color: "var(--gray)", fontSize: 14, padding: 12, marginBottom: 16 }}>
            No workers assigned yet
          </div>
        )}
        <button className="btn btn-outline" onClick={handleAssignWorker}>
          Assign Worker
        </button>
      </div>

      {/* Profitability Summary */}
      <div
        style={{
          background: "white",
          borderRadius: 12,
          padding: 24,
          boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
          borderLeft: "6px solid var(--accent)",
        }}
      >
        <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 16, marginTop: 0 }}>
          Profitability Summary
        </h2>
        <div style={{ marginBottom: 8 }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
            <span>Revenue (Projected)</span>
            <span style={{ fontWeight: 600 }}>{formatCurrency(job.projectedCost)}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
            <span>Materials Cost</span>
            <span style={{ fontWeight: 600, color: "var(--red)" }}>
              {formatCurrency(-materialsCost)}
            </span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 16 }}>
            <span>Labor Cost</span>
            <span style={{ fontWeight: 600, color: "var(--red)" }}>
              {formatCurrency(-laborCost)}
            </span>
          </div>
          <hr style={{ borderColor: "#ECF0F1", marginBottom: 16 }} />
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              marginBottom: 8,
              fontSize: 16,
              fontWeight: 700,
              color: profit >= 0 ? "var(--green)" : "var(--red)",
            }}
          >
            <span>Net Profit</span>
            <span>{formatCurrency(profit)}</span>
          </div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: 14,
              color: "var(--gray)",
            }}
          >
            <span>Margin %</span>
            <span
              style={{
                fontWeight: 600,
                color:
                  margin >= 10
                    ? "var(--green)"
                    : margin >= 0
                      ? "var(--orange)"
                      : "var(--red)",
              }}
            >
              {formatPercent(margin)}
            </span>
          </div>
        </div>
      </div>

      {/* Toast notification */}
      {toast && <Toast message={toast} onClose={() => setToast(null)} />}
    </>
  );
}
