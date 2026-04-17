// ── Types ──
export type JobType = "Commercial" | "Insurance" | "Residential";
export type JobStage = "Bid" | "Active" | "Completed";
export type MaterialStatus = "Needed" | "Ordered" | "Delivered";

export interface Worker {
  id: string;
  name: string;
  hourlyRate: number;
}

export interface JobWorker {
  workerId: string;
  hoursWorked: number;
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
}

export interface Contact {
  name?: string;
  phone?: string;
  email?: string;
  company?: string;
  address?: string;
  notes?: string;
}

export interface Job {
  id: string;
  name: string;
  type: JobType;
  stage: JobStage;
  projectedCost: number;
  actualCost: number;
  estimatedWeeks: number;
  startDate: string;
  endDate?: string;
  completedAt?: string;
  workers: JobWorker[];
  materials: Material[];
  files: JobFile[];
  notes: string;
  contact: Contact;
  createdAt: string;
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
  { id: "w1", name: "Mike Torres", hourlyRate: 45 },
  { id: "w2", name: "Sarah Chen", hourlyRate: 52 },
  { id: "w3", name: "JD Ramirez", hourlyRate: 38 },
  { id: "w4", name: "Lisa Park", hourlyRate: 48 },
  { id: "w5", name: "Carlos Mendez", hourlyRate: 42 },
  { id: "w6", name: "Amy Johnson", hourlyRate: 55 },
];

// ── Initial Jobs ──
export const initialJobs: Job[] = [
  {
    id: "j1",
    name: "Dave's Hot Chicken — New Location",
    type: "Commercial",
    stage: "Active",
    projectedCost: 145000,
    actualCost: 128500,
    estimatedWeeks: 12,
    startDate: "2026-01-15",
    endDate: "2026-04-10",
    workers: [
      { workerId: "w1", hoursWorked: 320 },
      { workerId: "w2", hoursWorked: 280 },
      { workerId: "w3", hoursWorked: 200 },
    ],
    materials: [
      { id: "m1", name: "Lumber (2x4)", quantity: 240, unitCost: 3.50, status: "Delivered", orderedAt: "2026-01-20", deliveredAt: "2026-01-28" },
      { id: "m2", name: "Drywall Sheets", quantity: 180, unitCost: 12.00, status: "Delivered", orderedAt: "2026-01-22", deliveredAt: "2026-02-01" },
      { id: "m3", name: "Electrical Wire (500ft)", quantity: 8, unitCost: 85.00, status: "Ordered", orderedAt: "2026-03-15" },
      { id: "m4", name: "HVAC Unit", quantity: 2, unitCost: 4200, status: "Needed" },
      { id: "m5", name: "Commercial Flooring", quantity: 2400, unitCost: 4.25, status: "Delivered", orderedAt: "2026-02-01", deliveredAt: "2026-02-14" },
    ],
    files: [
      { id: "f1", name: "floor-plan-v3.pdf", uploadedAt: "2026-01-10" },
      { id: "f2", name: "electrical-layout.pdf", uploadedAt: "2026-01-12" },
      { id: "f3", name: "hvac-specs.dwg", uploadedAt: "2026-02-05" },
    ],
    notes: "Client wants opening by April 15. Expedite HVAC delivery.",
    contact: { name: "Dave Rivera", phone: "(555) 234-8901", email: "dave@daveshotchicken.com", company: "Dave's Hot Chicken", address: "1240 Commerce Blvd, Suite 100", notes: "Prefers text messages. Confirm changes > $5k with Dave directly." },
    createdAt: "2026-01-05",
  },
  {
    id: "j2",
    name: "Martinez Residence — Kitchen Remodel",
    type: "Residential",
    stage: "Active",
    projectedCost: 42000,
    actualCost: 31200,
    estimatedWeeks: 6,
    startDate: "2026-02-20",
    endDate: "2026-04-03",
    workers: [
      { workerId: "w3", hoursWorked: 120 },
      { workerId: "w5", hoursWorked: 95 },
    ],
    materials: [
      { id: "m6", name: "Granite Countertops", quantity: 1, unitCost: 4800, status: "Delivered", orderedAt: "2026-02-10", deliveredAt: "2026-03-01" },
      { id: "m7", name: "Cabinet Set (Custom)", quantity: 1, unitCost: 6200, status: "Ordered", orderedAt: "2026-02-25" },
      { id: "m8", name: "Backsplash Tile", quantity: 45, unitCost: 18, status: "Needed" },
    ],
    files: [
      { id: "f4", name: "kitchen-blueprint.pdf", uploadedAt: "2026-02-15" },
    ],
    notes: "Homeowner prefers matte finishes. Budget is flexible if we stay under $45k.",
    contact: { name: "Maria Martinez", phone: "(555) 876-4321", email: "m.martinez@gmail.com", address: "742 Elm Street", notes: "Available after 3 PM on weekdays." },
    createdAt: "2026-02-01",
  },
  {
    id: "j3",
    name: "Oakwood Office Park — Water Damage",
    type: "Insurance",
    stage: "Active",
    projectedCost: 78000,
    actualCost: 52000,
    estimatedWeeks: 8,
    startDate: "2026-03-01",
    endDate: "2026-04-26",
    workers: [
      { workerId: "w1", hoursWorked: 160 },
      { workerId: "w4", hoursWorked: 140 },
      { workerId: "w6", hoursWorked: 100 },
    ],
    materials: [
      { id: "m9", name: "Industrial Dehumidifiers (rental)", quantity: 4, unitCost: 850, status: "Delivered", orderedAt: "2026-03-02", deliveredAt: "2026-03-03" },
      { id: "m10", name: "Replacement Drywall", quantity: 300, unitCost: 12, status: "Delivered", orderedAt: "2026-03-05", deliveredAt: "2026-03-12" },
      { id: "m11", name: "Commercial Carpet Tiles", quantity: 1200, unitCost: 6.50, status: "Ordered", orderedAt: "2026-03-20" },
    ],
    files: [
      { id: "f5", name: "damage-assessment.pdf", uploadedAt: "2026-02-28" },
      { id: "f6", name: "insurance-claim-docs.pdf", uploadedAt: "2026-03-01" },
    ],
    notes: "Insurance adjuster approved $78k. Document everything for claims.",
    contact: { name: "Tom Henderson", phone: "(555) 555-0199", email: "thenderson@oakwoodmgmt.com", company: "Oakwood Property Management", address: "300 Oakwood Drive, Building C" },
    createdAt: "2026-02-25",
  },
  {
    id: "j4",
    name: "Sunrise Strip Mall — Roof Replacement",
    type: "Commercial",
    stage: "Bid",
    projectedCost: 195000,
    actualCost: 0,
    estimatedWeeks: 10,
    startDate: "",
    workers: [],
    materials: [],
    files: [{ id: "f7", name: "roof-survey-report.pdf", uploadedAt: "2026-03-28" }],
    notes: "Large project. Need to bring in subcontractors for specialized work.",
    contact: { name: "Karen Liu", phone: "(555) 333-7788", email: "karen@sunriseplaza.com", company: "Sunrise Plaza LLC", address: "5600 Sunrise Ave" },
    createdAt: "2026-03-25",
  },
  {
    id: "j5",
    name: "Thompson Home — Storm Damage Repair",
    type: "Insurance",
    stage: "Bid",
    projectedCost: 34000,
    actualCost: 0,
    estimatedWeeks: 4,
    startDate: "",
    workers: [],
    materials: [],
    files: [],
    notes: "Waiting on insurance approval. Tree fell on garage.",
    contact: { name: "Bill Thompson", phone: "(555) 444-2211", email: "bthompson@outlook.com", address: "189 Maple Lane" },
    createdAt: "2026-04-01",
  },
  {
    id: "j6",
    name: "Greenfield Community Center — Renovation",
    type: "Commercial",
    stage: "Bid",
    projectedCost: 320000,
    actualCost: 0,
    estimatedWeeks: 16,
    startDate: "",
    workers: [],
    materials: [],
    files: [{ id: "f8", name: "renovation-proposal.pdf", uploadedAt: "2026-04-05" }],
    notes: "City-funded project. Competitive bid process.",
    contact: { name: "City of Greenfield - Procurement", phone: "(555) 100-2000", email: "procurement@greenfield.gov", company: "City of Greenfield", address: "1 City Hall Plaza" },
    createdAt: "2026-04-03",
  },
  {
    id: "j7",
    name: "Patel Residence — Bathroom Addition",
    type: "Residential",
    stage: "Completed",
    projectedCost: 28000,
    actualCost: 26500,
    estimatedWeeks: 5,
    startDate: "2025-11-10",
    endDate: "2025-12-15",
    completedAt: "2025-12-15",
    workers: [
      { workerId: "w3", hoursWorked: 180 },
      { workerId: "w5", hoursWorked: 160 },
    ],
    materials: [
      { id: "m12", name: "Plumbing Fixtures", quantity: 1, unitCost: 3200, status: "Delivered", orderedAt: "2025-11-05", deliveredAt: "2025-11-12" },
      { id: "m13", name: "Tile (Floor + Wall)", quantity: 200, unitCost: 8.50, status: "Delivered", orderedAt: "2025-11-08", deliveredAt: "2025-11-18" },
    ],
    files: [{ id: "f9", name: "bathroom-plan.pdf", uploadedAt: "2025-11-01" }],
    notes: "Completed on time and under budget. Client very happy.",
    contact: { name: "Raj Patel", phone: "(555) 888-3344", email: "raj.patel@yahoo.com", address: "422 Birch Court" },
    createdAt: "2025-10-20",
  },
  {
    id: "j8",
    name: "AutoZone — Fire Restoration",
    type: "Insurance",
    stage: "Completed",
    projectedCost: 92000,
    actualCost: 98500,
    estimatedWeeks: 10,
    startDate: "2025-09-01",
    endDate: "2025-11-10",
    completedAt: "2025-11-10",
    workers: [
      { workerId: "w1", hoursWorked: 400 },
      { workerId: "w2", hoursWorked: 350 },
      { workerId: "w4", hoursWorked: 300 },
      { workerId: "w6", hoursWorked: 250 },
    ],
    materials: [
      { id: "m14", name: "Structural Steel", quantity: 40, unitCost: 450, status: "Delivered", orderedAt: "2025-09-05", deliveredAt: "2025-09-20" },
      { id: "m15", name: "Fire-Rated Drywall", quantity: 500, unitCost: 18, status: "Delivered", orderedAt: "2025-09-10", deliveredAt: "2025-09-25" },
    ],
    files: [],
    notes: "Went over budget due to hidden structural damage. Insurance covered overage.",
    contact: { name: "Regional Claims - Allstate", phone: "(555) 600-7000", email: "claims@allstate-regional.com", company: "Allstate Insurance", notes: "Reference claim #AZ-2025-4491." },
    createdAt: "2025-08-15",
  },
  {
    id: "j9",
    name: "Riverside Apartments — Unit 4B Remodel",
    type: "Residential",
    stage: "Completed",
    projectedCost: 18500,
    actualCost: 17200,
    estimatedWeeks: 3,
    startDate: "2025-12-01",
    endDate: "2025-12-20",
    completedAt: "2025-12-20",
    workers: [
      { workerId: "w5", hoursWorked: 100 },
    ],
    materials: [
      { id: "m16", name: "Paint (5 gal)", quantity: 8, unitCost: 45, status: "Delivered", orderedAt: "2025-11-28", deliveredAt: "2025-12-02" },
      { id: "m17", name: "Laminate Flooring", quantity: 800, unitCost: 3.20, status: "Delivered", orderedAt: "2025-11-28", deliveredAt: "2025-12-05" },
    ],
    files: [],
    notes: "Quick turnaround. Landlord wants tenant move-in by Jan 1.",
    contact: { name: "Linda Cho", phone: "(555) 222-9988", email: "lcho@riversideapts.com", company: "Riverside Property Group", address: "900 River Road, Unit 4B" },
    createdAt: "2025-11-20",
  },
];

// ── Initial Notifications ──
export const initialNotifications: Notification[] = [
  { id: "n1", jobId: "j7", message: "Patel Bathroom Addition completed — Profit: $1,500 (5.4%)", type: "success", read: true, createdAt: "2025-12-15" },
  { id: "n2", jobId: "j8", message: "AutoZone Fire Restoration completed — Over budget by $6,500", type: "warning", read: true, createdAt: "2025-11-10" },
  { id: "n3", jobId: "j3", message: "Oakwood: Commercial Carpet Tiles ordered 21 days ago — follow up with supplier", type: "warning", read: false, createdAt: "2026-04-10" },
  { id: "n4", jobId: "j1", message: "Dave's Hot Chicken: Electrical Wire ordered 26 days ago — follow up", type: "warning", read: false, createdAt: "2026-04-10" },
  { id: "n5", jobId: "j2", message: "Martinez Kitchen: Cabinet Set ordered 44 days ago — follow up", type: "warning", read: false, createdAt: "2026-04-10" },
];

// ── Helper Functions ──
export function getWorkerById(workers: Worker[], id: string): Worker | undefined {
  return workers.find(w => w.id === id);
}

export function calcLaborCost(job: Job, workers: Worker[]): number {
  return job.workers.reduce((sum, jw) => {
    const worker = getWorkerById(workers, jw.workerId);
    return sum + (worker ? worker.hourlyRate * jw.hoursWorked : 0);
  }, 0);
}

export function calcMaterialsCost(job: Job): number {
  return job.materials.reduce((sum, m) => sum + m.quantity * m.unitCost, 0);
}

export function calcMargin(projected: number, actual: number): number {
  if (projected === 0) return 0;
  return ((projected - actual) / projected) * 100;
}

export function calcProfit(job: Job, workers: Worker[]): number {
  return job.projectedCost - calcLaborCost(job, workers) - calcMaterialsCost(job);
}

export function formatCurrency(n: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n);
}

export function formatPercent(n: number): string {
  return `${n >= 0 ? "+" : ""}${n.toFixed(1)}%`;
}

export function generateId(): string {
  return Math.random().toString(36).substring(2, 10);
}

export function searchJobs(jobs: Job[], query: string): Job[] {
  const q = query.toLowerCase().trim();
  if (!q) return jobs;
  return jobs.filter((job) => {
    const fields = [
      job.name,
      job.type,
      job.stage,
      job.notes,
      job.contact?.name,
      job.contact?.company,
      job.contact?.email,
      job.contact?.address,
      job.contact?.notes,
      ...job.materials.map((m) => m.name),
      ...job.files.map((f) => f.name),
    ];
    return fields.some((f) => f && f.toLowerCase().includes(q));
  });
}
