from flask import Flask, jsonify, request
from flask_cors import CORS
from supabase import create_client, Client
from dotenv import load_dotenv
from functools import wraps
import os
import requests
import random

load_dotenv()

app = Flask(__name__)
app.secret_key = os.getenv("FLASK_SECRET_KEY")

CORS(
    app,
    supports_credentials=True,
    origins=["http://localhost:5173", "https://github-random-repo-frontend.vercel.app"],
)

GITHUB_TOKEN = os.getenv("GITHUB_TOKEN")
SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")
supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)


def require_auth(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        auth_header = request.headers.get("Authorization")

        if not auth_header or not auth_header.startswith("Bearer "):
            return jsonify({"error": "Missing or invalid authorization header"})

        token = auth_header.split(" ")[1]

        try:
            user_response = supabase.auth.get_user(token)
            request.user = user_response.user
        except Exception as e:
            return jsonify({"error": "Invalid or expired token"}), 401

        return f(*args, **kwargs)

    return decorated


@app.route("/api/me", methods=["GET"])
@require_auth
def me():
    return jsonify({"id": request.user.id, "email": request.user.email}), 200


@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({"status": "ok", "supabase_connected": bool(supabase)})


@app.route("/api/register", methods=["POST"])
def register():
    data = request.get_json()
    email = data.get("email")
    password = data.get("password")

    if not email or not password:
        return jsonify({"error": "Email and password are required"}), 400

    try:
        result = supabase.auth.sign_up({"email": email, "password": password})
        return (
            jsonify(
                {
                    "message": "User registered. Please check your email to confirm.",
                    "user": result.user.model_dump() if result.user else None,
                }
            ),
            201,
        )
    except Exception as e:
        return jsonify({"error": str(e)}), 400


@app.route("/api/login", methods=["POST"])
def login():
    data = request.get_json()
    email = data.get("email")
    password = data.get("password")

    if not email or not password:
        return jsonify({"error": "Email and password are required"}), 400

    try:
        result = supabase.auth.sign_in_with_password(
            {"email": email, "password": password}
        )
        return (
            jsonify(
                {
                    "access_token": result.session.access_token,
                    "refresh_token": result.session.access_token,
                    "refresh_token": result.session.refresh_token,
                    "user": result.user.model_dump(),
                }
            ),
            200,
        )
    except Exception as e:
        return jsonify({"error": "Invalid credentials"}), 401


def get_user_scoped_client(token):
    """Creates a Supabase client that acts AS the authenticated user,
    so Row Level Security policies apply correctly (instead of using
    the generic anon key)."""
    client = create_client(SUPABASE_URL, SUPABASE_KEY)
    client.postgrest.auth(token)
    return client


PROJECT_TYPE_TOPICS = {
    "Web Framework": "web-framework",
    "CLI Tool": "cli",
    "Machine Learning": "machine-learning",
    "Game Development": "game-engine",
    "Database": "database",
    "DevOps": "devops",
    "API / Backend": "api",
    "Testing": "testing",
}


@app.route("/api/random-repo", methods=["GET"])
@require_auth
def random_repo():
    language = request.args.get("language")
    project_type = request.args.get("project_type")

    if not language or not project_type:
        return jsonify({"error": "Language and project type are required"}), 400

    topic = PROJECT_TYPE_TOPICS.get(project_type)
    if not topic:
        return jsonify({"error": "Invalid project type"}), 400

    headers = {"Accept": "application/vnd.github+json"}
    if GITHUB_TOKEN:
        headers["Authorization"] = f"Bearer {GITHUB_TOKEN}"

    params = {
        "q": f"language:{language} topic:{topic}",
        "sort": "stars",
        "order": "desc",
        "per_page": 30,
        "page": random.randint(1, 5),
    }

    try:
        gh_response = requests.get(
            "https://api.github.com/search/repositories",
            headers=headers,
            params=params,
        )
        gh_response.raise_for_status()
        items = gh_response.json().get("items", [])
    except requests.RequestException:
        return jsonify({"error": "Error fetching repositories from GitHub"}), 502

    if not items:
        return (
            jsonify(
                {
                    "error": f"No repositories found for {language} + {project_type}. Try a different combination."
                }
            ),
            404,
        )

    repo = random.choice(items)

    repo_data = {
        "name": repo["full_name"],
        "url": repo["html_url"],
        "description": repo.get("description"),
        "stars": repo["stargazers_count"],
        "language": language,
        "project_type": project_type,
        "open_issues": repo.get("open_issues_count"),
        "last_updated": repo.get("pushed_at"),
    }

    token = request.headers.get("Authorization").split(" ")[1]
    user_supabase = get_user_scoped_client(token)
    user_supabase.table("search_history").insert(
        {
            "user_id": request.user.id,
            "language": language,
            "project_type": project_type,
            "repo_name": repo_data["name"],
            "repo_url": repo_data["url"],
            "repo_description": repo_data["description"],
            "repo_stars": repo_data["stars"],
        }
    ).execute()

    return jsonify(repo_data), 200


@app.route("/api/history", methods=["GET"])
@require_auth
def history():
    token = request.headers.get("Authorization").split(" ")[1]
    user_supabase = get_user_scoped_client(token)

    result = (
        user_supabase.table("search_history")
        .select("*")
        .order("viewed_at", desc=True)
        .limit(20)
        .execute()
    )
    return jsonify(result.data), 200


@app.route("/api/favorites", methods=["GET"])
@require_auth
def get_favorites():
    token = request.headers.get("Authorization").split(" ")[1]
    user_supabase = get_user_scoped_client(token)

    result = (
        user_supabase.table("favorites")
        .select("*")
        .order("created_at", desc=True)
        .execute()
    )
    return jsonify(result.data), 200


@app.route("/api/favorites", methods=["POST"])
@require_auth
def add_favorite():
    data = request.get_json()
    required_fields = ["repo_name", "repo_url", "language", "project_type"]
    if not all(data.get(field) for field in required_fields):
        return jsonify({"error": "Missing required repo data"}), 400

    token = request.headers.get("Authorization").split(" ")[1]
    user_supabase = get_user_scoped_client(token)

    try:
        result = (
            user_supabase.table("favorites")
            .insert(
                {
                    "user_id": request.user.id,
                    "repo_name": data["repo_name"],
                    "repo_url": data["repo_url"],
                    "repo_description": data.get("repo_description"),
                    "repo_stars": data.get("repo_stars"),
                    "language": data["language"],
                    "project_type": data["project_type"],
                }
            )
            .execute()
        )
        return jsonify(result.data[0]), 201
    except Exception as e:
        # Most likely cause: duplicate favorite (unique constraint)
        return jsonify({"error": "This repo is already in your favorites"}), 409


@app.route("/api/favorites/<favorite_id>", methods=["DELETE"])
@require_auth
def remove_favorite(favorite_id):
    token = request.headers.get("Authorization").split(" ")[1]
    user_supabase = get_user_scoped_client(token)

    user_supabase.table("favorites").delete().eq("id", favorite_id).execute()
    return jsonify({"message": "Favorite removed"}), 200


if __name__ == "__main__":
    app.run(debug=True, port=5000)
