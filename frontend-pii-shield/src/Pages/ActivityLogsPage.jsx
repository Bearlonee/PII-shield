import React, { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import AppShell from "../components/Layout/AppShell";
import { api } from "../lib/api";
import "./ActivityLogsPage.css";

export default function ActivityLogsPage() {
  const navigate = useNavigate();
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [total, setTotal] = useState(0);
  
  // Filters
  const [actionFilter, setActionFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 50;

  const loadLogs = async () => {
    setLoading(true);
    setErr("");
    try {
      const params = new URLSearchParams();
      if (actionFilter) params.append("action", actionFilter);
      if (dateFrom) params.append("date_from", dateFrom);
      if (dateTo) params.append("date_to", dateTo);
      params.append("limit", itemsPerPage.toString());
      params.append("offset", ((currentPage - 1) * itemsPerPage).toString());

      const res = await api.get(`/activity-logs?${params.toString()}`);
      setLogs(Array.isArray(res.data.logs) ? res.data.logs : []);
      setTotal(res.data.total || 0);
    } catch (e) {
      setErr(e?.response?.data?.error || "Failed to load activity logs.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, [currentPage, actionFilter, dateFrom, dateTo]);

  const handleExport = async () => {
    try {
      const params = new URLSearchParams();
      if (actionFilter) params.append("action", actionFilter);
      if (dateFrom) params.append("date_from", dateFrom);
      if (dateTo) params.append("date_to", dateTo);

      const response = await api.get(`/activity-logs/export?${params.toString()}`, {
        responseType: "blob",
      });

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `activity_logs_${new Date().toISOString().split("T")[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (e) {
      alert(`Failed to export: ${e?.response?.data?.error || e.message}`);
    }
  };

  const actionTypes = useMemo(() => {
    const types = new Set(logs.map((log) => log.action));
    return Array.from(types).sort();
  }, [logs]);

  const totalPages = Math.ceil(total / itemsPerPage);

  const formatDate = (dateString) => {
    if (!dateString) return "-";
    try {
      // Backend sends UTC timestamps (e.g., "2026-01-04T09:37:57Z")
      // new Date() automatically parses UTC and converts to browser's local timezone
      const date = new Date(dateString);
      if (isNaN(date.getTime())) {
        console.warn("Invalid date string:", dateString);
        return "-";
      }
      
      // Format in user's local timezone
      // toLocaleString() automatically uses the browser's timezone settings
      // No need to specify timeZone - it uses the user's system timezone
      return date.toLocaleString("en-US", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      });
    } catch (error) {
      console.error("Error formatting date:", dateString, error);
      return dateString;
    }
  };

  const getActionBadgeClass = (action) => {
    if (action.includes("login")) return "badge badgeSuccess";
    if (action.includes("delete")) return "badge badgeDanger";
    if (action.includes("admin")) return "badge badgeWarning";
    if (action.includes("scan")) return "badge badgeInfo";
    return "badge";
  };

  return (
    <AppShell title="Activity Logs">
      <div className="activityLogsContainer">
        {/* Filters */}
        <div className="filterBar">
          <div className="filterInputs">
            <select
              className="input"
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value);
                setCurrentPage(1);
              }}
              style={{ minWidth: "150px" }}
            >
              <option value="">All Actions</option>
              {actionTypes.map((action) => (
                <option key={action} value={action}>
                  {action.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase())}
                </option>
              ))}
            </select>

            <input
              type="date"
              className="input"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="From Date"
            />

            <input
              type="date"
              className="input"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="To Date"
            />
          </div>

          <div style={{ display: "flex", gap: 10 }}>
            <button onClick={loadLogs} disabled={loading} className="btn btnBlue">
              {loading ? "Loading…" : "Refresh"}
            </button>
            <button onClick={handleExport} className="btn btnGreen">
              📥 Export CSV
            </button>
          </div>
        </div>

        {err && <div className="errorBox">{err}</div>}

        {/* Summary */}
        <div className="summaryBar">
          <div>
            <strong>Total Logs:</strong> {total}
          </div>
          <div>
            <strong>Page:</strong> {currentPage} of {totalPages || 1}
          </div>
        </div>

        {/* Table */}
        <div className="panel">
          <div className="tableWrap">
            {loading ? (
              <div className="loadingMessage">Loading activity logs...</div>
            ) : logs.length === 0 ? (
              <div className="emptyMessage">No activity logs found.</div>
            ) : (
              <table className="table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Timestamp</th>
                    <th>User</th>
                    <th>Action</th>
                    <th>Resource</th>
                    <th>Details</th>
                    <th>IP Address</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log) => (
                    <tr key={log.id}>
                      <td>{log.id}</td>
                      <td className="mono" style={{ fontSize: "12px" }}>
                        {formatDate(log.created_at)}
                      </td>
                      <td>
                        <div>{log.user_email}</div>
                        <div style={{ fontSize: "11px", color: "#64748b" }}>
                          ID: {log.user_id}
                        </div>
                      </td>
                      <td>
                        <span className={getActionBadgeClass(log.action)}>
                          {log.action.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td>
                        {log.resource_type && (
                          <div>
                            <strong>{log.resource_type}</strong>
                            {log.resource_id && ` #${log.resource_id}`}
                          </div>
                        )}
                      </td>
                      <td style={{ maxWidth: "300px", wordBreak: "break-word", fontSize: "12px" }}>
                        {log.details || "-"}
                      </td>
                      <td style={{ fontSize: "11px", color: "#64748b" }}>
                        {log.ip_address || "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="pagination">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="btn"
              >
                Previous
              </button>
              <span>
                Page {currentPage} of {totalPages}
              </span>
              <button
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="btn"
              >
                Next
              </button>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

