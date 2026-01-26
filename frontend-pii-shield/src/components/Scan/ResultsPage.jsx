import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { useNavigate, useParams } from "react-router-dom";
import AppShell from "../Layout/AppShell";
import { api } from "../../lib/api";
import "./ResultsPage.css";

const API_BASE_URL = "http://127.0.0.1:5000/api";

export default function ResultsPage() {
  const { logId } = useParams();
  const navigate = useNavigate();
  const token = localStorage.getItem("access_token");

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  // Filters
  const [q, setQ] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");
  const [riskFilter, setRiskFilter] = useState("All"); // Low/Medium/High
  const [exporting, setExporting] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setErr("");
      try {
        const res = await axios.get(`${API_BASE_URL}/results/${logId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setData(res.data);

        console.log("Results API response:", res.data);
        console.log("First finding:", res.data.findings?.[0]);
      } catch (e) {
        setErr(
          e?.response?.data?.error ||
            "Failed to load results. Make sure the scan exists and you are logged in."
        );
      } finally {
        setLoading(false);
      }
    };

    if (logId) load();
  }, [logId, token]);
  
  // Close export menu when clicking outside
  useEffect(() => {
    if (!showExportMenu) return;
    
    const handleClickOutside = (event) => {
      const menu = document.getElementById(`export-menu-${logId}`);
      const exportButtonContainer = event.target.closest('div[style*="position: relative"]');
      
      // Don't close if clicking inside the menu or the export button container
      if (menu && menu.contains(event.target)) return;
      if (exportButtonContainer && exportButtonContainer.contains(event.target)) return;
      
      setShowExportMenu(false);
    };
    
    // Use a small delay to avoid closing immediately when opening
    const timeoutId = setTimeout(() => {
      document.addEventListener("click", handleClickOutside, true);
    }, 10);
    
    return () => {
      clearTimeout(timeoutId);
      document.removeEventListener("click", handleClickOutside, true);
    };
  }, [showExportMenu, logId]);

  const findings = data?.findings || [];

  // Backend stable schema helpers
  const typeKey = (f) => f?.type || "Unknown";
  const rawValue = (f) => f?.raw_value ?? "";
  const maskedValue = (f) => f?.masked_value ?? "";
  const confidence = (f) => f?.confidence; // 0..1
  const itemRisk = (f) => f?.item_risk; // numeric weight/score

  const summary = useMemo(() => {
    const total = findings.length;
    const uniqueTypes = new Set(findings.map(typeKey)).size;

    const risk = Number(data?.risk_score ?? 0);
    const riskLevel = riskToLevel(risk);

    return { total, uniqueTypes, risk, riskLevel };
  }, [findings, data]);

  const availableTypes = useMemo(() => {
    const set = new Set(findings.map(typeKey));
    return ["All", ...Array.from(set).sort()];
  }, [findings]);

  const filteredFindings = useMemo(() => {
    const qLower = q.trim().toLowerCase();

    const filtered = findings.filter((f) => {
      const t = typeKey(f);
      const raw = rawValue(f);
      const masked = maskedValue(f);
      const searchable = (raw || masked || "").toString();

      const matchesSearch =
        !qLower ||
        t.toLowerCase().includes(qLower) ||
        searchable.toLowerCase().includes(qLower);

      const matchesType = typeFilter === "All" || t === typeFilter;

      const riskLevel = itemRiskToLevel(itemRisk(f));
      const matchesRisk = riskFilter === "All" || riskLevel === riskFilter;

      return matchesSearch && matchesType && matchesRisk;
    });
    
    // Sort by risk level: High -> Medium -> Low
    // Risk level priority: High = 3, Medium = 2, Low = 1
    const riskPriority = { "High": 3, "Medium": 2, "Low": 1 };
    
    return filtered.sort((a, b) => {
      const riskA = itemRiskToLevel(itemRisk(a));
      const riskB = itemRiskToLevel(itemRisk(b));
      const priorityA = riskPriority[riskA] || 0;
      const priorityB = riskPriority[riskB] || 0;
      
      // Sort by risk priority (descending: High first)
      if (priorityA !== priorityB) {
        return priorityB - priorityA;
      }
      
      // If same risk level, sort by confidence (descending)
      const confA = confidence(a) || 0;
      const confB = confidence(b) || 0;
      return confB - confA;
    });
  }, [findings, q, typeFilter, riskFilter]);

  const handleExport = async (format, useMasked = false) => {
    if (!logId) return;
    
    setExporting(true);
    try {
      const response = await api.get(`/results/${logId}/export/${format}`, {
        params: { masked: useMasked },
        responseType: "blob", // Important for binary files
      });
      
      // Create download link
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      
      // Get filename from Content-Disposition header or use default
      const contentDisposition = response.headers["content-disposition"];
      let filename = `pii_scan_${logId}.${format}`;
      if (contentDisposition) {
        const filenameMatch = contentDisposition.match(/filename="?(.+)"?/i);
        if (filenameMatch) {
          filename = filenameMatch[1];
        }
      }
      
      link.setAttribute("download", filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Export failed:", error);
      alert(`Failed to export ${format.toUpperCase()}: ${error?.response?.data?.error || error.message}`);
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteClick = () => {
    setDeleteConfirm(true);
  };

  const cancelDelete = () => {
    setDeleteConfirm(false);
  };

  const confirmDelete = async () => {
    if (!logId) return;
    
    setDeleting(true);
    setErr("");
    
    try {
      await api.delete(`/scans/${logId}`);
      
      // Navigate to history page after successful deletion
      navigate("/history");
    } catch (e) {
      setErr(e?.response?.data?.error || "Failed to delete scan.");
      setDeleteConfirm(false);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppShell title="PII Detection Results">
      <div className="print-container" style={{ width: "100%", maxWidth: "100%" }}>
        {loading ? (
          <Panel>Loading results…</Panel>
        ) : err ? (
          <Panel danger>
            <div style={{ fontWeight: 800, marginBottom: 6 }}>Error</div>
            <div style={{ marginBottom: 12 }}>{err}</div>
            <button onClick={() => navigate("/scan")} style={btnStyle("#2563eb")}>
              Scan Again
            </button>
          </Panel>
        ) : (
          <>
            {/* Print Header (hidden on screen, visible when printing) */}
            <div className="print-header" style={{ display: "none" }}>
              <h1>PII Detection Results</h1>
              <div className="print-meta">
                <div><strong>URL:</strong> {data?.url}</div>
                <div><strong>Scan Date:</strong> {data?.created_at ? new Date(data.created_at).toLocaleString() : "N/A"}</div>
                <div><strong>Risk Score:</strong> {data?.risk_score || 0}</div>
                <div><strong>PII Items Found:</strong> {findings.length}</div>
              </div>
            </div>

            {/* Header */}
            <Panel overflowVisible={true} className="no-print">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 12,
                  flexWrap: "wrap",
                  position: "relative",
                  overflow: "visible",
                }}
              >
                <div>
                  <div style={{ color: "#64748b", fontSize: 13 }}>Scanned URL</div>
                  <div
                    style={{
                      fontWeight: 800,
                      marginTop: 4,
                      wordBreak: "break-word",
                    }}
                  >
                    {data?.url}
                  </div>
                  <div style={{ color: "#64748b", fontSize: 12, marginTop: 6 }}>
                    Log ID: {logId}
                    {data?.created_at ? ` • ${new Date(data.created_at).toLocaleString()}` : ""}
                  </div>
                </div>

                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                  <button onClick={() => navigate("/dashboard")} style={btnStyle("#0f172a")}>
                    Back to Dashboard
                  </button>
                  <button onClick={() => navigate("/scan")} style={btnStyle("#2563eb")}>
                    New Scan
                  </button>
                  
                  {/* Print Button */}
                  <button
                    onClick={() => window.print()}
                    style={btnStyle("#6366f1")}
                  >
                    🖨️ Print
                  </button>
                  
                  {/* Delete Button */}
                  <button
                    onClick={handleDeleteClick}
                    disabled={deleting}
                    style={{
                      ...btnStyle("#dc2626"),
                      opacity: deleting ? 0.6 : 1,
                      cursor: deleting ? "not-allowed" : "pointer",
                    }}
                  >
                    {deleting ? "Deleting..." : "🗑️ Delete"}
                  </button>
                  
                  {/* Export Dropdown */}
                  <div style={{ position: "relative", display: "inline-block", zIndex: 1001 }}>
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowExportMenu(!showExportMenu);
                      }}
                      disabled={exporting || !findings.length}
                      style={{
                        ...btnStyle("#10b981"),
                        opacity: (exporting || !findings.length) ? 0.6 : 1,
                        cursor: (exporting || !findings.length) ? "not-allowed" : "pointer",
                      }}
                    >
                      {exporting ? "Exporting..." : "📥 Export"}
                    </button>
                    {showExportMenu && (
                    <div
                      id={`export-menu-${logId}`}
                      style={{
                        position: "absolute",
                        top: "calc(100% + 4px)",
                        right: 0,
                        background: "#fff",
                        border: "1px solid #e2e8f0",
                        borderRadius: "8px",
                        boxShadow: "0 4px 12px rgba(0, 0, 0, 0.15)",
                        zIndex: 1002,
                        minWidth: "220px",
                        maxWidth: "280px",
                        padding: "8px 0",
                        overflow: "visible",
                      }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div style={{ padding: "8px 12px 6px 12px", borderBottom: "1px solid #e2e8f0", marginBottom: "4px", fontSize: "12px", color: "#64748b", fontWeight: 600 }}>
                        Export Format:
                      </div>
                      <button
                        onClick={() => {
                          handleExport("csv", false);
                          setShowExportMenu(false);
                        }}
                        style={{
                          width: "100%",
                          padding: "10px 12px",
                          textAlign: "left",
                          border: "none",
                          background: "transparent",
                          cursor: "pointer",
                          borderRadius: "0",
                          fontSize: "14px",
                          color: "#0f172a",
                          display: "block",
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.background = "#f8fafc"}
                        onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}
                      >
                        📄 CSV (Raw Values)
                      </button>
                      <button
                        onClick={() => {
                          handleExport("csv", true);
                          setShowExportMenu(false);
                        }}
                        style={{
                          width: "100%",
                          padding: "10px 12px",
                          textAlign: "left",
                          border: "none",
                          background: "transparent",
                          cursor: "pointer",
                          borderRadius: "0",
                          fontSize: "14px",
                          color: "#0f172a",
                          display: "block",
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.background = "#f8fafc"}
                        onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}
                      >
                        📄 CSV (Masked Values)
                      </button>
                      <button
                        onClick={() => {
                          handleExport("pdf", false);
                          setShowExportMenu(false);
                        }}
                        style={{
                          width: "100%",
                          padding: "10px 12px",
                          textAlign: "left",
                          border: "none",
                          background: "transparent",
                          cursor: "pointer",
                          borderRadius: "0",
                          fontSize: "14px",
                          color: "#0f172a",
                          display: "block",
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.background = "#f8fafc"}
                        onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}
                      >
                        📑 PDF (Raw Values)
                      </button>
                      <button
                        onClick={() => {
                          handleExport("pdf", true);
                          setShowExportMenu(false);
                        }}
                        style={{
                          width: "100%",
                          padding: "10px 12px",
                          textAlign: "left",
                          border: "none",
                          background: "transparent",
                          cursor: "pointer",
                          borderRadius: "0",
                          fontSize: "14px",
                          color: "#0f172a",
                          display: "block",
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.background = "#f8fafc"}
                        onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}
                      >
                        📑 PDF (Masked Values)
                      </button>
                      <button
                        onClick={() => {
                          handleExport("json", false);
                          setShowExportMenu(false);
                        }}
                        style={{
                          width: "100%",
                          padding: "10px 12px",
                          textAlign: "left",
                          border: "none",
                          background: "transparent",
                          cursor: "pointer",
                          borderRadius: "0",
                          fontSize: "14px",
                          color: "#0f172a",
                          display: "block",
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.background = "#f8fafc"}
                        onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}
                      >
                        📋 JSON (Raw Values)
                      </button>
                      <button
                        onClick={() => {
                          handleExport("json", true);
                          setShowExportMenu(false);
                        }}
                        style={{
                          width: "100%",
                          padding: "10px 12px",
                          textAlign: "left",
                          border: "none",
                          background: "transparent",
                          cursor: "pointer",
                          borderRadius: "0",
                          fontSize: "14px",
                          color: "#0f172a",
                          display: "block",
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.background = "#f8fafc"}
                        onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}
                      >
                        📋 JSON (Masked Values)
                      </button>
                    </div>
                    )}
                  </div>
                </div>
              </div>
            </Panel>

            {/* Summary cards */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                gap: 16,
                marginTop: 16,
              }}
            >
              <SummaryCard label="Total PII Instances" value={summary.total} />
              <SummaryCard label="Unique PII Types" value={summary.uniqueTypes} />
              <SummaryCard
                label="Risk Level"
                value={
                  <span style={riskBadgeStyle(summary.risk)}>
                    {summary.riskLevel} ({summary.risk})
                  </span>
                }
              />
            </div>

            {/* Filters + Table */}
            <div style={{ marginTop: 16 }}>
              <Panel>
                <div
                  style={{
                    display: "flex",
                    gap: 12,
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <div style={{ display: "flex", gap: 12, flexWrap: "wrap", flex: 1 }}>
                    <input
                      value={q}
                      onChange={(e) => setQ(e.target.value)}
                      placeholder="Search type or value…"
                      style={inputStyle}
                    />

                    <select
                      value={typeFilter}
                      onChange={(e) => setTypeFilter(e.target.value)}
                      style={inputStyle}
                    >
                      {availableTypes.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>

                    <select
                      value={riskFilter}
                      onChange={(e) => setRiskFilter(e.target.value)}
                      style={inputStyle}
                    >
                      {["All", "Low", "Medium", "High"].map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div style={{ color: "#64748b", fontSize: 13 }}>
                    Showing {filteredFindings.length} / {findings.length}
                  </div>
                </div>

                <div style={{ marginTop: 16, overflow: "auto", borderRadius: 12, border: "1px solid #e2e8f0", boxShadow: "inset 0 2px 4px rgba(0, 0, 0, 0.02)" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 950 }}>
                    <thead>
                      <tr>
                        <th style={thStyle}>Type</th>
                        <th style={thStyle}>Confidence</th>
                        <th style={thStyle}>Masked Value</th>
                        <th style={thStyle}>Raw Value</th>
                        <th style={thStyle}>Item Risk</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredFindings.length === 0 ? (
                        <tr>
                          <td colSpan={5} style={{ padding: "48px 16px", textAlign: "center", color: "#64748b", fontSize: "14px" }}>
                            No results match your filters.
                          </td>
                        </tr>
                      ) : (
                        filteredFindings.map((f, idx) => {
                          const t = typeKey(f);
                          const raw = rawValue(f);
                          const masked = maskedValue(f);
                          const itemRiskLevel = itemRiskToLevel(itemRisk(f));

                          return (
                            <tr 
                              key={idx} 
                              style={{ 
                                borderTop: "1px solid #f1f5f9",
                                transition: "background 0.15s ease",
                              }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.background = "#f8fafc";
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.background = "transparent";
                              }}
                            >
                              <td style={tdStyle}>{t}</td>
                              <td style={tdStyle}>
                                {confidence(f) != null ? (Number(confidence(f)) * 100).toFixed(1) + "%" : "-"}
                              </td>
                              <td style={{ ...tdStyle, fontFamily: "ui-monospace, Menlo, Consolas, monospace", fontSize: 13, color: "#475569" }}>
                                {masked || "-"}
                              </td>
                              <td style={{ ...tdStyle, fontFamily: "ui-monospace, Menlo, Consolas, monospace", fontSize: 13, color: "#475569" }}>
                                {raw || "-"}
                              </td>
                              <td style={tdStyle}>
                                <span style={itemRiskBadgeStyle(itemRiskLevel)}>{itemRiskLevel}</span>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </Panel>
            </div>

            <div style={{ marginTop: 12, color: "#64748b", fontSize: 12 }}>
              Note: Masked values reduce exposure during review. Remove raw value for stricter privacy.
            </div>
          </>
        )}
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
              Are you sure you want to delete the scan for <strong>{data?.url || "this URL"}</strong>? This action cannot be undone.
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
                disabled={deleting}
                style={{
                  padding: "10px 20px",
                  borderRadius: 12,
                  border: "none",
                  background: "#dc2626",
                  color: "#fff",
                  fontWeight: 600,
                  fontSize: 14,
                  cursor: deleting ? "not-allowed" : "pointer",
                  opacity: deleting ? 0.6 : 1,
                  transition: "all 0.2s ease",
                }}
              >
                {deleting ? "Deleting…" : "Delete Scan"}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

/* ---------- UI helpers ---------- */

function Panel({ children, danger, overflowVisible }) {
  return (
    <div
      style={{
        background: danger ? "#fef2f2" : "linear-gradient(135deg, #fff 0%, #f8fafc 100%)",
        border: `1px solid ${danger ? "#fecaca" : "#e2e8f0"}`,
        borderRadius: 16,
        padding: 24,
        boxShadow: "0 4px 12px rgba(15,23,42,.08)",
        position: "relative",
        overflow: overflowVisible ? "visible" : "hidden",
      }}
    >
      {!danger && (
        <div style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: "4px",
          background: "linear-gradient(90deg, #667eea 0%, #764ba2 100%)",
        }} />
      )}
      {children}
    </div>
  );
}

function SummaryCard({ label, value }) {
  return (
    <div
      style={{
        background: "linear-gradient(135deg, #fff 0%, #f8fafc 100%)",
        border: "1px solid #e2e8f0",
        borderRadius: 16,
        padding: 24,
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
        height: "4px",
        background: "linear-gradient(90deg, #667eea 0%, #764ba2 100%)",
      }} />
      <div style={{ color: "#64748b", fontSize: "14px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: "8px" }}>{label}</div>
      <div style={{ fontSize: "32px", fontWeight: 800, marginTop: "4px", color: "#0f172a", lineHeight: "1.2" }}>{value}</div>
    </div>
  );
}

function btnStyle(bg) {
  return {
    padding: "12px 20px",
    borderRadius: 12,
    border: "none",
    background: bg,
    color: "#fff",
    fontWeight: 600,
    fontSize: "14px",
    cursor: "pointer",
    transition: "all 0.2s ease",
    boxShadow: "0 2px 8px rgba(0, 0, 0, 0.15)",
  };
}

const inputStyle = {
  padding: "12px 16px",
  borderRadius: 12,
  border: "2px solid #e2e8f0",
  fontSize: 14,
  minWidth: 220,
  transition: "all 0.2s ease",
  outline: "none",
};

const thStyle = { 
  textAlign: "left", 
  padding: "16px", 
  fontSize: "13px", 
  color: "#334155",
  fontWeight: 700,
  textTransform: "uppercase",
  letterSpacing: "0.5px",
  background: "#f8fafc",
  position: "sticky",
  top: 0,
  zIndex: 1,
};
const tdStyle = { 
  textAlign: "left", 
  padding: "16px", 
  fontSize: "14px", 
  color: "#0f172a",
  borderBottom: "1px solid #f1f5f9",
};

/* ---------- Risk helpers ---------- */

function riskToLevel(riskScore) {
  const n = Number(riskScore || 0);
  if (n >= 8) return "High";
  if (n >= 5) return "Medium";
  if (n > 0) return "Low";
  return "None";
}

// Map backend per-item numeric weight to label.
// Adjust thresholds to your RISK_WEIGHTS scale if needed.
function itemRiskToLevel(itemRisk) {
  const n = Number(itemRisk || 0);
  if (n >= 7) return "High";
  if (n >= 4) return "Medium";
  return "Low";
}

function riskBadgeStyle(riskScore) {
  const n = Number(riskScore || 0);
  if (n >= 8) return { padding: "4px 10px", borderRadius: 999, background: "#fef2f2", color: "#991b1b" };
  if (n >= 5) return { padding: "4px 10px", borderRadius: 999, background: "#fffbeb", color: "#92400e" };
  return { padding: "4px 10px", borderRadius: 999, background: "#ecfeff", color: "#155e75" };
}

function itemRiskBadgeStyle(level) {
  if (level === "High") return { padding: "4px 10px", borderRadius: 999, background: "#fef2f2", color: "#991b1b", fontWeight: 800, fontSize: 12 };
  if (level === "Medium") return { padding: "4px 10px", borderRadius: 999, background: "#fffbeb", color: "#92400e", fontWeight: 800, fontSize: 12 };
  return { padding: "4px 10px", borderRadius: 999, background: "#ecfeff", color: "#155e75", fontWeight: 800, fontSize: 12 };
}

/* ---------- CSV export helper ---------- */

function toCSV(rows) {
  if (!rows.length) return "type,confidence,masked_value,raw_value,item_risk\n";

  const headers = Object.keys(rows[0]);
  const escape = (val) => {
    const s = String(val ?? "");
    if (s.includes('"') || s.includes(",") || s.includes("\n")) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const lines = [headers.join(","), ...rows.map((r) => headers.map((h) => escape(r[h])).join(","))];
  return lines.join("\n");
}
