import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppShell from "../components/Layout/AppShell";
import "./DashboardPage.css";
import { api } from "../lib/api";

export default function DashboardPage() {
  const navigate = useNavigate();

  const [scans, setScans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  const loadScans = async () => {
    setLoading(true);
    setErr("");
    try {
      const res = await api.get("/scans"); // token auto-attached by interceptor
      setScans(Array.isArray(res.data) ? res.data : []);
    } catch (e) {
      setErr(e?.response?.data?.error || "Failed to load scans.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadScans();
  }, []);

  // Show last 5 scans, prioritizing favorites
  const recentScans = useMemo(() => {
    const sorted = [...scans].sort((a, b) => {
      // Favorites first
      if (a.is_favorite && !b.is_favorite) return -1;
      if (!a.is_favorite && b.is_favorite) return 1;
      // Then by ID (newest first)
      return (b.id || 0) - (a.id || 0);
    });
    return sorted.slice(0, 5);
  }, [scans]);

  const toggleFavorite = async (scanId) => {
    try {
      const res = await api.patch(`/scans/${scanId}/favorite`);
      // Update the scan in the list
      setScans((prev) =>
        prev.map((s) =>
          s.id === scanId ? { ...s, is_favorite: res.data.is_favorite } : s
        )
      );
    } catch (e) {
      setErr(e?.response?.data?.error || "Failed to update favorite.");
    }
  };

  const stats = useMemo(() => {
    const totalScans = scans.length;

    // safer: if findings_count missing, fallback to findings length
    const totalFindings = scans.reduce(
      (sum, s) => sum + (s.findings_count ?? (s.findings?.length ?? 0)),
      0
    );

    const highRisk = scans.filter((s) => Number(s.risk_score || 0) >= 8).length;

    return { totalScans, totalFindings, highRisk };
  }, [scans]);

  return (
    <AppShell title="Dashboard">
      <div style={{ width: "100%", maxWidth: "100%", height: "100%" }}>
        <div className="dashGrid">
          <div className="statCard">
            <div className="label">Websites Scanned</div>
            <div className="value">{stats.totalScans}</div>
          </div>

          <div className="statCard">
            <div className="label">PII Instances</div>
            <div className="value">{stats.totalFindings}</div>
          </div>

          <div className="statCard">
            <div className="label">High Risk Scans</div>
            <div className="value">{stats.highRisk}</div>
          </div>
        </div>

      <div className="panel">
        <div className="panelHeader">
          <h3 className="panelTitle">Recent Scans</h3>
          <div style={{ display: "flex", gap: 10 }}>
            <button className="btn" onClick={() => navigate("/history")}>
              View All
            </button>
            <button className="btn" onClick={loadScans} disabled={loading}>
              {loading ? "Loading..." : "Refresh"}
            </button>
          </div>
        </div>

        {err && <div className="error">{err}</div>}

        <div className="tableWrap">
          <table className="table">
            <thead>
              <tr>
                <th>ID</th>
                <th>URL</th>
                <th>Risk</th>
                <th>PII Count</th>
                <th>Created</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {!loading && recentScans.length === 0 ? (
                <tr>
                  <td colSpan="6" className="empty">
                    No scans yet. Go to “Submit URL” to run your first scan.
                  </td>
                </tr>
              ) : (
                recentScans.map((s) => (
                  <tr key={s.id}>
                    <td>{s.id}</td>
                    <td className="mono" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      {s.url}
                      {s.is_favorite && <span title="Favorite">⭐</span>}
                      {s.tags && (
                        <span
                          style={{
                            fontSize: "10px",
                            background: "#e0e7ff",
                            color: "#4338ca",
                            padding: "2px 6px",
                            borderRadius: "4px",
                            fontWeight: 600,
                          }}
                          title={`Tags: ${s.tags}`}
                        >
                          {s.tags.split(",")[0].trim()}
                          {s.tags.split(",").length > 1 && ` +${s.tags.split(",").length - 1}`}
                        </span>
                      )}
                    </td>
                    <td>
                      <span className={`badge ${badgeClass(s.risk_score)}`}>
                        {s.risk_score}
                      </span>
                    </td>
                    <td>{s.findings_count ?? (s.findings?.length ?? 0)}</td>
                    <td>
                      {s.created_at 
                        ? (() => {
                            try {
                              // Parse the date string (backend sends ISO format with timezone)
                              // new Date() automatically converts UTC to local timezone
                              const date = new Date(s.created_at);
                              if (isNaN(date.getTime())) return "-";
                              // Format in user's local timezone (toLocaleString uses browser's timezone automatically)
                              return date.toLocaleString('en-US', {
                                year: 'numeric',
                                month: '2-digit',
                                day: '2-digit',
                                hour: '2-digit',
                                minute: '2-digit',
                                second: '2-digit',
                                hour12: true
                              });
                            } catch {
                              return "-";
                            }
                          })()
                        : "-"}
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                        <button
                          onClick={() => toggleFavorite(s.id)}
                          style={{
                            background: "transparent",
                            border: "none",
                            cursor: "pointer",
                            fontSize: "18px",
                            padding: "4px",
                            color: s.is_favorite ? "#fbbf24" : "#cbd5e1",
                            transition: "all 0.2s",
                          }}
                          title={s.is_favorite ? "Remove from favorites" : "Add to favorites"}
                        >
                          {s.is_favorite ? "⭐" : "☆"}
                        </button>
                        <button className="btn" onClick={() => navigate(`/results/${s.id}`)}>
                          View
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      </div>
    </AppShell>
  );
}

function badgeClass(score) {
  const n = Number(score || 0);
  if (n >= 8) return "high";
  if (n >= 5) return "med";
  return "low";
}
