import React, { useEffect, useState } from "react";
import AppShell from "../components/Layout/AppShell";
import { api } from "../lib/api";
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import "./AnalyticsPage.css";

const COLORS = [
  "#667eea",
  "#764ba2",
  "#f093fb",
  "#4facfe",
  "#00f2fe",
  "#43e97b",
  "#fa709a",
  "#fee140",
  "#30cfd0",
  "#a8edea",
];

export default function AnalyticsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  useEffect(() => {
    const loadAnalytics = async () => {
      setLoading(true);
      setErr("");
      try {
        const res = await api.get("/analytics");
        setData(res.data);
      } catch (e) {
        setErr(e?.response?.data?.error || "Failed to load analytics.");
      } finally {
        setLoading(false);
      }
    };
    loadAnalytics();
  }, []);

  if (loading) {
    return (
      <AppShell title="Analytics">
        <div className="analyticsContainer">
          <div className="loadingMessage">Loading analytics...</div>
        </div>
      </AppShell>
    );
  }

  if (err) {
    return (
      <AppShell title="Analytics">
        <div className="analyticsContainer">
          <div className="errorMessage">{err}</div>
        </div>
      </AppShell>
    );
  }

  if (!data) {
    return (
      <AppShell title="Analytics">
        <div className="analyticsContainer">
          <div className="emptyMessage">No data available. Run some scans first!</div>
        </div>
      </AppShell>
    );
  }

  const stats = data.statistics || {};
  const piiTypes = data.piiTypeDistribution || [];
  const riskTrends = data.riskTrends || [];
  const scanFrequency = data.scanFrequency || [];
  const topUrls = data.topUrls || [];

  return (
    <AppShell title="Analytics">
      <div className="analyticsContainer">
        {/* Statistics Cards */}
        <div className="statsGrid">
          <div className="statCard">
            <div className="statLabel">Total Scans</div>
            <div className="statValue">{stats.totalScans || 0}</div>
          </div>
          <div className="statCard">
            <div className="statLabel">Total PII Detected</div>
            <div className="statValue">{stats.totalPII || 0}</div>
          </div>
          <div className="statCard">
            <div className="statLabel">Average Risk Score</div>
            <div className="statValue">{stats.avgRiskScore || 0}</div>
          </div>
          <div className="statCard">
            <div className="statLabel">High Risk Scans</div>
            <div className="statValue">{stats.highRiskScans || 0}</div>
          </div>
        </div>

        {/* Charts Grid */}
        <div className="chartsGrid">
          {/* PII Type Distribution - Pie Chart */}
          <div className="chartCard">
            <h3 className="chartTitle">PII Type Distribution</h3>
            {piiTypes.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={piiTypes}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                    outerRadius={100}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {piiTypes.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="noDataMessage">No PII data available</div>
            )}
          </div>

          {/* Risk Score Trends - Line Chart */}
          <div className="chartCard">
            <h3 className="chartTitle">Risk Score Trends (Last 30 Days)</h3>
            {riskTrends.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={riskTrends}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="avgRisk"
                    stroke="#667eea"
                    strokeWidth={2}
                    name="Average Risk Score"
                  />
                  <Line
                    type="monotone"
                    dataKey="scanCount"
                    stroke="#764ba2"
                    strokeWidth={2}
                    name="Scan Count"
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="noDataMessage">No scan data in the last 30 days</div>
            )}
          </div>

          {/* Scan Frequency - Bar Chart */}
          <div className="chartCard">
            <h3 className="chartTitle">Scan Frequency (Last 7 Days)</h3>
            {scanFrequency.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={scanFrequency}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="count" fill="#667eea" name="Scans" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="noDataMessage">No scan data in the last 7 days</div>
            )}
          </div>

          {/* Top URLs by PII Count - Bar Chart */}
          <div className="chartCard">
            <h3 className="chartTitle">Top 10 URLs by PII Count</h3>
            {topUrls.length > 0 ? (
              <ResponsiveContainer width="100%" height={400}>
                <BarChart data={topUrls} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" />
                  <YAxis dataKey="url" type="category" width={200} />
                  <Tooltip />
                  <Bar dataKey="piiCount" fill="#764ba2" name="PII Items" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="noDataMessage">No URL data available</div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}

