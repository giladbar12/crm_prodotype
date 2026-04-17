"use client";

import { useState } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import Toast from "../components/Toast";
import { initialJobs, formatCurrency, formatPercent } from "@/data/store";

export default function Reports() {
  const [selectedYear, setSelectedYear] = useState("2025-2026");
  const [toast, setToast] = useState<string | null>(null);

  // Get completed jobs
  const completedJobs = initialJobs.filter((j) => j.stage === "Completed");

  // ── Section 1: Revenue by Job Type ──
  const revenueByType = initialJobs.reduce(
    (acc, job) => {
      const existing = acc.find((item) => item.type === job.type);
      if (existing) {
        existing.revenue += job.projectedCost;
      } else {
        acc.push({ type: job.type, revenue: job.projectedCost });
      }
      return acc;
    },
    [] as Array<{ type: string; revenue: number }>
  );

  // ── Section 2: Revenue vs. Expenses ──
  const totalRevenue = completedJobs.reduce((sum, j) => sum + j.projectedCost, 0);
  const totalExpenses = completedJobs.reduce((sum, j) => sum + j.actualCost, 0);
  const netProfit = totalRevenue - totalExpenses;

  const revenuVsExpensesData = [
    { category: "Amount", revenue: totalRevenue, expenses: totalExpenses },
  ];

  // ── Section 3: Per-Job Profit & Loss ──
  const profitLossData = completedJobs
    .map((job) => ({
      id: job.id,
      name: job.name,
      type: job.type,
      revenue: job.projectedCost,
      expenses: job.actualCost,
      profit: job.projectedCost - job.actualCost,
      margin: job.projectedCost > 0 ? ((job.projectedCost - job.actualCost) / job.projectedCost) * 100 : 0,
    }))
    .sort((a, b) => b.profit - a.profit);

  const handleExportCSV = () => {
    const headers = ["Job Name", "Type", "Revenue", "Expenses", "Profit", "Margin %"];
    const rows = profitLossData.map((item) => [
      item.name,
      item.type,
      item.revenue,
      item.expenses,
      item.profit,
      item.margin.toFixed(1),
    ]);

    const csv = [headers, ...rows].map((row) => row.join(",")).join("\n");
    console.log(csv); // Dummy function
    setToast("📊 CSV export simulated — dummy function");
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case "Commercial":
        return "#1B4F72";
      case "Insurance":
        return "#8E44AD";
      case "Residential":
        return "#27AE60";
      default:
        return "#7F8C8D";
    }
  };

  const getProfitColor = (profit: number) => {
    return profit >= 0 ? "#27AE60" : "#E74C3C";
  };

  const getMarginColor = (margin: number) => {
    if (margin >= 10) return "#27AE60";
    if (margin >= 0) return "#E67E22";
    return "#E74C3C";
  };

  return (
    <>
      {/* Page header with year dropdown */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 32 }}>
        <h1 style={{ margin: 0, fontSize: 28, fontWeight: 700 }}>Reports</h1>
        <select
          value={selectedYear}
          onChange={(e) => setSelectedYear(e.target.value)}
          className="input"
          style={{ width: 180, fontSize: 14 }}
        >
          <option value="2024-2025">2024-2025</option>
          <option value="2025-2026">2025-2026</option>
          <option value="2026-2027">2026-2027</option>
        </select>
      </div>

      {/* Section 1: Revenue by Job Type */}
      <div style={{ marginBottom: 32 }}>
        <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 16, color: "var(--dark)" }}>Revenue by Job Type</h2>
        <div style={{ background: "white", borderRadius: 12, padding: 24, boxShadow: "0 1px 3px rgba(0,0,0,0.08)" }}>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={revenueByType}>
              <CartesianGrid strokeDasharray="3 3" stroke="#ECF0F1" />
              <XAxis dataKey="type" />
              <YAxis />
              <Tooltip formatter={(value) => formatCurrency(value as number)} />
              <Bar
                dataKey="revenue"
                fill="#1B4F72"
                radius={[8, 8, 0, 0]}
                label={{ position: "top", formatter: (value) => formatCurrency(value as number) }}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Section 2: Revenue vs. Expenses */}
      <div style={{ marginBottom: 32 }}>
        <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 16, color: "var(--dark)" }}>Revenue vs. Expenses</h2>

        {/* Stat cards */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 16, marginBottom: 24 }}>
          <div style={{ background: "white", borderRadius: 12, padding: 20, boxShadow: "0 1px 3px rgba(0,0,0,0.08)" }}>
            <div style={{ fontSize: 13, color: "var(--gray)", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>
              Total Revenue
            </div>
            <div style={{ fontSize: 28, fontWeight: 700, color: "#27AE60" }}>{formatCurrency(totalRevenue)}</div>
          </div>

          <div style={{ background: "white", borderRadius: 12, padding: 20, boxShadow: "0 1px 3px rgba(0,0,0,0.08)" }}>
            <div style={{ fontSize: 13, color: "var(--gray)", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>
              Total Expenses
            </div>
            <div style={{ fontSize: 28, fontWeight: 700, color: "#E74C3C" }}>{formatCurrency(totalExpenses)}</div>
          </div>

          <div style={{ background: "white", borderRadius: 12, padding: 20, boxShadow: "0 1px 3px rgba(0,0,0,0.08)" }}>
            <div style={{ fontSize: 13, color: "var(--gray)", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>
              Net Profit
            </div>
            <div style={{ fontSize: 28, fontWeight: 700, color: netProfit >= 0 ? "#27AE60" : "#E74C3C" }}>
              {formatCurrency(netProfit)}
            </div>
          </div>
        </div>

        {/* Bar chart comparing revenue and expenses */}
        <div style={{ background: "white", borderRadius: 12, padding: 24, boxShadow: "0 1px 3px rgba(0,0,0,0.08)" }}>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={revenuVsExpensesData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#ECF0F1" />
              <XAxis dataKey="category" />
              <YAxis />
              <Tooltip formatter={(value) => formatCurrency(value as number)} />
              <Legend />
              <Bar dataKey="revenue" fill="#27AE60" radius={[8, 8, 0, 0]} label={{ position: "top", formatter: (value) => formatCurrency(value as number) }} />
              <Bar dataKey="expenses" fill="#E74C3C" radius={[8, 8, 0, 0]} label={{ position: "top", formatter: (value) => formatCurrency(value as number) }} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Section 3: Per-Job Profit & Loss */}
      <div style={{ marginBottom: 32 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <h2 style={{ fontSize: 18, fontWeight: 600, color: "var(--dark)", margin: 0 }}>Per-Job Profit & Loss</h2>
          <button className="btn btn-outline" onClick={handleExportCSV}>
            Export CSV
          </button>
        </div>

        <div style={{ background: "white", borderRadius: 12, padding: 0, boxShadow: "0 1px 3px rgba(0,0,0,0.08)", overflowX: "auto" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Job Name</th>
                <th>Type</th>
                <th>Revenue</th>
                <th>Expenses</th>
                <th>Profit</th>
                <th>Margin %</th>
              </tr>
            </thead>
            <tbody>
              {profitLossData.map((item) => (
                <tr key={item.id}>
                  <td style={{ fontWeight: 500 }}>{item.name}</td>
                  <td>
                    <span className={`tag ${item.type.toLowerCase()}`}>{item.type}</span>
                  </td>
                  <td>{formatCurrency(item.revenue)}</td>
                  <td>{formatCurrency(item.expenses)}</td>
                  <td style={{ fontWeight: 600, color: getProfitColor(item.profit) }}>
                    {formatCurrency(item.profit)}
                  </td>
                  <td style={{ fontWeight: 600, color: getMarginColor(item.margin) }}>
                    {formatPercent(item.margin)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Toast notification */}
      {toast && <Toast message={toast} onClose={() => setToast(null)} />}
    </>
  );
}
