import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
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

const PROJECT_TYPES = [
    "Web Framework",
    "CLI Tool",
    "Machine Learning",
    "Game Development",
    "Database",
    "DevOps",
    "API / Backend",
    "Testing",
];

export default function RepoFinderPage() {
    const [language, setLanguage] = useState("");
    const [projectType, setProjectType] = useState("");
    const [repo, setRepo] = useState(null);
    const [status, setStatus] = useState("empty"); // empty | loading | success | error
    const [errorMessage, setErrorMessage] = useState("");
    const [history, setHistory] = useState([]);
    const [historyLoading, setHistoryLoading] = useState(true);
    const [favoriteState, setFavoriteState] = useState("idle"); // idle | saving | saved | error
    const [favoriteIds, setFavoriteIds] = useState(new Set()); // repo_names already favorited
    const { user, logout } = useAuth();

    const fetchHistory = async () => {
        try {
            const res = await apiClient.get("/api/history");
            setHistory(res.data);
        } catch {
            // History is secondary — don't block the main experience if it fails.
        } finally {
            setHistoryLoading(false);
        }
    };

    const fetchFavoriteNames = async () => {
        try {
            const res = await apiClient.get("/api/favorites");
            setFavoriteIds(new Set(res.data.map((f) => f.repo_name)));
        } catch {
            // Non-critical — worst case the button just doesn't show "saved" state
        }
    };

    useEffect(() => {
        fetchHistory();
        fetchFavoriteNames();
    }, []);

    const fetchRandomRepo = async (lang, type) => {
        setStatus("loading");
        setFavoriteState("idle");
        try {
            const res = await apiClient.get("/api/random-repo", {
                params: { language: lang, project_type: type },
            });
            setRepo(res.data);
            setStatus("success");
            fetchHistory();
        } catch (err) {
            setErrorMessage(err.response?.data?.error || "Error fetching repositories");
            setStatus("error");
        }
    };

    // Only search once BOTH filters are selected
    const maybeFetch = (lang, type) => {
        if (lang && type) {
            fetchRandomRepo(lang, type);
        } else {
            setStatus("empty");
            setRepo(null);
        }
    };

    const handleLanguageChange = (e) => {
        const lang = e.target.value;
        setLanguage(lang);
        maybeFetch(lang, projectType);
    };

    const handleProjectTypeChange = (e) => {
        const type = e.target.value;
        setProjectType(type);
        maybeFetch(language, type);
    };

    const handleRetry = () => fetchRandomRepo(language, projectType);
    const handleRefresh = () => fetchRandomRepo(language, projectType);

    const handleSaveFavorite = async () => {
        if (!repo) return;
        setFavoriteState("saving");
        try {
            await apiClient.post("/api/favorites", {
                repo_name: repo.name,
                repo_url: repo.url,
                repo_description: repo.description,
                repo_stars: repo.stars,
                language: repo.language,
                project_type: repo.project_type,
            });
            setFavoriteIds((prev) => new Set(prev).add(repo.name));
            setFavoriteState("saved");
        } catch (err) {
            // 409 means it was already saved — treat that as success too
            if (err.response?.status === 409) {
                setFavoriteIds((prev) => new Set(prev).add(repo.name));
                setFavoriteState("saved");
            } else {
                setFavoriteState("error");
            }
        }
    };

    const isCurrentRepoFavorited = repo && favoriteIds.has(repo.name);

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
                    <Link to="/favorites" className="stats-link">Favorites</Link>
                    <Link to="/stats" className="stats-link">Stats</Link>
                    <button onClick={logout}>Log Out</button>
                </div>
            </header>

            <div className="finder-filters">
                <select value={language} onChange={handleLanguageChange}>
                    <option value="">Select a Language</option>
                    {LANGUAGES.map((lang) => (
                        <option key={lang} value={lang}>
                            {lang}
                        </option>
                    ))}
                </select>

                <select value={projectType} onChange={handleProjectTypeChange}>
                    <option value="">Select a Project Type</option>
                    {PROJECT_TYPES.map((type) => (
                        <option key={type} value={type}>
                            {type}
                        </option>
                    ))}
                </select>
            </div>

            {status === "empty" && (
                <div className="finder-panel finder-empty">
                    Please select a language and a project type
                </div>
            )}

            {status === "loading" && (
                <div className="finder-panel finder-loading">
                    Loading, please wait...
                </div>
            )}

            {status === "error" && (
                <div className="finder-panel finder-error-wrap">
                    <p className="finder-error">{errorMessage}</p>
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
                        <button
                            className={`favorite-btn ${isCurrentRepoFavorited ? "favorited" : ""}`}
                            onClick={handleSaveFavorite}
                            disabled={favoriteState === "saving" || isCurrentRepoFavorited}
                            title={isCurrentRepoFavorited ? "Saved to favorites" : "Save to favorites"}
                        >
                            {isCurrentRepoFavorited ? "★ Saved" : "☆ Save"}
                        </button>
                    </div>
                    <p className="repo-description">{repo.description || "No description provided."}</p>
                    <div className="repo-meta">
                        <span className="repo-lang">
                            <span className="lang-dot amber" /> {repo.language}
                        </span>
                        <span className="repo-lang">
                            <span className="lang-dot violet" /> {repo.project_type}
                        </span>
                        <span>★ {repo.stars.toLocaleString()}</span>
                    </div>
                    <div className="repo-extra-meta">
                        <span>⚠️ {repo.open_issues ?? "—"} open issues</span>
                        <span>🕒 Updated {formatDate(repo.last_updated)}</span>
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
                        No searches yet — pick a language and project type above to get started.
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
                                    <span className="repo-lang">
                                        <span className="lang-dot green" /> {item.project_type}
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