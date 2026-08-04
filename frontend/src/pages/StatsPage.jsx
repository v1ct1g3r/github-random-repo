import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    PieChart,
    Pie,
    Cell,
    Legend,
} from "recharts";
import apiClient from "../api/client";

const COLORS = ["#E3B341", "#7C6FE3", "#3FB950", "#F2A0A0", "#5FB3E3", "#E88AC4"];

function aggregateBy(history, field) {
    const counts = {};
    history.forEach((item) => {
        const key = item[field] || "Unknown";
        counts[key] = (counts[key] || 0) + 1;
    });
    return Object.entries(counts)
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count);
}

export default function StatsPage() {
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();

    useEffect(() => {
        apiClient
            .get("/api/history")
            .then((res) => setHistory(res.data))
            .finally(() => setLoading(false));
    }, []);

    const languageData = aggregateBy(history, "language");
    const typeData = aggregateBy(history, "project_type");
    const totalSearches = history.length;
    const totalStars = history.reduce((sum, item) => sum + (item.repo_stars || 0), 0);
    const avgStars = totalSearches ? Math.round(totalStars / totalSearches) : 0;

    return (
        <div className="finder-page">
            <header className="finder-header">
                <h1>Search Stats</h1>
                <div className="finder-user">
                    <button onClick={() => navigate("/dashboard")}>← Back to Finder</button>
                </div>
            </header>

            {loading && <p className="history-empty">Loading stats...</p>}

            {!loading && totalSearches === 0 && (
                <div className="finder-panel finder-empty">
                    No search history yet — go find some repos first.
                </div>
            )}

            {!loading && totalSearches > 0 && (
                <>
                    <div className="stats-summary">
                        <div className="stats-summary-card">
                            <span className="stats-number">{totalSearches}</span>
                            <span className="stats-label">Total Searches</span>
                        </div>
                        <div className="stats-summary-card">
                            <span className="stats-number">{languageData.length}</span>
                            <span className="stats-label">Languages Explored</span>
                        </div>
                        <div className="stats-summary-card">
                            <span className="stats-number">{avgStars.toLocaleString()}</span>
                            <span className="stats-label">Avg. Stars Found</span>
                        </div>
                    </div>

                    <div className="chart-card">
                        <h2 className="chart-title">Searches by Language</h2>
                        <ResponsiveContainer width="100%" height={240}>
                            <BarChart data={languageData}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#2A2E3D" />
                                <XAxis dataKey="name" stroke="#9297A8" fontSize={12} />
                                <YAxis stroke="#9297A8" fontSize={12} allowDecimals={false} />
                                <Tooltip
                                    contentStyle={{
                                        background: "#1B1E29",
                                        border: "1px solid #2A2E3D",
                                        borderRadius: 8,
                                        color: "#EDEDF0",
                                    }}
                                />
                                <Bar dataKey="count" fill="#E3B341" radius={[4, 4, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>

                    <div className="chart-card">
                        <h2 className="chart-title">Searches by Project Type</h2>
                        <ResponsiveContainer width="100%" height={280}>
                            <PieChart>
                                <Pie
                                    data={typeData}
                                    dataKey="count"
                                    nameKey="name"
                                    cx="50%"
                                    cy="45%"
                                    outerRadius={85}
                                >
                                    {typeData.map((_, index) => (
                                        <Cell key={index} fill={COLORS[index % COLORS.length]} />
                                    ))}
                                </Pie>
                                <Tooltip
                                    contentStyle={{
                                        background: "#1B1E29",
                                        border: "1px solid #2A2E3D",
                                        borderRadius: 8,
                                        color: "#EDEDF0",
                                    }}
                                />
                                <Legend
                                    layout="horizontal"
                                    verticalAlign="bottom"
                                    wrapperStyle={{ fontSize: 12, color: "#9297A8" }}
                                />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                </>
            )}
        </div>
    );
}