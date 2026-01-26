import { Routes, Route, Navigate } from "react-router-dom";

import LoginPage from "./components/Auth/LoginPage";
import RegisterPage from "./components/Auth/RegisterPage";
import ScanPage from "./components/Scan/ScanPage";
import ResultsPage from "./components/Scan/ResultsPage";
import DashboardPage from "./Pages/DashboardPage";
import HistoryPage from "./Pages/HistoryPage";
import AnalyticsPage from "./Pages/AnalyticsPage";
import ActivityLogsPage from "./Pages/ActivityLogsPage";
import ProfilePage from "./Pages/ProfilePage";

// ✅ add this import (make sure the file exists)
import AdminDashboardPage from "./Pages/AdminDashboardPage";

import ForgotPasswordPage from "./components/Auth/ForgotPasswordPage";
import ResetPasswordPage from "./components/Auth/ResetPasswordPage";


function RequireAuth({ children }) {
  const token = localStorage.getItem("access_token");
  if (!token) return <Navigate to="/login" replace />;
  return children;
}

// ✅ Admin-only guard
function RequireAdmin({ children }) {
  const token = localStorage.getItem("access_token");
  const role = localStorage.getItem("user_role");

  if (!token) return <Navigate to="/login" replace />;
  if (role !== "admin") return <Navigate to="/dashboard" replace />;

  return children;
}

export default function App() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />


      {/* Protected */}
      <Route
        path="/dashboard"
        element={
          <RequireAuth>
            <DashboardPage />
          </RequireAuth>
        }
      />

      <Route
        path="/scan"
        element={
          <RequireAuth>
            <ScanPage />
          </RequireAuth>
        }
      />

      <Route
        path="/results/:logId"
        element={
          <RequireAuth>
            <ResultsPage />
          </RequireAuth>
        }
      />

      <Route
        path="/history"
        element={
          <RequireAuth>
            <HistoryPage />
          </RequireAuth>
        }
      />

      <Route
        path="/analytics"
        element={
          <RequireAuth>
            <AnalyticsPage />
          </RequireAuth>
        }
      />

      {/* Admin only */}
      <Route
        path="/activity-logs"
        element={
          <RequireAdmin>
            <ActivityLogsPage />
          </RequireAdmin>
        }
      />

      <Route
        path="/profile"
        element={
          <RequireAuth>
            <ProfilePage />
          </RequireAuth>
        }
      />

      {/* ✅ Admin */}
      <Route
        path="/admin"
        element={
          <RequireAdmin>
            <AdminDashboardPage />
          </RequireAdmin>
        }
      />

      {/* Default */}
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
