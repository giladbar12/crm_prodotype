"use client";

import { useState, useRef } from "react";
import {
  calcMargin,
  generateId,
  type Job,
  type JobType,
  type JobStage,
  type JobFile,
  type Contact,
} from "@/data/store";

/**
 * Form shape for the New Job modal.
 * Inputs are kept as strings while the user types and parsed on submit.
 */
type FormState = {
  name: string;
  type: JobType;
  stage: JobStage;
  constructionCompany: string;
  location: string;
  bidSize: string;
  estimatedTotalCost: string;
  marginPercent: string;
  marginEdited: boolean;
  actualCost: string;             // only relevant for Active / Completed
  estimatedWeeks: string;
  startDate: string;
  endDate: string;                 // only relevant for Active / Completed
  notes: string;
  contactName: string;
  contactRole: string;
  contactPhone: string;
  contactEmail: string;
  contactCompany: string;
};

const empty: FormState = {
  name: "",
  type: "Commercial",
  stage: "Bid",
  constructionCompany: "",
  location: "",
  bidSize: "",
  estimatedTotalCost: "",
  marginPercent: "",
  marginEdited: false,
  actualCost: "",
  estimatedWeeks: "",
  startDate: "",
  endDate: "",
  notes: "",
  contactName: "",
  contactRole: "",
  contactPhone: "",
  contactEmail: "",
  contactCompany: "",
};

interface Props {
  /** Optional override for the default stage when the form opens. */
  defaultStage?: JobStage;
  /** Called with the freshly-built Job once the user submits. */
  onCreate: (job: Job) => void;
  /** Called when the user clicks Cancel. */
  onCancel: () => void;
  /** Submit-button label. Defaults to "Create Job". */
  submitLabel?: string;
}

export default function NewJobForm({
  defaultStage = "Bid",
  onCreate,
  onCancel,
  submitLabel = "Create Job",
}: Props) {
  const [formData, setFormData] = useState<FormState>({ ...empty, stage: defaultStage });
  const [pendingFiles, setPendingFiles] = useState<JobFile[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    if (selected.length === 0) return;
    setFileError(null);
    const today = new Date().toISOString().split("T")[0];
    selected.forEach((file) => {
      if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
        setFileError("Only PDF files are accepted");
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        setPendingFiles((prev) => [
          ...prev,
          { id: generateId(), name: file.name, uploadedAt: today, url: reader.result as string },
        ]);
      };
      reader.readAsDataURL(file);
    });
    // Reset input so the same file can be re-added if removed
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removeFile = (id: string) => setPendingFiles((prev) => prev.filter((f) => f.id !== id));

  const isActiveOrCompleted = formData.stage === "Active" || formData.stage === "Completed";
  const isCompleted = formData.stage === "Completed";

  /** When bid size or estimated cost changes, auto-suggest the implied margin
   *  (revenue − cost) / revenue. Only fills the field if the user hasn't manually
   *  edited margin yet — preserves their override. */
  const updateBidNumbers = (
    patch: Partial<Pick<FormState, "bidSize" | "estimatedTotalCost">>,
  ) => {
    setFormData((prev) => {
      const next = { ...prev, ...patch };
      if (!next.marginEdited) {
        const bid = parseFloat(next.bidSize);
        const cost = parseFloat(next.estimatedTotalCost);
        if (Number.isFinite(bid) && bid > 0 && Number.isFinite(cost)) {
          next.marginPercent = (((bid - cost) / bid) * 100).toFixed(1);
        } else {
          next.marginPercent = "";
        }
      }
      return next;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const bidSize = parseFloat(formData.bidSize) || 0;
    const estimatedTotalCost = parseFloat(formData.estimatedTotalCost) || 0;
    const marginPercent = parseFloat(formData.marginPercent);
    const actualCost = parseFloat(formData.actualCost) || 0;
    const today = new Date().toISOString().split("T")[0];

    // Build the contact only if at least one identifying field was entered.
    const contacts: Contact[] = [];
    const c = {
      name: formData.contactName.trim(),
      role: formData.contactRole.trim(),
      phone: formData.contactPhone.trim(),
      email: formData.contactEmail.trim(),
      company: formData.contactCompany.trim(),
    };
    if (c.name || c.phone || c.email || c.company) {
      contacts.push({
        ...(c.name ? { name: c.name } : {}),
        ...(c.role ? { role: c.role } : {}),
        ...(c.phone ? { phone: c.phone } : {}),
        ...(c.email ? { email: c.email } : {}),
        ...(c.company ? { company: c.company } : {}),
      });
    }

    // For Active / Completed, default startDate to today if the user didn't set one.
    const resolvedStart =
      formData.startDate || (isActiveOrCompleted ? today : "");
    const resolvedEnd = formData.endDate || undefined;

    const newJob: Job = {
      id: generateId(),
      name: formData.name.trim(),
      type: formData.type,
      stage: formData.stage,
      constructionCompany: formData.constructionCompany.trim(),
      location: formData.location.trim(),
      contacts,
      bidSize,
      estimatedTotalCost,
      marginPercent: Number.isFinite(marginPercent)
        ? marginPercent
        : calcMargin(bidSize, estimatedTotalCost),
      actualCost: isActiveOrCompleted ? actualCost : 0,
      estimatedWeeks: parseInt(formData.estimatedWeeks) || 0,
      startDate: resolvedStart,
      endDate: resolvedEnd,
      completedAt: isCompleted ? (resolvedEnd ?? today) : undefined,
      laborLines: [],
      materials: [],
      files: pendingFiles,
      notes: formData.notes,
      createdAt: today,
    };

    onCreate(newJob);
  };

  return (
    <form onSubmit={handleSubmit}>
      {/* ── Status / Stage ── */}
      <div className="label-caps" style={{ color: "var(--text-muted)", marginBottom: 10 }}>
        Status
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, marginBottom: 18 }}>
        {(["Bid", "Active", "Completed"] as JobStage[]).map((s) => {
          const selected = formData.stage === s;
          return (
            <button
              key={s}
              type="button"
              className={`btn ${selected ? "btn-primary" : "btn-ghost"}`}
              onClick={() => setFormData((p) => ({ ...p, stage: s }))}
            >
              {s === "Bid" ? "Bid" : s === "Active" ? "Active Job" : "Completed"}
            </button>
          );
        })}
      </div>

      {/* ── Project basics ── */}
      <div className="label-caps" style={{ color: "var(--text-muted)", marginBottom: 10 }}>
        Project
      </div>
      <div style={{ marginBottom: 14 }}>
        <label className="label">Job Name</label>
        <input
          className="input"
          type="text"
          value={formData.name}
          onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
          required
          placeholder="e.g., Smith Residence Renovation"
        />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 14 }}>
        <div>
          <label className="label">Job Type</label>
          <select
            className="input"
            value={formData.type}
            onChange={(e) => setFormData((p) => ({ ...p, type: e.target.value as JobType }))}
          >
            <option value="Commercial">Commercial</option>
            <option value="Insurance">Insurance</option>
            <option value="Residential">Residential</option>
          </select>
        </div>
        <div>
          <label className="label">Construction Company / Client</label>
          <input
            className="input"
            type="text"
            value={formData.constructionCompany}
            onChange={(e) => setFormData((p) => ({ ...p, constructionCompany: e.target.value }))}
            required
            placeholder="e.g., Acme GC, Inc."
          />
        </div>
      </div>
      <div style={{ marginBottom: 18 }}>
        <label className="label">Job-Site Location</label>
        <input
          className="input"
          type="text"
          value={formData.location}
          onChange={(e) => setFormData((p) => ({ ...p, location: e.target.value }))}
          placeholder="e.g., 1240 Commerce Blvd, Suite 100"
        />
      </div>

      {/* ── Money ── */}
      <div className="label-caps" style={{ color: "var(--text-muted)", marginBottom: 10 }}>
        Bid &amp; Cost
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginBottom: 14 }}>
        <div>
          <label className="label">Bid Size ($)</label>
          <input
            className="input"
            type="number"
            min={0}
            value={formData.bidSize}
            onChange={(e) => updateBidNumbers({ bidSize: e.target.value })}
            required
            placeholder="0"
          />
        </div>
        <div>
          <label className="label">Estimated Cost ($)</label>
          <input
            className="input"
            type="number"
            min={0}
            value={formData.estimatedTotalCost}
            onChange={(e) => updateBidNumbers({ estimatedTotalCost: e.target.value })}
            required
            placeholder="0"
          />
        </div>
        <div>
          <label className="label">Margin (%)</label>
          <input
            className="input"
            type="number"
            step="0.1"
            value={formData.marginPercent}
            onChange={(e) =>
              setFormData((p) => ({ ...p, marginPercent: e.target.value, marginEdited: true }))
            }
            placeholder="auto"
          />
        </div>
      </div>

      {/* Actual cost shows only when the job is already booking real costs */}
      {isActiveOrCompleted && (
        <div style={{ marginBottom: 14 }}>
          <label className="label">
            Actual Cost ($)
            <span style={{ marginLeft: 6, color: "var(--text-dim)", textTransform: "none", letterSpacing: 0, fontSize: 10 }}>
              · costs booked so far
            </span>
          </label>
          <input
            className="input"
            type="number"
            min={0}
            value={formData.actualCost}
            onChange={(e) => setFormData((p) => ({ ...p, actualCost: e.target.value }))}
            placeholder="0"
          />
        </div>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: isActiveOrCompleted ? "1fr 1fr 1fr" : "1fr 1fr",
          gap: 12,
          marginBottom: 18,
        }}
      >
        <div>
          <label className="label">Estimated Weeks</label>
          <input
            className="input"
            type="number"
            min={0}
            value={formData.estimatedWeeks}
            onChange={(e) => setFormData((p) => ({ ...p, estimatedWeeks: e.target.value }))}
            placeholder="0"
          />
        </div>
        <div>
          <label className="label">
            {formData.stage === "Bid" ? "Tentative Start Date" : "Start Date"}
          </label>
          <input
            className="input"
            type="date"
            value={formData.startDate}
            onChange={(e) => setFormData((p) => ({ ...p, startDate: e.target.value }))}
          />
        </div>
        {isActiveOrCompleted && (
          <div>
            <label className="label">
              {isCompleted ? "Completion Date" : "Target End Date"}
            </label>
            <input
              className="input"
              type="date"
              value={formData.endDate}
              onChange={(e) => setFormData((p) => ({ ...p, endDate: e.target.value }))}
            />
          </div>
        )}
      </div>

      {/* ── Primary contact ── */}
      <div className="label-caps" style={{ color: "var(--text-muted)", marginBottom: 10 }}>
        Primary Contact{" "}
        <span style={{ textTransform: "none", letterSpacing: 0, color: "var(--text-dim)", fontSize: 11 }}>
          · optional, add more on the job page
        </span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
        <div>
          <label className="label">Name</label>
          <input
            className="input"
            type="text"
            value={formData.contactName}
            onChange={(e) => setFormData((p) => ({ ...p, contactName: e.target.value }))}
            placeholder="e.g., Dave Rivera"
          />
        </div>
        <div>
          <label className="label">Role</label>
          <input
            className="input"
            type="text"
            value={formData.contactRole}
            onChange={(e) => setFormData((p) => ({ ...p, contactRole: e.target.value }))}
            placeholder="e.g., Owner, PM, Adjuster"
          />
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
        <div>
          <label className="label">Phone</label>
          <input
            className="input"
            type="tel"
            value={formData.contactPhone}
            onChange={(e) => setFormData((p) => ({ ...p, contactPhone: e.target.value }))}
            placeholder="(555) 123-4567"
          />
        </div>
        <div>
          <label className="label">Email</label>
          <input
            className="input"
            type="email"
            value={formData.contactEmail}
            onChange={(e) => setFormData((p) => ({ ...p, contactEmail: e.target.value }))}
            placeholder="name@example.com"
          />
        </div>
      </div>
      <div style={{ marginBottom: 18 }}>
        <label className="label">
          Contact&apos;s Company{" "}
          <span style={{ color: "var(--text-dim)" }}>· if different from client</span>
        </label>
        <input
          className="input"
          type="text"
          value={formData.contactCompany}
          onChange={(e) => setFormData((p) => ({ ...p, contactCompany: e.target.value }))}
        />
      </div>

      {/* ── Notes ── */}
      <div style={{ marginBottom: 18 }}>
        <label className="label">Notes</label>
        <textarea
          className="input"
          value={formData.notes}
          onChange={(e) => setFormData((p) => ({ ...p, notes: e.target.value }))}
          placeholder="Scope, deadlines, special requirements…"
          rows={3}
        />
      </div>

      {/* ── Documents ── */}
      <div className="label-caps" style={{ color: "var(--text-muted)", marginBottom: 10 }}>
        Documents{" "}
        <span style={{ textTransform: "none", letterSpacing: 0, color: "var(--text-dim)", fontSize: 11 }}>
          · PDF only
        </span>
      </div>

      {/* File list */}
      {pendingFiles.length > 0 && (
        <div style={{ marginBottom: 10 }}>
          {pendingFiles.map((f) => (
            <div
              key={f.id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "8px 12px",
                border: "1px solid var(--border-hairline)",
                marginBottom: 6,
              }}
            >
              <span style={{
                fontFamily: "var(--font-mono)",
                fontSize: 10,
                color: "var(--amber)",
                letterSpacing: "0.15em",
                flexShrink: 0,
              }}>
                [PDF]
              </span>
              <span style={{ flex: 1, fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {f.name}
              </span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => removeFile(f.id)}
                style={{ flexShrink: 0 }}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      {fileError && (
        <div style={{ color: "var(--danger)", fontSize: 12, marginBottom: 8 }}>{fileError}</div>
      )}

      <div style={{ marginBottom: 18 }}>
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,application/pdf"
          multiple
          style={{ display: "none" }}
          onChange={handleFileChange}
        />
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => fileInputRef.current?.click()}
          style={{ width: "100%", justifyContent: "center", borderStyle: "dashed" }}
        >
          + Attach PDF{pendingFiles.length > 0 ? " (add more)" : ""}
        </button>
      </div>

      {/* The CSS rule `.modal-body > form > :last-child` makes this row stick to the
          bottom of the scroll viewport, so it's always reachable even on short screens. */}
      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary">
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
