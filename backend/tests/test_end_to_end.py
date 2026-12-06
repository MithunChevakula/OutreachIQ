import io
from pathlib import Path
import sys
from fpdf import FPDF
from fastapi.testclient import TestClient
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_DIR))

from app.database.session import Base, get_db
from app.main import app
from app.services.seed_service import seed_initial_data


@pytest.fixture(scope="module")
def client(tmp_path_factory):
    db_file = tmp_path_factory.mktemp("data") / "test_outreachiq.db"
    engine = create_engine(
        f"sqlite:///{db_file.as_posix()}",
        connect_args={"check_same_thread": False},
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    db = TestingSessionLocal()
    try:
        seed_initial_data(db)
    finally:
        db.close()

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()
    engine.dispose()


def _make_sample_resume_pdf() -> bytes:
    pdf = FPDF()
    pdf.add_page()
    pdf.set_font("Helvetica", size=11)
    lines = [
        "Riya Deshmukh",
        "riya.deshmukh@example.com | +91-9876543210",
        "",
        "EDUCATION",
        "IIT Bombay - B.Tech in Computer Science (2022 - 2026) CGPA: 9.1/10",
        "",
        "EXPERIENCE",
        "AI Engineering Intern at Verve Labs | May 2025 - Jul 2025",
        "- Built LLM evaluation pipelines using Python, FastAPI, PyTorch, and Docker.",
        "",
        "PROJECTS",
        "IndicRAG Assistant | Python, FastAPI, React, TypeScript, LLMs",
        "- Built retrieval-augmented generation tool for regional language documents.",
        "",
        "SKILLS",
        "Python, FastAPI, React, TypeScript, PyTorch, LLMs, PostgreSQL, Docker, AWS",
        "",
        "ACHIEVEMENTS",
        "- Winner at National GenAI Hackathon 2025",
    ]
    for line in lines:
        pdf.cell(0, 7, text=line, new_x="LMARGIN", new_y="NEXT")
    return bytes(pdf.output())


def test_full_end_to_end_workflow(client: TestClient):
    # 18. Unauthenticated check
    unauth = client.get("/api/profile")
    assert unauth.status_code == 401

    # 1. User registration
    reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Riya Deshmukh",
            "email": "riya@example.com",
            "password": "password123",
        },
    )
    assert reg.status_code == 201, reg.text
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Duplicate email conflict
    dup = client.post(
        "/api/auth/register",
        json={"full_name": "Riya", "email": "riya@example.com", "password": "password123"},
    )
    assert dup.status_code == 409

    # 2. Login + Auth/me
    bad_login = client.post(
        "/api/auth/login",
        json={"email": "riya@example.com", "password": "wrongpassword"},
    )
    assert bad_login.status_code == 401

    good_login = client.post(
        "/api/auth/login",
        json={"email": "riya@example.com", "password": "password123"},
    )
    assert good_login.status_code == 200
    me = client.get("/api/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["email"] == "riya@example.com"

    # 3 & 4. Resume upload error & valid PDF extraction
    bad_file = client.post(
        "/api/profile/resume",
        headers=headers,
        files={"file": ("notes.txt", b"plain text", "text/plain")},
    )
    assert bad_file.status_code == 400

    fake_pdf = client.post(
        "/api/profile/resume",
        headers=headers,
        files={"file": ("broken.pdf", b"not-a-pdf", "application/pdf")},
    )
    assert fake_pdf.status_code == 400

    pdf_bytes = _make_sample_resume_pdf()
    resume_res = client.post(
        "/api/profile/resume",
        headers=headers,
        files={"file": ("riya_resume.pdf", pdf_bytes, "application/pdf")},
    )
    assert resume_res.status_code == 200, resume_res.text
    extracted_profile = resume_res.json()["profile"]
    skill_names = {s["name"] for s in extracted_profile["skill_items"]}
    assert "Python" in skill_names
    assert "FastAPI" in skill_names
    assert len(extracted_profile["education_items"]) >= 1
    assert len(extracted_profile["project_items"]) >= 1

    # 5. Profile editing
    edit_res = client.put(
        "/api/profile",
        headers=headers,
        json={
            "headline": "CS Undergrad & AI Systems Builder",
            "preferred_industries": ["Generative AI", "Developer Tools"],
            "preferred_locations": ["Bengaluru", "Mumbai"],
            "target_roles": ["Founding Engineer", "AI Engineering Intern"],
        },
    )
    assert edit_res.status_code == 200
    assert edit_res.json()["completion_score"] >= 70

    # 6 & 7. Startup database loading, search, filtering, and CSV import
    all_startups = client.get("/api/startups", headers=headers)
    assert all_startups.status_code == 200
    assert len(all_startups.json()) >= 40

    genai_startups = client.get("/api/startups?industry=Generative%20AI&location=Bengaluru", headers=headers)
    assert genai_startups.status_code == 200
    assert any(s["name"] == "Sarvam AI" for s in genai_startups.json())

    csv_payload = (
        "startup_name,website,industry,description,headquarters,founded_year,company_stage,technologies,founder_name,founder_designation,source_url,verification_status,date_last_verified\n"
        'TestImportAI,https://testimport.example,Generative AI,"Test imported AI company.",Bengaluru,2025,Seed,"Python, LLMs",Asha Nair,Co-Founder,https://testimport.example,Verified Company & Founder,2026-12-06\n'
    )
    imp_res = client.post(
        "/api/startups/import",
        headers=headers,
        files={"file": ("extra.csv", csv_payload.encode("utf-8"), "text/csv")},
    )
    assert imp_res.status_code == 200
    assert imp_res.json()["startups_added"] == 1

    # 8. Contact profile display & non-fabricated email check
    contacts_res = client.get("/api/contacts?q=Sarvam", headers=headers)
    assert contacts_res.status_code == 200
    sarvam_contact = contacts_res.json()[0]
    contact_detail = client.get(f"/api/contacts/{sarvam_contact['id']}", headers=headers)
    assert contact_detail.status_code == 200
    assert len(contact_detail.json()["sources"]) >= 1

    # Save contact toggle
    save_c = client.post(f"/api/contacts/{sarvam_contact['id']}/save", headers=headers)
    assert save_c.status_code == 200 and save_c.json()["saved"] is True

    # 9 & 10. Match score calculation & explanations
    recalc = client.post("/api/matches/recalculate", headers=headers)
    assert recalc.status_code == 200
    assert recalc.json()["matches_updated"] >= 40

    matches_res = client.get("/api/matches", headers=headers)
    assert matches_res.status_code == 200
    top_match = matches_res.json()[0]
    assert 0 <= top_match["score"] <= 100
    assert len(top_match["reasons"]) >= 1
    assert "technical_skills" in top_match["breakdown"]

    # 11, 12, 13. Email generation, editing, saving drafts
    gen_res = client.post(
        "/api/emails/generate",
        headers=headers,
        json={"contact_id": top_match["contact_id"], "tone": "Technical"},
    )
    assert gen_res.status_code == 201, gen_res.text
    draft = gen_res.json()
    word_count = len(draft["body"].split())
    assert 60 <= word_count <= 170
    assert len(draft["personalization_facts"]["user_facts_used"]) >= 1

    upd_draft = client.put(
        f"/api/emails/{draft['id']}",
        headers=headers,
        json={"subject": "Edited Subject Line", "status": "Ready"},
    )
    assert upd_draft.status_code == 200
    assert upd_draft.json()["subject"] == "Edited Subject Line"
    assert upd_draft.json()["status"] == "Ready"

    # 17. Test email safety restrictions (MUST go only to riya@example.com)
    test_send = client.post(f"/api/emails/{draft['id']}/test-send", headers=headers)
    assert test_send.status_code == 200
    assert test_send.json()["recipient_email"] == "riya@example.com"
    assert "To: riya@example.com" in test_send.json()["eml_content"]

    # 14. Campaign creation & status update
    camp_res = client.post(
        "/api/campaigns",
        headers=headers,
        json={
            "name": "GenAI Founders Sprint",
            "goal": "Coffee chats with AI founders",
            "target_role": "AI Engineer",
            "tone": "Professional",
            "contact_ids": [top_match["contact_id"]],
        },
    )
    assert camp_res.status_code == 201
    camp_id = camp_res.json()["id"]
    pause_res = client.put(f"/api/campaigns/{camp_id}", headers=headers, json={"status": "Paused"})
    assert pause_res.status_code == 200
    assert pause_res.json()["status"] == "Paused"

    # 15. Outreach status updates
    outreach_list = client.get("/api/outreach", headers=headers)
    assert outreach_list.status_code == 200
    assert len(outreach_list.json()) >= 1
    ev_id = outreach_list.json()[0]["id"]
    ev_upd = client.put(
        f"/api/outreach/{ev_id}",
        headers=headers,
        json={"status": "Follow-up Required", "notes": "Follow up next Tuesday"},
    )
    assert ev_upd.status_code == 200
    assert ev_upd.json()["status"] == "Follow-up Required"

    # 16. Dashboard statistics
    stats_res = client.get("/api/dashboard/stats", headers=headers)
    assert stats_res.status_code == 200
    stats = stats_res.json()
    assert stats["total_startups"] >= 45
    assert stats["generated_drafts"] >= 1
    assert stats["test_emails_sent"] >= 1
    assert stats["follow_ups_pending"] == 1

    # 18. User isolation: demo user cannot see Riya's draft or outreach
    demo_res = client.post("/api/auth/demo")
    assert demo_res.status_code == 200
    demo_headers = {"Authorization": f"Bearer {demo_res.json()['access_token']}"}
    demo_draft_access = client.put(
        f"/api/emails/{draft['id']}",
        headers=demo_headers,
        json={"subject": "Tamper attempt"},
    )
    assert demo_draft_access.status_code == 404

    # Delete draft works for owner
    del_res = client.delete(f"/api/emails/{draft['id']}", headers=headers)
    assert del_res.status_code == 200
