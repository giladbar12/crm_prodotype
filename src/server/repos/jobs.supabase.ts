import type { Job, Contact, Material, LaborLine, JobFile } from "@/data/store";
import type { JobRepo } from "./types";
import { createServiceClient } from "@/server/supabase";

const supabase = createServiceClient();

const FULL_SELECT = `*, job_contacts(*), job_materials(*), job_labor_lines(*), job_files(*)`;

const today = (): string => new Date().toISOString().split("T")[0];

// ── Row → TypeScript mappers ─────────────────────────────────────────────────

function rowToJob(row: Record<string, unknown>): Job {
  const contacts: Contact[] = ((row.job_contacts as Record<string, unknown>[]) ?? [])
    .sort((a, b) => (a.position as number) - (b.position as number))
    .map((c) => ({
      name:    (c.name    as string) ?? undefined,
      role:    (c.role    as string) ?? undefined,
      phone:   (c.phone   as string) ?? undefined,
      email:   (c.email   as string) ?? undefined,
      company: (c.company as string) ?? undefined,
      address: (c.address as string) ?? undefined,
      notes:   (c.notes   as string) ?? undefined,
    }));

  const materials: Material[] = ((row.job_materials as Record<string, unknown>[]) ?? [])
    .map((m) => ({
      id:          m.id as string,
      name:        m.name as string,
      quantity:    Number(m.quantity),
      unitCost:    Number(m.unit_cost),
      status:      m.status as Material["status"],
      orderedAt:   (m.ordered_at   as string) ?? undefined,
      deliveredAt: (m.delivered_at as string) ?? undefined,
    }));

  const laborLines: LaborLine[] = ((row.job_labor_lines as Record<string, unknown>[]) ?? [])
    .map((l) => ({
      workerId:       l.worker_id as string,
      payRate:        Number(l.pay_rate),
      payType:        (l.pay_type as LaborLine["payType"]) ?? "hourly",
      estimatedHours: Number(l.estimated_hours),
      actualHours:    Number(l.actual_hours),
    }));

  const files: JobFile[] = ((row.job_files as Record<string, unknown>[]) ?? [])
    .map((f) => ({
      id:          f.id as string,
      name:        f.name as string,
      uploadedAt:  f.uploaded_at as string,
      storagePath: (f.storage_path as string) ?? undefined,
    }));

  return {
    id:                  row.id as string,
    name:                row.name as string,
    type:                row.type as Job["type"],
    stage:               row.stage as Job["stage"],
    constructionCompany: row.construction_company as string,
    location:            row.location as string,
    bidSize:             Number(row.bid_size),
    estimatedTotalCost:  Number(row.estimated_total_cost),
    marginPercent:       Number(row.margin_percent),
    actualCost:          Number(row.actual_cost),
    estimatedWeeks:      row.estimated_weeks as number,
    startDate:           (row.start_date   as string) ?? "",
    endDate:             (row.end_date     as string) ?? undefined,
    completedAt:         (row.completed_at as string) ?? undefined,
    archivedAt:          (row.archived_at  as string) ?? undefined,
    archiveReason:       (row.archive_reason as string) ?? undefined,
    archiveLabel:        (row.archive_label  as "trash") ?? undefined,
    notes:               row.notes as string,
    createdAt:           row.created_at as string,
    contacts,
    materials,
    laborLines,
    files,
  };
}

// ── Repo implementation ──────────────────────────────────────────────────────

export const supabaseJobRepo: JobRepo = {
  async list() {
    const { data, error } = await supabase
      .from("jobs")
      .select(FULL_SELECT)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []).map((r) => rowToJob(r as Record<string, unknown>));
  },

  async get(id) {
    const { data, error } = await supabase
      .from("jobs")
      .select(FULL_SELECT)
      .eq("id", id)
      .single();
    if (error) {
      if (error.code === "PGRST116") return null;
      throw error;
    }
    return rowToJob(data as Record<string, unknown>);
  },

  async create(input) {
    const { contacts = [], ...fields } = input;

    const { data: row, error } = await supabase
      .from("jobs")
      .insert({
        name:                 fields.name,
        type:                 fields.type,
        stage:                fields.stage,
        construction_company: fields.constructionCompany,
        location:             fields.location,
        bid_size:             fields.bidSize,
        estimated_total_cost: fields.estimatedTotalCost,
        margin_percent:       fields.marginPercent,
        actual_cost:          fields.actualCost,
        estimated_weeks:      fields.estimatedWeeks,
        start_date:           fields.startDate || null,
        end_date:             fields.endDate   || null,
        notes:                fields.notes,
      })
      .select()
      .single();
    if (error) throw error;

    const jobId = (row as Record<string, unknown>).id as string;

    if (contacts.length > 0) {
      const { error: cErr } = await supabase.from("job_contacts").insert(
        contacts.map((c, i) => ({
          job_id: jobId, position: i,
          name: c.name ?? null, role: c.role ?? null, phone: c.phone ?? null,
          email: c.email ?? null, company: c.company ?? null,
          address: c.address ?? null, notes: c.notes ?? null,
        }))
      );
      if (cErr) throw cErr;
    }

    return this.get(jobId) as Promise<Job>;
  },

  async update(id, patch) {
    // Only map scalar columns — nested arrays go through their own set* methods.
    const sql: Record<string, unknown> = {};
    if (patch.name                !== undefined) sql.name                 = patch.name;
    if (patch.type                !== undefined) sql.type                 = patch.type;
    if (patch.stage               !== undefined) sql.stage                = patch.stage;
    if (patch.constructionCompany !== undefined) sql.construction_company = patch.constructionCompany;
    if (patch.location            !== undefined) sql.location             = patch.location;
    if (patch.bidSize             !== undefined) sql.bid_size             = patch.bidSize;
    if (patch.estimatedTotalCost  !== undefined) sql.estimated_total_cost = patch.estimatedTotalCost;
    if (patch.marginPercent       !== undefined) sql.margin_percent       = patch.marginPercent;
    if (patch.actualCost          !== undefined) sql.actual_cost          = patch.actualCost;
    if (patch.estimatedWeeks      !== undefined) sql.estimated_weeks      = patch.estimatedWeeks;
    if (patch.startDate           !== undefined) sql.start_date           = patch.startDate  || null;
    if (patch.endDate             !== undefined) sql.end_date             = patch.endDate    || null;
    if (patch.completedAt         !== undefined) sql.completed_at         = patch.completedAt || null;
    if (patch.archivedAt          !== undefined) sql.archived_at          = patch.archivedAt  || null;
    if (patch.archiveReason       !== undefined) sql.archive_reason       = patch.archiveReason ?? null;
    if (patch.archiveLabel        !== undefined) sql.archive_label        = patch.archiveLabel  ?? null;
    if (patch.notes               !== undefined) sql.notes                = patch.notes;

    if (Object.keys(sql).length > 0) {
      const { error } = await supabase.from("jobs").update(sql).eq("id", id);
      if (error) throw error;
    }

    return this.get(id) as Promise<Job>;
  },

  async archive(id, reason, label?) {
    const job = await this.get(id);
    if (!job) throw new Error(`Job ${id} not found`);
    if (job.stage !== "Bid") throw new Error("Only Bid-stage jobs can be archived");
    return this.update(id, { archivedAt: today(), archiveReason: reason, archiveLabel: label });
  },

  async unarchive(id) {
    const { error } = await supabase
      .from("jobs")
      .update({ archived_at: null, archive_reason: null, archive_label: null })
      .eq("id", id);
    if (error) throw error;
    return this.get(id) as Promise<Job>;
  },

  async setContacts(id, contacts) {
    const { error: delErr } = await supabase.from("job_contacts").delete().eq("job_id", id);
    if (delErr) throw delErr;

    if (contacts.length > 0) {
      const { error: insErr } = await supabase.from("job_contacts").insert(
        contacts.map((c, i) => ({
          job_id: id, position: i,
          name: c.name ?? null, role: c.role ?? null, phone: c.phone ?? null,
          email: c.email ?? null, company: c.company ?? null,
          address: c.address ?? null, notes: c.notes ?? null,
        }))
      );
      if (insErr) throw insErr;
    }

    return this.get(id) as Promise<Job>;
  },

  async setMaterials(id, materials) {
    const { error: delErr } = await supabase.from("job_materials").delete().eq("job_id", id);
    if (delErr) throw delErr;

    if (materials.length > 0) {
      const { error: insErr } = await supabase.from("job_materials").insert(
        materials.map((m) => ({
          // No explicit id — DB generates a UUID. get() below returns the assigned IDs.
          job_id: id, name: m.name, quantity: m.quantity,
          unit_cost: m.unitCost, status: m.status,
          ordered_at: m.orderedAt ?? null, delivered_at: m.deliveredAt ?? null,
        }))
      );
      if (insErr) throw insErr;
    }

    return this.get(id) as Promise<Job>;
  },

  async setLaborLines(id, lines) {
    const { error: delErr } = await supabase.from("job_labor_lines").delete().eq("job_id", id);
    if (delErr) throw delErr;

    if (lines.length > 0) {
      const { error: insErr } = await supabase.from("job_labor_lines").insert(
        lines.map((l) => ({
          job_id: id, worker_id: l.workerId,
          pay_rate: l.payRate, pay_type: l.payType ?? "hourly",
          estimated_hours: l.estimatedHours, actual_hours: l.actualHours,
        }))
      );
      if (insErr) throw insErr;
    }

    return this.get(id) as Promise<Job>;
  },

  async addFile(id, file) {
    const { error } = await supabase.from("job_files").insert({
      job_id:       id,
      name:         file.name,
      storage_path: file.storagePath ?? null,
      uploaded_at:  file.uploadedAt,
    });
    if (error) throw error;
    return this.get(id) as Promise<Job>;
  },

  async removeFile(id, fileId) {
    // Fetch the storage path before deleting the row so we can remove the bytes too.
    const { data: row } = await supabase
      .from("job_files")
      .select("storage_path")
      .eq("id", fileId)
      .single();

    const { error } = await supabase.from("job_files").delete().eq("id", fileId);
    if (error) throw error;

    const storagePath = (row as Record<string, unknown> | null)?.storage_path as string | undefined;
    if (storagePath) {
      // Best-effort — don't fail the whole operation if Storage removal errors.
      await supabase.storage.from("job-files").remove([storagePath]);
    }

    return this.get(id) as Promise<Job>;
  },
};
