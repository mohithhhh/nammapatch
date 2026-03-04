import os
import json
import uuid
from datetime import datetime, timezone
from typing import Optional, List

import anthropic
from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, UploadFile, HTTPException, Depends, Header, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from supabase import create_client, Client

load_dotenv()

# ────────────────────────────
# Init
# ────────────────────────────
app = FastAPI(
    title="Namma Fix API",
    description="Civic issue reporting API for Bengaluru",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:3000",
        os.getenv("FRONTEND_URL", "http://localhost:5173"),
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_KEY")
ANTHROPIC_API_KEY = os.getenv("ANTHROPIC_API_KEY")

supabase: Client = create_client(SUPABASE_URL, SUPABASE_SERVICE_KEY) if SUPABASE_URL and SUPABASE_SERVICE_KEY else None
claude = anthropic.Anthropic(api_key=ANTHROPIC_API_KEY) if ANTHROPIC_API_KEY else None


# ────────────────────────────
# Auth helpers
# ────────────────────────────
async def get_current_user(authorization: Optional[str] = Header(None)) -> Optional[dict]:
    """Extract user from Supabase JWT. Returns None if not authenticated."""
    if not authorization or not authorization.startswith("Bearer "):
        return None
    token = authorization.split(" ", 1)[1]
    if not supabase:
        return None
    try:
        user = supabase.auth.get_user(token)
        return user.user.__dict__ if user.user else None
    except Exception:
        return None


async def require_auth(authorization: Optional[str] = Header(None)) -> dict:
    user = await get_current_user(authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required")
    return user


# ────────────────────────────
# AI Helpers
# ────────────────────────────
async def categorize_report(description: str, issue_type: str) -> dict:
    """Use Claude to classify a civic issue report."""
    if not claude:
        # Graceful fallback without AI
        agency_map = {
            "pothole": "BBMP", "garbage": "BBMP", "footpath": "BBMP",
            "drain": "BBMP", "tree": "BBMP", "streetlamp": "BESCOM",
            "water": "BWSSB", "signal": "Traffic Police",
        }
        return {
            "confirmed_type": issue_type,
            "agency": agency_map.get(issue_type, "BBMP"),
            "priority_score": 5,
            "reasoning": "AI not configured — using default classification",
        }
    try:
        response = claude.messages.create(
            model="claude-sonnet-4-6",
            max_tokens=300,
            system=(
                "You are a civic issue classifier for Bengaluru, India. "
                "Return ONLY valid JSON, no markdown, no extra text."
            ),
            messages=[{
                "role": "user",
                "content": f"""Classify this civic issue report from Bengaluru.
Issue type selected by user: {issue_type}
Description: {description}

Return JSON only:
{{
  "confirmed_type": "pothole|streetlamp|garbage|water|footpath|tree|signal|drain",
  "agency": "BBMP|BESCOM|BWSSB|Traffic Police",
  "priority_score": 1-10,
  "reasoning": "one sentence"
}}"""
            }]
        )
        return json.loads(response.content[0].text)
    except Exception as e:
        print(f"Claude categorize error: {e}")
        return {
            "confirmed_type": issue_type,
            "agency": "BBMP",
            "priority_score": 5,
            "reasoning": "AI classification failed — used fallback",
        }


async def generate_complaint_letter(
    agency: str,
    ward_number: Optional[int],
    issue_type: str,
    area: str,
    description: str,
    days_open: int,
    upvotes: int,
) -> str:
    """Use Claude to generate a formal complaint letter."""
    if not claude:
        return (
            f"Dear {agency} Engineering Officer,\n\n"
            f"I am writing to formally complain about a {issue_type} issue at {area}, "
            f"Ward {ward_number}, Bengaluru. This issue has been unresolved for {days_open} days "
            f"and has been reported by {upvotes} citizens.\n\n"
            f"Issue: {description}\n\n"
            f"Under the Right to Information Act 2005, Section 6, I request information on the "
            f"status of this complaint within 30 days. If unresolved within 7 days, we will file "
            f"a formal RTI application.\n\n"
            f"Regards,\nNamma Fix Community"
        )
    try:
        response = claude.messages.create(
            model="claude-sonnet-4-6",
            max_tokens=600,
            messages=[{
                "role": "user",
                "content": (
                    f"Generate a formal complaint letter to {agency} ward engineering officer "
                    f"for Ward {ward_number}, Bengaluru. "
                    f"Issue: {issue_type}. "
                    f"Location: {area}. "
                    f"Description: {description}. "
                    f"Open for {days_open} days. "
                    f"Supported by {upvotes} citizens. "
                    f"Include RTI Act 2005 Section 6 reference threatening information request "
                    f"if unresolved in 7 days. Firm, professional, under 250 words. "
                    f"Date: {datetime.now(timezone.utc).strftime('%d %B %Y')}."
                )
            }]
        )
        return response.content[0].text
    except Exception as e:
        print(f"Claude letter error: {e}")
        return f"Complaint letter generation failed: {e}"


# ────────────────────────────
# Routes
# ────────────────────────────

@app.get("/")
def root():
    return {"message": "Namma Fix API v1.0", "status": "ok"}


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "supabase": supabase is not None,
        "claude": claude is not None,
    }


# ── Reports ──────────────────

@app.post("/reports")
async def create_report(
    type: str = Form(...),
    description: str = Form(...),
    lat: float = Form(...),
    lng: float = Form(...),
    area: str = Form(...),
    severity: str = Form("medium"),
    ward_id: Optional[str] = Form(None),
    photo: Optional[UploadFile] = File(None),
    user: Optional[dict] = Depends(get_current_user),
):
    if not supabase:
        raise HTTPException(status_code=503, detail="Database not configured")

    # Upload photo to Supabase Storage
    photo_url = None
    if photo:
        try:
            file_bytes = await photo.read()
            ext = photo.filename.split(".")[-1] if "." in photo.filename else "jpg"
            filename = f"{uuid.uuid4()}.{ext}"
            res = supabase.storage.from_("report-photos").upload(
                filename,
                file_bytes,
                file_options={"content-type": photo.content_type or "image/jpeg"},
            )
            photo_url = supabase.storage.from_("report-photos").get_public_url(filename)
        except Exception as e:
            print(f"Photo upload error: {e}")

    # AI categorization
    ai_result = await categorize_report(description, type)

    # Save to DB
    report_data = {
        "type": type,
        "description": description,
        "lat": lat,
        "lng": lng,
        "area": area,
        "severity": severity,
        "status": "open",
        "photo_url": photo_url,
        "upvotes": 1,
        "agency": ai_result.get("agency", "BBMP"),
        "ai_category": ai_result.get("confirmed_type", type),
        "user_id": user.get("id") if user else None,
    }

    # Resolve ward_id from ward number
    if ward_id:
        try:
            ward_res = supabase.table("wards").select("id").eq("ward_number", int(ward_id)).single().execute()
            if ward_res.data:
                report_data["ward_id"] = ward_res.data["id"]
        except Exception:
            pass

    res = supabase.table("reports").insert(report_data).execute()
    if not res.data:
        raise HTTPException(status_code=500, detail="Failed to create report")

    created = res.data[0]
    created["ai_result"] = ai_result
    return created


@app.get("/reports")
async def get_reports(
    type: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    area: Optional[str] = Query(None),
    ward_number: Optional[int] = Query(None),
    sort: str = Query("votes"),
    limit: int = Query(50, le=200),
    offset: int = Query(0),
):
    if not supabase:
        return {"reports": [], "total": 0}

    query = supabase.table("reports").select("*, wards(ward_number, ward_name, councillor_name)")

    if type:
        query = query.eq("type", type)
    if status:
        query = query.eq("status", status)
    if area:
        query = query.ilike("area", f"%{area}%")

    if sort == "votes":
        query = query.order("upvotes", desc=True)
    else:
        query = query.order("created_at", desc=True)

    query = query.range(offset, offset + limit - 1)
    res = query.execute()

    return {"reports": res.data or [], "total": len(res.data or [])}


@app.get("/reports/{report_id}")
async def get_report(report_id: str):
    if not supabase:
        raise HTTPException(status_code=503, detail="Database not configured")

    res = supabase.table("reports").select(
        "*, wards(ward_number, ward_name, councillor_name, councillor_twitter, engineering_officer_email)"
    ).eq("id", report_id).single().execute()

    if not res.data:
        raise HTTPException(status_code=404, detail="Report not found")

    # Get escalation history
    esc_res = supabase.table("escalations").select("*").eq("report_id", report_id).execute()
    res.data["escalations"] = esc_res.data or []

    return res.data


@app.post("/reports/{report_id}/upvote")
async def upvote_report(
    report_id: str,
    user: dict = Depends(require_auth),
):
    if not supabase:
        raise HTTPException(status_code=503, detail="Database not configured")

    user_id = user.get("id")

    # Upsert upvote record
    try:
        supabase.table("upvotes").upsert(
            {"report_id": report_id, "user_id": user_id},
            on_conflict="report_id,user_id",
        ).execute()
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Already upvoted or error: {e}")

    # Get current upvote count
    count_res = supabase.table("upvotes").select("id", count="exact").eq("report_id", report_id).execute()
    count = count_res.count or 1

    # Update report upvotes
    supabase.table("reports").update({"upvotes": count}).eq("id", report_id).execute()

    return {"upvotes": count, "message": "Upvoted successfully"}


@app.post("/reports/{report_id}/escalate")
async def escalate_report(
    report_id: str,
    user: dict = Depends(require_auth),
):
    if not supabase:
        raise HTTPException(status_code=503, detail="Database not configured")

    # Get report details
    res = supabase.table("reports").select(
        "*, wards(ward_number, ward_name)"
    ).eq("id", report_id).single().execute()

    if not res.data:
        raise HTTPException(status_code=404, detail="Report not found")

    report = res.data
    created_at = datetime.fromisoformat(report["created_at"].replace("Z", "+00:00"))
    days_open = (datetime.now(timezone.utc) - created_at).days

    # Check escalation eligibility
    can_escalate = days_open >= 30 or report.get("upvotes", 0) >= 25
    if not can_escalate:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot escalate yet. Report is {days_open} days old with {report.get('upvotes', 0)} upvotes. Need 30+ days OR 25+ upvotes."
        )

    ward = report.get("wards") or {}
    ward_number = ward.get("ward_number")

    # Generate complaint letter via Claude
    letter = await generate_complaint_letter(
        agency=report.get("agency", "BBMP"),
        ward_number=ward_number,
        issue_type=report.get("type", "civic issue"),
        area=report.get("area", "Bengaluru"),
        description=report.get("description", ""),
        days_open=days_open,
        upvotes=report.get("upvotes", 0),
    )

    # Save escalation
    esc_res = supabase.table("escalations").insert({
        "report_id": report_id,
        "escalated_to": report.get("agency", "BBMP"),
        "complaint_letter": letter,
    }).execute()

    return {
        "escalation": esc_res.data[0] if esc_res.data else {},
        "complaint_letter": letter,
        "message": "Escalation generated successfully",
    }


# ── Wards ─────────────────────

@app.get("/wards/{ward_number}/dashboard")
async def ward_dashboard(ward_number: int):
    if not supabase:
        return {
            "ward": None, "stats": {"total": 0, "open": 0, "in_progress": 0, "resolved": 0},
            "top_issue_types": [],
        }

    # Get ward info
    ward_res = supabase.table("wards").select("*").eq("ward_number", ward_number).execute()
    ward = ward_res.data[0] if ward_res.data else None

    if not ward:
        # Return empty stats for unregistered wards
        return {
            "ward": {"ward_number": ward_number, "ward_name": f"Ward {ward_number}"},
            "stats": {"total": 0, "open": 0, "in_progress": 0, "resolved": 0, "avg_resolution_days": None},
            "top_issue_types": [],
        }

    # Get reports for this ward
    reports_res = supabase.table("reports").select("*").eq("ward_id", ward["id"]).execute()
    reports = reports_res.data or []

    total = len(reports)
    open_count = sum(1 for r in reports if r["status"] == "open")
    in_progress = sum(1 for r in reports if r["status"] == "in_progress")
    resolved = sum(1 for r in reports if r["status"] == "resolved")

    # Avg resolution days
    resolved_reports = [r for r in reports if r["status"] == "resolved" and r.get("resolved_at")]
    avg_days = None
    if resolved_reports:
        total_days = sum(
            (datetime.fromisoformat(r["resolved_at"].replace("Z", "+00:00")) -
             datetime.fromisoformat(r["created_at"].replace("Z", "+00:00"))).days
            for r in resolved_reports
        )
        avg_days = total_days / len(resolved_reports)

    # Top issue types
    type_counts = {}
    for r in reports:
        t = r.get("type", "other")
        type_counts[t] = type_counts.get(t, 0) + 1
    top_types = sorted(
        [{"type": t, "count": c} for t, c in type_counts.items()],
        key=lambda x: x["count"], reverse=True
    )[:5]

    return {
        "ward": ward,
        "stats": {
            "total": total,
            "open": open_count,
            "in_progress": in_progress,
            "resolved": resolved,
            "avg_resolution_days": avg_days,
        },
        "top_issue_types": top_types,
    }


@app.get("/wards/leaderboard")
async def ward_leaderboard():
    if not supabase:
        return {"wards": []}

    wards_res = supabase.table("wards").select("*").execute()
    wards = wards_res.data or []

    if not wards:
        # If no wards configured, return report aggregates by area
        reports_res = supabase.table("reports").select("*").execute()
        reports = reports_res.data or []
        return {"wards": [], "message": "No wards configured. Add ward data to see leaderboard."}

    result = []
    for ward in wards:
        reports_res = supabase.table("reports").select("status, created_at, resolved_at").eq("ward_id", ward["id"]).execute()
        reports = reports_res.data or []

        total = len(reports)
        open_c = sum(1 for r in reports if r["status"] == "open")
        resolved = sum(1 for r in reports if r["status"] == "resolved")
        resolution_rate = round((resolved / total) * 100) if total > 0 else 0

        resolved_reports = [r for r in reports if r["status"] == "resolved" and r.get("resolved_at")]
        avg_days = None
        if resolved_reports:
            total_days = sum(
                (datetime.fromisoformat(r["resolved_at"].replace("Z", "+00:00")) -
                 datetime.fromisoformat(r["created_at"].replace("Z", "+00:00"))).days
                for r in resolved_reports
            )
            avg_days = round(total_days / len(resolved_reports), 1)

        # Score: resolution_rate * 0.5 - open_issues * 2 (higher is better)
        score = max(0, round(resolution_rate * 0.5 - open_c * 2 + 50))

        result.append({
            "ward_number": ward["ward_number"],
            "ward_name": ward["ward_name"],
            "councillor_name": ward.get("councillor_name"),
            "councillor_twitter": ward.get("councillor_twitter"),
            "total_reports": total,
            "open_issues": open_c,
            "resolved": resolved,
            "resolution_rate": resolution_rate,
            "avg_resolution_days": avg_days,
            "score": score,
        })

    # Sort by open issues desc
    result.sort(key=lambda x: x["open_issues"], reverse=True)
    return {"wards": result}
