import React, { useState } from 'react';
import axios from 'axios';
import { useNavigate, Link } from 'react-router-dom';

const API_URL = 'http://127.0.0.1:5000/api/auth'; 

function RegisterPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const navigate = useNavigate();

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    
    try {
      await axios.post(`${API_URL}/register`, {
        email: email,
        password: password,
        role: 'user'
      });
      
      setMsg('Registration successful! Redirecting to login...');
      setTimeout(() => navigate('/login'), 1500);

    } catch (err) {
      setError(err.response?.data?.error || 'Registration failed');
    }
  };

  return (
    <div style={containerStyle}>
      <div style={cardStyle}>
        <div style={headerStyle}>
          <h1 style={titleStyle}>🔒 PII Shield</h1>
          <p style={subtitleStyle}>Create your account to get started.</p>
        </div>

        <form onSubmit={handleRegister} style={formStyle}>
          <div style={inputGroupStyle}>
            <label style={labelStyle}>Email Address</label>
            <input 
              type="email" 
              placeholder="Enter your email" 
              required 
              value={email} 
              onChange={e => setEmail(e.target.value)}
              style={inputStyle}
            />
          </div>

          <div style={inputGroupStyle}>
            <label style={labelStyle}>Password</label>
            <div style={{ position: "relative" }}>
              <input 
                type={showPassword ? "text" : "password"} 
                placeholder="Minimum 6 characters" 
                required 
                value={password} 
                onChange={e => setPassword(e.target.value)}
                style={{ ...inputStyle, paddingRight: "45px" }}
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
            <p style={hintStyle}>Password must be at least 6 characters long</p>
          </div>

          <button 
            type="submit" 
            style={buttonStyle}
          >
            Create Account
          </button>

          {error && (
            <div style={errorBoxStyle}>
              <span style={{ marginRight: 8 }}>⚠️</span>
              {error}
            </div>
          )}

          {msg && (
            <div style={successBoxStyle}>
              <span style={{ marginRight: 8 }}>✅</span>
              {msg}
            </div>
          )}

          <div style={loginLinkStyle}>
            <span style={{ color: "#64748b" }}>Already have an account? </span>
            <Link to="/login" style={linkStyle}>
              Sign in here
            </Link>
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

const hintStyle = {
  fontSize: "12px",
  color: "#94a3b8",
  margin: 0,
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

const successBoxStyle = {
  padding: "12px 16px",
  borderRadius: "10px",
  background: "#f0fdf4",
  border: "1px solid #bbf7d0",
  color: "#16a34a",
  fontSize: "14px",
  display: "flex",
  alignItems: "center",
};

const loginLinkStyle = {
  textAlign: "center",
  marginTop: "8px",
  fontSize: "14px",
};

const linkStyle = {
  color: "#667eea",
  fontSize: "14px",
  textDecoration: "none",
  fontWeight: 600,
};

export default RegisterPage;
