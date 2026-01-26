import React, { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../../lib/api";

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();

  const email = params.get("email") || "";
  const token = params.get("token") || "";

  const hasParams = useMemo(() => !!email && !!token, [email, token]);

  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showPassword2, setShowPassword2] = useState(false);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setErr("");
    setMsg("");

    if (!hasParams) return setErr("Missing token or email in reset link.");
    if (pw.length < 6) return setErr("Password must be at least 6 characters.");
    if (pw !== pw2) return setErr("Passwords do not match.");

    setLoading(true);
    try {
      const res = await api.post("/auth/reset-password", {
        email,
        token,
        new_password: pw,
      });
      setMsg(res.data?.message || "Password reset successfully.");

      // short delay then go login
      setTimeout(() => navigate("/login", { replace: true }), 800);
    } catch (e2) {
      setErr(e2?.response?.data?.error || "Reset failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={containerStyle}>
      <div style={cardStyle}>
        <div style={headerStyle}>
          <h1 style={titleStyle}>🔒 Reset Password</h1>
          {hasParams && (
            <p style={subtitleStyle}>
              Resetting password for: <strong>{email}</strong>
            </p>
          )}
        </div>

        {!hasParams ? (
          <div style={errorBoxStyle}>
            <span style={{ marginRight: 8 }}>⚠️</span>
            Missing token/email. Please request a new reset link.
            <div style={{ marginTop: 12 }}>
              <Link to="/forgot-password" style={linkStyle}>
                Go to Forgot Password
              </Link>
            </div>
          </div>
        ) : (
          <>
            <form onSubmit={submit} style={formStyle}>
              <div style={inputGroupStyle}>
                <label style={labelStyle}>New Password</label>
                <div style={{ position: "relative" }}>
                  <input
                    value={pw}
                    onChange={(e) => setPw(e.target.value)}
                    style={{ ...inputStyle, paddingRight: "45px" }}
                    type={showPassword ? "text" : "password"}
                    placeholder="Minimum 6 characters"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    style={eyeButtonStyle}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? "🙈" : "👁️"}
                  </button>
                </div>
              </div>

              <div style={inputGroupStyle}>
                <label style={labelStyle}>Confirm New Password</label>
                <div style={{ position: "relative" }}>
                  <input
                    value={pw2}
                    onChange={(e) => setPw2(e.target.value)}
                    style={{ ...inputStyle, paddingRight: "45px" }}
                    type={showPassword2 ? "text" : "password"}
                    placeholder="Re-enter your password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword2(!showPassword2)}
                    style={eyeButtonStyle}
                    aria-label={showPassword2 ? "Hide password" : "Show password"}
                  >
                    {showPassword2 ? "🙈" : "👁️"}
                  </button>
                </div>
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
                {loading ? "Resetting..." : "Reset Password"}
              </button>
            </form>

            {msg && (
              <div style={successBoxStyle}>
                <span style={{ marginRight: 8 }}>✅</span>
                {msg}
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
          </>
        )}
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

const eyeButtonStyle = {
  position: "absolute",
  right: "12px",
  top: "50%",
  transform: "translateY(-50%)",
  background: "none",
  border: "none",
  cursor: "pointer",
  padding: "6px",
  color: "#64748b",
  fontSize: "18px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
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
  marginTop: "20px",
  padding: "12px 16px",
  borderRadius: "10px",
  background: "#f0fdf4",
  border: "1px solid #bbf7d0",
  color: "#16a34a",
  fontSize: "14px",
  display: "flex",
  alignItems: "center",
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
