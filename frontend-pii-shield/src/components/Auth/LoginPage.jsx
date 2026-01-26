import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { api } from "../../lib/api";

function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await api.post("/auth/login", {
        email,
        password,
      });

      const { access_token, user } = response.data;

      if (!access_token) {
        setError("Login failed: access_token not returned by server.");
        return;
      }

      // ✅ store token
      localStorage.setItem("access_token", access_token);

      // ✅ store user info (useful for RBAC + admin safety)
      if (user?.role) localStorage.setItem("user_role", user.role);
      else localStorage.removeItem("user_role");

      if (user?.email) localStorage.setItem("user_email", user.email);
      else localStorage.removeItem("user_email");

      if (user?.id != null) localStorage.setItem("user_id", String(user.id));
      else localStorage.removeItem("user_id");

      // ✅ redirect
      navigate("/dashboard", { replace: true });
    } catch (err) {
      console.error("Login error:", err);
      console.error("Error response:", err?.response);
      console.error("Error data:", err?.response?.data);
      
      // Check if it's a network error (backend not running)
      if (err?.code === "ERR_NETWORK" || err?.message?.includes("Network Error")) {
        setError("Cannot connect to server. Please make sure the backend is running on port 5000.");
      } else {
        const msg =
          err?.response?.data?.error ||
          err?.response?.data?.message ||
          "Login failed. Please check your credentials.";
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={containerStyle}>
      <div style={cardStyle}>
        <div style={headerStyle}>
          <h1 style={titleStyle}>🔒 PII Shield</h1>
          <p style={subtitleStyle}>Welcome back! Please sign in to your account.</p>
        </div>

        <form onSubmit={handleLogin} style={formStyle}>
          <div style={inputGroupStyle}>
            <label style={labelStyle}>Email Address</label>
            <input
              type="email"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              style={inputStyle}
              required
            />
          </div>

          <div style={inputGroupStyle}>
            <label style={labelStyle}>Password</label>
            <div style={{ position: "relative" }}>
              <input
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{ ...inputStyle, paddingRight: "45px" }}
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

          <div style={forgotPasswordStyle}>
            <Link to="/forgot-password" style={linkStyle}>
              Forgot password?
            </Link>
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{
              ...buttonStyle,
              opacity: loading ? 0.7 : 1,
              cursor: loading ? "not-allowed" : "pointer",
            }}
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>

          {error && (
            <div style={errorBoxStyle}>
              <span style={{ marginRight: 8 }}>⚠️</span>
              {error}
            </div>
          )}

          <div style={registerLinkStyle}>
            <span style={{ color: "#64748b" }}>Don't have an account? </span>
            <span
              onClick={() => navigate("/register")}
              style={{ ...linkStyle, cursor: "pointer", fontWeight: 600 }}
            >
              Register here
            </span>
          </div>
        </form>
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
  maxWidth: "450px",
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

const forgotPasswordStyle = {
  textAlign: "right",
  marginTop: "-8px",
};

const linkStyle = {
  color: "#667eea",
  fontSize: "14px",
  textDecoration: "none",
  fontWeight: 500,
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

const errorBoxStyle = {
  padding: "12px 16px",
  borderRadius: "10px",
  background: "#fef2f2",
  border: "1px solid #fecaca",
  color: "#dc2626",
  fontSize: "14px",
  display: "flex",
  alignItems: "center",
};

const registerLinkStyle = {
  textAlign: "center",
  marginTop: "8px",
  fontSize: "14px",
};

export default LoginPage;
