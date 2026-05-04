"use client";
import { useState } from "react";
import Link from "next/link";
import PageHeader from "../components/PageHeader";
import { initialJobs, initialWorkers, formatCurrency, calcMargin, calcLaborCost, calcMaterialsCost } from "@/data/store";
import type { Job, JobType, JobStage } from "@/data/store";

export default function AllJobsPage() {
  const [jobs] = useState<Job[]>(initialJobs);
  const [filterType, setFilterType] = useState<JobType | "All">("All");
  const [filterStage, setFilterStage] = useState<JobStage | "All">("All");
  const [search, setSearch] = useState("");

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
              <th>Type</th>
              <th>Stage</th>
              <th className="num">Projected</th>
              <th className="num">Actual</th>
              <th className="num">Margin</th>
              <th className="num">Materials</th>
              <th className="num">Workers</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((job) => {
              const margin = job.actualCost > 0 ? calcMargin(job.projectedCost, job.actualCost) : null;
              // These are derived but unused currently — kept for future cost-column toggles.
              void calcMaterialsCost(job);
              void calcLaborCost(job, initialWorkers);
              return (
                <tr key={job.id}>
                  <td>
                    <Link href={`/jobs/${job.id}`} className="link">
                      {job.name}
                    </Link>
                  </td>
                  <td><span className={`tag ${job.type.toLowerCase()}`}>{job.type}</span></td>
                  <td><span className={`tag ${job.stage.toLowerCase()}`}>{job.stage}</span></td>
                  <td className="num">{formatCurrency(job.projectedCost)}</td>
                  <td className="num">{job.actualCost > 0 ? formatCurrency(job.actualCost) : <span style={{ color: "var(--text-dim)" }}>—</span>}</td>
                  <td className="num">
                    {margin !== null ? (
                      <span className={margin >= 10 ? "val-up" : margin >= 0 ? "val-flat" : "val-down"} style={{ fontWeight: 600 }}>
                        {margin.toFixed(1)}%
                      </span>
                    ) : <span style={{ color: "var(--text-dim)" }}>—</span>}
                  </td>
                  <td className="num" style={{ color: "var(--text-secondary)" }}>
                    {job.materials.length > 0 ? job.materials.length : <span style={{ color: "var(--text-dim)" }}>—</span>}
                  </td>
                  <td className="num" style={{ color: "var(--text-secondary)" }}>
                    {job.workers.length > 0 ? job.workers.length : <span style={{ color: "var(--text-dim)" }}>—</span>}
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={8} className="empty-col" style={{ padding: 48 }}>
                  No jobs match your filters
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
