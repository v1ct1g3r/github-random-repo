# GitHub Repository Finder

A full-stack web application that helps developers discover GitHub repositories filtered by **programming language** and **project category** (web frameworks, CLI tools, machine learning, DevOps, and more) — going beyond a single random pick to surface genuinely relevant projects.

Built with **React**, **Flask**, and **Supabase**, featuring multi-provider authentication, a secure backend intermediary to the GitHub API, persistent per-user search history, a saved-favorites system, and a stats dashboard.

---

## Features

- **Multi-provider authentication** — Email/Password, Google OAuth, and GitHub OAuth
- **Dual-filter repository discovery** — combine language + project type for targeted results
- **Favorites system** — save and remove repos, scoped per user
- **Stats dashboard** — visualize your search history by language and project type
- **Persistent search history** — every search is saved and displayed in real time
- **Row Level Security (RLS)** — every user can only ever read/write their own data, enforced at the database level
- **Custom UI design** — no templates, built from scratch with a cohesive visual identity
- **CI/CD deployment** — separate frontend/backend services on Vercel, auto-deployed on every push

---

## Architecture

```mermaid
flowchart TD
    subgraph Client["React Frontend (Vite)"]
        UI[Repo Finder UI]
        AuthCtx[Auth Context]
    end

    subgraph Backend["Flask Backend (REST API)"]
        MW[JWT Verification Middleware]
        EP1["/api/random-repo"]
        EP2["/api/history"]
        EP3["/api/favorites"]
    end

    subgraph Supabase["Supabase"]
        Auth[Supabase Auth]
        DB[(PostgreSQL + RLS Policies)]
    end

    GH[GitHub Search API]

    UI -->|"Email/Password login"| Backend
    UI -->|"OAuth login (Google/GitHub)"| Auth
    AuthCtx -->|"access_token"| MW
    MW -->|"verify token"| Auth
    EP1 -->|"query repos"| GH
    EP1 -->|"insert (user-scoped)"| DB
    EP2 -->|"select (user-scoped)"| DB
    EP3 -->|"insert/select/delete (user-scoped)"| DB
```

**Why this shape:**
- The backend never trusts a request at face value — every protected route re-verifies the JWT against Supabase before doing anything.
- OAuth redirects (Google/GitHub) are handled directly between the browser and Supabase — Flask never sees third-party credentials, only the resulting session token.
- All database access from Flask uses a **user-scoped client** (the caller's token, not a generic service key), so Row Level Security policies apply correctly and a user can never read or modify another user's data — even if the backend code had a bug.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React (Vite), React Router, Recharts |
| Backend | Flask, Python |
| Auth & Database | Supabase (Auth + PostgreSQL) |
| External API | GitHub Search API |
| Deployment | Vercel (separate frontend/backend projects) |

---

## Getting Started

### Prerequisites
- Node.js 18+
- Python 3.10+
- A [Supabase](https://supabase.com) project
- A [GitHub Personal Access Token](https://github.com/settings/tokens) (optional, raises API rate limits)

### Backend setup

```bash
cd backend
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

Create `backend/.env`:
```
SUPABASE_URL=your-supabase-url
SUPABASE_KEY=your-supabase-anon-key
FLASK_SECRET_KEY=your-random-secret
GITHUB_TOKEN=your-github-token
```

Run it:
```bash
python app.py
```

### Frontend setup

```bash
cd frontend
npm install
```

Create `frontend/.env`:
```
VITE_API_URL=http://localhost:5000
VITE_SUPABASE_URL=your-supabase-url
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

Run it:
```bash
npm run dev
```

### Database setup

Run the SQL migrations in `docs/schema.sql` (or your Supabase SQL Editor) to create the `search_history` and `favorites` tables with their RLS policies.

---

## API Endpoints

| Method | Endpoint | Description | Auth required |
|---|---|---|---|
| POST | `/api/register` | Create a new account | No |
| POST | `/api/login` | Log in with email/password | No |
| GET | `/api/me` | Get current authenticated user | Yes |
| GET | `/api/random-repo` | Get a random repo by language + project type | Yes |
| GET | `/api/history` | Get the user's search history | Yes |
| GET | `/api/favorites` | Get the user's saved favorites | Yes |
| POST | `/api/favorites` | Save a repo as a favorite | Yes |
| DELETE | `/api/favorites/<id>` | Remove a saved favorite | Yes |

---

## Security Notes

- All protected endpoints verify the Supabase JWT on every request via a custom `@require_auth` decorator.
- Database writes use a **user-scoped Supabase client** (built from the caller's own token), not a generic key — so Row Level Security policies are enforced on every insert, select, and delete.
- Environment variables (API keys, secrets) are never committed to the repository.

---

## License

This project was built for educational purposes as part of coursework at Universidad Iberoamericana (UNIBE).
