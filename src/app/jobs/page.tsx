"use client";
import { useState } from "react";
import Link from "next/link";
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
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <h1 style={{ fontSize: 24, fontWeight: 700, margin: 0 }}>All Jobs</h1>
        <span style={{ color: "#7F8C8D", fontSize: 14 }}>{filtered.length} of {jobs.length} jobs</span>
      </div>

      {/* Filters */}
      <div style={{ display: "flex", gap: 12, marginBottom: 20, flexWrap: "wrap" }}>
        <input
          type="text"
          placeholder="Search jobs..."
          className="input"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ maxWidth: 260 }}
        />
        <select
          className="input"
          style={{ maxWidth: 160 }}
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
          style={{ maxWidth: 160 }}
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
      <div style={{ background: "white", borderRadius: 12, overflow: "hidden", boxShadow: "0 1px 3px rgba(0,0,0,0.08)" }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>Job Name</th>
              <th>Type</th>
              <th>Stage</th>
              <th>Projected</th>
              <th>Actual</th>
              <th>Margin</th>
              <th>Materials</th>
              <th>Workers</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((job) => {
              const margin = job.actualCost > 0 ? calcMargin(job.projectedCost, job.actualCost) : null;
              const matCost = calcMaterialsCost(job);
              const labCost = calcLaborCost(job, initialWorkers);
              return (
                <tr key={job.id}>
                  <td>
                    <Link href={`/jobs/${job.id}`} style={{ color: "#1B4F72", fontWeight: 600, textDecoration: "none" }}>
                      {job.name}
                    </Link>
                  </td>
                  <td><span className={`tag ${job.type.toLowerCase()}`}>{job.type}</span></td>
                  <td><span className={`tag ${job.stage.toLowerCase()}`}>{job.stage}</span></td>
                  <td>{formatCurrency(job.projectedCost)}</td>
                  <td>{job.actualCost > 0 ? formatCurrency(job.actualCost) : "—"}</td>
                  <td>
                    {margin !== null ? (
                      <span style={{ color: margin >= 10 ? "#27AE60" : margin >= 0 ? "#E67E22" : "#E74C3C", fontWeight: 600 }}>
                        {margin.toFixed(1)}%
                      </span>
                    ) : "—"}
                  </td>
                  <td style={{ color: "#7F8C8D" }}>{job.materials.length > 0 ? `${job.materials.length} items` : "—"}</td>
                  <td style={{ color: "#7F8C8D" }}>{job.workers.length > 0 ? `${job.workers.length}` : "—"}</td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={8} style={{ textAlign: "center", padding: 40, color: "#7F8C8D" }}>
                  No jobs match your filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
