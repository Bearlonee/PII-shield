import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppShell from "../components/Layout/AppShell";
import { api } from "../lib/api";

export default function ProfilePage() {
  const navigate = useNavigate();
  
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  
  // Form states
  const [email, setEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  
  // Update states
  const [updatingEmail, setUpdatingEmail] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    setLoading(true);
    setErr("");
    try {
      const res = await api.get("/profile");
      setProfile(res.data);
      setEmail(res.data.email || "");
    } catch (e) {
      setErr(e?.response?.data?.error || "Failed to load profile.");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateEmail = async (e) => {
    e.preventDefault();
    if (!email || email === profile?.email) return;
    
    setUpdatingEmail(true);
    setErr("");
    setSuccessMsg("");
    
    try {
      const res = await api.patch("/profile", { email });
      setProfile(res.data.user);
      setSuccessMsg("Email updated successfully!");
      
      // Update localStorage if email changed
      if (res.data.user.email) {
        localStorage.setItem("user_email", res.data.user.email);
      }
      
      setTimeout(() => setSuccessMsg(""), 3000);
    } catch (e) {
      setErr(e?.response?.data?.error || "Failed to update email.");
    } finally {
      setUpdatingEmail(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setErr("");
    setSuccessMsg("");
    
    if (!currentPassword || !newPassword || !confirmPassword) {
      setErr("All password fields are required.");
      return;
    }
    
    if (newPassword.length < 6) {
      setErr("New password must be at least 6 characters long.");
      return;
    }
    
    if (newPassword !== confirmPassword) {
      setErr("New passwords do not match.");
      return;
    }
    
    if (currentPassword === newPassword) {
      setErr("New password must be different from current password.");
      return;
    }
    
    setChangingPassword(true);
    
    try {
      await api.post("/profile/change-password", {
        current_password: currentPassword,
        new_password: newPassword,
      });
      
      setSuccessMsg("Password changed successfully!");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      
      setTimeout(() => setSuccessMsg(""), 3000);
    } catch (e) {
      setErr(e?.response?.data?.error || "Failed to change password.");
    } finally {
      setChangingPassword(false);
    }
  };

  if (loading) {
    return (
      <AppShell title="Profile">
        <Panel>Loading profile...</Panel>
      </AppShell>
    );
  }

  return (
    <AppShell title="Profile & Settings">
      <div style={{ width: "100%", maxWidth: "100%" }}>
        {err && (
          <Panel danger>
            <div style={{ fontWeight: 800, marginBottom: 6 }}>Error</div>
            <div>{err}</div>
          </Panel>
        )}
        
        {successMsg && (
          <Panel style={{ background: "#f0fdf4", border: "1px solid #86efac" }}>
            <div style={{ fontWeight: 800, marginBottom: 6, color: "#166534" }}>Success</div>
            <div style={{ color: "#166534" }}>{successMsg}</div>
          </Panel>
        )}

        {/* Profile Information */}
        <Panel>
          <h3 style={{ margin: "0 0 20px 0", fontSize: "20px", fontWeight: 700, color: "#0f172a" }}>
            Profile Information
          </h3>
          
          <div style={{ marginBottom: "24px" }}>
            <div style={{ color: "#64748b", fontSize: "14px", marginBottom: "8px", fontWeight: 600 }}>
              User ID
            </div>
            <div style={{ fontSize: "16px", color: "#0f172a" }}>{profile?.id}</div>
          </div>
          
          <div style={{ marginBottom: "24px" }}>
            <div style={{ color: "#64748b", fontSize: "14px", marginBottom: "8px", fontWeight: 600 }}>
              Role
            </div>
            <div>
              <span style={{
                padding: "4px 10px",
                borderRadius: 999,
                background: profile?.role === "admin" ? "#ecfeff" : "#f1f5f9",
                color: profile?.role === "admin" ? "#155e75" : "#0f172a",
                fontWeight: 800,
                fontSize: 12,
                textTransform: "uppercase"
              }}>
                {profile?.role || "user"}
              </span>
            </div>
          </div>
        </Panel>

        {/* Update Email */}
        <Panel style={{ marginTop: "16px" }}>
          <h3 style={{ margin: "0 0 20px 0", fontSize: "20px", fontWeight: 700, color: "#0f172a" }}>
            Update Email Address
          </h3>
          
          <form onSubmit={handleUpdateEmail}>
            <div style={{ marginBottom: "16px" }}>
              <label style={{ display: "block", marginBottom: "8px", color: "#64748b", fontSize: "14px", fontWeight: 600 }}>
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={updatingEmail}
                required
                style={{
                  width: "100%",
                  maxWidth: "400px",
                  padding: "12px 16px",
                  borderRadius: "12px",
                  border: "2px solid #e2e8f0",
                  fontSize: "14px",
                  outline: "none",
                  transition: "all 0.2s ease",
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
            </div>
            
            <button
              type="submit"
              disabled={updatingEmail || !email || email === profile?.email}
              style={{
                ...btnStyle("#2563eb"),
                opacity: (updatingEmail || !email || email === profile?.email) ? 0.6 : 1,
                cursor: (updatingEmail || !email || email === profile?.email) ? "not-allowed" : "pointer",
              }}
            >
              {updatingEmail ? "Updating..." : "Update Email"}
            </button>
          </form>
        </Panel>

        {/* Change Password */}
        <Panel style={{ marginTop: "16px" }}>
          <h3 style={{ margin: "0 0 20px 0", fontSize: "20px", fontWeight: 700, color: "#0f172a" }}>
            Change Password
          </h3>
          
          <form onSubmit={handleChangePassword}>
            <div style={{ marginBottom: "16px" }}>
              <label style={{ display: "block", marginBottom: "8px", color: "#64748b", fontSize: "14px", fontWeight: 600 }}>
                Current Password
              </label>
              <div style={{ position: "relative", maxWidth: "400px" }}>
                <input
                  type={showCurrentPassword ? "text" : "password"}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  disabled={changingPassword}
                  required
                  style={{
                    width: "100%",
                    padding: "12px 16px",
                    paddingRight: "48px",
                    borderRadius: "12px",
                    border: "2px solid #e2e8f0",
                    fontSize: "14px",
                    outline: "none",
                    transition: "all 0.2s ease",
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
                  type="button"
                  onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                  style={{
                    position: "absolute",
                    right: "12px",
                    top: "50%",
                    transform: "translateY(-50%)",
                    background: "transparent",
                    border: "none",
                    cursor: "pointer",
                    fontSize: "18px",
                    color: "#64748b",
                  }}
                >
                  {showCurrentPassword ? "👁️" : "👁️‍🗨️"}
                </button>
              </div>
            </div>
            
            <div style={{ marginBottom: "16px" }}>
              <label style={{ display: "block", marginBottom: "8px", color: "#64748b", fontSize: "14px", fontWeight: 600 }}>
                New Password
              </label>
              <div style={{ position: "relative", maxWidth: "400px" }}>
                <input
                  type={showNewPassword ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  disabled={changingPassword}
                  required
                  style={{
                    width: "100%",
                    padding: "12px 16px",
                    paddingRight: "48px",
                    borderRadius: "12px",
                    border: "2px solid #e2e8f0",
                    fontSize: "14px",
                    outline: "none",
                    transition: "all 0.2s ease",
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
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  style={{
                    position: "absolute",
                    right: "12px",
                    top: "50%",
                    transform: "translateY(-50%)",
                    background: "transparent",
                    border: "none",
                    cursor: "pointer",
                    fontSize: "18px",
                    color: "#64748b",
                  }}
                >
                  {showNewPassword ? "👁️" : "👁️‍🗨️"}
                </button>
              </div>
              <div style={{ fontSize: "12px", color: "#64748b", marginTop: "4px" }}>
                Must be at least 6 characters long
              </div>
            </div>
            
            <div style={{ marginBottom: "16px" }}>
              <label style={{ display: "block", marginBottom: "8px", color: "#64748b", fontSize: "14px", fontWeight: 600 }}>
                Confirm New Password
              </label>
              <div style={{ position: "relative", maxWidth: "400px" }}>
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  disabled={changingPassword}
                  required
                  style={{
                    width: "100%",
                    padding: "12px 16px",
                    paddingRight: "48px",
                    borderRadius: "12px",
                    border: "2px solid #e2e8f0",
                    fontSize: "14px",
                    outline: "none",
                    transition: "all 0.2s ease",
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
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  style={{
                    position: "absolute",
                    right: "12px",
                    top: "50%",
                    transform: "translateY(-50%)",
                    background: "transparent",
                    border: "none",
                    cursor: "pointer",
                    fontSize: "18px",
                    color: "#64748b",
                  }}
                >
                  {showConfirmPassword ? "👁️" : "👁️‍🗨️"}
                </button>
              </div>
            </div>
            
            <button
              type="submit"
              disabled={changingPassword || !currentPassword || !newPassword || !confirmPassword}
              style={{
                ...btnStyle("#dc2626"),
                opacity: (changingPassword || !currentPassword || !newPassword || !confirmPassword) ? 0.6 : 1,
                cursor: (changingPassword || !currentPassword || !newPassword || !confirmPassword) ? "not-allowed" : "pointer",
              }}
            >
              {changingPassword ? "Changing..." : "Change Password"}
            </button>
          </form>
        </Panel>
      </div>
    </AppShell>
  );
}

/* ---------- UI helpers ---------- */

function Panel({ children, danger, style }) {
  return (
    <div
      style={{
        background: danger ? "#fef2f2" : "linear-gradient(135deg, #fff 0%, #f8fafc 100%)",
        border: `1px solid ${danger ? "#fecaca" : "#e2e8f0"}`,
        borderRadius: 16,
        padding: 24,
        boxShadow: "0 4px 12px rgba(15,23,42,.08)",
        position: "relative",
        overflow: "visible",
        ...style,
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

