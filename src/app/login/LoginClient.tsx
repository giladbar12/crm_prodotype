"use client";

import { useState, useTransition } from "react";
import { loginAction } from "@/server/actions/auth";

export default function LoginClient() {
  const [error, setError]          = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const result = await loginAction(formData);
      if (result?.error) setError(result.error);
    });
  }

  return (
    <div style={{
      minHeight: "100vh",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: "40px 24px",
    }}>
      <div className="surface" style={{ width: "100%", maxWidth: 380, padding: "40px 36px" }}>

        {/* Brand */}
        <div style={{ marginBottom: 32 }}>
          <div className="label-caps" style={{ color: "var(--amber)", marginBottom: 10 }}>
            Contractor CRM · Blueprint
          </div>
          <h1 style={{
            fontFamily: "var(--font-serif)",
            fontStyle: "italic",
            fontSize: 26,
            fontWeight: 400,
            margin: 0,
            lineHeight: 1.2,
            color: "var(--text-primary)",
          }}>
            Sign <em>in</em>
          </h1>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div>
            <label className="label" style={{ display: "block", marginBottom: 6 }}>Email</label>
            <input
              name="email"
              type="email"
              className="input"
              autoComplete="email"
              required
              style={{ width: "100%", boxSizing: "border-box" }}
            />
          </div>
          <div>
            <label className="label" style={{ display: "block", marginBottom: 6 }}>Password</label>
            <input
              name="password"
              type="password"
              className="input"
              autoComplete="current-password"
              required
              style={{ width: "100%", boxSizing: "border-box" }}
            />
          </div>

          {error && (
            <p style={{
              margin: 0,
              fontFamily: "var(--font-mono)",
              fontSize: 11,
              color: "#ef4444",
              letterSpacing: "0.05em",
            }}>
              {error}
            </p>
          )}

          <button
            type="submit"
            className="btn btn-primary"
            disabled={pending}
            style={{ marginTop: 4, width: "100%" }}
          >
            {pending ? "Signing in…" : "Sign in"}
          </button>
        </form>

      </div>
    </div>
  );
}
