import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppShell from "../components/Layout/AppShell";
import { api } from "../lib/api";
import "./HistoryPage.css";

export default function HistoryPage() {
  const navigate = useNavigate();

  const [scans, setScans] = useState([]);
  const [q, setQ] = useState("");
  const [minRisk, setMinRisk] = useState("");
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [deletingId, setDeletingId] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null); // { scanId, url }
  const [editingTags, setEditingTags] = useState(null); // { scanId, tags }

  const loadScans = async () => {
    setLoading(true);
    setErr("");
    try {
      const res = await api.get("/scans");
      setScans(Array.isArray(res.data) ? res.data : []);
    } catch (e) {
      setErr(e?.response?.data?.error || "Failed to load scan history.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadScans();
  }, []);

  const filtered = useMemo(() => {
    const qLower = q.trim().toLowerCase();
    const riskN = minRisk === "" ? null : Number(minRisk);

    return scans.filter((s) => {
      const urlOk = !qLower || (s.url || "").toLowerCase().includes(qLower);
      const riskOk = riskN === null ? true : Number(s.risk_score || 0) >= riskN;
      const favoriteOk = !showFavoritesOnly || s.is_favorite;
      return urlOk && riskOk && favoriteOk;
    });
  }, [scans, q, minRisk, showFavoritesOnly]);

  const handleDeleteClick = (scanId, url) => {
    setDeleteConfirm({ scanId, url });
  };

  const cancelDelete = () => {
    setDeleteConfirm(null);
  };

  const confirmDelete = async () => {
    if (!deleteConfirm) return;
    
    const { scanId } = deleteConfirm;
    setDeletingId(scanId);
    setErr("");
    
    try {
      await api.delete(`/scans/${scanId}`);
      
      // Remove scan from list
      setScans((prev) => prev.filter((s) => s.id !== scanId));
      
      setDeleteConfirm(null);
    } catch (e) {
      setErr(e?.response?.data?.error || "Failed to delete scan.");
    } finally {
      setDeletingId(null);
    }
  };

  const toggleFavorite = async (scanId, currentStatus) => {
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

  const saveTags = async (scanId) => {
    if (!editingTags || editingTags.scanId !== scanId) return;
    
    try {
      const res = await api.patch(`/scans/${scanId}/tags`, {
        tags: editingTags.tags,
      });
      // Update the scan in the list
      setScans((prev) =>
        prev.map((s) =>
          s.id === scanId ? { ...s, tags: res.data.tags } : s
        )
      );
      setEditingTags(null);
    } catch (e) {
      setErr(e?.response?.data?.error || "Failed to update tags.");
    }
  };

  return (
    <AppShell title="History">
      <div className="historyWrap" style={{ width: "100%", maxWidth: "100%" }}>
        {/* Filters */}
        <div className="filterBar">
          <div className="filterInputs">
            <input
              className="input"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search URL…"
            />
            <input
              className="input"
              value={minRisk}
              onChange={(e) => setMinRisk(e.target.value)}
              placeholder="Min risk (e.g., 5)"
              inputMode="numeric"
            />
            <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", padding: "8px 12px", background: "#fff", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
              <input
                type="checkbox"
                checked={showFavoritesOnly}
                onChange={(e) => setShowFavoritesOnly(e.target.checked)}
                style={{ cursor: "pointer", width: "16px", height: "16px" }}
              />
              <span style={{ fontSize: 14, color: "#64748b", fontWeight: 500 }}>⭐ Favorites only</span>
            </label>
          </div>

          <button onClick={loadScans} disabled={loading} className="btn btnBlue">
            {loading ? "Loading…" : "Refresh"}
          </button>
        </div>

        {err && <div className="errorBox">{err}</div>}

        {/* Table */}
        <div className="panel">
          <div className="panelHeader">
            <h3 className="panelTitle">Scan History</h3>
            <div className="countText">
              {filtered.length} / {scans.length}
            </div>
          </div>

          <div className="tableWrap">
            <table className="table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Website URL</th>
                  <th>Scan Date</th>
                  <th>Risk</th>
                  <th>PII Found</th>
                  <th>Tags</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {!loading && filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="empty">
                      No scans found.
                    </td>
                  </tr>
                ) : (
                  filtered.map((s) => (
                    <tr key={s.id}>
                      <td>{s.id}</td>
                      <td className="mono" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        {s.url}
                        <button
                          onClick={() => toggleFavorite(s.id, s.is_favorite)}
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
                      </td>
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
                        <span className={`badge ${riskBadgeClass(s.risk_score)}`}>
                          {s.risk_score}
                        </span>
                      </td>
                      <td>{s.findings_count ?? (s.findings?.length ?? 0)} items</td>
                      <td>
                        {editingTags?.scanId === s.id ? (
                          <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
                            <input
                              type="text"
                              value={editingTags.tags}
                              onChange={(e) => setEditingTags({ scanId: s.id, tags: e.target.value })}
                              placeholder="e.g., audit, compliance"
                              style={{
                                padding: "4px 8px",
                                borderRadius: "4px",
                                border: "1px solid #e2e8f0",
                                fontSize: "12px",
                                width: "120px",
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") saveTags(s.id);
                                if (e.key === "Escape") setEditingTags(null);
                              }}
                              autoFocus
                            />
                            <button
                              onClick={() => saveTags(s.id)}
                              style={{
                                padding: "4px 8px",
                                background: "#10b981",
                                color: "#fff",
                                border: "none",
                                borderRadius: "4px",
                                cursor: "pointer",
                                fontSize: "11px",
                              }}
                            >
                              ✓
                            </button>
                            <button
                              onClick={() => setEditingTags(null)}
                              style={{
                                padding: "4px 8px",
                                background: "#64748b",
                                color: "#fff",
                                border: "none",
                                borderRadius: "4px",
                                cursor: "pointer",
                                fontSize: "11px",
                              }}
                            >
                              ✕
                            </button>
                          </div>
                        ) : (
                          <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
                            <span style={{ fontSize: "12px", color: "#64748b" }}>
                              {s.tags || "No tags"}
                            </span>
                            <button
                              onClick={() => setEditingTags({ scanId: s.id, tags: s.tags || "" })}
                              style={{
                                padding: "2px 6px",
                                background: "transparent",
                                border: "1px solid #e2e8f0",
                                borderRadius: "4px",
                                cursor: "pointer",
                                fontSize: "11px",
                                color: "#64748b",
                              }}
                              title="Edit tags"
                            >
                              ✏️
                            </button>
                          </div>
                        )}
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                          <button className="btn btnDark" onClick={() => navigate(`/results/${s.id}`)}>
                            View
                          </button>
                          <button
                            className="btn"
                            onClick={() => handleDeleteClick(s.id, s.url)}
                            disabled={deletingId === s.id}
                            style={{
                              background: "#dc2626",
                              color: "#fff",
                              padding: "8px 16px",
                              borderRadius: "8px",
                              border: "none",
                              cursor: deletingId === s.id ? "not-allowed" : "pointer",
                              opacity: deletingId === s.id ? 0.6 : 1,
                              fontSize: "13px",
                              fontWeight: 600,
                            }}
                          >
                            {deletingId === s.id ? "Deleting..." : "Delete"}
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
      
      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0, 0, 0, 0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
          }}
          onClick={cancelDelete}
        >
          <div
            style={{
              background: "#fff",
              borderRadius: 16,
              padding: 24,
              maxWidth: 400,
              width: "90%",
              boxShadow: "0 20px 60px rgba(0, 0, 0, 0.3)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ margin: "0 0 12px 0", fontSize: 20, fontWeight: 700, color: "#0f172a" }}>
              Confirm Delete
            </h3>
            <p style={{ margin: "0 0 24px 0", color: "#64748b", fontSize: 14, lineHeight: 1.6 }}>
              Are you sure you want to delete the scan for <strong>{deleteConfirm.url}</strong>? This action cannot be undone.
            </p>
            <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
              <button
                onClick={cancelDelete}
                style={{
                  padding: "10px 20px",
                  borderRadius: 12,
                  border: "2px solid #e2e8f0",
                  background: "#fff",
                  color: "#64748b",
                  fontWeight: 600,
                  fontSize: 14,
                  cursor: "pointer",
                  transition: "all 0.2s ease",
                }}
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                disabled={deletingId !== null}
                style={{
                  padding: "10px 20px",
                  borderRadius: 12,
                  border: "none",
                  background: "#dc2626",
                  color: "#fff",
                  fontWeight: 600,
                  fontSize: 14,
                  cursor: deletingId !== null ? "not-allowed" : "pointer",
                  opacity: deletingId !== null ? 0.6 : 1,
                  transition: "all 0.2s ease",
                }}
              >
                {deletingId !== null ? "Deleting…" : "Delete Scan"}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

function riskBadgeClass(score) {
  const n = Number(score || 0);
  if (n >= 8) return "badgeHigh";
  if (n >= 5) return "badgeMed";
  return "badgeLow";
}
