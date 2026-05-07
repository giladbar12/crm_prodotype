"use client";

import { useState } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell } from "recharts";
import Toast from "../components/Toast";
import PageHeader from "../components/PageHeader";
import { formatCurrency, formatPercent } from "@/data/store";
import type { Job } from "@/data/store";

const CHART = {
  commercial: "#4ECDC4",
  insurance: "#C792EA",
  residential: "#95D5B2",
  axis: "#6A6E79",
  grid: "#262A33",
  surfaceHi: "#242934",
  text: "#EDE9DC",
  success: "#95D5B2",
  danger: "#FF6B6B",
};

const typeColors: Record<string, string> = {
  Commercial: CHART.commercial,
  Insurance: CHART.insurance,
  Residential: CHART.residential,
};

interface Props { jobs: Job[] }

export default function ReportsClient({ jobs }: Props) {
  const [selectedYear, setSelectedYear] = useState("2025-2026");
  const [toast, setToast] = useState<string | null>(null);

  const completedJobs = jobs.filter((j) => j.stage === "Completed");

  const revenueByType = jobs.reduce(
    (acc, job) => {
      const existing = acc.find((item) => item.type === job.type);
      if (existing) existing.revenue += job.bidSize;
      else acc.push({ type: job.type, revenue: job.bidSize });
      return acc;
    },
    [] as Array<{ type: string; revenue: number }>
  );

  // Revenue side uses bidSize (what the customer pays). Expenses are booked actuals.
  const totalRevenue = completedJobs.reduce((sum, j) => sum + j.bidSize, 0);
  const totalExpenses = completedJobs.reduce((sum, j) => sum + j.actualCost, 0);
  const netProfit = totalRevenue - totalExpenses;

  const revVsExp = [{ category: "Totals", revenue: totalRevenue, expenses: totalExpenses }];

  const profitLossData = completedJobs
    .map((job) => ({
      id: job.id,
      name: job.name,
      type: job.type,
      revenue: job.bidSize,
      expenses: job.actualCost,
      profit: job.bidSize - job.actualCost,
      margin: job.bidSize > 0 ? ((job.bidSize - job.actualCost) / job.bidSize) * 100 : 0,
    }))
    .sort((a, b) => b.profit - a.profit);

  const handleExportCSV = () => {
    setToast("CSV export simulated — stub");
  };

  return (
    <>
      <PageHeader
        sheet="A.04"
        sheetOf="04 OF 04"
        crumbs={<>JOBSITE &nbsp;/&nbsp; <span className="amber">REPORTS</span></>}
        title={<><em>Financial</em> <span className="ink-accent">Reports</span></>}
        meta={[
          { k: "Rev",    v: "A", accent: true },
          { k: "FY",     v: selectedYear },
          { k: "Scale",  v: "1:1" },
        ]}
        action={
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className="input"
            style={{ width: 180 }}
          >
            <option value="2024-2025">FY 2024–2025</option>
            <option value="2025-2026">FY 2025–2026</option>
            <option value="2026-2027">FY 2026–2027</option>
          </select>
        }
      />

      <div className="reveal">
        {/* Section 1: Revenue by Type */}
        <div className="section-head" style={{ marginTop: 0 }}>
          <h2>Revenue by Job Type</h2>
          <span className="section-hint">PROJECTED · ALL STAGES</span>
        </div>
        <div className="surface" style={{ marginBottom: 40 }}>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={revenueByType} margin={{ top: 20, right: 20, left: 0, bottom: 0 }}>
              <CartesianGrid stroke={CHART.grid} vertical={false} />
              <XAxis
                dataKey="type"
                stroke={CHART.axis}
                tick={{ fill: CHART.axis, fontSize: 11, fontFamily: "var(--font-mono)", letterSpacing: 2 }}
                axisLine={{ stroke: CHART.grid }}
                tickLine={false}
              />
              <YAxis
                stroke={CHART.axis}
                tick={{ fill: CHART.axis, fontSize: 10, fontFamily: "var(--font-mono)" }}
                axisLine={{ stroke: CHART.grid }}
                tickLine={false}
                tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
              />
              <Tooltip
                cursor={{ fill: "rgba(255,179,0,0.06)" }}
                contentStyle={{
                  background: CHART.surfaceHi,
                  border: `1px solid ${CHART.grid}`,
                  fontFamily: "var(--font-mono)",
                  fontSize: 11,
                  color: CHART.text,
                }}
                formatter={(v) => formatCurrency(v as number)}
              />
              <Bar dataKey="revenue">
                {revenueByType.map((e, i) => <Cell key={i} fill={typeColors[e.type]} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Section 2: Revenue vs Expenses */}
        <div className="section-head">
          <h2>Revenue vs Expenses</h2>
          <span className="section-hint">COMPLETED JOBS ONLY</span>
        </div>

        <div className="grid-1-1-1" style={{ marginBottom: 20 }}>
          <div className="stat">
            <span className="stat-label">Total Revenue</span>
            <span className="stat-value val-green" style={{ fontSize: 22 }}>{formatCurrency(totalRevenue)}</span>
          </div>
          <div className="stat">
            <span className="stat-label">Total Expenses</span>
            <span className="stat-value val-red" style={{ fontSize: 22 }}>{formatCurrency(totalExpenses)}</span>
          </div>
          <div className="stat stat-primary">
            <span className="stat-label">Net Profit</span>
            <span className={`stat-value ${netProfit >= 0 ? "val-green" : "val-red"}`} style={{ fontSize: 22 }}>
              {formatCurrency(netProfit)}
            </span>
          </div>
        </div>

        <div className="surface" style={{ marginBottom: 40 }}>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={revVsExp} margin={{ top: 20, right: 20, left: 0, bottom: 0 }}>
              <CartesianGrid stroke={CHART.grid} vertical={false} />
              <XAxis
                dataKey="category"
                stroke={CHART.axis}
                tick={{ fill: CHART.axis, fontSize: 11, fontFamily: "var(--font-mono)", letterSpacing: 2 }}
                axisLine={{ stroke: CHART.grid }}
                tickLine={false}
              />
              <YAxis
                stroke={CHART.axis}
                tick={{ fill: CHART.axis, fontSize: 10, fontFamily: "var(--font-mono)" }}
                axisLine={{ stroke: CHART.grid }}
                tickLine={false}
                tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
              />
              <Tooltip
                cursor={{ fill: "rgba(255,179,0,0.06)" }}
                contentStyle={{
                  background: CHART.surfaceHi,
                  border: `1px solid ${CHART.grid}`,
                  fontFamily: "var(--font-mono)",
                  fontSize: 11,
                  color: CHART.text,
                }}
                formatter={(v) => formatCurrency(v as number)}
              />
              <Legend wrapperStyle={{ fontFamily: "var(--font-mono)", fontSize: 11, color: CHART.text, letterSpacing: 2, textTransform: "uppercase" }} />
              <Bar dataKey="revenue" fill={CHART.success} />
              <Bar dataKey="expenses" fill={CHART.danger} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Section 3: P&L */}
        <div className="section-head">
          <h2>Per-Job Profit &amp; Loss</h2>
          <button className="btn btn-ghost btn-sm" onClick={handleExportCSV}>Export CSV</button>
        </div>

        <div className="surface" style={{ padding: 0 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Job Name</th>
                <th>Type</th>
                <th className="num">Revenue</th>
                <th className="num">Expenses</th>
                <th className="num">Profit</th>
                <th className="num">Margin %</th>
              </tr>
            </thead>
            <tbody>
              {profitLossData.map((item) => (
                <tr key={item.id}>
                  <td style={{ fontWeight: 500 }}>{item.name}</td>
                  <td><span className={`tag ${item.type.toLowerCase()}`}>{item.type}</span></td>
                  <td className="num">{formatCurrency(item.revenue)}</td>
                  <td className="num">{formatCurrency(item.expenses)}</td>
                  <td className="num">
                    <span className={item.profit >= 0 ? "val-up" : "val-down"} style={{ fontWeight: 600 }}>
                      {formatCurrency(item.profit)}
                    </span>
                  </td>
                  <td className="num">
                    <span className={item.margin >= 10 ? "val-up" : item.margin >= 0 ? "val-flat" : "val-down"} style={{ fontWeight: 600 }}>
                      {formatPercent(item.margin)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {toast && <Toast message={toast} onClose={() => setToast(null)} />}
    </>
  );
}
