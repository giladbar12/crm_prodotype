"use client";

import { useState, useRef, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Toast from "../../components/Toast";
import PageHeader from "../../components/PageHeader";
import {
  Job,
  Worker,
  Contact,
  LaborLine,
  Material,
  formatCurrency,
  formatPercent,
  calcMargin,
  calcLaborCost,
  calcEstimatedLaborCost,
  calcActualLaborCost,
  calcLineEstimatedPay,
  calcLineActualPay,
  calcMaterialsCost,
  getWorkerById,
  generateId,
  payTypeLabel,
  payUnitLabel,
} from "@/data/store";
import type { PayType } from "@/data/store";
import {
  updateJobBasics,
  updateJobFinancials,
  setJobContacts,
  setJobMaterials,
  setJobLaborLines,
  acceptBid,
  markComplete,
  revertToBid,
  revertToActive,
  archiveJob,
  unarchiveJob,
  addJobFile,
  removeJobFile,
  uploadJobFileAction,
  getSignedFileUrl,
} from "@/server/actions/jobs";

/** Convert a possibly-empty input string into a number, defaulting to 0. */
const toNum = (v: string): number => {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : 0;
};

interface Props { initialJob: Job; initialWorkers: Worker[] }

export default function JobDetailClient({ initialJob, initialWorkers }: Props) {
  // ── Editing model ──
  // `committed` is the current saved state. `draft` is non-null only while a
  // section is being edited, and `editingSection` identifies which one.
  // Only ONE section is editable at a time so the user has a clear save/cancel
  // boundary; the buttons live inside each section's header.
  type SectionId =
    | "basics"
    | "contacts"
    | "financials"
    | "files"
    | "calendar"
    | "materials"
    | "labor";

  const router = useRouter();
  const [committed, setCommitted] = useState<Job>(initialJob);
  const [draft, setDraft] = useState<Job | null>(null);
  const [editingSection, setEditingSection] = useState<SectionId | null>(null);
  const [marginEdited, setMarginEdited] = useState(true);
  const [workers] = useState<Worker[]>(initialWorkers);
  // Workers offered as new picks must be active. The line's current worker
  // is still resolvable from `workers` for name lookup, even if archived.
  const assignableWorkers = workers.filter((w) => !w.archivedAt);
  const [toast, setToast] = useState<string | null>(null);
  const [showArchiveForm, setShowArchiveForm] = useState(false);
  const [archiveReason, setArchiveReason] = useState("");
  const [archiveIsTrash, setArchiveIsTrash] = useState(false);

  const isEditing = (section: SectionId) => editingSection === section;
  const isAnyEditing = editingSection !== null;
  const job: Job = draft ?? committed;

  // ── Edit mode controls ──
  const startEdit = (section: SectionId) => {
    if (editingSection && editingSection !== section) return; // guard: finish current first
    setDraft(committed ? structuredClone(committed) : null);
    setMarginEdited(true); // preserve existing margin until user changes bid/cost
    setEditingSection(section);
  };
  const cancelEdit = () => {
    setDraft(null);
    setEditingSection(null);
    setToast("Changes discarded");
  };
  const saveEdit = async () => {
    if (!draft || !editingSection) return;
    try {
      let updated: Job;
      switch (editingSection) {
        case "basics":
          updated = await updateJobBasics(draft.id, {
            name: draft.name,
            constructionCompany: draft.constructionCompany,
            location: draft.location,
            estimatedWeeks: draft.estimatedWeeks,
            startDate: draft.startDate,
            endDate: draft.endDate,
            notes: draft.notes,
          });
          break;
        case "contacts":
          updated = await setJobContacts(draft.id, draft.contacts);
          break;
        case "financials":
          updated = await updateJobFinancials(draft.id, {
            bidSize: draft.bidSize,
            estimatedTotalCost: draft.estimatedTotalCost,
            actualCost: draft.actualCost,
            marginPercent: draft.marginPercent,
          });
          break;
        case "materials":
          updated = await setJobMaterials(draft.id, draft.materials);
          break;
        case "labor":
          updated = await setJobLaborLines(draft.id, draft.laborLines);
          break;
        case "files": {
          // Uploads happen immediately via addJobFile; Save only needs to process removals.
          const removedIds = committed.files
            .filter((cf) => !draft.files.some((df) => df.id === cf.id))
            .map((cf) => cf.id);
          if (removedIds.length === 0) {
            updated = committed;
          } else {
            let u: Job = committed;
            for (const fileId of removedIds) {
              u = await removeJobFile(draft.id, fileId);
            }
            updated = u;
          }
          break;
        }
        case "calendar":
          updated = draft;
          break;
      }
      setCommitted(updated);
      setDraft(null);
      setEditingSection(null);
      setToast("Changes saved");
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Save failed");
    }
  };

  /** Inline section header with per-section Edit / Save / Cancel cluster. */
  const SectionHead = ({
    id,
    title,
    hint,
  }: {
    id: SectionId;
    title: ReactNode;
    hint?: ReactNode;
  }) => {
    const editing = isEditing(id);
    const blocked = isAnyEditing && !editing;
    const locked = committed.stage === "Completed" && (id === "materials" || id === "labor");
    return (
      <div className="section-head">
        <div style={{ display: "flex", alignItems: "baseline", gap: 14 }}>
          <h2>{title}</h2>
          {hint != null && <span className="section-hint">{hint}</span>}
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          {editing ? (
            <>
              <button type="button" className="btn btn-ghost btn-sm" onClick={cancelEdit}>
                Cancel
              </button>
              <button type="button" className="btn btn-success btn-sm" onClick={saveEdit}>
                Save
              </button>
            </>
          ) : locked ? (
            <span style={{ fontSize: 10, color: "var(--text-dim)", fontFamily: "var(--font-mono)", letterSpacing: "0.12em" }}>
              LOCKED
            </span>
          ) : (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => startEdit(id)}
              disabled={blocked}
              title={blocked ? "Finish editing the current section first" : undefined}
            >
              Edit
            </button>
          )}
        </div>
      </div>
    );
  };

  // ── Derived financials (always from the visible job — draft or committed) ──
  const estimatedLabor = calcEstimatedLaborCost(job);
  const actualLabor = calcActualLaborCost(job);
  const blendedLabor = calcLaborCost(job);
  const materialsCost = calcMaterialsCost(job);
  const liveMargin = calcMargin(job.bidSize, job.actualCost > 0 ? job.actualCost : job.estimatedTotalCost);
  const profit = job.bidSize - blendedLabor - materialsCost;

  // ── Mutators (only callable while editing — UI gates them via disabled buttons) ──
  const updateDraft = (patch: Partial<Job>) => {
    setDraft((prev) => (prev ? { ...prev, ...patch } : prev));
  };
  const updateMoney = (patch: Partial<Pick<Job, "bidSize" | "estimatedTotalCost">>) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      if (!marginEdited) {
        next.marginPercent = calcMargin(next.bidSize, next.estimatedTotalCost);
      }
      return next;
    });
  };

  // ── Contacts ──
  const addContact = () => {
    setDraft((prev) => prev ? { ...prev, contacts: [...prev.contacts, { name: "" }] } : prev);
  };
  const updateContact = (idx: number, patch: Partial<Contact>) => {
    setDraft((prev) => {
      if (!prev) return prev;
      return { ...prev, contacts: prev.contacts.map((c, i) => (i === idx ? { ...c, ...patch } : c)) };
    });
  };
  const removeContact = (idx: number) => {
    setDraft((prev) => prev ? { ...prev, contacts: prev.contacts.filter((_, i) => i !== idx) } : prev);
  };

  // ── Materials ──
  const handleMaterialStatusChange = (materialId: string, newStatus: "Needed" | "Ordered" | "Delivered") => {
    const today = new Date().toISOString().split("T")[0];
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        materials: prev.materials.map((m) => {
          if (m.id !== materialId) return m;
          const patch: Partial<typeof m> = { status: newStatus };
          if (newStatus === "Ordered") {
            patch.orderedAt   = m.orderedAt ?? today;
            patch.deliveredAt = undefined;
          } else if (newStatus === "Delivered") {
            patch.orderedAt   = m.orderedAt ?? today;
            patch.deliveredAt = m.deliveredAt ?? today;
          } else {
            // Reverted to Needed — clear both dates
            patch.orderedAt   = undefined;
            patch.deliveredAt = undefined;
          }
          return { ...m, ...patch };
        }),
      };
    });
  };
  const updateMaterial = (materialId: string, patch: Partial<Material>) => {
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        materials: prev.materials.map((m) => (m.id === materialId ? { ...m, ...patch } : m)),
      };
    });
  };
  const addMaterial = () => {
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            materials: [
              ...prev.materials,
              {
                id: generateId(),
                name: "",
                quantity: 1,
                unitCost: 0,
                status: "Needed" as const,
              },
            ],
          }
        : prev,
    );
  };
  const removeMaterial = (materialId: string) => {
    setDraft((prev) => prev ? { ...prev, materials: prev.materials.filter((m) => m.id !== materialId) } : prev);
  };

  // ── Labor lines ──
  const addLaborLine = () => {
    if (!draft) return;
    const taken = new Set(draft.laborLines.map((l) => l.workerId));
    const next = assignableWorkers.find((w) => !taken.has(w.id));
    if (!next) {
      setToast("All active crew members are already on this job");
      return;
    }
    // Baseline suggestion: 40 h/week × estimatedWeeks (capped to a reasonable number).
    const suggestedHours = Math.max(0, draft.estimatedWeeks * 40);
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            laborLines: [
              ...prev.laborLines,
              { workerId: next.id, payRate: next.payRate, payType: next.payType ?? "hourly", estimatedHours: suggestedHours, actualHours: 0 },
            ],
          }
        : prev,
    );
  };
  const updateLaborLine = (workerId: string, patch: Partial<LaborLine>) => {
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        laborLines: prev.laborLines.map((l) => (l.workerId === workerId ? { ...l, ...patch } : l)),
      };
    });
  };
  const removeLaborLine = (workerId: string) => {
    setDraft((prev) => prev ? { ...prev, laborLines: prev.laborLines.filter((l) => l.workerId !== workerId) } : prev);
  };
  const swapLaborWorker = (oldWorkerId: string, newWorkerId: string) => {
    setDraft((prev) => {
      if (!prev) return prev;
      if (prev.laborLines.some((l) => l.workerId === newWorkerId)) return prev;
      const newWorker = workers.find((w) => w.id === newWorkerId);
      return {
        ...prev,
        laborLines: prev.laborLines.map((l) =>
          l.workerId === oldWorkerId
            ? { ...l, workerId: newWorkerId, payRate: newWorker?.payRate ?? l.payRate }
            : l,
        ),
      };
    });
  };

  // ── Stage transitions ──
  const handleAcceptBid = async () => {
    try {
      const updated = await acceptBid(committed.id);
      setCommitted(updated);
      router.refresh();
      setToast(`${updated.name} moved to Active`);
    } catch (err) { setToast(err instanceof Error ? err.message : "Failed"); }
  };
  const handleMarkComplete = async () => {
    try {
      const updated = await markComplete(committed.id);
      setCommitted(updated);
      router.refresh();
      setToast(`${updated.name} marked complete`);
    } catch (err) { setToast(err instanceof Error ? err.message : "Failed"); }
  };
  const handleRevertToBid = async () => {
    try {
      const updated = await revertToBid(committed.id);
      setCommitted(updated);
      router.refresh();
      setToast(`${updated.name} moved back to Bid`);
    } catch (err) { setToast(err instanceof Error ? err.message : "Failed"); }
  };
  const handleRevertToActive = async () => {
    try {
      const updated = await revertToActive(committed.id);
      setCommitted(updated);
      router.refresh();
      setToast(`${updated.name} moved back to Active`);
    } catch (err) { setToast(err instanceof Error ? err.message : "Failed"); }
  };

  const handleArchiveBid = async () => {
    const reason = archiveReason.trim();
    if (!reason) { setToast("A reason is required to archive a bid"); return; }
    try {
      const updated = await archiveJob(committed.id, reason, archiveIsTrash ? "trash" : undefined);
      setCommitted(updated);
      setShowArchiveForm(false);
      setArchiveReason("");
      setArchiveIsTrash(false);
      router.refresh();
      setToast("Bid archived");
    } catch (err) { setToast(err instanceof Error ? err.message : "Failed"); }
  };

  const handleRestoreBid = async () => {
    try {
      const updated = await unarchiveJob(committed.id);
      setCommitted(updated);
      router.refresh();
      setToast("Bid restored to active pipeline");
    } catch (err) { setToast(err instanceof Error ? err.message : "Failed"); }
  };

  const removeFileDraft = (fileId: string) => {
    setDraft((prev) => prev ? { ...prev, files: prev.files.filter((f) => f.id !== fileId) } : prev);
  };

  const handleAddCalendarEvent = () => setToast("Push to calendar — pending Google Calendar OAuth");

  // ─────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────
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
          {
            k: "Mode",
            v: editingSection ? `EDIT · ${editingSection.toUpperCase()}` : "VIEW",
            accent: isAnyEditing,
          },
        ]}
      />

      {/* Sub-badges row */}
      <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 12, flexWrap: "wrap" }}>
        <span className={`tag ${job.type.toLowerCase()}`}>{job.type}</span>
        {committed.archivedAt ? (
          <>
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
            }}>Archived</span>
            {committed.archiveLabel === "trash" && <span className="stamp stamp-rev">Trash</span>}
          </>
        ) : (
          <>
            <span className={`tag ${job.stage.toLowerCase()}`}>{job.stage}</span>
            {job.stage === "Completed" && <span className="stamp stamp-ok">Approved</span>}
            {job.stage === "Active"    && <span className="stamp stamp-info">Issued</span>}
            {job.stage === "Bid"       && <span className="stamp stamp-rev">Rev · Pending</span>}
          </>
        )}
        {job.startDate && (
          <span className="label-caps" style={{ marginLeft: 6 }}>
            {job.startDate}{job.endDate ? ` → ${job.endDate}` : ""}
          </span>
        )}
      </div>

      {/* Stage transition strip */}
      <div style={{ marginBottom: showArchiveForm ? 8 : 22 }}>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          {committed.stage === "Bid" && !committed.archivedAt && (
            <>
              <button className="btn btn-success btn-sm" onClick={handleAcceptBid} disabled={isAnyEditing}>
                Accept Bid →
              </button>
              <button
                className="btn btn-ghost btn-sm"
                style={{ color: "var(--text-muted)" }}
                onClick={() => { setShowArchiveForm((v) => !v); setArchiveReason(""); setArchiveIsTrash(false); }}
                disabled={isAnyEditing}
              >
                {showArchiveForm ? "Cancel Archive" : "Archive Bid"}
              </button>
            </>
          )}
          {committed.stage === "Bid" && committed.archivedAt && (
            <>
              <span style={{
                fontFamily: "var(--font-mono)",
                fontSize: 10,
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                color: "var(--text-dim)",
                padding: "4px 10px",
                border: "1px dashed var(--border-hairline)",
              }}>
                {committed.archiveLabel === "trash" ? "Archived · Trash" : "Archived · Lost Bid"}
              </span>
              <button className="btn btn-ghost btn-sm" onClick={handleRestoreBid} disabled={isAnyEditing}>
                Restore to Pipeline
              </button>
            </>
          )}
          {committed.stage === "Active" && (
            <>
              <button
                className="btn btn-ghost btn-sm"
                style={{ color: "var(--text-muted)" }}
                onClick={handleRevertToBid}
                disabled={isAnyEditing}
              >
                ← Revert to Bid
              </button>
              <button className="btn btn-ghost btn-sm" onClick={handleMarkComplete} disabled={isAnyEditing}>
                Mark Complete
              </button>
            </>
          )}
          {committed.stage === "Completed" && (
            <button
              className="btn btn-ghost btn-sm"
              style={{ color: "var(--text-muted)" }}
              onClick={handleRevertToActive}
              disabled={isAnyEditing}
            >
              ← Revert to Active
            </button>
          )}
          {isAnyEditing && (
            <span style={{ fontSize: 10, color: "var(--text-dim)", fontFamily: "var(--font-mono)", letterSpacing: "0.1em" }}>
              FINISH EDITING TO CHANGE STAGE
            </span>
          )}
        </div>

        {/* Archive reason form — expands inline when "Archive Bid" is clicked */}
        {showArchiveForm && committed.stage === "Bid" && !committed.archivedAt && (
          <div className="surface" style={{ marginTop: 10, marginBottom: 14, padding: 16 }}>
            {committed.archiveReason && (
              <div style={{ fontFamily: "var(--font-mono)", fontSize: 10, color: "var(--text-dim)", marginBottom: 10, letterSpacing: "0.08em" }}>
                Previous reason: {committed.archiveReason}
              </div>
            )}
            <div style={{ marginBottom: 12 }}>
              <label className="label">
                Why is this bid being archived?&nbsp;<span style={{ color: "var(--danger)" }}>*</span>
              </label>
              <textarea
                className="input"
                rows={2}
                value={archiveReason}
                onChange={(e) => setArchiveReason(e.target.value)}
                placeholder="e.g., Client chose a lower bid. Budget cut. Project put on hold."
                autoFocus
              />
              <div style={{ fontSize: 11, color: "var(--text-dim)", marginTop: 4 }}>
                Bids without the Trash label are auditable — they help track win/loss patterns over time.
              </div>
            </div>
            <label style={{
              display: "flex",
              gap: 10,
              alignItems: "flex-start",
              cursor: "pointer",
              marginBottom: 14,
              padding: "10px 12px",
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
                <div style={{ fontSize: 13, fontWeight: 500, color: "var(--text-primary)", marginBottom: 2 }}>Mark as Trash</div>
                <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                  Low-quality lead or spam — skip in win/loss analysis. Leave unchecked for real lost bids.
                </div>
              </div>
            </label>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => { setShowArchiveForm(false); setArchiveReason(""); setArchiveIsTrash(false); }}
              >
                Cancel
              </button>
              <button
                className="btn btn-ghost btn-sm"
                style={{ color: "var(--danger)" }}
                onClick={handleArchiveBid}
                disabled={!archiveReason.trim()}
              >
                Confirm Archive
              </button>
            </div>
          </div>
        )}

        {/* Show archive reason inline when the bid is already archived */}
        {committed.archivedAt && committed.archiveReason && (
          <div style={{
            marginTop: 8,
            marginBottom: 14,
            fontFamily: "var(--font-mono)",
            fontSize: 10,
            color: "var(--text-dim)",
            letterSpacing: "0.06em",
            paddingLeft: 2,
          }}>
            REASON · {committed.archiveReason}
          </div>
        )}
      </div>

      <div className="reveal">
        {/* ─── Project Basics ─── */}
        <SectionHead id="basics" title="Project Basics" hint="CLIENT & LOCATION" />
        <div className="surface" style={{ marginBottom: 32 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 14 }}>
            <div>
              <label className="label">Construction Company / Client</label>
              <input
                className="input"
                type="text"
                disabled={!isEditing("basics")}
                value={job.constructionCompany}
                onChange={(e) => updateDraft({ constructionCompany: e.target.value })}
                placeholder="e.g., Acme GC, Inc."
              />
            </div>
            <div>
              <label className="label">Estimated Weeks</label>
              <input
                className="input"
                type="number"
                min={0}
                disabled={!isEditing("basics")}
                value={job.estimatedWeeks}
                onChange={(e) => updateDraft({ estimatedWeeks: parseInt(e.target.value) || 0 })}
              />
            </div>
          </div>
          <div style={{ marginBottom: 14 }}>
            <label className="label">Job-Site Location</label>
            <input
              className="input"
              type="text"
              disabled={!isEditing("basics")}
              value={job.location}
              onChange={(e) => updateDraft({ location: e.target.value })}
              placeholder="e.g., 1240 Commerce Blvd"
            />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
            <div>
              <label className="label">Start Date</label>
              <input
                className="input"
                type="date"
                disabled={!isEditing("basics")}
                value={job.startDate || ""}
                onChange={(e) => updateDraft({ startDate: e.target.value })}
              />
            </div>
            <div>
              <label className="label">End Date</label>
              <input
                className="input"
                type="date"
                disabled={!isEditing("basics")}
                value={job.endDate || ""}
                onChange={(e) => updateDraft({ endDate: e.target.value })}
              />
            </div>
          </div>
          <div style={{ marginTop: 14 }}>
            <label className="label">Notes</label>
            <textarea
              className="input"
              rows={2}
              disabled={!isEditing("basics")}
              value={job.notes}
              onChange={(e) => updateDraft({ notes: e.target.value })}
              placeholder="Scope, deadlines, special requirements…"
            />
          </div>
        </div>

        {/* ─── Contacts ─── */}
        <SectionHead
          id="contacts"
          title="Important Contacts"
          hint={`${job.contacts.length} ON FILE`}
        />
        <div style={{ display: "grid", gap: 12, marginBottom: 32 }}>
          {job.contacts.map((c, idx) => (
            <div key={idx} className="poc-card" style={{ position: "relative" }}>
              {isEditing("contacts") && (
                <div style={{ position: "absolute", top: 12, right: 14 }}>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => removeContact(idx)}>
                    Remove
                  </button>
                </div>
              )}
              <h3>Contact #{idx + 1}</h3>
              <div className="poc-grid" style={{ gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div>
                  <span className="poc-label">Name</span>
                  <input
                    className="input"
                    type="text"
                    disabled={!isEditing("contacts")}
                    value={c.name || ""}
                    onChange={(e) => updateContact(idx, { name: e.target.value })}
                    placeholder="Full name"
                  />
                </div>
                <div>
                  <span className="poc-label">Role</span>
                  <input
                    className="input"
                    type="text"
                    disabled={!isEditing("contacts")}
                    value={c.role || ""}
                    onChange={(e) => updateContact(idx, { role: e.target.value })}
                    placeholder="Owner, PM, Adjuster…"
                  />
                </div>
                <div>
                  <span className="poc-label">Phone</span>
                  <input
                    className="input"
                    type="tel"
                    disabled={!isEditing("contacts")}
                    value={c.phone || ""}
                    onChange={(e) => updateContact(idx, { phone: e.target.value })}
                    placeholder="(555) 123-4567"
                  />
                </div>
                <div>
                  <span className="poc-label">Email</span>
                  <input
                    className="input"
                    type="email"
                    disabled={!isEditing("contacts")}
                    value={c.email || ""}
                    onChange={(e) => updateContact(idx, { email: e.target.value })}
                    placeholder="name@example.com"
                  />
                </div>
                <div>
                  <span className="poc-label">Company</span>
                  <input
                    className="input"
                    type="text"
                    disabled={!isEditing("contacts")}
                    value={c.company || ""}
                    onChange={(e) => updateContact(idx, { company: e.target.value })}
                  />
                </div>
                <div>
                  <span className="poc-label">Address</span>
                  <input
                    className="input"
                    type="text"
                    disabled={!isEditing("contacts")}
                    value={c.address || ""}
                    onChange={(e) => updateContact(idx, { address: e.target.value })}
                  />
                </div>
                <div style={{ gridColumn: "1 / -1" }}>
                  <span className="poc-label">Notes</span>
                  <textarea
                    className="input"
                    rows={2}
                    disabled={!isEditing("contacts")}
                    value={c.notes || ""}
                    onChange={(e) => updateContact(idx, { notes: e.target.value })}
                    placeholder="Communication preferences, gotchas…"
                  />
                </div>
              </div>
            </div>
          ))}
          {job.contacts.length === 0 && (
            <div className="empty-col" style={{ padding: 24 }}>No contacts on file</div>
          )}
          {isEditing("contacts") && (
            <div>
              <button type="button" className="btn btn-ghost" onClick={addContact}>+ Add Contact</button>
            </div>
          )}
        </div>

        {/* ─── Financials ─── */}
        <SectionHead id="financials" title="Financials" hint="MANUAL ENTRY · USD" />
        <div className="surface" style={{ marginBottom: 12 }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14 }}>
            <div>
              <label className="label">Bid Size</label>
              <input
                className="input"
                type="number"
                min={0}
                disabled={!isEditing("financials")}
                value={job.bidSize}
                onChange={(e) => updateMoney({ bidSize: toNum(e.target.value) })}
              />
            </div>
            <div>
              <label className="label">Estimated Cost</label>
              <input
                className="input"
                type="number"
                min={0}
                disabled={!isEditing("financials")}
                value={job.estimatedTotalCost}
                onChange={(e) => updateMoney({ estimatedTotalCost: toNum(e.target.value) })}
              />
            </div>
            <div>
              <label className="label">Actual Cost</label>
              <input
                className="input"
                type="number"
                min={0}
                disabled={!isEditing("financials")}
                value={job.actualCost}
                onChange={(e) => updateDraft({ actualCost: toNum(e.target.value) })}
              />
            </div>
            <div>
              <label className="label">
                Margin %
                <span style={{ marginLeft: 6, color: "var(--text-dim)", textTransform: "none", letterSpacing: 0, fontSize: 10 }}>
                  · implied {calcMargin(job.bidSize, job.estimatedTotalCost).toFixed(1)}%
                </span>
              </label>
              <input
                className="input"
                type="number"
                step="0.1"
                disabled={!isEditing("financials")}
                value={job.marginPercent}
                onChange={(e) => {
                  setMarginEdited(true);
                  updateDraft({ marginPercent: toNum(e.target.value) });
                }}
              />
            </div>
          </div>
        </div>

        {/* Live financial readout */}
        <div className="grid-cols-auto" style={{ marginBottom: 40 }}>
          <div className="stat stat-primary">
            <span className="stat-label">Bid Size</span>
            <span className="stat-value val-amber" style={{ fontSize: 22 }}>{formatCurrency(job.bidSize)}</span>
          </div>
          <div className="stat">
            <span className="stat-label">Est Total Cost</span>
            <span className="stat-value" style={{ fontSize: 22 }}>{formatCurrency(job.estimatedTotalCost)}</span>
          </div>
          <div className="stat">
            <span className="stat-label">Actual Cost</span>
            <span
              className={`stat-value ${job.actualCost > job.estimatedTotalCost ? "val-red" : job.actualCost > 0 ? "val-green" : ""}`}
              style={{ fontSize: 22 }}
            >
              {job.actualCost > 0 ? formatCurrency(job.actualCost) : "—"}
            </span>
          </div>
          <div className="stat">
            <span className="stat-label">Margin (Live)</span>
            <span className={`stat-value ${liveMargin >= 10 ? "val-green" : liveMargin >= 0 ? "val-amber" : "val-red"}`}>
              {formatPercent(liveMargin)}
            </span>
            <div className="stat-meta">VS BID</div>
          </div>
        </div>

        {/* ─── Project Files ─── */}
        <SectionHead
          id="files"
          title="Project Files"
          hint={`${job.files.length} ATTACHED`}
        />
        <div className="surface" style={{ marginBottom: 32 }}>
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
                    {(file.storagePath || file.url) ? (
                      <a
                        href="#"
                        onClick={async (e) => {
                          e.preventDefault();
                          if (file.storagePath) {
                            const url = await getSignedFileUrl(file.storagePath);
                            window.open(url, "_blank");
                          } else if (file.url) {
                            openPdfDataUrl(file.url);
                          }
                        }}
                        style={{
                          fontWeight: 500,
                          marginBottom: 2,
                          color: "var(--text-primary)",
                          borderBottom: "1px solid var(--border-strong)",
                          textDecoration: "none",
                          cursor: "pointer",
                        }}
                      >
                        {file.name}
                      </a>
                    ) : (
                      <div style={{ fontWeight: 500, marginBottom: 2, color: "var(--text-primary)" }}>{file.name}</div>
                    )}
                    <div className="label-caps" style={{ fontSize: 10, marginTop: 3 }}>UPLOADED · {file.uploadedAt}</div>
                  </div>
                  {(file.storagePath || file.url) && !isEditing("files") && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ flexShrink: 0 }}
                      onClick={async () => {
                        if (file.storagePath) {
                          const url = await getSignedFileUrl(file.storagePath);
                          window.open(url, "_blank");
                        } else if (file.url) {
                          openPdfDataUrl(file.url);
                        }
                      }}
                    >
                      View
                    </button>
                  )}
                  {isEditing("files") && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ color: "var(--danger)", flexShrink: 0 }}
                      onClick={() => removeFileDraft(file.id)}
                      aria-label="Remove file"
                    >
                      ×
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-col" style={{ padding: "24px 0" }}>No files uploaded</div>
          )}
          <FileUploadButton
            jobId={committed.id}
            disabled={!isEditing("files")}
            onUploaded={(f) => {
              setCommitted((prev) => ({ ...prev, files: [...prev.files, f] }));
              setDraft((prev) => prev ? { ...prev, files: [...prev.files, f] } : prev);
            }}
          />
        </div>

        {/* ─── Calendar Integration (stub) ─── */}
        <SectionHead id="calendar" title="Calendar" hint="GOOGLE CALENDAR · STUB" />
        <div
          className="surface"
          style={{
            marginBottom: 32,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 16,
            flexWrap: "wrap",
          }}
        >
          <div style={{ flex: 1, minWidth: 240 }}>
            <div className="label-caps" style={{ marginBottom: 6 }}>Sync Status</div>
            <div style={{ color: "var(--text-secondary)", fontSize: 13 }}>
              Not connected. Once Google Calendar OAuth is wired up, this card will show the
              event ID, last sync time, and let you push start / end dates straight into
              the partners&rsquo; shared calendar.
            </div>
            {/* TODO[calendar]: When connected, persist `googleCalendarEventId` on the Job
                and replace this block with a live event preview (title, attendees, last sync). */}
          </div>
          <button className="btn btn-ghost" onClick={handleAddCalendarEvent} disabled={!isEditing("calendar")}>
            Push to Calendar
          </button>
        </div>

        {/* ─── Materials ─── */}
        <SectionHead
          id="materials"
          title="Materials Tracking"
          hint={`TOTAL · ${formatCurrency(materialsCost)}`}
        />
        <div className="surface" style={{ marginBottom: 32, padding: job.materials.length > 0 ? 0 : 22 }}>
          {job.materials.length > 0 ? (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Material</th>
                  <th className="num">Qty</th>
                  <th className="num">Unit Cost</th>
                  <th className="num">Total</th>
                  <th>Status</th>
                  {isEditing("materials") && <th />}
                </tr>
              </thead>
              <tbody>
                {job.materials.map((material) => (
                  <tr key={material.id}>
                    <td>
                      <input
                        className="input"
                        type="text"
                        disabled={!isEditing("materials")}
                        value={material.name}
                        onChange={(e) => updateMaterial(material.id, { name: e.target.value })}
                        placeholder="Material name"
                        style={{ width: "100%" }}
                      />
                    </td>
                    <td className="num">
                      <input
                        className="input num"
                        type="number"
                        min={0}
                        disabled={!isEditing("materials")}
                        value={material.quantity}
                        onChange={(e) => updateMaterial(material.id, { quantity: toNum(e.target.value) })}
                        style={{ width: 80, textAlign: "right" }}
                      />
                    </td>
                    <td className="num">
                      <input
                        className="input num"
                        type="number"
                        min={0}
                        step="0.01"
                        disabled={!isEditing("materials")}
                        value={material.unitCost}
                        onChange={(e) => updateMaterial(material.id, { unitCost: toNum(e.target.value) })}
                        style={{ width: 100, textAlign: "right" }}
                      />
                    </td>
                    <td className="num">{formatCurrency(material.quantity * material.unitCost)}</td>
                    <td>
                      <select
                        className="input"
                        disabled={!isEditing("materials")}
                        style={{
                          width: 120,
                          padding: "4px 10px",
                          fontSize: 10,
                          letterSpacing: "0.14em",
                          textTransform: "uppercase",
                          fontFamily: "var(--font-mono)",
                        }}
                        value={material.status}
                        onChange={(e) =>
                          handleMaterialStatusChange(material.id, e.target.value as "Needed" | "Ordered" | "Delivered")
                        }
                      >
                        <option value="Needed">Needed</option>
                        <option value="Ordered">Ordered</option>
                        <option value="Delivered">Delivered</option>
                      </select>
                    </td>
                    {isEditing("materials") && (
                      <td>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => removeMaterial(material.id)}
                          aria-label="Remove material"
                        >
                          ×
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="empty-col" style={{ padding: "24px 0" }}>No materials tracked</div>
          )}
          <div style={{ padding: "16px 22px 4px" }}>
            <button className="btn btn-ghost" onClick={addMaterial} disabled={!isEditing("materials")}>
              + Add Material
            </button>
          </div>
        </div>

        {/* ─── Labor (per-worker hours × rate) ─── */}
        <SectionHead
          id="labor"
          title="Labor"
          hint={<>EST {formatCurrency(estimatedLabor)} · ACT {formatCurrency(actualLabor)}</>}
        />
        <div className="surface" style={{ marginBottom: 32, padding: job.laborLines.length > 0 ? 0 : 22 }}>
          {job.laborLines.length > 0 ? (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Worker</th>
                  <th className="num">Rate</th>
                  <th className="num">Est</th>
                  <th className="num">Act</th>
                  <th className="num">Est Pay</th>
                  <th className="num">Act Pay</th>
                  <th className="num">Δ</th>
                  {isEditing("labor") && <th />}
                </tr>
              </thead>
              <tbody>
                {job.laborLines.map((line) => {
                  const estPay = calcLineEstimatedPay(line);
                  const actPay = calcLineActualPay(line);
                  const delta = actPay - estPay;
                  // List of options: this line's worker plus any not yet on the job
                  const taken = new Set(job.laborLines.map((l) => l.workerId));
                  const options = workers.filter(
                    (w) => w.id === line.workerId || (!taken.has(w.id) && !w.archivedAt),
                  );
                  return (
                    <tr key={line.workerId}>
                      <td>
                        <select
                          className="input"
                          disabled={!isEditing("labor")}
                          style={{ width: "100%", padding: "4px 10px" }}
                          value={line.workerId}
                          onChange={(e) => swapLaborWorker(line.workerId, e.target.value)}
                        >
                          {options.map((w) => (
                            <option key={w.id} value={w.id}>{w.name}</option>
                          ))}
                        </select>
                      </td>
                      {/* Rate — shows /hr or /day; editing mode adds a pay-type selector */}
                      <td className="num">
                        {isEditing("labor") ? (
                          <div style={{ display: "flex", alignItems: "center", gap: 4, justifyContent: "flex-end" }}>
                            <input
                              className="input num"
                              type="number"
                              min={0}
                              step="0.5"
                              value={line.payRate}
                              onChange={(e) => updateLaborLine(line.workerId, { payRate: toNum(e.target.value) })}
                              style={{ width: 80, textAlign: "right" }}
                            />
                            <select
                              className="input"
                              value={line.payType ?? "hourly"}
                              onChange={(e) => updateLaborLine(line.workerId, { payType: e.target.value as PayType })}
                              style={{ width: 60, padding: "4px 6px", fontSize: 11 }}
                            >
                              <option value="hourly">/hr</option>
                              <option value="daily">/day</option>
                            </select>
                          </div>
                        ) : (
                          <>{formatCurrency(line.payRate)}<span style={{ color: "var(--text-dim)", marginLeft: 2 }}>{payTypeLabel(line.payType)}</span></>
                        )}
                      </td>
                      {/* Est */}
                      <td className="num">
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 4 }}>
                          <input
                            className="input num"
                            type="number"
                            min={0}
                            step="0.5"
                            disabled={!isEditing("labor")}
                            value={line.estimatedHours}
                            onChange={(e) => updateLaborLine(line.workerId, { estimatedHours: toNum(e.target.value) })}
                            style={{ width: 70, textAlign: "right" }}
                          />
                          {!isEditing("labor") && <span style={{ color: "var(--text-dim)", fontSize: 10 }}>{payUnitLabel(line.payType)}</span>}
                        </div>
                      </td>
                      {/* Act */}
                      <td className="num">
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 4 }}>
                          <input
                            className="input num"
                            type="number"
                            min={0}
                            step="0.5"
                            disabled={!isEditing("labor")}
                            value={line.actualHours}
                            onChange={(e) => updateLaborLine(line.workerId, { actualHours: toNum(e.target.value) })}
                            style={{ width: 70, textAlign: "right" }}
                          />
                          {!isEditing("labor") && <span style={{ color: "var(--text-dim)", fontSize: 10 }}>{payUnitLabel(line.payType)}</span>}
                        </div>
                      </td>
                      <td className="num" style={{ color: "var(--text-secondary)" }}>{formatCurrency(estPay)}</td>
                      <td className="num" style={{ fontWeight: 600 }}>
                        {line.actualHours > 0 ? formatCurrency(actPay) : <span style={{ color: "var(--text-dim)" }}>—</span>}
                      </td>
                      <td className="num">
                        {line.actualHours > 0 ? (
                          <span className={delta <= 0 ? "val-up" : "val-down"} style={{ fontWeight: 600 }}>
                            {delta >= 0 ? "+" : ""}{formatCurrency(delta)}
                          </span>
                        ) : (
                          <span style={{ color: "var(--text-dim)" }}>—</span>
                        )}
                      </td>
                      {isEditing("labor") && (
                        <td>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => removeLaborLine(line.workerId)}
                            aria-label="Remove worker"
                          >
                            ×
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <div className="empty-col" style={{ padding: "24px 0" }}>No labor lines yet</div>
          )}
          <div style={{ padding: "16px 22px 4px", display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <button
              className="btn btn-ghost"
              onClick={addLaborLine}
              disabled={!isEditing("labor") || job.laborLines.length >= assignableWorkers.length}
            >
              + Add Worker
            </button>
            <span style={{ fontSize: 11, color: "var(--text-dim)" }}>
              Pay = Hours &times; Rate. Rate snapshots from the worker&rsquo;s default but can be overridden per line.
              {/* NOTE: format under review — partner to confirm at next sync whether crew prefers
                  hours-driven entry or lump-sum dollars. Helpers in store.ts decoupled to allow flip. */}
            </span>
          </div>
        </div>

        {/* Worker pulled in to keep TS happy when only the lookup helper is used; */}
        {/* avoids "unused import" once the component grows. */}
        <div style={{ display: "none" }}>{getWorkerById(workers, "")?.name}</div>

        {/* ─── Profitability Summary ─── */}
        <div className="section-head">
          <h2>Profitability Summary</h2>
        </div>
        <div className="profit-summary">
          <div className="profit-row">
            <span className="label-txt">Revenue (Bid Size)</span>
            <span className="val">{formatCurrency(job.bidSize)}</span>
          </div>
          <div className="profit-row cost">
            <span className="label-txt">Materials</span>
            <span className="val">−{formatCurrency(materialsCost)}</span>
          </div>
          <div className="profit-row cost">
            <span className="label-txt">Labor (actual where logged, else estimated)</span>
            <span className="val">−{formatCurrency(blendedLabor)}</span>
          </div>
          <div className="profit-row net">
            <span className="label-txt">Net Profit</span>
            <span className="val" style={{ color: profit >= 0 ? "var(--amber)" : "var(--danger)" }}>
              {formatCurrency(profit)}
            </span>
          </div>
          <div className="profit-row">
            <span className="label-txt" style={{ fontSize: 10 }}>Stated Margin</span>
            <span
              className={`val ${job.marginPercent >= 10 ? "val-up" : job.marginPercent >= 0 ? "val-flat" : "val-down"}`}
              style={{ fontSize: 14 }}
            >
              {formatPercent(job.marginPercent)}
            </span>
          </div>
          <div className="profit-row">
            <span className="label-txt" style={{ fontSize: 10 }}>Live Margin (Bid vs Actual)</span>
            <span
              className={`val ${liveMargin >= 10 ? "val-up" : liveMargin >= 0 ? "val-flat" : "val-down"}`}
              style={{ fontSize: 14 }}
            >
              {formatPercent(liveMargin)}
            </span>
          </div>
        </div>
      </div>

      {toast && <Toast message={toast} onClose={() => setToast(null)} />}
    </>
  );
}

/* ── PDF viewer helper ───────────────────────────────────────────────────── */

// Chrome blocks navigation to data: URLs from anchor href for security reasons.
// Convert to a blob URL at click time so the browser renders it natively.
function openPdfDataUrl(dataUrl: string) {
  const [header, data] = dataUrl.split(",");
  const mime = header.match(/:(.*?);/)![1];
  const binary = atob(data);
  const arr = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) arr[i] = binary.charCodeAt(i);
  const blob = new Blob([arr], { type: mime });
  const blobUrl = URL.createObjectURL(blob);
  window.open(blobUrl, "_blank");
  setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
}

/* ── FileUploadButton ────────────────────────────────────────────────────── */

function FileUploadButton({
  jobId,
  disabled,
  onUploaded,
}: {
  jobId: string;
  disabled?: boolean;
  onUploaded: (file: import("@/data/store").JobFile) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setError(null);
    setUploading(true);
    try {
      for (const file of files) {
        if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
          setError("Only PDF files are accepted");
          continue;
        }
        const formData = new FormData();
        formData.append("file", file);
        const updated = await uploadJobFileAction(jobId, formData);
        const saved = updated.files.find((f) => f.name === file.name);
        if (saved) onUploaded(saved);
      }
    } catch {
      setError("Upload failed");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div style={{ padding: "16px 22px 4px" }}>
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,application/pdf"
        multiple
        style={{ display: "none" }}
        onChange={handleChange}
      />
      <button
        className="btn btn-ghost"
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={disabled || uploading}
      >
        {uploading ? "Uploading…" : "+ Upload PDF"}
      </button>
      {error && (
        <span style={{ marginLeft: 12, fontSize: 11, color: "var(--danger)" }}>{error}</span>
      )}
    </div>
  );
}
