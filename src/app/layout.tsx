import "./globals.css";
import type { Metadata } from "next";
import { IBM_Plex_Sans, IBM_Plex_Mono, Instrument_Serif } from "next/font/google";
import Sidebar from "./components/Sidebar";
import { getSession } from "@/server/auth";
import { listJobs } from "@/server/actions/jobs";

const plexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body",
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
});

// Serif display face — used only for page titles and hero numerics.
// The italic cut sits against the industrial mono like a drafter's
// hand-lettered title on a printed sheet.
const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: ["400"],
  style: ["normal", "italic"],
  variable: "--font-serif",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Contractor CRM — Blueprint",
  description: "Job & bid management system for commercial construction.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  const jobs    = session ? await listJobs() : [];
  return (
    <html
      lang="en"
      className={`${plexSans.variable} ${plexMono.variable} ${instrumentSerif.variable}`}
    >
      <body>
        <div className="app-shell">
          {session && <Sidebar jobs={jobs} userEmail={session.email} />}
          <main className="app-main">{children}</main>
        </div>
      </body>
    </html>
  );
}
