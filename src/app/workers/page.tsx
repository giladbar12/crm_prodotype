"use client";

import { useState } from "react";
import Toast from "../components/Toast";
import { initialWorkers, initialJobs, formatCurrency, Worker } from "@/data/store";

export default function Workers() {
  const [toast, setToast] = useState<string | null>(null);

  // Calculate worker stats
  const getWorkerStats = (workerId: string) => {
    const jobsWithWorker = initialJobs.filter((job) =>
      job.workers.some((jw) => jw.workerId === workerId)
    );

    const totalJobs = jobsWithWorker.length;
    const totalHours = jobsWithWorker.reduce((sum, job) => {
      const jobWorker = job.workers.find((jw) => jw.workerId === workerId);
      return sum + (jobWorker?.hoursWorked || 0);
    }, 0);

    const worker = initialWorkers.find((w) => w.id === workerId);
    const hourlyRate = worker?.hourlyRate || 0;
    const totalEarned = totalHours * hourlyRate;

    return { totalJobs, totalHours, totalEarned, hourlyRate };
  };

  // Get all job assignments for workers
  const getAllJobAssignments = () => {
    const assignments: Array<{
      workerId: string;
      workerName: string;
      jobId: string;
      jobName: string;
      jobType: string;
      hours: number;
      cost: number;
    }> = [];

    initialJobs.forEach((job) => {
      job.workers.forEach((jw) => {
        const worker = initialWorkers.find((w) => w.id === jw.workerId);
        if (worker) {
          assignments.push({
            workerId: worker.id,
            workerName: worker.name,
            jobId: job.id,
            jobName: job.name,
            jobType: job.type,
            hours: jw.hoursWorked,
            cost: jw.hoursWorked * worker.hourlyRate,
          });
        }
      });
    });

    return assignments;
  };

  const handleAddWorker = () => {
    setToast("Would open add worker form — dummy function");
  };

  const jobAssignments = getAllJobAssignments();

  return (
    <>
      {/* Page header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 32 }}>
        <h1 style={{ margin: 0, fontSize: 28, fontWeight: 700 }}>Workers</h1>
        <button className="btn btn-primary" onClick={handleAddWorker}>
          Add Worker
        </button>
      </div>

      {/* Worker cards grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16, marginBottom: 32 }}>
        {initialWorkers.map((worker) => {
          const stats = getWorkerStats(worker.id);
          const utilizationPercent = Math.min((stats.totalHours / 160) * 100, 100); // Assume 160 max hours/month

          return (
            <div
              key={worker.id}
              style={{
                background: "white",
                borderRadius: 12,
                padding: 20,
                boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
              }}
            >
              {/* Worker name */}
              <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 12, color: "var(--dark)" }}>
                {worker.name}
              </div>

              {/* Hourly rate */}
              <div style={{ fontSize: 24, fontWeight: 700, color: "var(--accent)", marginBottom: 16 }}>
                {formatCurrency(worker.hourlyRate)}/hr
              </div>

              {/* Stats */}
              <div style={{ marginBottom: 16, fontSize: 14 }}>
                <div style={{ marginBottom: 8, color: "var(--gray)" }}>
                  <span style={{ fontWeight: 600 }}>{stats.totalJobs}</span> jobs assigned
                </div>
                <div style={{ marginBottom: 8, color: "var(--gray)" }}>
                  <span style={{ fontWeight: 600 }}>{stats.totalHours}</span> hours worked
                </div>
                <div style={{ color: "var(--gray)" }}>
                  <span style={{ fontWeight: 600 }}>Total earned: {formatCurrency(stats.totalEarned)}</span>
                </div>
              </div>

              {/* Utilization bar */}
              <div style={{ marginTop: 16 }}>
                <div
                  style={{
                    fontSize: 12,
                    color: "var(--gray)",
                    marginBottom: 6,
                    display: "flex",
                    justifyContent: "space-between",
                  }}
                >
                  <span>Utilization</span>
                  <span>{utilizationPercent.toFixed(0)}%</span>
                </div>
                <div
                  style={{
                    width: "100%",
                    height: 8,
                    background: "#ECF0F1",
                    borderRadius: 4,
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      width: `${utilizationPercent}%`,
                      height: "100%",
                      background: utilizationPercent > 80 ? "#E74C3C" : utilizationPercent > 60 ? "#E67E22" : "#27AE60",
                      transition: "width 0.3s ease",
                    }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Worker Assignment History table */}
      <div style={{ marginBottom: 32 }}>
        <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 16, color: "var(--dark)" }}>Worker Assignment History</h2>

        <div style={{ background: "white", borderRadius: 12, padding: 0, boxShadow: "0 1px 3px rgba(0,0,0,0.08)", overflowX: "auto" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Worker</th>
                <th>Job</th>
                <th>Type</th>
                <th>Hours</th>
                <th>Cost</th>
              </tr>
            </thead>
            <tbody>
              {jobAssignments.map((assignment, idx) => (
                <tr key={`${assignment.jobId}-${assignment.workerId}-${idx}`}>
                  <td style={{ fontWeight: 500 }}>{assignment.workerName}</td>
                  <td>{assignment.jobName}</td>
                  <td>
                    <span className={`tag ${assignment.jobType.toLowerCase()}`}>{assignment.jobType}</span>
                  </td>
                  <td>{assignment.hours} hrs</td>
                  <td style={{ fontWeight: 600, color: "var(--accent)" }}>{formatCurrency(assignment.cost)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Toast notification */}
      {toast && <Toast message={toast} onClose={() => setToast(null)} />}
    </>
  );
}
