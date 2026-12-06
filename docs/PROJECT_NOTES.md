# OutreachIQ — Project Notes & Deployment Architecture

## Architectural Decisions
1. **PostgreSQL-Ready SQLAlchemy Schema:** Uses standard SQLAlchemy 2.x column types, explicit foreign keys with `CASCADE` / `SET NULL`, unique constraints (`uq_user_contact_match`, `uq_user_contact_outreach`), and `pool_pre_ping=True`. Migrating from local SQLite to managed PostgreSQL (Neon, Supabase, Render Postgres) only requires changing `DATABASE_URL` and adding `psycopg[binary]`.
2. **Zero-Cost, Offline-First AI Resilience:**
   - Resume extraction uses `pypdf` + deterministic section/skill/education/project regex parsing, optionally enhanced by Ollama (`llama3.2`) when running locally.
   - Matching uses Scikit-learn TF-IDF cosine similarity + 6-factor weighted scoring (`30/20/20/15/10/5`), optionally upgraded to `SentenceTransformer('all-MiniLM-L6-v2')` when `ENABLE_EMBEDDINGS=true`.
   - Email generation uses Ollama when reachable (checked via a fast 150ms TCP socket check so offline requests do not hang) or a 4-tone deterministic template engine strictly grounded in profile + sourced startup facts.
3. **Safety Boundaries:**
   - Test-send endpoint (`POST /api/emails/{id}/test-send`) ignores any external address and routes strictly to `current_user.email` (via SMTP if configured, or RFC-5322 `.eml` download fallback).
   - No automated bulk mailing exists.
   - Startup contact records never fabricate founder emails; missing personal emails remain empty and clearly labeled `Not Publicly Listed`.

## Deployment Configuration & Free-Tier Caveats
- **Frontend (Vercel):** Includes [vercel.json](file:///D:/OutreachIQ/frontend/vercel.json). Deploy with Root Directory = `frontend`, Build Command = `npm run build`, Output Directory = `dist`, and environment variable `VITE_API_URL=https://<your-render-service>.onrender.com/api`.
- **Backend + Managed PostgreSQL (Render):** Includes [render.yaml](file:///D:/OutreachIQ/render.yaml) Blueprint defining both the FastAPI service (`outreachiq-api`) and managed PostgreSQL (`outreachiq-db`). `app/database/session.py` automatically normalizes `postgres://` and `postgresql://` URLs to `postgresql+psycopg://`.
- **Containerized (Docker):** Use the root `docker-compose.yml` (`docker compose up --build`) for reproducible local/VPS deployment.
- **Persistent Storage Warning:** Free hosting tiers on Render use ephemeral filesystems that reset on sleep/redeploy. Always use the attached PostgreSQL `DATABASE_URL` in production rather than local SQLite.
