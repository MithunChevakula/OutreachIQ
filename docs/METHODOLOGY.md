# OutreachIQ — Methodology Document

**Live Application:** https://outreach-iq-mauve.vercel.app/  
**API Documentation:** https://outreachiq-api-6otu.onrender.com/docs  
**Source Repository:** https://github.com/MithunChevakula/OutreachIQ  

---

## 1. Approach

The core problem OutreachIQ solves is the cold-start friction students, fresh graduates, and early-career builders face when reaching out to founders at Indian startups. Generic cold emails fail because they lack authentic overlap, while manually researching dozens of startups takes hours.

Using Mapped (`mpped.com`) purely as product inspiration for relationship-led networking, I translated the minimal brief into an end-to-end cold-emailing workflow tailored to the Indian startup ecosystem:
1. **Background Capture (`My Profile`):** Accept PDF resumes or manual entry, extract structured facts (education, internships, skills, projects, achievements), and preserve the user's editable profile as the single source of truth.
2. **Startup & Founder Pool (`Discover Startups`):** Curate a source-attributed database of Indian startups across AI, SaaS, FinTech, Developer Tools, HealthTech, EdTech, Robotics, and DeepTech, with multi-facet search/filtering and CSV import.
3. **Explainable Matching (`People & Matches`):** Score and rank founders on a normalized `0–100` scale with transparent per-category weights and human-readable connection reasons.
4. **Grounded Drafting & Safe Testing (`Email Campaigns`):** Generate 80–150 word drafts in four tones (`Professional`, `Friendly`, `Concise`, `Technical`) strictly from verified user and startup facts, support live editing, and lock test sending exclusively to the authenticated user's own email (or downloadable RFC-5322 `.eml` preview).
5. **Lifecycle Tracking (`Outreach Tracker`):** Track statuses (`Not Contacted`, `Draft`, `Ready`, `Sent to Self`, `Sent`, `Replied`, `Follow-up Required`, `Archived`), follow-up dates (supporting both direct `DD-MM-YYYY` typing and a calendar picker), and notes.

---

## 2. Data sourcing

To follow anti-fabrication and terms-of-service boundaries, no sites were aggressively scraped and no founder names or personal emails were guessed. I manually curated and cross-verified **44 Indian startups (45 founder records)** from public, authoritative sources:
- **Official startup websites & leadership/about pages** (e.g., `sarvam.ai`, `hasura.io`, `appsmith.com`, `setu.co`, `qure.ai`, `agnikul.in`, `skyroot.in`).
- **Publicly accessible startup directories** (Y Combinator company directory for YC-backed Indian startups such as Razorpay, Groww, Clueso, ShortLoop, SuperKalam, and Infinity).
- **Public encyclopedic and company references** (Wikipedia and official company LinkedIn URLs).

I prioritized companies where Indian students and fresh graduates actively seek engineering, AI, and product roles—spanning Seed-stage teams (Soket AI, Clueso, ShortLoop, SuperKalam, Infinity), Series A–E scale-ups (Sarvam AI, Neysa, Sprinto, Scrut Automation, Hasura, Pixxel, Agnikul Cosmos), and established category leaders (Postman, BrowserStack, Razorpay, Zerodha, Freshworks, Zoho).

Every record in `data/startups.csv` records `source_url`, `verification_status`, and `date_last_verified`. Whenever a personal founder email is not publicly published, `public_email` is intentionally left blank (`email_type = "Not Publicly Listed"`).

---

## 3. Email-finding method

Finding and verifying founder emails legally at scale requires a layered pipeline rather than guessing `first@domain.com`:

### Legal Email Discovery
1. **First-party published contacts:** Official `/contact`, `/about`, `/press`, `/careers`, and documentation pages (yielding verified published contacts such as `support@sarvam.ai`, `support@hasura.io`, `support@appsmith.com`, `sales@setu.co`, and `support@qure.ai`).
2. **Public developer & community footprints:** Open-source GitHub maintainer commits/profiles (for DevTools founders), conference speaker bios, and official launch posts.
3. **Permitted B2B enrichment APIs (for production scale):** Domain-based lookup providers (such as Apollo, Hunter.io, or Prospeo) or direct LinkedIn outreach when an email is unavailable—respecting opt-out norms and applicable data protection rules for legitimate professional correspondence.

### Email Verification Pipeline
Before marking any address `Verified`, it should pass three non-destructive checks:
1. **Syntax & Disposable Domain Filter:** RFC-5322 validation and disposable domain exclusion.
2. **DNS MX Record Check:** Confirm the domain has active mail exchangers (`dnspython` — free).
3. **Non-Intrusive SMTP / Catch-all Check (`RCPT TO` probe or Verification API):** Verify whether the mail server accepts the recipient without sending an email, explicitly labeling catch-all Google Workspace domains as `Accept-All / Unconfirmed` instead of falsely marking them verified.

### Estimated Cost per 1,000 Founders
- **Open-Source / Self-Hosted Verification Only (DNS MX + official site parsing + SMTP probe):** **\$0 – \$2 per 1,000 founders** (compute/bandwidth only; lower coverage on private personal emails and unconfirmed catch-all domains).
- **Production Enrichment + Verification APIs (e.g., Prospeo/Hunter + MillionVerifier/ZeroBounce):**
  - Enrichment lookup credits (~50–65% founder match rate): ~\$10–\$30 per 1,000 lookups depending on volume tier.
  - Dedicated bounce & catch-all verification: ~\$2–\$8 per 1,000 emails.
  - **Total estimated production cost:** **~\$12–\$38 per 1,000 founders**.

---

## 4. Matching and personalisation

### Weighted Matching Algorithm (0–100)
Each founder/startup contact is scored deterministically against the user's saved profile across six weighted categories:
- **Technical Skills (30%):** Exact and synonym-expanded overlap (e.g., `LLMs` ↔ `Generative AI`, `FastAPI` ↔ `Python`) between user skills/project technologies and startup technologies.
- **Industry Relevance (20%):** Match between preferred industries/career interests and the startup's sector.
- **Project Relevance (20%):** Semantic cosine similarity (Scikit-learn TF-IDF bigrams by default, or Sentence Transformers `all-MiniLM-L6-v2` when `ENABLE_EMBEDDINGS=true`) between user projects and the startup description + founder background.
- **Experience & Education Relevance (15%):** Textual alignment of internships/roles plus shared public academic ecosystem cues where documented.
- **Career Interests & Target Role (10%):** Overlap with target roles and stated career interests.
- **Location Preference (5%):** Indian metro-area normalization (`Delhi NCR` ↔ `Gurugram`/`Noida`, `Bengaluru` ↔ `Bangalore`) and `Remote` support.

### Preventing Hallucinated Personalization
1. **Structured Grounding Only:** The email generator receives an explicit `user_facts_used` and `recipient_facts_used` payload extracted directly from the database—never unverified web claims.
2. **Strict Guardrails + Deterministic Fallback:** When Ollama (`llama3.2`) is running locally, prompts prohibit inventing metrics, degrees, or mutual acquaintances; when Ollama is offline, the deterministic multi-tone template engine constructs emails exclusively from verified fields.
3. **Transparent Fact Attribution:** Every draft displays **Your Facts Used** and **Verified Recipient Facts Used** in the UI so the user can audit every sentence before saving or testing.

---

## 5. Tools and AI used

- **Open-Source LLMs (Optional Local):** Ollama (`llama3.2`) for optional structured resume JSON parsing and email drafting (`\$0` API cost).
- **Open-Source NLP & ML:** `pypdf` for PDF text extraction, `scikit-learn` (`TfidfVectorizer` + `cosine_similarity`) for fast offline similarity, and optional `sentence-transformers` (`all-MiniLM-L6-v2`) via `requirements-ml.txt`.
- **Deterministic Fallbacks:** Custom section/skill/education/project parser and 4-tone email generator ensure full functionality on CPU-only machines and cloud free tiers without Ollama.
- **Development Assistance:** AI coding tools were used to accelerate UI scaffolding, dataset formatting, and test creation, with all endpoints, builds, and live deployed flows verified end-to-end.

---

## 6. Tech stack and architecture

- **Frontend (Deployed on Vercel):** React 18, TypeScript, Vite, Tailwind CSS, Radix UI primitives (shadcn/ui pattern), Lucide React, Recharts.
- **Backend (Deployed on Render):** Python 3.11, FastAPI, Pydantic v2, SQLAlchemy 2.x ORM, `bcrypt` password hashing, `PyJWT` bearer tokens.
- **Database (SQLite locally / Managed PostgreSQL on Render):** 16 relational tables (`users`, `profiles`, `education`, `experience`, `skills`, `projects`, `startups`, `contacts`, `contact_sources`, `matches`, `campaigns`, `campaign_contacts`, `email_drafts`, `outreach_events`, `saved_contacts`, `saved_startups`), with `psycopg[binary]` and automatic `postgres://` URL normalization.
- **Why this stack:** FastAPI + React/TypeScript keeps ML/PDF processing cleanly isolated in Python, renders responsive SaaS charts and editors in the browser, and runs with zero paid API keys.

---

## 7. Costs

### Current Development & Deployed Demo Cost
- **AI & Matching:** **\$0** (Scikit-learn TF-IDF + deterministic parser/templates; optional local Ollama).
- **Hosting & Database:** **\$0/month** on free tiers (Vercel Hobby frontend + Render free web service + Render free PostgreSQL).
- **Test Email Sending:** **\$0** (RFC-5322 `.eml` preview or user's own SMTP credentials).

### Estimated Cost at Scale (e.g., 1,000 Active Users / Month)
- **Frontend (Vercel):** \$0 (Hobby) to \$20/mo (Pro).
- **Backend (Render / Railway / Fly.io):** ~\$7–\$25/mo for an always-on container (free tiers spin down after inactivity and have ephemeral local disks).
- **Managed PostgreSQL (Neon / Supabase / Render Postgres):** \$0 (starter tier) to ~\$15–\$19/mo for production storage, higher connection limits, and automated backups.
- **Optional Hosted Open-Source Inference:** ~\$0.02–\$0.10 per 1,000 generated emails using quantized Llama 3.2 3B/8B.
- **Optional Email Discovery & Verification:** ~\$12–\$38 per 1,000 newly enriched founders (amortized across the shared startup directory).

---

## 8. Limitations and trade-offs

1. **No Live Email Delivery to Founders:** Intentional safety boundary—test sends route exclusively to the authenticated user's own email (or generate `.eml` previews).
2. **Sparse Personal Founder Emails:** Because emails are never fabricated, most contacts display `Not Publicly Listed` and link to the startup website and LinkedIn instead.
3. **Deterministic vs. Local LLM Output:** On cloud free tiers without GPU/Ollama running, drafts are produced by deterministic templates, trading some stylistic variety for guaranteed zero hallucination and fast latency.
4. **Render Free-Tier Cold Starts:** On the free Render tier, the first API request after idle spin-down takes ~30–50 seconds to wake the container.
5. **Text-Based PDF Extraction:** `pypdf` extracts text PDFs cleanly, whereas scanned image PDFs (needing OCR) or complex multi-column layouts may require manual adjustments in `My Profile`.
6. **Manual Outreach Reply Logging:** Replies (`Replied`, `Follow-up Required`) are updated manually by the user rather than synced via Gmail/Outlook OAuth webhooks.

---

## 9. Beyond the product (brownie points)

If I were leading OutreachIQ beyond this MVP:
1. **Opt-In Startup Talent Directory:** Onboard early-stage Indian founders and YC India/alumni teams to publish "Open to Interns / Founding Engineers" tags so candidates reach warm-signal teams.
2. **Safe Gmail / Outlook OAuth Integration:** Send directly from the candidate's own mailbox with automatic bounce/reply detection, daily send caps (preventing spam), and auto-pausing follow-ups.
3. **Live Engineering Signal Enrichment:** Periodically index public GitHub repositories and engineering blogs of listed startups so outreach drafts can reference real, cited technical updates.
4. **Proof-of-Work Snippets:** Allow candidates to attach 1-click live demo links or architecture summaries matched to the startup's stack.
5. **Production Vector & Queue Architecture:** Offload resume parsing and batch matching to async workers (ARQ/Celery + Redis) and store dense embeddings in PostgreSQL `pgvector` for sub-50ms ranking across 10,000+ contacts.
