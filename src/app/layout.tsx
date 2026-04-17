import "./globals.css";
import type { Metadata } from "next";
import Sidebar from "./components/Sidebar";

export const metadata: Metadata = {
  title: "Contractor CRM",
  description: "Job & Bid Management System",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div style={{ display: "flex" }}>
          <Sidebar />
          <main style={{ flex: 1, padding: "28px 32px", minHeight: "100vh", overflowX: "auto" }}>
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
