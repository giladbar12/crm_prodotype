"use client";
import { useState, Fragment } from "react";
import Link from "next/link";
import PageHeader from "../components/PageHeader";
import Modal from "../components/Modal";
import NewJobForm from "../components/NewJobForm";
import Toast from "../components/Toast";
import { formatCurrency, calcMargin } from "@/data/store";
import type { Job, JobType, JobStage } from "@/data/store";
import { createJob, archiveJob, unarchiveJob } from "@/server/actions/jobs";

type StageFilter = JobStage | "ArchivedBid" | "All";

interface Props { initialJobs: Job[] }

export default function AllJobsClient({ initialJobs }: Props) {
  const [jobs, setJobs] = useState<Job[]>(initialJobs);
  const [filterType, setFilterType] = useState<JobType | "All">("All");
  const [filterStage, setFilterStage] = useState<StageFilter>("All");
  const [search, setSearch] = useState("");
  const [showNewJobModal, setShowNewJobModal] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Archive bid modal state
  const [archivingJob, setArchivingJob] = useState<Job | null>(null);
  const [archiveReason, setArchiveReason] = useState("");
  const [archiveIsTrash, setArchiveIsTrash] = useState(false);

  const handleCreateJob = async (formJob: Job) => {
    try {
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
        files: formJob.files,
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

  const openArchiveModal = (job: Job) => {
    setArchivingJob(job);
    setArchiveReason("");
    setArchiveIsTrash(false);
  };

  const handleConfirmArchive = async () => {
    if (!archivingJob) return;
    const reason = archiveReason.trim();
    if (!reason) { setToast("A reason is required to archive a bid"); return; }
    try {
      const updated = await archiveJob(archivingJob.id, reason, archiveIsTrash ? "trash" : undefined);
      setJobs((prev) => prev.map((j) => (j.id === updated.id ? updated : j)));
      setArchivingJob(null);
      setToast(`"${updated.name}" archived`);
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Failed to archive bid");
    }
  };

  const handleRestore = async (job: Job) => {
    try {
      const updated = await unarchiveJob(job.id);
      setJobs((prev) => prev.map((j) => (j.id === updated.id ? updated : j)));
      setToast(`"${updated.name}" restored to Bids`);
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Failed to restore bid");
    }
  };

  const filtered = jobs.filter((j) => {
    // Stage filter
    if (filterStage === "ArchivedBid") {
      if (!j.archivedAt || j.stage !== "Bid") return false;
    } else if (filterStage === "All") {
      // show everything — no stage restriction
    } else {
      if (j.archivedAt) return false; // archived bids are not shown in non-Archived filters
      if (j.stage !== filterStage) return false;
    }
    if (filterType !== "All" && j.type !== filterType) return false;
    if (search && !j.name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const archivedBidCount = jobs.filter((j) => j.archivedAt && j.stage === "Bid").length;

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
          onChange={(e) => setFilterStage(e.target.value as StageFilter)}
        >
          <option value="All">All Stages</option>
          <option value="Bid">Bids</option>
          <option value="Active">Active</option>
          <option value="Completed">Completed</option>
          <option value="ArchivedBid">Archived Bids{archivedBidCount > 0 ? ` (${archivedBidCount})` : ""}</option>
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
              <th />
            </tr>
          </thead>
          <tbody>
            {filtered.map((job) => {
              const isArchived = !!job.archivedAt;
              const liveMargin = job.actualCost > 0 ? calcMargin(job.bidSize, job.actualCost) : job.marginPercent;
              return (
                <Fragment key={job.id}>
                  <tr
                    style={isArchived ? { opacity: 0.65 } : undefined}
                  >
                    <td>
                      <Link href={`/jobs/${job.id}`} className="link">
                        {job.name}
                      </Link>
                    </td>
                    <td style={{ color: "var(--text-secondary)" }}>
                      {job.constructionCompany || <span style={{ color: "var(--text-dim)" }}>—</span>}
                    </td>
                    <td><span className={`tag ${job.type.toLowerCase()}`}>{job.type}</span></td>
                    <td>
                      {isArchived ? (
                        <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                          <span style={{
                            fontFamily: "var(--font-mono)",
                            fontSize: 10,
                            letterSpacing: "0.1em",
                            textTransform: "uppercase",
                            color: "var(--text-dim)",
                            background: "var(--surface-2)",
                            border: "1px solid var(--border-hairline)",
                            padding: "2px 7px",
                            borderRadius: 2,
                          }}>
                            Archived
                          </span>
                          {job.archiveLabel === "trash" && (
                            <span className="stamp stamp-rev">Trash</span>
                          )}
                        </div>
                      ) : (
                        <span className={`tag ${job.stage.toLowerCase()}`}>{job.stage}</span>
                      )}
                    </td>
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
                    <td style={{ whiteSpace: "nowrap" }}>
                      {isArchived ? (
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => handleRestore(job)}
                        >
                          Restore
                        </button>
                      ) : job.stage === "Bid" ? (
                        <button
                          className="btn btn-ghost btn-sm"
                          style={{ color: "var(--text-muted)" }}
                          onClick={() => openArchiveModal(job)}
                        >
                          Archive
                        </button>
                      ) : null}
                    </td>
                  </tr>
                  {/* Reason row — only shown for archived bids */}
                  {isArchived && job.archiveReason && (
                    <tr style={{ opacity: 0.55 }}>
                      <td
                        colSpan={11}
                        style={{
                          paddingTop: 0,
                          paddingBottom: 10,
                          paddingLeft: 18,
                          fontFamily: "var(--font-mono)",
                          fontSize: 10,
                          color: "var(--text-dim)",
                          letterSpacing: "0.05em",
                          borderTop: "none",
                        }}
                      >
                        REASON · {job.archiveReason}
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={11} className="empty-col" style={{ padding: 48 }}>
                  No jobs match your filters
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* ═════════════ ARCHIVE BID MODAL ═════════════ */}
      {archivingJob && (
        <Modal title="Archive Bid" onClose={() => setArchivingJob(null)}>
          <div style={{ marginBottom: 6 }}>
            <div style={{
              fontFamily: "var(--font-mono)",
              fontSize: 10,
              letterSpacing: "0.14em",
              color: "var(--text-muted)",
              textTransform: "uppercase",
              marginBottom: 14,
            }}>
              {archivingJob.name}
            </div>

            <div style={{ marginBottom: 16 }}>
              <label className="label">Why is this bid being archived? <span style={{ color: "var(--danger)" }}>*</span></label>
              <textarea
                className="input"
                rows={3}
                value={archiveReason}
                onChange={(e) => setArchiveReason(e.target.value)}
                placeholder="e.g., Client chose a lower bid. Budget was cut. Project put on hold."
                autoFocus
              />
              <div style={{ fontSize: 11, color: "var(--text-dim)", marginTop: 6 }}>
                Bids without the Trash label can be audited later to understand win/loss patterns.
              </div>
            </div>

            <label style={{
              display: "flex",
              gap: 10,
              alignItems: "flex-start",
              cursor: "pointer",
              marginBottom: 22,
              padding: "12px 14px",
              border: "1px solid var(--border-hairline)",
              background: archiveIsTrash ? "var(--surface-2)" : "transparent",
            }}>
              <input
                type="checkbox"
                checked={archiveIsTrash}
                onChange={(e) => setArchiveIsTrash(e.target.checked)}
                style={{ marginTop: 2, flexShrink: 0 }}
              />
              <div>
                <div style={{ fontSize: 13, fontWeight: 500, color: "var(--text-primary)", marginBottom: 3 }}>
                  Mark as Trash
                </div>
                <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                  Low-quality lead, spam, or a duplicate — not worth including in win/loss analysis.
                  Leave unchecked if this was a real bid that didn&rsquo;t go your way.
                </div>
              </div>
            </label>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button className="btn btn-ghost" onClick={() => setArchivingJob(null)}>
                Cancel
              </button>
              <button
                className="btn btn-ghost"
                style={{ color: "var(--danger)", borderColor: "var(--danger)" }}
                onClick={handleConfirmArchive}
                disabled={!archiveReason.trim()}
              >
                Archive Bid
              </button>
            </div>
          </div>
        </Modal>
      )}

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
