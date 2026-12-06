from email.message import EmailMessage
import json
import smtplib
from typing import Any, Dict, List, Optional, Tuple

import httpx

from app.core.config import settings
from app.models.models import Contact, Match, Profile, User
from app.services.ollama_helper import is_ollama_reachable


def check_ollama_available() -> bool:
    if not is_ollama_reachable():
        return False
    try:
        with httpx.Client(timeout=httpx.Timeout(connect=0.5, read=1.0, write=1.0, pool=0.5)) as client:
            resp = client.get(f"{settings.OLLAMA_BASE_URL}/api/tags")
            return resp.status_code == 200
    except Exception:
        return False


def _collect_grounding_facts(
    user: User,
    profile: Optional[Profile],
    contact: Contact,
    match: Optional[Match],
) -> Dict[str, Any]:
    startup = contact.startup
    user_name = (profile.full_name if profile and profile.full_name else user.full_name).strip()
    skills = [s.name for s in (profile.skill_items if profile else [])]
    top_edu = profile.education_items[0] if profile and profile.education_items else None
    top_exp = profile.experience_items[0] if profile and profile.experience_items else None
    top_proj = profile.project_items[0] if profile and profile.project_items else None
    target_role = (
        profile.target_roles[0]
        if profile and profile.target_roles
        else "Engineering / Product"
    )
    shared = match.shared_skills if match and match.shared_skills else []
    reasons = match.reasons if match and match.reasons else []

    user_facts: List[str] = []
    if top_edu:
        edu_str = f"{top_edu.degree} at {top_edu.institution}".strip(" at")
        if edu_str:
            user_facts.append(f"Education: {edu_str}")
    if top_exp:
        user_facts.append(f"Experience: {top_exp.role} at {top_exp.company}".strip())
    if top_proj:
        user_facts.append(f"Project: {top_proj.title}")
    if skills:
        user_facts.append(f"Skills: {', '.join(skills[:5])}")
    if target_role:
        user_facts.append(f"Target role: {target_role}")

    recipient_facts = [
        f"Recipient: {contact.full_name} ({contact.designation})",
        f"Company: {startup.name} ({startup.industry}, {startup.headquarters})",
    ]
    if startup.technologies:
        recipient_facts.append(f"Stack/Focus: {', '.join(startup.technologies[:4])}")
    if contact.background:
        recipient_facts.append(f"Public bio: {contact.background}")

    return {
        "user_name": user_name,
        "skills": skills,
        "top_edu": top_edu,
        "top_exp": top_exp,
        "top_proj": top_proj,
        "target_role": target_role,
        "shared_skills": shared,
        "reasons": reasons,
        "user_facts_used": user_facts,
        "recipient_facts_used": recipient_facts,
    }


def _try_ollama_email(
    facts: Dict[str, Any],
    contact: Contact,
    tone: str,
    custom_angle: str,
) -> Optional[Tuple[str, str]]:
    if not is_ollama_reachable():
        return None
    startup = contact.startup
    prompt = (
        "Write a genuine, concise cold email (90-140 words) from a candidate to an Indian startup founder.\n"
        f"TONE: {tone}\n"
        "STRICT RULES:\n"
        "- Use ONLY the candidate facts and startup facts provided below.\n"
        "- Never invent degrees, companies, metrics, or mutual acquaintances.\n"
        "- No generic flattery or exaggerated compliments.\n"
        "- One clear call to action (15-min chat or opportunity inquiry).\n"
        "- Output strict JSON: {\"subject\": \"...\", \"body\": \"...\"}\n\n"
        f"CANDIDATE FACTS:\n" + "\n".join(facts["user_facts_used"]) + "\n"
        f"Candidate Name: {facts['user_name']}\n"
        f"RECIPIENT FACTS:\n" + "\n".join(facts["recipient_facts_used"]) + "\n"
        f"Startup Description: {startup.description}\n"
        + (f"Match reasons: {'; '.join(facts['reasons'])}\n" if facts["reasons"] else "")
        + (f"Additional angle from sender: {custom_angle}\n" if custom_angle else "")
    )
    try:
        with httpx.Client(timeout=httpx.Timeout(connect=1.2, read=15.0, write=3.0, pool=1.2)) as client:
            resp = client.post(
                f"{settings.OLLAMA_BASE_URL}/api/generate",
                json={
                    "model": settings.OLLAMA_MODEL,
                    "prompt": prompt,
                    "stream": False,
                    "format": "json",
                    "options": {"temperature": 0.4},
                },
            )
            if resp.status_code != 200:
                return None
            parsed = json.loads(resp.json().get("response", "{}"))
            subject = str(parsed.get("subject", "")).strip()
            body = str(parsed.get("body", "")).strip()
            if subject and body and 45 <= len(body.split()) <= 200:
                return subject[:280], body
    except Exception:
        return None
    return None


def _generate_deterministic_email(
    facts: Dict[str, Any],
    contact: Contact,
    tone: str,
    custom_angle: str,
) -> Tuple[str, str]:
    startup = contact.startup
    first_name = contact.full_name.replace("Dr. ", "").split()[0]
    sender = facts["user_name"]
    role = facts["target_role"]
    shared = facts["shared_skills"] or facts["skills"][:3]
    skill_phrase = ", ".join(shared[:3]) if shared else "software engineering"

    # Build authentic intro line from real user facts only
    intro_parts: List[str] = []
    if facts["top_exp"]:
        intro_parts.append(f"I recently worked as a {facts['top_exp'].role} at {facts['top_exp'].company}")
    elif facts["top_edu"]:
        deg = facts["top_edu"].degree or "student"
        intro_parts.append(f"I'm a {deg} student at {facts['top_edu'].institution}")
    else:
        intro_parts.append(f"I'm an early-career builder focused on {skill_phrase}")

    proj_sentence = ""
    if facts["top_proj"]:
        techs = ", ".join((facts["top_proj"].technologies or [])[:3]) or skill_phrase
        proj_sentence = f"Recently, I built {facts['top_proj'].title} using {techs}."

    angle_sentence = f" {custom_angle.strip()}" if custom_angle.strip() else ""
    domain_focus = startup.industry
    stack_hint = ", ".join((startup.technologies or [])[:3]) or domain_focus

    if tone == "Concise":
        subject = f"{role} interest — {startup.name} ({skill_phrase})"
        body = (
            f"Hi {first_name},\n\n"
            f"{intro_parts[0]} and have been following {startup.name}'s work in {domain_focus}. "
            f"{proj_sentence}{angle_sentence}\n\n"
            f"Given my hands-on work in {skill_phrase}, I'd love to explore how I could contribute to your team in a {role} capacity. "
            f"Would you be open to a brief 15-minute chat next week?\n\n"
            f"Best,\n{sender}"
        )
    elif tone == "Technical":
        subject = f"Building in {stack_hint} — quick note for {startup.name}"
        body = (
            f"Hi {first_name},\n\n"
            f"{intro_parts[0]}, with hands-on depth in {skill_phrase}. "
            f"I've been following {startup.name}'s engineering work around {stack_hint} in {startup.headquarters}.\n\n"
            f"{proj_sentence} I noticed strong overlap between the systems I've built and what your team is shipping.{angle_sentence} "
            f"If you're open to it, I'd appreciate 15 minutes to discuss any upcoming {role} needs or share a short project walkthrough.\n\n"
            f"Regards,\n{sender}"
        )
    elif tone == "Friendly":
        subject = f"Quick hello from a {domain_focus} builder — {startup.name}"
        body = (
            f"Hi {first_name},\n\n"
            f"Hope your week is going well. {intro_parts[0]}, and I've really enjoyed following how {startup.name} is tackling {domain_focus} from {startup.headquarters}.\n\n"
            f"{proj_sentence} Because I've been working closely with {skill_phrase}, I'd love to learn where your team is focusing next and see if my background could be useful for {role} work.{angle_sentence}\n\n"
            f"Happy to keep it to a quick 15-minute call whenever convenient.\n\n"
            f"Warm regards,\n{sender}"
        )
    else:  # Professional
        subject = f"Connecting regarding {role} at {startup.name}"
        body = (
            f"Hi {first_name},\n\n"
            f"{intro_parts[0]}, and I've been closely following {startup.name}'s work in {domain_focus}, particularly around {stack_hint}.\n\n"
            f"{proj_sentence} My experience with {skill_phrase} aligns closely with the technical problems your team is solving.{angle_sentence} "
            f"I would welcome the chance to contribute in a {role} capacity and learn from your journey.\n\n"
            f"Would you have 15 minutes over the next week or two for a brief introductory conversation?\n\n"
            f"Best regards,\n{sender}"
        )

    # Clean whitespace
    cleaned_body = "\n".join(line.rstrip() for line in body.splitlines()).strip()
    return subject[:280], cleaned_body


def generate_cold_email(
    user: User,
    profile: Optional[Profile],
    contact: Contact,
    match: Optional[Match],
    tone: str = "Professional",
    custom_angle: str = "",
) -> Tuple[str, str, Dict[str, Any], str]:
    facts = _collect_grounding_facts(user, profile, contact, match)
    ollama_result = _try_ollama_email(facts, contact, tone, custom_angle)
    if ollama_result:
        subject, body = ollama_result
        mode = f"ollama-{settings.OLLAMA_MODEL}"
    else:
        subject, body = _generate_deterministic_email(facts, contact, tone, custom_angle)
        mode = "deterministic-template"

    facts_summary = {
        "user_facts_used": facts["user_facts_used"],
        "recipient_facts_used": facts["recipient_facts_used"],
        "shared_skills": facts["shared_skills"],
        "match_reasons": facts["reasons"],
        "word_count": len(body.split()),
    }
    return subject, body, facts_summary, mode


def build_eml_content(from_email: str, to_email: str, subject: str, body: str) -> str:
    msg = EmailMessage()
    msg["From"] = from_email
    msg["To"] = to_email
    msg["Subject"] = subject
    msg["X-OutreachIQ-Mode"] = "SAFE-SELF-TEST-ONLY"
    msg.set_content(body)
    return msg.as_string()


def send_safe_test_email(
    authenticated_user_email: str,
    subject: str,
    body: str,
    target_contact_name: str,
    target_startup_name: str,
) -> Tuple[str, str, str]:
    """
    Safety boundary: test emails ONLY ever go to the authenticated user's own email address.
    External founder addresses are never passed to SMTP.
    """
    safe_subject = f"[OutreachIQ Test Preview for {target_contact_name} @ {target_startup_name}] {subject}"
    from_addr = settings.SMTP_FROM_EMAIL or settings.SMTP_USER or authenticated_user_email
    eml = build_eml_content(from_addr, authenticated_user_email, safe_subject, body)

    if settings.SMTP_HOST and settings.SMTP_USER and settings.SMTP_PASSWORD:
        msg = EmailMessage()
        msg["From"] = from_addr
        msg["To"] = authenticated_user_email
        msg["Subject"] = safe_subject
        msg.set_content(body)
        try:
            with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
                if settings.SMTP_USE_TLS:
                    server.starttls()
                server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
                server.send_message(msg)
            return (
                "smtp",
                f"Test email delivered ONLY to your own address ({authenticated_user_email}). Real founder was never contacted.",
                eml,
            )
        except Exception as exc:
            return (
                "eml_preview_fallback",
                f"SMTP delivery failed ({exc}); generated RFC-5322 .eml preview for {authenticated_user_email} instead.",
                eml,
            )

    return (
        "eml_preview",
        f"Test email recorded for {authenticated_user_email} (local .EML preview ready — external founders were not contacted).",
        eml,
    )
