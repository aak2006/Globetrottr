from datetime import datetime
from typing import Any, Dict, List, Optional
from uuid import uuid4

from sqlalchemy.orm import Session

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
from services.traveller_dashboard import (
    _compute_trip_progress,
    _extract_next_regrouping,
    _format_12h,
    _parse_hhmm,
    _resolve_timezone,
)

VALID_SUBGROUP_STATUSES = {"Together", "Diverged", "Returning", "Reunited", "Delayed"}

CATEGORY_STYLE = {
    "adventure": {"color": "#E67E22", "icon": "🥾"},
    "sightseeing": {"color": "#124076", "icon": "🏛️"},
    "relaxation": {"color": "#52745B", "icon": "🌿"},
}


class DivergenceServiceError(Exception):
    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def _create_trip_notification(
    db: Session,
    trip_id: str,
    title: str,
    message: str,
    category: str = "divergence_alert",
    priority: str = "normal",
    related_entity_id: Optional[str] = None,
    related_entity_type: Optional[str] = None,
) -> NotificationRecord:
    notif = NotificationRecord(
        notification_id=f"NTF-{uuid4().hex[:8].upper()}",
        trip_id=trip_id,
        title=title,
        message=message,
        category=category,
        priority=priority,
        created_by="company",
        related_entity_id=related_entity_id,
        related_entity_type=related_entity_type,
    )
    db.add(notif)
    db.flush()

    assocs = db.query(TripTravellerRecord).filter_by(trip_id=trip_id).all()
    for assoc in assocs:
        db.add(
            NotificationRecipientRecord(
                recipient_id=f"NRP-{uuid4().hex[:8].upper()}",
                notification_id=notif.notification_id,
                traveller_id=assoc.traveller_id,
            )
        )
    return notif


def _serialize_subgroup(
    sub: DivergenceSubgroupRecord,
    assigned_traveller_ids: List[str],
) -> Dict[str, Any]:
    cat = (sub.category or "sightseeing").strip().lower()
    style = CATEGORY_STYLE.get(cat, {"color": "#124076", "icon": "📍"})
    return {
        "subgroup_id": sub.subgroup_id,
        "name": sub.name,
        "category": cat if cat in CATEGORY_STYLE else "sightseeing",
        "leader": {
            "name": sub.leader_name or "Coordinator not assigned",
            "role": sub.leader_role or "Coordinator",
            "phone": sub.leader_phone or "",
        },
        "has_leader": bool(sub.leader_name),
        "traveller_ids": assigned_traveller_ids,
        "activity": {
            "name": sub.activity_name or "No activity assigned",
            "description": sub.activity_description or "",
            "intensity": sub.activity_intensity or "Moderate",
        },
        "location": {
            "name": sub.location_name or "Location not set",
            "address": sub.location_address or "",
            "lat": sub.latitude,
            "lng": sub.longitude,
        },
        "start_time": sub.start_time or "—",
        "expected_completion_time": sub.expected_completion_time or "—",
        "planned_return_time": sub.planned_return_time or "—",
        "status": sub.status,
        "color": style["color"],
        "icon": style["icon"],
    }


def get_company_divergence_dashboard(db: Session, trip_id: str) -> Dict[str, Any]:
    clean_trip_id = trip_id.strip()
    trip = db.query(TripRecord).filter_by(trip_id=clean_trip_id).first()
    if not trip:
        raise DivergenceServiceError(f"Trip '{clean_trip_id}' not found.", status_code=404)

    tz_name, tz = _resolve_timezone(None)
    now_local = datetime.now(tz)
    progress = _compute_trip_progress(trip, now_local.date())

    # Real registered travellers for this trip
    assocs = db.query(TripTravellerRecord).filter_by(trip_id=clean_trip_id).all()
    traveller_ids = [a.traveller_id for a in assocs]
    pref_records = (
        db.query(TravellerPreferenceRecord)
        .filter(TravellerPreferenceRecord.traveller_id.in_(traveller_ids))
        .all()
        if traveller_ids
        else []
    )
    pref_by_id = {p.traveller_id: p for p in pref_records}

    assignments = (
        db.query(DivergenceAssignmentRecord)
        .filter_by(trip_id=clean_trip_id)
        .all()
    )
    subgroup_by_traveller: Dict[str, str] = {a.traveller_id: a.subgroup_id for a in assignments}
    travellers_by_subgroup: Dict[str, List[str]] = {}
    for a in assignments:
        travellers_by_subgroup.setdefault(a.subgroup_id, []).append(a.traveller_id)

    travellers_payload: List[Dict[str, Any]] = []
    for tid in traveller_ids:
        pref = pref_by_id.get(tid)
        travellers_payload.append({
            "traveller_id": tid,
            "name": (pref.name if pref and pref.name else None) or (pref.email if pref and pref.email else tid),
            "email": pref.email if pref else None,
            "phone": "",
            "emergency_contact": "",
            "subgroup_id": subgroup_by_traveller.get(tid) or "",
        })

    # Real persisted subgroups for this trip (never fabricated)
    subgroup_records = (
        db.query(DivergenceSubgroupRecord)
        .filter_by(trip_id=clean_trip_id)
        .order_by(DivergenceSubgroupRecord.created_at.asc(), DivergenceSubgroupRecord.subgroup_id.asc())
        .all()
    )
    subgroups_payload = [
        _serialize_subgroup(sub, travellers_by_subgroup.get(sub.subgroup_id, []))
        for sub in subgroup_records
    ]

    reunited_count = sum(1 for g in subgroups_payload if g["status"] == "Reunited")
    total_subgroups = len(subgroups_payload)
    reunion_percentage = round((reunited_count / total_subgroups) * 100) if total_subgroups > 0 else 0

    # Active itinerary days (prefer approved option, fallback to master trip days)
    approved_opt = (
        db.query(GeneratedOptionRecord)
        .filter_by(trip_id=clean_trip_id, status="approved")
        .first()
    )
    itinerary_days = (
        approved_opt.days
        if approved_opt and isinstance(approved_opt.days, list)
        else (trip.days if isinstance(trip.days, list) else [])
    )

    notifications = (
        db.query(NotificationRecord)
        .filter_by(trip_id=clean_trip_id)
        .order_by(NotificationRecord.created_at.desc())
        .all()
    )

    reunion = _extract_next_regrouping(
        trip=trip,
        progress=progress,
        itinerary_days=itinerary_days,
        notifications=notifications,
        tz_name=tz_name,
        tz=tz,
    )

    # Timeline events for the active day (or Day 1 if unscheduled/upcoming)
    target_day_num = progress["current_day"] or (1 if itinerary_days else None)
    timeline_events: List[Dict[str, Any]] = []
    if target_day_num is not None:
        day_obj = next(
            (d for d in itinerary_days if isinstance(d, dict) and d.get("day_number") == target_day_num),
            None,
        )
        if day_obj:
            for idx, act in enumerate(day_obj.get("activities") or []):
                if not isinstance(act, dict):
                    continue
                parsed = _parse_hhmm(act.get("start_time"))
                time_str = _format_12h(parsed[0], parsed[1]) if parsed else "Unscheduled"
                status_val = "upcoming"
                if parsed and progress["status"] == "active":
                    act_dt = datetime.combine(
                        now_local.date(),
                        datetime.min.time().replace(hour=parsed[0], minute=parsed[1]),
                        tzinfo=tz,
                    )
                    if act_dt < now_local:
                        status_val = "completed"
                timeline_events.append({
                    "event_id": act.get("activity_id") or f"EVT_{idx}",
                    "time": time_str,
                    "title": act.get("name") or "Activity",
                    "description": act.get("description") or "",
                    "status": status_val,
                    "is_deadline": bool(act.get("is_fixed")),
                })

    notifications_payload = [
        {
            "id": n.notification_id,
            "timestamp": n.created_at.isoformat() if n.created_at else "",
            "title": n.title,
            "message": n.message,
            "priority": n.priority if n.priority in {"normal", "important", "warning"} else "normal",
            "subgroup_id": n.related_entity_id if n.related_entity_type == "subgroup" else None,
        }
        for n in notifications[:30]
    ]

    return {
        "trip": {
            "trip_id": trip.trip_id,
            "title": trip.title,
            "destination": trip.destination,
            "start_date": progress["start_date"],
            "end_date": progress["end_date"],
            "total_days": progress["total_days"],
            "current_day": progress["current_day"],
            "status": progress["status"],
            "timezone": tz_name,
            "current_time_display": _format_12h(now_local.hour, now_local.minute),
            "total_travellers": len(traveller_ids),
            "reunion": reunion,
        },
        "reunion_progress": {
            "reunited_count": reunited_count,
            "total_subgroups": total_subgroups,
            "percentage": reunion_percentage,
        },
        "subgroups": subgroups_payload,
        "travellers": travellers_payload,
        "timeline_events": timeline_events,
        "notifications": notifications_payload,
    }


def create_divergence_subgroup(
    db: Session,
    trip_id: str,
    payload: Dict[str, Any],
) -> Dict[str, Any]:
    clean_trip_id = trip_id.strip()
    trip = db.query(TripRecord).filter_by(trip_id=clean_trip_id).first()
    if not trip:
        raise DivergenceServiceError(f"Trip '{clean_trip_id}' not found.", status_code=404)

    name = (payload.get("name") or "").strip()
    if not name:
        raise DivergenceServiceError("Subgroup name is required.", status_code=400)

    subgroup_id = f"SUB-{uuid4().hex[:8].upper()}"
    sub = DivergenceSubgroupRecord(
        subgroup_id=subgroup_id,
        trip_id=clean_trip_id,
        name=name,
        category=(payload.get("category") or "sightseeing").strip().lower(),
        leader_name=(payload.get("leader_name") or "").strip() or None,
        leader_role=(payload.get("leader_role") or "").strip() or None,
        leader_phone=(payload.get("leader_phone") or "").strip() or None,
        activity_name=(payload.get("activity_name") or "").strip() or None,
        activity_description=(payload.get("activity_description") or "").strip() or None,
        activity_intensity=(payload.get("activity_intensity") or "Moderate").strip(),
        location_name=(payload.get("location_name") or "").strip() or None,
        location_address=(payload.get("location_address") or "").strip() or None,
        latitude=payload.get("latitude"),
        longitude=payload.get("longitude"),
        start_time=(payload.get("start_time") or "").strip() or None,
        expected_completion_time=(payload.get("expected_completion_time") or "").strip() or None,
        planned_return_time=(payload.get("planned_return_time") or "").strip() or None,
        status="Diverged",
    )
    db.add(sub)
    db.flush()

    for tid in payload.get("traveller_ids") or []:
        clean_tid = str(tid).strip()
        if not clean_tid:
            continue
        assoc = db.query(TripTravellerRecord).filter_by(trip_id=clean_trip_id, traveller_id=clean_tid).first()
        if not assoc:
            continue
        existing = db.query(DivergenceAssignmentRecord).filter_by(trip_id=clean_trip_id, traveller_id=clean_tid).first()
        if existing:
            existing.subgroup_id = subgroup_id
        else:
            db.add(
                DivergenceAssignmentRecord(
                    trip_id=clean_trip_id,
                    traveller_id=clean_tid,
                    subgroup_id=subgroup_id,
                )
            )

    _create_trip_notification(
        db,
        trip_id=clean_trip_id,
        title=f"Subgroup Created: {name}",
        message=f"Subgroup '{name}' was configured for {trip.title}.",
        category="divergence_alert",
        priority="normal",
        related_entity_id=subgroup_id,
        related_entity_type="subgroup",
    )
    db.commit()
    return get_company_divergence_dashboard(db, clean_trip_id)


def update_subgroup_status(
    db: Session,
    trip_id: str,
    subgroup_id: str,
    new_status: str,
    note: Optional[str] = None,
) -> Dict[str, Any]:
    clean_trip_id = trip_id.strip()
    clean_status = (new_status or "").strip()
    if clean_status not in VALID_SUBGROUP_STATUSES:
        raise DivergenceServiceError(
            f"Invalid subgroup status '{clean_status}'. Must be one of {sorted(VALID_SUBGROUP_STATUSES)}.",
            status_code=400,
        )

    sub = (
        db.query(DivergenceSubgroupRecord)
        .filter_by(trip_id=clean_trip_id, subgroup_id=subgroup_id.strip())
        .first()
    )
    if not sub:
        raise DivergenceServiceError(
            f"Subgroup '{subgroup_id}' not found for trip '{clean_trip_id}'.",
            status_code=404,
        )

    prev_status = sub.status
    sub.status = clean_status

    priority = "warning" if clean_status == "Delayed" else "normal"
    _create_trip_notification(
        db,
        trip_id=clean_trip_id,
        title=f"{sub.name} Status: {clean_status}",
        message=note or f"Status updated from {prev_status} to {clean_status}.",
        category="divergence_alert",
        priority=priority,
        related_entity_id=sub.subgroup_id,
        related_entity_type="subgroup",
    )
    db.commit()
    return get_company_divergence_dashboard(db, clean_trip_id)


def reassign_traveller_subgroup(
    db: Session,
    trip_id: str,
    traveller_id: str,
    target_subgroup_id: str,
) -> Dict[str, Any]:
    clean_trip_id = trip_id.strip()
    clean_tid = traveller_id.strip()
    clean_sub_id = target_subgroup_id.strip()

    assoc = db.query(TripTravellerRecord).filter_by(trip_id=clean_trip_id, traveller_id=clean_tid).first()
    if not assoc:
        raise DivergenceServiceError(
            f"Traveller '{clean_tid}' is not registered on trip '{clean_trip_id}'.",
            status_code=404,
        )

    target_sub = (
        db.query(DivergenceSubgroupRecord)
        .filter_by(trip_id=clean_trip_id, subgroup_id=clean_sub_id)
        .first()
    )
    if not target_sub:
        raise DivergenceServiceError(
            f"Target subgroup '{clean_sub_id}' not found for trip '{clean_trip_id}'.",
            status_code=404,
        )

    assignment = (
        db.query(DivergenceAssignmentRecord)
        .filter_by(trip_id=clean_trip_id, traveller_id=clean_tid)
        .first()
    )
    if assignment:
        assignment.subgroup_id = clean_sub_id
    else:
        db.add(
            DivergenceAssignmentRecord(
                trip_id=clean_trip_id,
                traveller_id=clean_tid,
                subgroup_id=clean_sub_id,
            )
        )

    pref = db.query(TravellerPreferenceRecord).filter_by(traveller_id=clean_tid).first()
    traveller_label = (pref.name if pref and pref.name else None) or clean_tid
    _create_trip_notification(
        db,
        trip_id=clean_trip_id,
        title="Traveller Reassigned",
        message=f"{traveller_label} was assigned to {target_sub.name}.",
        category="divergence_alert",
        priority="normal",
        related_entity_id=clean_sub_id,
        related_entity_type="subgroup",
    )
    db.commit()
    return get_company_divergence_dashboard(db, clean_trip_id)


def reset_divergence_statuses(db: Session, trip_id: str) -> Dict[str, Any]:
    """
    Reset live reunion statuses of existing subgroups back to 'Diverged'
    without deleting trip records, subgroup definitions, or traveller assignments.
    """
    clean_trip_id = trip_id.strip()
    trip = db.query(TripRecord).filter_by(trip_id=clean_trip_id).first()
    if not trip:
        raise DivergenceServiceError(f"Trip '{clean_trip_id}' not found.", status_code=404)

    subgroups = (
        db.query(DivergenceSubgroupRecord)
        .filter_by(trip_id=clean_trip_id)
        .all()
    )
    for sub in subgroups:
        sub.status = "Diverged"

    if subgroups:
        _create_trip_notification(
            db,
            trip_id=clean_trip_id,
            title="Divergence Statuses Reset",
            message="All subgroup reunion statuses were reset to Diverged.",
            category="divergence_alert",
            priority="normal",
        )
    db.commit()
    return get_company_divergence_dashboard(db, clean_trip_id)


def broadcast_divergence_alert(
    db: Session,
    trip_id: str,
    title: str,
    message: str,
    priority: str = "important",
) -> Dict[str, Any]:
    clean_trip_id = trip_id.strip()
    trip = db.query(TripRecord).filter_by(trip_id=clean_trip_id).first()
    if not trip:
        raise DivergenceServiceError(f"Trip '{clean_trip_id}' not found.", status_code=404)

    clean_priority = priority if priority in {"normal", "important", "warning"} else "important"
    _create_trip_notification(
        db,
        trip_id=clean_trip_id,
        title=title.strip() or "Coordinator Alert",
        message=message.strip(),
        category="divergence_alert",
        priority=clean_priority,
    )
    db.commit()
    return get_company_divergence_dashboard(db, clean_trip_id)
