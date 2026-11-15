import hashlib
import json
from datetime import date, datetime, time as dt_time, timedelta
from typing import Any, Dict, List, Optional, Tuple
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from sqlalchemy.orm import Session

from ai_ml.recommendation.approval_gate import get_customer_recommendation
from models.db_models import (
    DivergenceAssignmentRecord,
    DivergenceSubgroupRecord,
    GeneratedOptionRecord,
    NotificationRecipientRecord,
    NotificationRecord,
    TravellerPreferenceRecord,
    TripRecord,
    TripTravellerRecord,
)

DEFAULT_TRIP_TIMEZONE = "Asia/Kolkata"


def _resolve_timezone(tz_name: Optional[str]) -> Tuple[str, ZoneInfo]:
    clean = (tz_name or DEFAULT_TRIP_TIMEZONE).strip() or DEFAULT_TRIP_TIMEZONE
    try:
        return clean, ZoneInfo(clean)
    except ZoneInfoNotFoundError:
        return DEFAULT_TRIP_TIMEZONE, ZoneInfo(DEFAULT_TRIP_TIMEZONE)


def _parse_hhmm(raw: Optional[str]) -> Optional[Tuple[int, int]]:
    if not raw or not isinstance(raw, str):
        return None
    text = raw.strip()
    for fmt in ("%H:%M", "%I:%M %p", "%I:%M%p"):
        try:
            parsed = datetime.strptime(text.upper(), fmt)
            return parsed.hour, parsed.minute
        except ValueError:
            continue
    return None


def _format_12h(hour: int, minute: int) -> str:
    dt = datetime(2000, 1, 1, hour, minute)
    return dt.strftime("%I:%M %p").lstrip("0")


def _compute_trip_progress(
    trip: TripRecord,
    today_local: date,
) -> Dict[str, Any]:
    days = trip.days if isinstance(trip.days, list) else []
    total_days = len(days)
    start_dt = trip.start_date

    if start_dt is None or total_days < 1:
        return {
            "status": "dates_unavailable",
            "start_date": start_dt.isoformat() if start_dt else None,
            "end_date": None,
            "total_days": total_days,
            "current_day": None,
        }

    end_dt = start_dt + timedelta(days=total_days - 1)
    if today_local < start_dt:
        status = "upcoming"
        current_day = None
    elif today_local <= end_dt:
        status = "active"
        current_day = (today_local - start_dt).days + 1
    else:
        status = "completed"
        current_day = None

    return {
        "status": status,
        "start_date": start_dt.isoformat(),
        "end_date": end_dt.isoformat(),
        "total_days": total_days,
        "current_day": current_day,
    }


def _select_traveller_trip(
    db: Session,
    traveller_id: str,
    tz: ZoneInfo,
    preferred_trip_id: Optional[str] = None,
) -> Optional[Tuple[TripRecord, Dict[str, Any]]]:
    associations = (
        db.query(TripTravellerRecord)
        .filter_by(traveller_id=traveller_id)
        .all()
    )
    if not associations:
        return None

    trip_ids = [a.trip_id for a in associations]
    trips = db.query(TripRecord).filter(TripRecord.trip_id.in_(trip_ids)).all()
    if not trips:
        return None

    today_local = datetime.now(tz).date()
    candidates: List[Tuple[int, str, TripRecord, Dict[str, Any]]] = []
    priority_map = {"active": 0, "upcoming": 1, "dates_unavailable": 2, "completed": 3}

    for t in trips:
        prog = _compute_trip_progress(t, today_local)
        if preferred_trip_id and t.trip_id == preferred_trip_id:
            return t, prog
        rank = priority_map.get(prog["status"], 4)
        sort_date = prog["start_date"] or "9999-12-31"
        candidates.append((rank, sort_date, t, prog))

    candidates.sort(key=lambda item: (item[0], item[1], item[2].trip_id))
    _, _, chosen_trip, chosen_prog = candidates[0]
    return chosen_trip, chosen_prog


def _extract_next_regrouping(
    trip: TripRecord,
    progress: Dict[str, Any],
    itinerary_days: List[Dict[str, Any]],
    notifications: List[NotificationRecord],
    tz_name: str,
    tz: ZoneInfo,
) -> Optional[Dict[str, Any]]:
    if progress["status"] != "active" or not progress["current_day"]:
        return None

    current_day_num = progress["current_day"]
    day_obj = next(
        (d for d in itinerary_days if isinstance(d, dict) and d.get("day_number") == current_day_num),
        None,
    )
    if not day_obj:
        return None

    now_local = datetime.now(tz)
    today_local = now_local.date()

    # Check if a coordinator notification explicitly cancelled today's regrouping
    cancelled_note = next(
        (
            n for n in notifications
            if (n.category or "").lower() in {"regrouping", "reunion"}
            and "cancel" in f"{n.title} {n.message}".lower()
        ),
        None,
    )

    activities = day_obj.get("activities") or []
    scheduled: List[Tuple[datetime, Optional[datetime], Dict[str, Any]]] = []
    for act in activities:
        if not isinstance(act, dict):
            continue
        parsed_start = _parse_hhmm(act.get("start_time"))
        if not parsed_start:
            continue
        start_dt = datetime.combine(
            today_local,
            dt_time(parsed_start[0], parsed_start[1]),
            tzinfo=tz,
        )
        parsed_end = _parse_hhmm(act.get("end_time"))
        end_dt = (
            datetime.combine(today_local, dt_time(parsed_end[0], parsed_end[1]), tzinfo=tz)
            if parsed_end
            else start_dt + timedelta(minutes=int(act.get("duration") or 45))
        )
        scheduled.append((start_dt, end_dt, act))

    if not scheduled:
        return None

    scheduled.sort(key=lambda item: item[0])

    # Find the next upcoming or currently in-progress event (preferring fixed / reunion checkpoints)
    upcoming_or_active = [
        item for item in scheduled if (item[1] or item[0]) >= now_local
    ]
    if not upcoming_or_active:
        return None

    def _is_checkpoint(act: Dict[str, Any]) -> bool:
        txt = f"{act.get('name', '')} {act.get('description', '')}".lower()
        return bool(act.get("is_fixed")) or any(
            kw in txt for kw in ("reunion", "regroup", "checkpoint", "meet")
        )

    chosen_idx = next(
        (idx for idx, item in enumerate(upcoming_or_active) if _is_checkpoint(item[2])),
        0,
    )
    start_dt, end_dt, target_act = upcoming_or_active[chosen_idx]

    if cancelled_note:
        regroup_status = "cancelled"
    elif start_dt <= now_local <= (end_dt or start_dt):
        regroup_status = "in_progress"
    else:
        regroup_status = "upcoming"

    next_after = (
        upcoming_or_active[chosen_idx + 1]
        if chosen_idx + 1 < len(upcoming_or_active)
        else None
    )
    loc = target_act.get("location") or {}
    meeting_point = (loc.get("name") or "").strip() or None

    return {
        "status": regroup_status,
        "activity_name": target_act.get("name"),
        "scheduled_time_display": _format_12h(start_dt.hour, start_dt.minute),
        "scheduled_at_iso": start_dt.isoformat(),
        "ends_at_iso": end_dt.isoformat() if end_dt else None,
        "meeting_point": meeting_point,
        "next_activity": next_after[2].get("name") if next_after else None,
        "next_activity_time": (
            _format_12h(next_after[0].hour, next_after[0].minute) if next_after else None
        ),
        "timezone": tz_name,
        "cancellation_reason": cancelled_note.message if cancelled_note else None,
    }


def build_traveller_dashboard(
    db: Session,
    traveller_id: str,
    preferred_trip_id: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Aggregate real traveller profile, active trip, trip progress, next regrouping,
    quiz recommendation, and tool counts from the database without any mock fallbacks.
    """
    clean_id = traveller_id.strip()
    tz_name, tz = _resolve_timezone(None)

    pref_record = (
        db.query(TravellerPreferenceRecord)
        .filter_by(traveller_id=clean_id)
        .first()
    )

    traveller_payload = {
        "traveller_id": clean_id,
        "name": pref_record.name if pref_record and pref_record.name else None,
        "email": pref_record.email if pref_record and pref_record.email else None,
        "has_profile": pref_record is not None,
        "has_preferences": pref_record is not None,
        "motion_sickness_sensitivity": (
            pref_record.motion_sickness_sensitivity if pref_record else None
        ),
    }

    unread_count = (
        db.query(NotificationRecipientRecord)
        .filter(
            NotificationRecipientRecord.traveller_id == clean_id,
            NotificationRecipientRecord.is_read.is_(False),
            NotificationRecipientRecord.is_dismissed.is_(False),
        )
        .count()
    )

    selected_trip_tuple = _select_traveller_trip(db, clean_id, tz, preferred_trip_id)
    if not selected_trip_tuple:
        return {
            "traveller": traveller_payload,
            "active_trip": None,
            "regrouping": None,
            "recommendation": {
                "has_preferences": pref_record is not None,
                "has_approved_options": False,
                "recommended_style": None,
                "match_score": None,
                "recommended_option_id": None,
                "status_message": (
                    "Complete your travel preference quiz to get a personalised itinerary match."
                    if pref_record is None
                    else "No active trip is currently assigned to your account."
                ),
            },
            "tools_summary": {
                "unread_notifications_count": unread_count,
                "approved_options_count": 0,
                "total_stops_count": 0,
            },
        }

    trip, progress = selected_trip_tuple
    approved_options = (
        db.query(GeneratedOptionRecord)
        .filter_by(trip_id=trip.trip_id, status="approved")
        .all()
    )

    # Recommendation using existing ai_ml recommendation logic
    recommended_style: Optional[str] = None
    match_score: Optional[float] = None
    recommended_option_id: Optional[str] = None
    rec_status_message: Optional[str] = None
    chosen_option_days: List[Dict[str, Any]] = trip.days if isinstance(trip.days, list) else []

    if pref_record is None:
        rec_status_message = "Take the 2-minute preference quiz to unlock your personalised itinerary match."
    elif len(approved_options) < 3:
        rec_status_message = "Itinerary options are awaiting company approval."
    else:
        options_dicts = [
            {
                "option_id": opt.option_id,
                "trip_id": opt.trip_id,
                "style": opt.style,
                "status": opt.status,
                "summary": opt.summary,
                "days": opt.days,
            }
            for opt in approved_options
        ]
        generated_data = {
            "trip_id": trip.trip_id,
            "options": options_dicts,
        }
        master_data = {
            "trip_id": trip.trip_id,
            "title": trip.title,
            "destination": trip.destination,
            "days": trip.days,
            "start_date": trip.start_date.isoformat() if trip.start_date else None,
            "group_size": trip.group_size,
        }
        pace_map = {
            "slow": "relaxed",
            "relaxed": "relaxed",
            "moderate": "moderate",
            "balanced": "moderate",
            "fast": "fast",
            "adventure": "fast",
        }
        act_map = {"low": "low", "moderate": "medium", "medium": "medium", "high": "high"}
        preferences = {
            "interests": pref_record.interests or [],
            "activity_level": act_map.get((pref_record.activity_level or "medium").lower(), "medium"),
            "preferred_pace": pace_map.get((pref_record.preferred_pace or "moderate").lower(), "moderate"),
        }
        try:
            gated = get_customer_recommendation(generated_data, preferences, master_data)
            if gated.get("status") != "blocked":
                rec_info = gated.get("recommendation") or {}
                recommended_style = rec_info.get("recommended_style")
                match_score = rec_info.get("match_score")
                recommended_option_id = rec_info.get("recommended_itinerary_id")
                matched_opt = next(
                    (o for o in options_dicts if o["option_id"] == recommended_option_id),
                    None,
                )
                if matched_opt and isinstance(matched_opt.get("days"), list):
                    chosen_option_days = matched_opt["days"]
            else:
                rec_status_message = "Itinerary options are awaiting company approval."
        except Exception:
            rec_status_message = "Recommendation is temporarily unavailable."

    if approved_options and chosen_option_days is trip.days and isinstance(approved_options[0].days, list):
        chosen_option_days = approved_options[0].days

    notifications = (
        db.query(NotificationRecord)
        .filter_by(trip_id=trip.trip_id)
        .order_by(NotificationRecord.created_at.desc())
        .all()
    )

    regrouping = _extract_next_regrouping(
        trip=trip,
        progress=progress,
        itinerary_days=chosen_option_days,
        notifications=notifications,
        tz_name=tz_name,
        tz=tz,
    )

    total_stops_count = sum(
        len(d.get("activities") or [])
        for d in chosen_option_days
        if isinstance(d, dict)
    )

    return {
        "traveller": traveller_payload,
        "active_trip": {
            "trip_id": trip.trip_id,
            "title": trip.title,
            "destination": trip.destination,
            "start_date": progress["start_date"],
            "end_date": progress["end_date"],
            "total_days": progress["total_days"],
            "current_day": progress["current_day"],
            "status": progress["status"],
            "timezone": tz_name,
        },
        "regrouping": regrouping,
        "recommendation": {
            "has_preferences": pref_record is not None,
            "has_approved_options": len(approved_options) >= 3,
            "recommended_style": recommended_style,
            "match_score": match_score,
            "recommended_option_id": recommended_option_id,
            "status_message": rec_status_message,
        },
        "tools_summary": {
            "unread_notifications_count": unread_count,
            "approved_options_count": len(approved_options),
            "total_stops_count": total_stops_count,
        },
    }


def build_traveller_offline_pack(
    db: Session,
    traveller_id: str,
    preferred_trip_id: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Build the complete offline-pack payload for the authenticated traveller and
    their assigned trip using real database records (never mock/demo data).
    """
    clean_id = traveller_id.strip()
    dash = build_traveller_dashboard(
        db=db,
        traveller_id=clean_id,
        preferred_trip_id=preferred_trip_id,
    )
    active_trip = dash.get("active_trip")
    signal_coverage = {
        "available": False,
        "message": "Signal coverage information is currently unavailable.",
    }

    if not active_trip:
        payload: Dict[str, Any] = {
            "traveller": dash["traveller"],
            "trip": None,
            "reunion": None,
            "recommendation": dash["recommendation"],
            "itinerary_days": [],
            "subgroup": None,
            "group_leaders": [],
            "coordinators": [],
            "notifications": [],
            "signal_coverage": signal_coverage,
        }
        payload["version_hash"] = hashlib.sha256(
            json.dumps(payload, sort_keys=True, default=str).encode("utf-8")
        ).hexdigest()
        return payload

    trip_id = active_trip["trip_id"]
    trip = db.query(TripRecord).filter_by(trip_id=trip_id).first()

    # Approved itinerary (prefer recommended option, fallback to first approved option, then master trip days)
    rec_option_id = (dash.get("recommendation") or {}).get("recommended_option_id")
    approved_opts = (
        db.query(GeneratedOptionRecord)
        .filter_by(trip_id=trip_id, status="approved")
        .all()
    )
    chosen_opt = next((o for o in approved_opts if o.option_id == rec_option_id), None)
    if not chosen_opt and approved_opts:
        chosen_opt = approved_opts[0]

    raw_days = (
        chosen_opt.days
        if chosen_opt and isinstance(chosen_opt.days, list)
        else (trip.days if trip and isinstance(trip.days, list) else [])
    )
    itinerary_days: List[Dict[str, Any]] = []
    for day in raw_days:
        if not isinstance(day, dict):
            continue
        activities_out: List[Dict[str, Any]] = []
        for idx, act in enumerate(day.get("activities") or []):
            if not isinstance(act, dict):
                continue
            loc = act.get("location") if isinstance(act.get("location"), dict) else {}
            activities_out.append({
                "activity_id": act.get("activity_id") or f"ACT_{day.get('day_number', 0)}_{idx}",
                "name": act.get("name") or "Activity",
                "description": act.get("description") or "",
                "start_time": act.get("start_time") or act.get("time") or None,
                "end_time": act.get("end_time") or None,
                "location_name": loc.get("name") or act.get("location_name") or (act.get("location") if isinstance(act.get("location"), str) else ""),
                "latitude": loc.get("latitude") if loc.get("latitude") is not None else act.get("latitude"),
                "longitude": loc.get("longitude") if loc.get("longitude") is not None else act.get("longitude"),
                "is_fixed": bool(act.get("is_fixed")),
            })
        itinerary_days.append({
            "day_number": day.get("day_number"),
            "title": day.get("title") or f"Day {day.get('day_number', '')}",
            "activities": activities_out,
        })

    # Subgroup assignment & leaders/coordinators from DivergenceSubgroupRecord
    assignment = (
        db.query(DivergenceAssignmentRecord)
        .filter_by(trip_id=trip_id, traveller_id=clean_id)
        .first()
    )
    subgroups = (
        db.query(DivergenceSubgroupRecord)
        .filter_by(trip_id=trip_id)
        .order_by(DivergenceSubgroupRecord.created_at.asc(), DivergenceSubgroupRecord.subgroup_id.asc())
        .all()
    )

    assigned_subgroup: Optional[Dict[str, Any]] = None
    group_leaders: List[Dict[str, Any]] = []
    coordinators: List[Dict[str, Any]] = []
    seen_coords = set()

    for sub in subgroups:
        leader_name = (sub.leader_name or "").strip()
        leader_role = (sub.leader_role or "").strip() or "Group Leader"
        leader_phone = (sub.leader_phone or "").strip() or None

        if assignment and assignment.subgroup_id == sub.subgroup_id:
            assigned_subgroup = {
                "subgroup_id": sub.subgroup_id,
                "name": sub.name,
                "category": sub.category,
                "status": sub.status,
                "activity_name": sub.activity_name or "",
                "location_name": sub.location_name or "",
                "leader": {
                    "name": leader_name or None,
                    "role": leader_role,
                    "phone": leader_phone,
                },
            }

        if leader_name:
            if "coordinator" in leader_role.lower():
                coord_key = (leader_name.lower(), leader_phone or "")
                if coord_key not in seen_coords:
                    seen_coords.add(coord_key)
                    coordinators.append({
                        "coordinator_id": sub.subgroup_id,
                        "name": leader_name,
                        "role": leader_role,
                        "phone": leader_phone,
                    })
            else:
                group_leaders.append({
                    "subgroup_id": sub.subgroup_id,
                    "subgroup_name": sub.name,
                    "name": leader_name,
                    "role": leader_role,
                    "phone": leader_phone,
                })

    # Important non-dismissed trip notifications for this traveller
    notif_rows = (
        db.query(NotificationRecord, NotificationRecipientRecord)
        .join(
            NotificationRecipientRecord,
            NotificationRecipientRecord.notification_id == NotificationRecord.notification_id,
        )
        .filter(
            NotificationRecord.trip_id == trip_id,
            NotificationRecipientRecord.traveller_id == clean_id,
            NotificationRecipientRecord.is_dismissed.is_(False),
        )
        .order_by(NotificationRecord.created_at.desc())
        .limit(20)
        .all()
    )
    notifications = [
        {
            "notification_id": notif.notification_id,
            "title": notif.title,
            "message": notif.message,
            "category": notif.category,
            "priority": notif.priority,
            "created_at": notif.created_at.isoformat() if notif.created_at else None,
        }
        for notif, _rec in notif_rows
    ]

    payload = {
        "traveller": dash["traveller"],
        "trip": active_trip,
        "reunion": dash["regrouping"],
        "recommendation": dash["recommendation"],
        "itinerary_days": itinerary_days,
        "subgroup": assigned_subgroup,
        "group_leaders": group_leaders,
        "coordinators": coordinators,
        "notifications": notifications,
        "signal_coverage": signal_coverage,
    }
    payload["version_hash"] = hashlib.sha256(
        json.dumps(payload, sort_keys=True, default=str).encode("utf-8")
    ).hexdigest()
    return payload
