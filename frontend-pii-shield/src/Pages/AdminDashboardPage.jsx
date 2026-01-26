import React, { useEffect, useMemo, useState } from "react";
import AppShell from "../components/Layout/AppShell";
import { api } from "../lib/api";

export default function AdminDashboardPage() {
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  // Role update UI state
  const [savingUserId, setSavingUserId] = useState(null);
  const [saveErr, setSaveErr] = useState("");
  
  // Delete user UI state
  const [deletingUserId, setDeletingUserId] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null); // { userId, email }

  // Optional: used to prevent changing your own role
  const myRole = (localStorage.getItem("user_role") || "").toLowerCase();

  const loadAdminData = async () => {
    setLoading(true);
    setErr("");
    setSaveErr("");
    try {
      const [s, u] = await Promise.all([api.get("/admin/stats"), api.get("/admin/users")]);
      setStats(s.data || null);
      setUsers(Array.isArray(u.data) ? u.data : []);
    } catch (e) {
      setErr(e?.response?.data?.error || "Failed to load admin data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const counts = useMemo(() => {
    return {
      totalUsers: stats?.total_users ?? 0,
      totalScans: stats?.total_scans ?? 0,
      totalFindings: stats?.total_findings ?? 0,
      highRisk: stats?.high_risk_scans ?? 0,
    };
  }, [stats]);

  // Optional self-protection: block changing own role by matching email
  // If you want a stronger check, store user id in localStorage after login.
  const myEmail = useMemo(() => {
    // if you store it somewhere, read it here; otherwise this is best-effort only
    return (localStorage.getItem("user_email") || "").toLowerCase();
  }, []);

  const updateRole = async (userId, newRole, userEmail) => {
    setSaveErr("");

    // Optional: prevent self-role change
    if (myEmail && userEmail && myEmail === String(userEmail).toLowerCase()) {
      setSaveErr("For safety, you cannot change your own role while logged in.");
      return;
    }

    setSavingUserId(userId);
    try {
      const res = await api.patch(`/admin/users/${userId}/role`, { role: newRole });

      // Update users list locally
      const updated = res?.data?.user;
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, role: updated?.role || newRole } : u))
      );

      // Reload stats (optional but keeps dashboard accurate)
      const s = await api.get("/admin/stats");
      setStats(s.data || null);
    } catch (e) {
      setSaveErr(e?.response?.data?.error || "Failed to update role.");
    } finally {
      setSavingUserId(null);
    }
  };

  const handleDeleteClick = (userId, userEmail) => {
    setDeleteConfirm({ userId, email: userEmail });
  };

  const cancelDelete = () => {
    setDeleteConfirm(null);
  };

  const confirmDelete = async () => {
    if (!deleteConfirm) return;
    
    const { userId } = deleteConfirm;
    setDeletingUserId(userId);
    setSaveErr("");
    
    try {
      await api.delete(`/admin/users/${userId}`);
      
      // Remove user from list
      setUsers((prev) => prev.filter((u) => u.id !== userId));
      
      // Reload stats
      const s = await api.get("/admin/stats");
      setStats(s.data || null);
      
      setDeleteConfirm(null);
    } catch (e) {
      setSaveErr(e?.response?.data?.error || "Failed to delete user.");
    } finally {
      setDeletingUserId(null);
    }
  };

  return (
    <AppShell title="Admin Dashboard">
      <div style={{ width: "100%", maxWidth: "100%" }}>
        {/* Top actions */}
        <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 12 }}>
          <button onClick={loadAdminData} disabled={loading} style={btnStyle("#2563eb")}>
            {loading ? "Loading…" : "Refresh"}
          </button>
        </div>

        {loading ? (
          <Panel>Loading…</Panel>
        ) : err ? (
          <Panel danger>
            <div style={{ fontWeight: 900, marginBottom: 6 }}>Error</div>
            <div>{err}</div>
          </Panel>
        ) : (
          <>
            {/* Stats */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
                gap: 16,
              }}
            >
              <SummaryCard label="Total Users" value={counts.totalUsers} />
              <SummaryCard label="Total Scans" value={counts.totalScans} />
              <SummaryCard label="Total Findings" value={counts.totalFindings} />
              <SummaryCard label="High Risk Scans" value={counts.highRisk} />
            </div>

            {/* Users */}
            <div style={{ marginTop: 16 }}>
              <Panel>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                  <div style={{ fontWeight: 900 }}>Users</div>
                  <div style={{ color: "#64748b", fontSize: 13 }}>{users.length} users</div>
                </div>

                {saveErr && (
                  <div
                    style={{
                      marginTop: 12,
                      background: "#fef2f2",
                      border: "1px solid #fecaca",
                      color: "#991b1b",
                      borderRadius: 12,
                      padding: 12,
                    }}
                  >
                    {saveErr}
                  </div>
                )}

                <div style={{ marginTop: 16, overflow: "auto", borderRadius: 12, border: "1px solid #e2e8f0", boxShadow: "inset 0 2px 4px rgba(0, 0, 0, 0.02)" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 850 }}>
                    <thead>
                      <tr>
                        <th style={thStyle}>ID</th>
                        <th style={thStyle}>Email</th>
                        <th style={thStyle}>Role</th>
                        <th style={thStyle}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {users.length === 0 ? (
                        <tr>
                          <td colSpan={4} style={{ padding: "48px 16px", textAlign: "center", color: "#64748b", fontSize: "14px" }}>
                            No users found.
                          </td>
                        </tr>
                      ) : (
                        users.map((u) => {
                          const role = String(u.role || "user").toLowerCase();
                          const isSaving = savingUserId === u.id;

                          // Optional: don't allow changing admin → user if you're only testing
                          // Keep enabled for real RBAC demo.
                          const disabled = isSaving || (myRole !== "admin");

                          return (
                            <tr 
                              key={u.id} 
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
                              <td style={tdStyle}>{u.id}</td>
                              <td
                                style={{
                                  ...tdStyle,
                                  fontFamily: "ui-monospace, Menlo, Consolas, monospace",
                                  fontSize: 13,
                                  color: "#475569",
                                }}
                              >
                                {u.email}
                              </td>
                              <td style={tdStyle}>
                                <span style={roleBadgeStyle(role)}>{role}</span>
                              </td>
                              <td style={tdStyle}>
                                <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                                  <select
                                    value={role}
                                    disabled={disabled}
                                    onChange={(e) => updateRole(u.id, e.target.value, u.email)}
                                    style={{
                                      ...selectStyle,
                                      opacity: disabled ? 0.6 : 1,
                                      cursor: disabled ? "not-allowed" : "pointer",
                                    }}
                                    onFocus={(e) => {
                                      if (!disabled) {
                                        e.target.style.borderColor = "#667eea";
                                        e.target.style.boxShadow = "0 0 0 3px rgba(102, 126, 234, 0.1)";
                                      }
                                    }}
                                    onBlur={(e) => {
                                      e.target.style.borderColor = "#e2e8f0";
                                      e.target.style.boxShadow = "none";
                                    }}
                                    title={disabled ? "Not available" : "Change role"}
                                  >
                                    <option value="user">user</option>
                                    <option value="admin">admin</option>
                                  </select>

                                  {isSaving && <span style={{ color: "#64748b", fontSize: 13 }}>Saving…</span>}
                                  
                                  <button
                                    onClick={() => handleDeleteClick(u.id, u.email)}
                                    disabled={deletingUserId === u.id || (myEmail && myEmail === String(u.email).toLowerCase())}
                                    style={{
                                      ...btnStyle("#dc2626"),
                                      padding: "8px 16px",
                                      fontSize: "13px",
                                      opacity: (deletingUserId === u.id || (myEmail && myEmail === String(u.email).toLowerCase())) ? 0.5 : 1,
                                      cursor: (deletingUserId === u.id || (myEmail && myEmail === String(u.email).toLowerCase())) ? "not-allowed" : "pointer",
                                    }}
                                    title={(myEmail && myEmail === String(u.email).toLowerCase()) ? "Cannot delete your own account" : "Delete user"}
                                  >
                                    {deletingUserId === u.id ? "Deleting…" : "Delete"}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                <div style={{ marginTop: 10, color: "#64748b", fontSize: 12 }}>
                  RBAC note: Role changes take effect on the next login (because the JWT token contains the role claim).
                </div>
              </Panel>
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
              Are you sure you want to delete user <strong>{deleteConfirm.email}</strong>? This action cannot be undone and will also delete all their scan history.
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
                disabled={deletingUserId !== null}
                style={{
                  padding: "10px 20px",
                  borderRadius: 12,
                  border: "none",
                  background: "#dc2626",
                  color: "#fff",
                  fontWeight: 600,
                  fontSize: 14,
                  cursor: deletingUserId !== null ? "not-allowed" : "pointer",
                  opacity: deletingUserId !== null ? 0.6 : 1,
                  transition: "all 0.2s ease",
                }}
              >
                {deletingUserId !== null ? "Deleting…" : "Delete User"}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

/* ---------- UI helpers ---------- */

function Panel({ children, danger }) {
  return (
    <div
      style={{
        background: danger ? "#fef2f2" : "linear-gradient(135deg, #fff 0%, #f8fafc 100%)",
        border: `1px solid ${danger ? "#fecaca" : "#e2e8f0"}`,
        borderRadius: 16,
        padding: 24,
        boxShadow: "0 4px 12px rgba(15,23,42,.08)",
        position: "relative",
        overflow: "hidden",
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

function roleBadgeStyle(role) {
  const r = String(role || "").toLowerCase();
  if (r === "admin") return { padding: "4px 10px", borderRadius: 999, background: "#ecfeff", color: "#155e75", fontWeight: 800, fontSize: 12 };
  return { padding: "4px 10px", borderRadius: 999, background: "#f1f5f9", color: "#0f172a", fontWeight: 800, fontSize: 12 };
}

const selectStyle = {
  padding: "10px 14px",
  borderRadius: 12,
  border: "2px solid #e2e8f0",
  fontSize: 14,
  background: "#fff",
  cursor: "pointer",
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
