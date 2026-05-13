// ── Types ──
export type JobType = "Commercial" | "Insurance" | "Residential";
export type JobStage = "Bid" | "Active" | "Completed";
export type MaterialStatus = "Needed" | "Ordered" | "Delivered";

export type PayType = "hourly" | "daily";

export interface Worker {
  id: string;
  name: string;
  payRate: number; // reference rate, used on the Crew roster — not for cost calc
  payType?: PayType;  // defaults to "hourly" when absent (backwards-compat with seed data)
  /**
   * ISO date (YYYY-MM-DD) when the worker was archived. Undefined means active.
   *
   * Archive is a soft delete: the row stays in storage so labor lines on past
   * jobs continue to render the worker's name, and pay history (which is real
   * money paid out) is preserved. The flag is used at the call site to filter
   * who's offered in "+ Add Worker" dropdowns on new / active jobs.
   */
  archivedAt?: string;
}

/**
 * Per-worker labor cost on a specific job.
 * Cost is derived from hours × rate — the partner enters hours and a rate per line,
 * and the UI shows the resulting pay. The payRate is snapshotted onto the line so
 * a later change to Worker.payRate doesn't retroactively shift historical jobs,
 * and so partners can override the rate per job (overtime, specialty, prevailing wage).
 *
 * Note: The display format is still under review — partner asked to verify with the
 * crew lead whether they prefer hours-driven entry or lump-sum dollars. Keep the
 * helper functions decoupled enough that we can flip back if needed.
 */
export interface LaborLine {
  workerId: string;
  payRate: number;        // snapshot of rate on this line; editable ($/hr or $/day depending on payType)
  payType?: PayType;         // snapshotted from the worker at assignment; "hourly" when absent
  estimatedHours: number;    // units: hours when payType=hourly, days when payType=daily
  actualHours: number;       // 0 until logged; same unit as estimatedHours
}

export interface Material {
  id: string;
  name: string;
  quantity: number;
  unitCost: number;
  status: MaterialStatus;
  orderedAt?: string;
  deliveredAt?: string;
}

export interface JobFile {
  id: string;
  name: string;
  uploadedAt: string;
  /** Base64 data URL — memory backend only. Undefined once Supabase Storage is active. */
  url?: string;
  /** Supabase Storage path, e.g. "job-abc/xyz-floor-plan.pdf". Used to generate signed URLs. */
  storagePath?: string;
}

export interface Contact {
  name?: string;
  role?: string;     // e.g. "Owner", "Project Manager", "GC", "Insurance Adjuster"
  phone?: string;
  email?: string;
  company?: string;  // contact's affiliation (may differ from the job's constructionCompany)
  address?: string;
  notes?: string;
}

export interface Job {
  id: string;
  name: string;                  // The project / job name — e.g. "Dave's Hot Chicken — New Location"
  type: JobType;
  stage: JobStage;

  // ─── Manual-input fields (per partner spec) ───
  constructionCompany: string;   // Primary GC / client company on this job
  location: string;              // Job-site address
  contacts: Contact[];           // List of important contacts on the job
  bidSize: number;               // Revenue side — what the customer pays if we win
  estimatedTotalCost: number;    // Internal cost projection (was: projectedCost)
  marginPercent: number;         // Manual margin %, partner enters their own number

  // ─── Tracking fields ───
  actualCost: number;
  estimatedWeeks: number;
  startDate: string;
  endDate?: string;
  completedAt?: string;
  laborLines: LaborLine[];       // Per-worker estimated + actual pay (was: workers / hoursWorked)
  materials: Material[];
  files: JobFile[];              // Includes blueprint PDFs (TODO: wire real storage)
  notes: string;
  createdAt: string;
  /**
   * ISO date (YYYY-MM-DD) when the job was archived. Undefined means active.
   * Mirrors Worker.archivedAt — soft delete so historical data is preserved.
   * Only Bid-stage jobs can be archived; Active and Completed jobs persist permanently.
   */
  archivedAt?: string;
  /** Required note recorded when a bid is archived — explains why it was not accepted. */
  archiveReason?: string;
  /** "trash" = low-quality lead, deliberately dismissed. Undefined = a real lost bid worth auditing. */
  archiveLabel?: "trash";

  // TODO[calendar]: add `googleCalendarEventId?: string` once Google Calendar
  // OAuth + sync is implemented. Will let us push job start/end into the partners'
  // shared calendar and link back from the event to the job record.
}

export interface Notification {
  id: string;
  jobId: string;
  message: string;
  type: "info" | "success" | "warning";
  read: boolean;
  createdAt: string;
}

// ── Initial Workers ──
export const initialWorkers: Worker[] = [
  { id: "w1", name: "Mike Torres",   payRate: 45 },
  { id: "w2", name: "Sarah Chen",    payRate: 52 },
  { id: "w3", name: "JD Ramirez",    payRate: 38 },
  { id: "w4", name: "Lisa Park",     payRate: 48 },
  { id: "w5", name: "Carlos Mendez", payRate: 42 },
  { id: "w6", name: "Amy Johnson",   payRate: 55 },
];

// ── Initial Jobs ──
// Note: the labor numbers below were converted from the old hours × rate model.
// Going forward, partners enter dollar amounts directly per the new spec.
export const initialJobs: Job[] = [
  {
    id: "j1",
    name: "Dave's Hot Chicken — New Location",
    type: "Commercial",
    stage: "Active",
    constructionCompany: "Dave's Hot Chicken",
    location: "1240 Commerce Blvd, Suite 100",
    contacts: [
      { name: "Dave Rivera", role: "Owner", phone: "(555) 234-8901", email: "dave@daveshotchicken.com", company: "Dave's Hot Chicken", address: "1240 Commerce Blvd, Suite 100", notes: "Prefers text messages. Confirm changes > $5k with Dave directly." },
    ],
    bidSize: 168000,
    estimatedTotalCost: 145000,
    marginPercent: 13.7,
    actualCost: 128500,
    estimatedWeeks: 12,
    startDate: "2026-01-15",
    endDate: "2026-04-10",
    laborLines: [
      { workerId: "w1", payRate: 45, estimatedHours: 320, actualHours: 293 },
      { workerId: "w2", payRate: 52, estimatedHours: 280, actualHours: 265 },
      { workerId: "w3", payRate: 38, estimatedHours: 200, actualHours: 187 },
    ],
    materials: [
      { id: "m1", name: "Lumber (2x4)",            quantity: 240,  unitCost: 3.50,  status: "Delivered", orderedAt: "2026-01-20", deliveredAt: "2026-01-28" },
      { id: "m2", name: "Drywall Sheets",          quantity: 180,  unitCost: 12.00, status: "Delivered", orderedAt: "2026-01-22", deliveredAt: "2026-02-01" },
      { id: "m3", name: "Electrical Wire (500ft)", quantity: 8,    unitCost: 85.00, status: "Ordered",   orderedAt: "2026-03-15" },
      { id: "m4", name: "HVAC Unit",               quantity: 2,    unitCost: 4200,  status: "Needed" },
      { id: "m5", name: "Commercial Flooring",     quantity: 2400, unitCost: 4.25,  status: "Delivered", orderedAt: "2026-02-01", deliveredAt: "2026-02-14" },
    ],
    files: [
      { id: "f1", name: "floor-plan-v3.pdf",     uploadedAt: "2026-01-10" },
      { id: "f2", name: "electrical-layout.pdf", uploadedAt: "2026-01-12" },
      { id: "f3", name: "hvac-specs.dwg",        uploadedAt: "2026-02-05" },
    ],
    notes: "Client wants opening by April 15. Expedite HVAC delivery.",
    createdAt: "2026-01-05",
  },
  {
    id: "j2",
    name: "Martinez Residence — Kitchen Remodel",
    type: "Residential",
    stage: "Active",
    constructionCompany: "Martinez Family",
    location: "742 Elm Street",
    contacts: [
      { name: "Maria Martinez", role: "Homeowner", phone: "(555) 876-4321", email: "m.martinez@gmail.com", address: "742 Elm Street", notes: "Available after 3 PM on weekdays." },
    ],
    bidSize: 49000,
    estimatedTotalCost: 42000,
    marginPercent: 14.3,
    actualCost: 31200,
    estimatedWeeks: 6,
    startDate: "2026-02-20",
    endDate: "2026-04-03",
    laborLines: [
      { workerId: "w3", payRate: 38, estimatedHours: 120, actualHours: 111 },
      { workerId: "w5", payRate: 42, estimatedHours: 95,  actualHours: 90  },
    ],
    materials: [
      { id: "m6", name: "Granite Countertops",   quantity: 1,  unitCost: 4800, status: "Delivered", orderedAt: "2026-02-10", deliveredAt: "2026-03-01" },
      { id: "m7", name: "Cabinet Set (Custom)",  quantity: 1,  unitCost: 6200, status: "Ordered",   orderedAt: "2026-02-25" },
      { id: "m8", name: "Backsplash Tile",       quantity: 45, unitCost: 18,   status: "Needed" },
    ],
    files: [{ id: "f4", name: "kitchen-blueprint.pdf", uploadedAt: "2026-02-15" }],
    notes: "Homeowner prefers matte finishes. Budget is flexible if we stay under $45k.",
    createdAt: "2026-02-01",
  },
  {
    id: "j3",
    name: "Oakwood Office Park — Water Damage",
    type: "Insurance",
    stage: "Active",
    constructionCompany: "Oakwood Property Management",
    location: "300 Oakwood Drive, Building C",
    contacts: [
      { name: "Tom Henderson", role: "Property Manager", phone: "(555) 555-0199", email: "thenderson@oakwoodmgmt.com", company: "Oakwood Property Management", address: "300 Oakwood Drive, Building C" },
      { name: "Allstate Adjuster", role: "Insurance Adjuster", phone: "(555) 600-7050", email: "claims@allstate-regional.com", company: "Allstate Insurance" },
    ],
    bidSize: 92000,
    estimatedTotalCost: 78000,
    marginPercent: 15.2,
    actualCost: 52000,
    estimatedWeeks: 8,
    startDate: "2026-03-01",
    endDate: "2026-04-26",
    laborLines: [
      { workerId: "w1", payRate: 45, estimatedHours: 160, actualHours: 151 },
      { workerId: "w4", payRate: 48, estimatedHours: 140, actualHours: 131 },
      { workerId: "w6", payRate: 55, estimatedHours: 100, actualHours: 93  },
    ],
    materials: [
      { id: "m9",  name: "Industrial Dehumidifiers (rental)", quantity: 4,    unitCost: 850,  status: "Delivered", orderedAt: "2026-03-02", deliveredAt: "2026-03-03" },
      { id: "m10", name: "Replacement Drywall",               quantity: 300,  unitCost: 12,   status: "Delivered", orderedAt: "2026-03-05", deliveredAt: "2026-03-12" },
      { id: "m11", name: "Commercial Carpet Tiles",           quantity: 1200, unitCost: 6.50, status: "Ordered",   orderedAt: "2026-03-20" },
    ],
    files: [
      { id: "f5", name: "damage-assessment.pdf",   uploadedAt: "2026-02-28" },
      { id: "f6", name: "insurance-claim-docs.pdf", uploadedAt: "2026-03-01" },
    ],
    notes: "Insurance adjuster approved $78k. Document everything for claims.",
    createdAt: "2026-02-25",
  },
  {
    id: "j4",
    name: "Sunrise Strip Mall — Roof Replacement",
    type: "Commercial",
    stage: "Bid",
    constructionCompany: "Sunrise Plaza LLC",
    location: "5600 Sunrise Ave",
    contacts: [
      { name: "Karen Liu", role: "Operations Director", phone: "(555) 333-7788", email: "karen@sunriseplaza.com", company: "Sunrise Plaza LLC", address: "5600 Sunrise Ave" },
    ],
    bidSize: 225000,
    estimatedTotalCost: 195000,
    marginPercent: 13.3,
    actualCost: 0,
    estimatedWeeks: 10,
    startDate: "",
    laborLines: [],
    materials: [],
    files: [{ id: "f7", name: "roof-survey-report.pdf", uploadedAt: "2026-03-28" }],
    notes: "Large project. Need to bring in subcontractors for specialized work.",
    createdAt: "2026-03-25",
  },
  {
    id: "j5",
    name: "Thompson Home — Storm Damage Repair",
    type: "Insurance",
    stage: "Bid",
    constructionCompany: "Thompson Family",
    location: "189 Maple Lane",
    contacts: [
      { name: "Bill Thompson", role: "Homeowner", phone: "(555) 444-2211", email: "bthompson@outlook.com", address: "189 Maple Lane" },
    ],
    bidSize: 39000,
    estimatedTotalCost: 34000,
    marginPercent: 12.8,
    actualCost: 0,
    estimatedWeeks: 4,
    startDate: "",
    laborLines: [],
    materials: [],
    files: [],
    notes: "Waiting on insurance approval. Tree fell on garage.",
    createdAt: "2026-04-01",
  },
  {
    id: "j6",
    name: "Greenfield Community Center — Renovation",
    type: "Commercial",
    stage: "Bid",
    constructionCompany: "City of Greenfield",
    location: "1 City Hall Plaza",
    contacts: [
      { name: "City of Greenfield - Procurement", role: "Procurement Office", phone: "(555) 100-2000", email: "procurement@greenfield.gov", company: "City of Greenfield", address: "1 City Hall Plaza" },
    ],
    bidSize: 365000,
    estimatedTotalCost: 320000,
    marginPercent: 12.3,
    actualCost: 0,
    estimatedWeeks: 16,
    startDate: "",
    laborLines: [],
    materials: [],
    files: [{ id: "f8", name: "renovation-proposal.pdf", uploadedAt: "2026-04-05" }],
    notes: "City-funded project. Competitive bid process.",
    createdAt: "2026-04-03",
  },
  {
    id: "j7",
    name: "Patel Residence — Bathroom Addition",
    type: "Residential",
    stage: "Completed",
    constructionCompany: "Patel Family",
    location: "422 Birch Court",
    contacts: [
      { name: "Raj Patel", role: "Homeowner", phone: "(555) 888-3344", email: "raj.patel@yahoo.com", address: "422 Birch Court" },
    ],
    bidSize: 32000,
    estimatedTotalCost: 28000,
    marginPercent: 12.5,
    actualCost: 26500,
    estimatedWeeks: 5,
    startDate: "2025-11-10",
    endDate: "2025-12-15",
    completedAt: "2025-12-15",
    laborLines: [
      { workerId: "w3", payRate: 38, estimatedHours: 180, actualHours: 171 },
      { workerId: "w5", payRate: 42, estimatedHours: 160, actualHours: 152 },
    ],
    materials: [
      { id: "m12", name: "Plumbing Fixtures",     quantity: 1,   unitCost: 3200, status: "Delivered", orderedAt: "2025-11-05", deliveredAt: "2025-11-12" },
      { id: "m13", name: "Tile (Floor + Wall)",   quantity: 200, unitCost: 8.50, status: "Delivered", orderedAt: "2025-11-08", deliveredAt: "2025-11-18" },
    ],
    files: [{ id: "f9", name: "bathroom-plan.pdf", uploadedAt: "2025-11-01" }],
    notes: "Completed on time and under budget. Client very happy.",
    createdAt: "2025-10-20",
  },
  {
    id: "j8",
    name: "AutoZone — Fire Restoration",
    type: "Insurance",
    stage: "Completed",
    constructionCompany: "AutoZone, Inc.",
    location: "8200 Industrial Pkwy",
    contacts: [
      { name: "Regional Claims - Allstate", role: "Insurance Claims", phone: "(555) 600-7000", email: "claims@allstate-regional.com", company: "Allstate Insurance", notes: "Reference claim #AZ-2025-4491." },
      { name: "Sandra Park", role: "AutoZone Regional", phone: "(555) 600-7800", email: "spark@autozone.com", company: "AutoZone, Inc." },
    ],
    bidSize: 105000,
    estimatedTotalCost: 92000,
    marginPercent: 12.4,
    actualCost: 98500,
    estimatedWeeks: 10,
    startDate: "2025-09-01",
    endDate: "2025-11-10",
    completedAt: "2025-11-10",
    laborLines: [
      { workerId: "w1", payRate: 45, estimatedHours: 400, actualHours: 427 },
      { workerId: "w2", payRate: 52, estimatedHours: 350, actualHours: 375 },
      { workerId: "w4", payRate: 48, estimatedHours: 300, actualHours: 315 },
      { workerId: "w6", payRate: 55, estimatedHours: 250, actualHours: 264 },
    ],
    materials: [
      { id: "m14", name: "Structural Steel",   quantity: 40,  unitCost: 450, status: "Delivered", orderedAt: "2025-09-05", deliveredAt: "2025-09-20" },
      { id: "m15", name: "Fire-Rated Drywall", quantity: 500, unitCost: 18,  status: "Delivered", orderedAt: "2025-09-10", deliveredAt: "2025-09-25" },
    ],
    files: [],
    notes: "Went over budget due to hidden structural damage. Insurance covered overage.",
    createdAt: "2025-08-15",
  },
  {
    id: "j9",
    name: "Riverside Apartments — Unit 4B Remodel",
    type: "Residential",
    stage: "Completed",
    constructionCompany: "Riverside Property Group",
    location: "900 River Road, Unit 4B",
    contacts: [
      { name: "Linda Cho", role: "Property Manager", phone: "(555) 222-9988", email: "lcho@riversideapts.com", company: "Riverside Property Group", address: "900 River Road, Unit 4B" },
    ],
    bidSize: 21500,
    estimatedTotalCost: 18500,
    marginPercent: 14.0,
    actualCost: 17200,
    estimatedWeeks: 3,
    startDate: "2025-12-01",
    endDate: "2025-12-20",
    completedAt: "2025-12-20",
    laborLines: [
      { workerId: "w5", payRate: 42, estimatedHours: 100, actualHours: 95 },
    ],
    materials: [
      { id: "m16", name: "Paint (5 gal)",       quantity: 8,   unitCost: 45,   status: "Delivered", orderedAt: "2025-11-28", deliveredAt: "2025-12-02" },
      { id: "m17", name: "Laminate Flooring",   quantity: 800, unitCost: 3.20, status: "Delivered", orderedAt: "2025-11-28", deliveredAt: "2025-12-05" },
    ],
    files: [],
    notes: "Quick turnaround. Landlord wants tenant move-in by Jan 1.",
    createdAt: "2025-11-20",
  },
];

// ── Initial Notifications ──
export const initialNotifications: Notification[] = [
  { id: "n1", jobId: "j7", message: "Patel Bathroom Addition completed — Profit: $1,500 (5.4%)",     type: "success", read: true,  createdAt: "2025-12-15" },
  { id: "n2", jobId: "j8", message: "AutoZone Fire Restoration completed — Over budget by $6,500",   type: "warning", read: true,  createdAt: "2025-11-10" },
  { id: "n3", jobId: "j3", message: "Oakwood: Commercial Carpet Tiles ordered 21 days ago — follow up with supplier", type: "warning", read: false, createdAt: "2026-04-10" },
  { id: "n4", jobId: "j1", message: "Dave's Hot Chicken: Electrical Wire ordered 26 days ago — follow up",            type: "warning", read: false, createdAt: "2026-04-10" },
  { id: "n5", jobId: "j2", message: "Martinez Kitchen: Cabinet Set ordered 44 days ago — follow up",                  type: "warning", read: false, createdAt: "2026-04-10" },
];

// ── Helper Functions ──
export function getWorkerById(workers: Worker[], id: string): Worker | undefined {
  return workers.find((w) => w.id === id);
}

// ── Per-line pay derivations ──
export function calcLineEstimatedPay(line: LaborLine): number {
  return line.payRate * line.estimatedHours;
}

export function calcLineActualPay(line: LaborLine): number {
  return line.payRate * line.actualHours;
}

/**
 * Total labor cost for a job. Uses actual pay (payRate × actualHours) when actualHours
 * have been logged, falls back to the estimated pay otherwise. Useful for "current best
 * estimate" of a job's true labor cost regardless of completion stage.
 */
export function calcLaborCost(job: Job): number {
  return job.laborLines.reduce(
    (sum, line) => sum + (line.actualHours > 0 ? calcLineActualPay(line) : calcLineEstimatedPay(line)),
    0,
  );
}

export function calcEstimatedLaborCost(job: Job): number {
  return job.laborLines.reduce((sum, line) => sum + calcLineEstimatedPay(line), 0);
}

export function calcActualLaborCost(job: Job): number {
  return job.laborLines.reduce((sum, line) => sum + calcLineActualPay(line), 0);
}

export function calcMaterialsCost(job: Job): number {
  return job.materials.reduce((sum, m) => sum + m.quantity * m.unitCost, 0);
}

export function calcMargin(revenue: number, cost: number): number {
  if (revenue === 0) return 0;
  return ((revenue - cost) / revenue) * 100;
}

/**
 * Profit on an Accepted/Completed job — bid revenue minus labor and materials.
 * For bids (no labor/materials yet), this returns bidSize − estimatedTotalCost as
 * the projected profit.
 */
export function calcProfit(job: Job): number {
  const labor = calcLaborCost(job);
  const materials = calcMaterialsCost(job);
  if (labor === 0 && materials === 0) {
    return job.bidSize - job.estimatedTotalCost;
  }
  return job.bidSize - labor - materials;
}

/** The margin implied by bidSize and estimatedTotalCost — useful for sanity-checking
 *  the manually entered marginPercent against the simple math. */
export function calcImpliedMargin(job: Job): number {
  return calcMargin(job.bidSize, job.estimatedTotalCost);
}

export function formatCurrency(n: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(n);
}

export function formatPercent(n: number): string {
  return `${n >= 0 ? "+" : ""}${n.toFixed(1)}%`;
}

/** Returns "/hr" or "/day" — use for rate labels and column suffixes. */
export function payTypeLabel(payType?: PayType): string {
  return payType === "daily" ? "/day" : "/hr";
}

/** Returns "days" or "hrs" — use for quantity column labels. */
export function payUnitLabel(payType?: PayType): string {
  return payType === "daily" ? "days" : "hrs";
}

export function generateId(): string {
  return Math.random().toString(36).substring(2, 10);
}

export function searchJobs(jobs: Job[], query: string): Job[] {
  const q = query.toLowerCase().trim();
  if (!q) return jobs;
  return jobs.filter((job) => {
    const contactFields = job.contacts.flatMap((c) =>
      [c.name, c.role, c.company, c.email, c.address, c.notes].filter(Boolean) as string[],
    );
    const fields: (string | undefined)[] = [
      job.name,
      job.type,
      job.stage,
      job.notes,
      job.constructionCompany,
      job.location,
      ...contactFields,
      ...job.materials.map((m) => m.name),
      ...job.files.map((f) => f.name),
    ];
    return fields.some((f) => f && f.toLowerCase().includes(q));
  });
}
