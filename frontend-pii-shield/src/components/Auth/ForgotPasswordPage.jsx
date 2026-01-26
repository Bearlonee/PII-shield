import React, { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [resetLink, setResetLink] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErr("");
    setMsg("");
    setResetLink("");

    try {
      const res = await api.post("/auth/forgot-password", { email });
      setMsg(res.data?.message || "If that email exists, a reset link has been sent to your email.");
      
      // Show reset link if provided (for FYP demo - email may fail due to network restrictions)
      if (res.data?.reset_link) {
        setResetLink(res.data.reset_link);
      }
    } catch (e2) {
      console.error("Forgot password error:", e2);
      
      // Handle timeout errors
      if (e2?.code === "ECONNABORTED" || e2?.message?.includes("timeout")) {
        setErr("Request timed out. The server may be starting up (this can take ~30 seconds on free tier). Please try again in a moment.");
      } 
      // Handle network errors (backend not reachable)
      else if (e2?.code === "ERR_NETWORK" || e2?.message?.includes("Network Error")) {
        setErr("Cannot connect to server. The backend may be starting up. Please wait a moment and try again.");
      }
      // Handle other errors
      else {
        setErr(e2?.response?.data?.error || "Request failed. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={containerStyle}>
      <div style={cardStyle}>
        <div style={headerStyle}>
          <h1 style={titleStyle}>🔒 Forgot Password</h1>
          <p style={subtitleStyle}>
            Enter your email address. If an account exists, you will receive a password reset link via email.
          </p>
        </div>

        <form onSubmit={submit} style={formStyle}>
          <div style={inputGroupStyle}>
            <label style={labelStyle}>Email Address</label>
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              style={inputStyle}
              placeholder="you@example.com"
              type="email"
              required
            />
          </div>

          <button 
            type="submit" 
            style={{
              ...buttonStyle,
              opacity: loading ? 0.7 : 1,
              cursor: loading ? "not-allowed" : "pointer",
            }}
            disabled={loading}
          >
            {loading ? "Sending..." : "Send Reset Link"}
          </button>
        </form>

        {msg && (
          <div style={successBoxStyle}>
            <div style={{ display: "flex", alignItems: "center", marginBottom: 12 }}>
              <span style={{ fontSize: 24, marginRight: 12 }}>📧</span>
              <div>
                <div style={{ fontWeight: 600, marginBottom: 4, fontSize: "16px" }}>Check Your Email</div>
                <div style={{ fontSize: "14px", color: "#475569" }}>{msg}</div>
              </div>
            </div>
            <div style={infoBoxStyle}>
              <strong style={{ display: "block", marginBottom: 8 }}>Important:</strong>
              <ul style={{ margin: "0 0 0 20px", padding: 0, fontSize: "13px" }}>
                <li>Check your inbox and spam/junk folder</li>
                <li>The reset link expires in 15 minutes</li>
                <li>If you don't receive an email, verify the email address is correct</li>
              </ul>
            </div>
            {resetLink && (
              <div style={devBoxStyle}>
                <div style={{ fontSize: "12px", color: "#92400e", marginBottom: 6, fontWeight: 600 }}>
                  🔗 Reset Link (FYP Demo):
                </div>
                <div style={{ fontSize: "12px", color: "#78350f", marginBottom: 8 }}>
                  Email delivery may fail due to network restrictions. Use this link to reset your password:
                </div>
                <a 
                  href={resetLink} 
                  style={devLinkStyle}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {resetLink}
                </a>
                <div style={{ fontSize: "11px", color: "#92400e", marginTop: 8, fontStyle: "italic" }}>
                  Note: This link expires in 15 minutes.
                </div>
              </div>
            )}
          </div>
        )}

        {err && (
          <div style={errorBoxStyle}>
            <span style={{ marginRight: 8 }}>⚠️</span>
            {err}
          </div>
        )}

        <div style={backLinkStyle}>
          <Link to="/login" style={linkStyle}>
            ← Back to Login
          </Link>
        </div>
      </div>
    </div>
  );
}

// Modern, full-screen styles
const containerStyle = {
  position: "fixed",
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  width: "100vw",
  height: "100vh",
  minHeight: "100vh",
  display: "flex",
  justifyContent: "center",
  alignItems: "center",
  background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
  padding: "20px",
  margin: 0,
  overflow: "auto",
  boxSizing: "border-box",
};

const cardStyle = {
  width: "100%",
  maxWidth: "480px",
  background: "white",
  borderRadius: "20px",
  boxShadow: "0 20px 60px rgba(0, 0, 0, 0.3)",
  padding: "40px",
};

const headerStyle = {
  textAlign: "center",
  marginBottom: "32px",
};

const titleStyle = {
  fontSize: "32px",
  fontWeight: 700,
  color: "#1e293b",
  margin: "0 0 8px 0",
};

const subtitleStyle = {
  fontSize: "14px",
  color: "#64748b",
  margin: 0,
  lineHeight: "1.5",
};

const formStyle = {
  display: "flex",
  flexDirection: "column",
  gap: "20px",
};

const inputGroupStyle = {
  display: "flex",
  flexDirection: "column",
  gap: "8px",
};

const labelStyle = {
  fontSize: "14px",
  fontWeight: 600,
  color: "#334155",
};

const inputStyle = {
  padding: "14px 16px",
  borderRadius: "12px",
  border: "2px solid #e2e8f0",
  fontSize: "15px",
  transition: "all 0.2s",
  outline: "none",
  width: "100%",
  boxSizing: "border-box",
};

const buttonStyle = {
  padding: "14px",
  borderRadius: "12px",
  border: "none",
  background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
  color: "white",
  fontSize: "16px",
  fontWeight: 600,
  cursor: "pointer",
  transition: "all 0.2s",
  marginTop: "8px",
};

const successBoxStyle = {
  marginTop: "24px",
  padding: "20px",
  borderRadius: "12px",
  background: "#ecfeff",
  border: "1px solid #a5f3fc",
  color: "#155e75",
};

const infoBoxStyle = {
  marginTop: "12px",
  padding: "12px",
  background: "#f0f9ff",
  borderRadius: "8px",
  fontSize: "13px",
  color: "#0c4a6e",
};

const devBoxStyle = {
  marginTop: "12px",
  padding: "12px",
  background: "#fef3c7",
  borderRadius: "8px",
};

const devLinkStyle = {
  fontSize: "11px",
  wordBreak: "break-all",
  color: "#2563eb",
  textDecoration: "none",
};

const errorBoxStyle = {
  marginTop: "20px",
  padding: "12px 16px",
  borderRadius: "10px",
  background: "#fef2f2",
  border: "1px solid #fecaca",
  color: "#dc2626",
  fontSize: "14px",
  display: "flex",
  alignItems: "center",
};

const backLinkStyle = {
  marginTop: "24px",
  textAlign: "center",
  fontSize: "14px",
};

const linkStyle = {
  color: "#667eea",
  fontSize: "14px",
  textDecoration: "none",
  fontWeight: 500,
};
