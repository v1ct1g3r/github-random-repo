import { useState, useEffect } from "react";
import apiClient from "../api/client";
import { useAuth } from "../context/AuthContext";

const LANGUAGES = [
    "JavaScript",
    "Python",
    "TypeScript",
    "Java",
    "Go",
    "Rust",
    "C++",
    "Ruby",
    "PHP",
];

export default function RepoFinderPage() {
    const [language, setLanguage] = useState("");
    const [repo, setRepo] = useState(null);
    const [status, setStatus] = useState("empty"); // empty | loading | success | error
    const [history, setHistory] = useState([]);
    const [historyLoading, setHistoryLoading] = useState(true);
    const { user, logout } = useAuth();

    const fetchHistory = async () => {
        try {
            const res = await apiClient.get("/api/history");
            setHistory(res.data);
        } catch {
            // Silently ignore — history is a secondary feature, shouldn't
            // block the main repo-finder experience if it fails to load.
        } finally {
            setHistoryLoading(false);
        }
    };

    useEffect(() => {
        fetchHistory();
    }, []);

    const fetchRandomRepo = async (lang) => {
        setStatus("loading");
        try {
            const res = await apiClient.get("/api/random-repo", {
                params: { language: lang },
            });
            setRepo(res.data);
            setStatus("success");
            fetchHistory(); // refresh history since a new entry was just saved
        } catch {
            setStatus("error");
        }
    };

    const handleLanguageChange = (e) => {
        const lang = e.target.value;
        setLanguage(lang);
        if (lang) {
            fetchRandomRepo(lang);
        } else {
            setStatus("empty");
            setRepo(null);
        }
    };

    const handleRetry = () => fetchRandomRepo(language);
    const handleRefresh = () => fetchRandomRepo(language);

    const formatDate = (isoString) => {
        const date = new Date(isoString);
        return date.toLocaleString(undefined, {
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
        });
    };

    return (
        <div className="finder-page">
            <header className="finder-header">
                <h1>GitHub Repository Finder</h1>
                <div className="finder-user">
                    <span>{user?.email}</span>
                    <button onClick={logout}>Log Out</button>
                </div>
            </header>

            <select value={language} onChange={handleLanguageChange}>
                <option value="">Select a Language</option>
                {LANGUAGES.map((lang) => (
                    <option key={lang} value={lang}>
                        {lang}
                    </option>
                ))}
            </select>

            {status === "empty" && (
                <div className="finder-panel finder-empty">
                    Please select a language
                </div>
            )}

            {status === "loading" && (
                <div className="finder-panel finder-loading">
                    Loading, please wait...
                </div>
            )}

            {status === "error" && (
                <div className="finder-panel finder-error-wrap">
                    <p className="finder-error">Error fetching repositories</p>
                    <button className="finder-retry" onClick={handleRetry}>
                        Click to retry
                    </button>
                </div>
            )}

            {status === "success" && repo && (
                <div className="repo-card">
                    <div className="repo-card-top">
                        <a href={repo.url} target="_blank" rel="noreferrer" className="repo-name">
                            {repo.name} ↗
                        </a>
                    </div>
                    <p className="repo-description">{repo.description || "No description provided."}</p>
                    <div className="repo-meta">
                        <span className="repo-lang">
                            <span className="lang-dot amber" /> {repo.language}
                        </span>
                        <span>★ {repo.stars.toLocaleString()}</span>
                    </div>
                </div>
            )}

            {status === "success" && (
                <button className="finder-refresh" onClick={handleRefresh}>
                    Refresh
                </button>
            )}

            <section className="history-section">
                <h2 className="history-title">Search History</h2>

                {historyLoading && (
                    <p className="history-empty">Loading history...</p>
                )}

                {!historyLoading && history.length === 0 && (
                    <p className="history-empty">
                        No searches yet — pick a language above to get started.
                    </p>
                )}

                {!historyLoading && history.length > 0 && (
                    <ul className="history-list">
                        {history.map((item) => (
                            <li key={item.id} className="history-item">
                                <a
                                    href={item.repo_url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="history-repo-name"
                                >
                                    {item.repo_name}
                                </a>
                                <div className="history-item-meta">
                                    <span className="repo-lang">
                                        <span className="lang-dot violet" /> {item.language}
                                    </span>
                                    <span>★ {item.repo_stars?.toLocaleString()}</span>
                                    <span className="history-date">{formatDate(item.viewed_at)}</span>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        </div>
    );
}
