import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import apiClient from "../api/client";

export default function FavoritesPage() {
    const [favorites, setFavorites] = useState([]);
    const [loading, setLoading] = useState(true);
    const [removingId, setRemovingId] = useState(null);
    const navigate = useNavigate();

    const fetchFavorites = async () => {
        try {
            const res = await apiClient.get("/api/favorites");
            setFavorites(res.data);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchFavorites();
    }, []);

    const handleRemove = async (id) => {
        setRemovingId(id);
        try {
            await apiClient.delete(`/api/favorites/${id}`);
            setFavorites((prev) => prev.filter((f) => f.id !== id));
        } finally {
            setRemovingId(null);
        }
    };

    return (
        <div className="finder-page">
            <header className="finder-header">
                <h1>Favorites</h1>
                <div className="finder-user">
                    <button onClick={() => navigate("/dashboard")}>← Back to Finder</button>
                </div>
            </header>

            {loading && <p className="history-empty">Loading favorites...</p>}

            {!loading && favorites.length === 0 && (
                <div className="finder-panel finder-empty">
                    No favorites saved yet — find a repo you like and hit "Save".
                </div>
            )}

            {!loading && favorites.length > 0 && (
                <ul className="history-list favorites-list">
                    {favorites.map((fav) => (
                        <li key={fav.id} className="history-item favorite-item">
                            <div className="favorite-item-top">
                                <a
                                    href={fav.repo_url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="history-repo-name"
                                >
                                    {fav.repo_name}
                                </a>
                                <button
                                    className="favorite-remove-btn"
                                    onClick={() => handleRemove(fav.id)}
                                    disabled={removingId === fav.id}
                                >
                                    {removingId === fav.id ? "Removing..." : "Remove"}
                                </button>
                            </div>
                            {fav.repo_description && (
                                <p className="repo-description">{fav.repo_description}</p>
                            )}
                            <div className="history-item-meta">
                                <span className="repo-lang">
                                    <span className="lang-dot violet" /> {fav.language}
                                </span>
                                <span className="repo-lang">
                                    <span className="lang-dot green" /> {fav.project_type}
                                </span>
                                <span>★ {fav.repo_stars?.toLocaleString()}</span>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}