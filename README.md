# OutreachIQ

> **Find the right people. Build meaningful connections.**

OutreachIQ is an open-source, AI-powered networking and cold-emailing platform designed for students, fresh graduates, and builders looking to connect with founders and leaders at Indian startups.

Built with **React + TypeScript + Tailwind CSS**, **FastAPI + SQLAlchemy (SQLite / PostgreSQL-ready)**, **Scikit-learn TF-IDF / Sentence Transformers**, and **Ollama** (with deterministic Python fallbacks so zero paid API keys are required).

---

## Key Features

- **Authentication & User Isolation:** Register, Sign In, JWT bearer auth, `bcrypt` password hashing, plus a one-click **Demo Workspace** (`demo@outreachiq.app`).
- **Profile & PDF Resume Intelligence:** Upload a PDF resume (`pypdf` + optional Ollama `llama3.2` structuring) to extract education, internships/experience, skills, projects, and achievements, then review and edit everything manually.
- **Indian Startup Database (`44` Startups, `45` Contacts):** Curated, source-referenced startups across Generative AI, Artificial Intelligence, SaaS, FinTech, Developer Tools, HealthTech, EdTech, Robotics, and DeepTech, plus CSV import.
- **Explainable 6-Factor Matching Engine (0–100):** Scores and ranks every founder across Technical Skills (30%), Industry Relevance (20%), Project Relevance (20%), Experience & Education (15%), Career Interests (10%), and Location Preference (5%) with transparent per-category breakdowns.
- **Personalized Cold Email Studio:** Generates 80–150 word grounded drafts in 4 tones (`Professional`, `Friendly`, `Concise`, `Technical`), attributes exact user & recipient facts used, and supports editing, copying, saving, and discarding.
- **Safe Test-Send & `.eml` Preview:** Never contacts real founders during assignment/testing; test sends are locked strictly to your own authenticated email address (via SMTP when configured, or downloadable RFC-5322 `.eml` preview otherwise).
- **Outreach Tracker & Analytics:** Track every contact across statuses (`Not Contacted`, `Draft`, `Ready`, `Sent to Self`, `Sent`, `Replied`, `Follow-up Required`, `Archived`) with Recharts pipeline visualizations, follow-up dates, and notes.

---

## Project Structure

```text
OutreachIQ/
├── backend/
│   ├── app/
│   │   ├── api/            # FastAPI routers (auth, profile, startups, contacts, matches, emails, campaigns, outreach, dashboard)
│   │   ├── core/           # Config & bcrypt/JWT security
│   │   ├── database/       # SQLAlchemy engine & session setup
│   │   ├── models/         # 16 relational ORM tables
│   │   ├── schemas/        # Pydantic v2 request/response schemas
│   │   ├── services/       # Resume parser, matching engine, email & seed services
│   │   └── main.py         # FastAPI entry point + lifespan seeding
│   ├── tests/
│   │   └── test_end_to_end.py
│   ├── Dockerfile
│   ├── requirements.txt
│   └── requirements-ml.txt # Optional sentence-transformers support
├── frontend/
│   ├── src/
│   │   ├── components/     # UI primitives & ContactProfileModal
│   │   ├── hooks/          # AuthContext & ToastProvider
│   │   ├── layouts/        # AppShell (Sidebar + Topbar)
│   │   ├── pages/          # Auth, Overview, Profile, Discover Startups, People & Matches, Campaigns, Tracker, Settings
│   │   ├── services/       # Typed REST API client
│   │   ├── types/          # TypeScript interfaces
│   │   └── utils/
│   ├── Dockerfile
│   └── package.json
├── data/
│   └── startups.csv        # 44 verified Indian startups & 45 founder records with source URLs
├── scripts/
│   └── seed_database.py    # Idempotent database initialization & seeding
├── docs/
│   ├── METHODOLOGY.md      # Product & engineering judgment write-up
│   ├── TESTING.md          # Automated & live browser test results
│   └── PROJECT_NOTES.md    # Architecture & deployment notes
├── .env.example
├── .gitignore
├── docker-compose.yml
└── start.ps1               # Windows local startup helper
```

---

## Quick Start (Local Development)

### 1. Environment Setup
Copy `.env.example` to `.env` if you want to customize settings (works out of the box with SQLite and zero API keys).

### 2. Backend (FastAPI)
```bash
cd backend
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
python ..\scripts\seed_database.py
uvicorn app.main:app --reload --port 8000
```
API docs will be available at `http://127.0.0.1:8000/docs`.

### 3. Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```
Open `http://127.0.0.1:5173/` and click **Launch Local Demo Account** (or register a new account).

### 4. Optional Local AI (Ollama / Sentence Transformers)
- **Ollama:** Install Ollama and run `ollama pull llama3.2`. OutreachIQ automatically detects `http://localhost:11434` and uses `llama3.2` for resume structuring and email drafting, falling back immediately to its deterministic Python engine if Ollama is absent.
- **Embeddings:** Install `pip install -r backend/requirements-ml.txt` and set `ENABLE_EMBEDDINGS=true` in `.env` to upgrade TF-IDF similarity to `all-MiniLM-L6-v2`.

---

## Running Tests

```bash
cd backend
pytest -v
```

---

## Documentation

- [Methodology Document](docs/METHODOLOGY.md)
- [Testing Report](docs/TESTING.md)
- [Project & Deployment Notes](docs/PROJECT_NOTES.md)
