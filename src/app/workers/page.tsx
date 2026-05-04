"use client";

import { useState } from "react";
import Toast from "../components/Toast";
import PageHeader from "../components/PageHeader";
import { initialWorkers, initialJobs, formatCurrency } from "@/data/store";

export default function Workers() {
  const [toast, setToast] = useState<string | null>(null);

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
    setToast("Add worker flow — stub");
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
          { k: "Crew",  v: String(initialWorkers.length).padStart(2, "0") },
          { k: "Scale", v: "1:1" },
        ]}
        action={
          <button className="btn btn-primary" onClick={handleAddWorker}>+ Add Worker</button>
        }
      />

      {/* Worker cards */}
      <div className="reveal" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16, marginBottom: 40 }}>
        {initialWorkers.map((worker, idx) => {
          const stats = getWorkerStats(worker.id);
          const utilizationPercent = Math.min((stats.totalHours / 160) * 100, 100);
          const utilClass = utilizationPercent > 80 ? "crit" : utilizationPercent > 60 ? "warn" : "";

          return (
            <div key={worker.id} className="worker-card reticle-target">
              <span className="reticle-tr" />
              <span className="reticle-bl" />
              <span className="w-badge">CREW / {String(idx + 1).padStart(3, "0")}</span>
              <div className="w-name">{worker.name}</div>
              <span className="w-rate">{formatCurrency(worker.hourlyRate)}<span style={{ color: "var(--text-muted)", fontSize: 13, marginLeft: 4 }}>/hr</span></span>

              <div className="w-stats">
                <div>
                  <div className="k">Jobs</div>
                  <div className="v">{stats.totalJobs}</div>
                </div>
                <div>
                  <div className="k">Hours</div>
                  <div className="v">{stats.totalHours}</div>
                </div>
                <div>
                  <div className="k">Earned</div>
                  <div className="v">{formatCurrency(stats.totalEarned)}</div>
                </div>
              </div>

              <div>
                <div className="w-util-row">
                  <span>Utilization</span>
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
              <th className="num">Hours</th>
              <th className="num">Cost</th>
            </tr>
          </thead>
          <tbody>
            {jobAssignments.map((assignment, idx) => (
              <tr key={`${assignment.jobId}-${assignment.workerId}-${idx}`}>
                <td style={{ fontWeight: 500 }}>{assignment.workerName}</td>
                <td>{assignment.jobName}</td>
                <td><span className={`tag ${assignment.jobType.toLowerCase()}`}>{assignment.jobType}</span></td>
                <td className="num">{assignment.hours}</td>
                <td className="num" style={{ color: "var(--amber)", fontWeight: 600 }}>{formatCurrency(assignment.cost)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {toast && <Toast message={toast} onClose={() => setToast(null)} />}
    </>
  );
}
