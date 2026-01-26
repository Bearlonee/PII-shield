import React from "react";
import { NavLink, useNavigate } from "react-router-dom";
import "./AppShell.css";

export default function AppShell({ title, children }) {
  const navigate = useNavigate();

  const role = (localStorage.getItem("user_role") || "").toLowerCase();

  const logout = () => {
    // clear everything related to auth/session
    localStorage.removeItem("access_token");
    localStorage.removeItem("user_role");

    // optional: clear any cached scan inputs if you store later
    // localStorage.removeItem("last_scan_url");

    navigate("/login", { replace: true });
  };

  const navClass = ({ isActive }) => `navItem ${isActive ? "active" : ""}`;

  return (
    <div className="appShell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brandIcon">🛡️</div>
          <div>
            <div className="brandName">PII Shield</div>
            <div className="brandSub">
              Security Console{role ? ` • ${role.toUpperCase()}` : ""}
            </div>
          </div>
        </div>

        <nav className="nav">
          <NavLink to="/dashboard" className={navClass}>
            Home
          </NavLink>

          <NavLink to="/scan" className={navClass}>
            Submit URL
          </NavLink>

          <NavLink to="/history" className={navClass}>
            History
          </NavLink>

          <NavLink to="/analytics" className={navClass}>
            Analytics
          </NavLink>

          <NavLink to="/profile" className={navClass}>
            Profile
          </NavLink>

          {/* ✅ RBAC: show admin links only to admins */}
          {role === "admin" && (
            <>
              <NavLink to="/activity-logs" className={navClass}>
                Activity Logs
              </NavLink>
              <NavLink to="/admin" className={({ isActive }) => `navItem admin ${isActive ? "active" : ""}`}>
                Admin Dashboard
              </NavLink>
            </>
          )}

          <button type="button" className="navItem navBtn" onClick={logout}>
            Logout
          </button>
        </nav>
      </aside>

      <main className="main">
        <header className="topbar">
          <h2 className="pageTitle">{title}</h2>
        </header>
        <section className="content">{children}</section>
      </main>
    </div>
  );
}
