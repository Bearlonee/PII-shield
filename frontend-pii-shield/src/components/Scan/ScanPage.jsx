import React, { useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import AppShell from "../Layout/AppShell";

const API_BASE_URL = "http://127.0.0.1:5000/api";

export default function ScanPage() {
  const navigate = useNavigate();

  const [url, setUrl] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);

  const handleScan = async (e) => {
    e.preventDefault();
    setStatus("");
    setLoading(true);

    try {
      const token = localStorage.getItem("access_token");

      // If user not logged in / token missing
      if (!token) {
        setStatus("Session expired. Please login again.");
        setLoading(false);
        navigate("/login");
        return;
      }

      // POST /api/scan (protected)
      const res = await axios.post(
        `${API_BASE_URL}/scan`,
        { url: url.trim() },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );

      // Expected backend response:
      // { log_id, url, risk_score, findings }
      const logId = res?.data?.log_id;

      if (!logId) {
        // Backend returned something unexpected
        setStatus("Scan completed but no log_id returned from backend.");
        setLoading(false);
        return;
      }

      setStatus(`Scan complete. Log ID: ${logId}`);

      // Your App.jsx route: /results/:logId
      navigate(`/results/${logId}`);
    } catch (err) {
      // Better error message handling
      const code = err?.response?.status;
      const backendMsg =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        err?.response?.data?.msg;

      if (code === 401) {
        setStatus("401 Unauthorized: Please login again (token missing/expired).");
        // Optional: clear bad token
        localStorage.removeItem("access_token");
        localStorage.removeItem("user_role");
        navigate("/login");
      } else {
        setStatus(`Scan failed: ${backendMsg || err.message}`);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell title="Submit URL">
      <div style={{ width: "100%", maxWidth: "100%", padding: "0 20px" }}>
        <div
          style={{
            background: "linear-gradient(135deg, #fff 0%, #f8fafc 100%)",
            border: "1px solid #e2e8f0",
            borderRadius: 20,
            padding: 40,
            boxShadow: "0 10px 40px rgba(15,23,42,.1)",
            position: "relative",
            overflow: "hidden",
          }}
        >
          <div style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: "4px",
            background: "linear-gradient(90deg, #667eea 0%, #764ba2 100%)",
          }} />
          <div style={{ display: "flex", alignItems: "center", gap: "16px", marginBottom: "16px" }}>
            <div style={{
              width: "56px",
              height: "56px",
              borderRadius: "16px",
              background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "28px",
              boxShadow: "0 4px 12px rgba(102, 126, 234, 0.3)",
            }}>
              🔍
            </div>
            <div>
              <h1 style={{ margin: 0, fontSize: "32px", fontWeight: 700, color: "#0f172a", letterSpacing: "-0.5px" }}>
                Website PII Detection Scanner
              </h1>
              <p style={{ marginTop: "8px", color: "#64748b", fontSize: "15px" }}>
                Identify potential personal information exposure on any public website.
              </p>
            </div>
          </div>

          <form
            onSubmit={handleScan}
            style={{ display: "flex", gap: "12px", marginTop: "24px", flexWrap: "wrap" }}
          >
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="Enter website URL (e.g., https://example.com)"
              required
              style={{
                flex: 1,
                minWidth: "360px",
                padding: "16px 18px",
                borderRadius: "14px",
                border: "2px solid #e2e8f0",
                fontSize: "15px",
                outline: "none",
                transition: "all 0.2s ease",
                boxSizing: "border-box",
              }}
              onFocus={(e) => {
                e.target.style.borderColor = "#667eea";
                e.target.style.boxShadow = "0 0 0 3px rgba(102, 126, 234, 0.1)";
              }}
              onBlur={(e) => {
                e.target.style.borderColor = "#e2e8f0";
                e.target.style.boxShadow = "none";
              }}
            />

            <button
              type="submit"
              disabled={loading}
              style={{
                padding: "16px 32px",
                borderRadius: "14px",
                border: "none",
                background: loading ? "#94a3b8" : "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
                color: "#fff",
                fontWeight: 700,
                fontSize: "15px",
                cursor: loading ? "not-allowed" : "pointer",
                minWidth: "140px",
                transition: "all 0.2s ease",
                boxShadow: loading ? "none" : "0 4px 12px rgba(102, 126, 234, 0.3)",
              }}
              onMouseEnter={(e) => {
                if (!loading) {
                  e.target.style.transform = "translateY(-2px)";
                  e.target.style.boxShadow = "0 6px 16px rgba(102, 126, 234, 0.4)";
                }
              }}
              onMouseLeave={(e) => {
                if (!loading) {
                  e.target.style.transform = "translateY(0)";
                  e.target.style.boxShadow = "0 4px 12px rgba(102, 126, 234, 0.3)";
                }
              }}
            >
              {loading ? "⏳ Scanning..." : "🚀 Scan Now"}
            </button>
          </form>

          {status && (
            <div
              style={{
                marginTop: "20px",
                padding: "16px 20px",
                borderRadius: "12px",
                border: status.includes("failed") || status.includes("401") ? "1px solid #fecaca" : "1px solid #a5f3fc",
                background:
                  status.includes("failed") || status.includes("401")
                    ? "#fef2f2"
                    : "#ecfeff",
                color:
                  status.includes("failed") || status.includes("401")
                    ? "#991b1b"
                    : "#155e75",
                fontSize: "14px",
                display: "flex",
                alignItems: "center",
                gap: "10px",
                fontWeight: 500,
              }}
            >
              <span style={{ fontSize: "20px" }}>
                {status.includes("failed") || status.includes("401") ? "⚠️" : "✅"}
              </span>
              {status}
            </div>
          )}
        </div>

        {/* Optional: "Why Choose" section - keep if you want */}
        <div style={{ marginTop: "48px" }}>
          <h2 style={{ textAlign: "center", color: "#0f172a", fontSize: "28px", fontWeight: 700, marginBottom: "32px", letterSpacing: "-0.5px" }}>
            Why Choose PII Shield
          </h2>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
              gap: "24px",
              marginTop: "24px",
            }}
          >
            <FeatureCard
              title="Real-time Scanning"
              desc="Instant detection of personal information exposure on scanned web pages."
              icon="⚡"
            />
            <FeatureCard
              title="Comprehensive PII Detection"
              desc="Combines regex rules and NER-based extraction to detect multiple PII types."
              icon="🔒"
            />
            <FeatureCard
              title="Detailed Reports"
              desc="Export results for analysis, auditing, and risk reporting."
              icon="📊"
            />
          </div>

          <div style={{ marginTop: "32px", textAlign: "center", color: "#64748b", fontSize: "13px", padding: "16px", background: "#f8fafc", borderRadius: "12px" }}>
            🔐 Scans are protected by JWT authentication. Results can be masked to reduce exposure of sensitive data.
          </div>
        </div>
      </div>
    </AppShell>
  );
}

function FeatureCard({ title, desc, icon }) {
  return (
    <div
      style={{
        background: "linear-gradient(135deg, #fff 0%, #f8fafc 100%)",
        border: "1px solid #e2e8f0",
        borderRadius: "16px",
        padding: "24px",
        boxShadow: "0 4px 12px rgba(15,23,42,.08)",
        transition: "all 0.3s ease",
        position: "relative",
        overflow: "hidden",
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = "translateY(-4px)";
        e.currentTarget.style.boxShadow = "0 8px 24px rgba(15,23,42,.12)";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = "translateY(0)";
        e.currentTarget.style.boxShadow = "0 4px 12px rgba(15,23,42,.08)";
      }}
    >
      <div style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        height: "3px",
        background: "linear-gradient(90deg, #667eea 0%, #764ba2 100%)",
      }} />
      <div style={{ fontSize: "32px", marginBottom: "12px" }}>{icon}</div>
      <div style={{ fontWeight: 700, color: "#0f172a", fontSize: "18px", marginBottom: "8px" }}>{title}</div>
      <div style={{ color: "#64748b", fontSize: "14px", lineHeight: "1.6" }}>
        {desc}
      </div>
    </div>
  );
}
