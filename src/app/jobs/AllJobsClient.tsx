"use client";
import { useState } from "react";
import Link from "next/link";
import PageHeader from "../components/PageHeader";
import Modal from "../components/Modal";
import NewJobForm from "../components/NewJobForm";
import Toast from "../components/Toast";
import { formatCurrency, calcMargin } from "@/data/store";
import type { Job, JobType, JobStage } from "@/data/store";
import { createJob } from "@/server/actions/jobs";

interface Props { initialJobs: Job[] }

export default function AllJobsClient({ initialJobs }: Props) {
  const [jobs, setJobs] = useState<Job[]>(initialJobs);
  const [filterType, setFilterType] = useState<JobType | "All">("All");
  const [filterStage, setFilterStage] = useState<JobStage | "All">("All");
  const [search, setSearch] = useState("");
  const [showNewJobModal, setShowNewJobModal] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const handleCreateJob = async (formJob: Job) => {
    try {
      // The form built a complete Job object; the action's NewJobSchema just needs
      // the user-supplied fields. The repo regenerates id, createdAt, and the empty
      // child arrays.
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

  const filtered = jobs.filter((j) => {
    if (filterType !== "All" && j.type !== filterType) return false;
    if (filterStage !== "All" && j.stage !== filterStage) return false;
    if (search && !j.name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <>
      {/* Title block */}
      <PageHeader
        sheet="A.02"
        sheetOf="02 OF 04"
        crumbs={<>JOBSITE &nbsp;/&nbsp; <span className="amber">ALL JOBS</span></>}
        title={<><em>Job</em> <span className="ink-accent">Register</span></>}
        meta={[
          { k: "Rev",     v: "A", accent: true },
          { k: "Visible", v: `${String(filtered.length).padStart(2, "0")} / ${String(jobs.length).padStart(2, "0")}` },
          { k: "Scale",   v: "1:1" },
        ]}
        action={
          <button className="btn btn-primary" onClick={() => setShowNewJobModal(true)}>
            + New Job
          </button>
        }
      />

      {/* Filters */}
      <div className="reveal" style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr", gap: 12, marginBottom: 24 }}>
        <input
          type="text"
          placeholder="Search jobs..."
          className="input"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="input"
          value={filterType}
          onChange={(e) => setFilterType(e.target.value as JobType | "All")}
        >
          <option value="All">All Types</option>
          <option value="Commercial">Commercial</option>
          <option value="Insurance">Insurance</option>
          <option value="Residential">Residential</option>
        </select>
        <select
          className="input"
          value={filterStage}
          onChange={(e) => setFilterStage(e.target.value as JobStage | "All")}
        >
          <option value="All">All Stages</option>
          <option value="Bid">Bids</option>
          <option value="Active">Active</option>
          <option value="Completed">Completed</option>
        </select>
      </div>

      {/* Table */}
      <div className="surface" style={{ padding: 0 }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>Job Name</th>
              <th>Client</th>
              <th>Type</th>
              <th>Stage</th>
              <th className="num">Bid Size</th>
              <th className="num">Est Cost</th>
              <th className="num">Actual</th>
              <th className="num">Margin</th>
              <th className="num">Materials</th>
              <th className="num">Crew</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((job) => {
              // Live margin: prefer bid-vs-actual once costs are booked, otherwise show
              // the partner's stated marginPercent so bids without actuals still display.
              const liveMargin = job.actualCost > 0 ? calcMargin(job.bidSize, job.actualCost) : job.marginPercent;
              return (
                <tr key={job.id}>
                  <td>
                    <Link href={`/jobs/${job.id}`} className="link">
                      {job.name}
                    </Link>
                  </td>
                  <td style={{ color: "var(--text-secondary)" }}>
                    {job.constructionCompany || <span style={{ color: "var(--text-dim)" }}>—</span>}
                  </td>
                  <td><span className={`tag ${job.type.toLowerCase()}`}>{job.type}</span></td>
                  <td><span className={`tag ${job.stage.toLowerCase()}`}>{job.stage}</span></td>
                  <td className="num">{formatCurrency(job.bidSize)}</td>
                  <td className="num">{formatCurrency(job.estimatedTotalCost)}</td>
                  <td className="num">{job.actualCost > 0 ? formatCurrency(job.actualCost) : <span style={{ color: "var(--text-dim)" }}>—</span>}</td>
                  <td className="num">
                    <span className={liveMargin >= 10 ? "val-up" : liveMargin >= 0 ? "val-flat" : "val-down"} style={{ fontWeight: 600 }}>
                      {liveMargin.toFixed(1)}%
                    </span>
                  </td>
                  <td className="num" style={{ color: "var(--text-secondary)" }}>
                    {job.materials.length > 0 ? job.materials.length : <span style={{ color: "var(--text-dim)" }}>—</span>}
                  </td>
                  <td className="num" style={{ color: "var(--text-secondary)" }}>
                    {job.laborLines.length > 0 ? job.laborLines.length : <span style={{ color: "var(--text-dim)" }}>—</span>}
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={10} className="empty-col" style={{ padding: 48 }}>
                  No jobs match your filters
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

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
