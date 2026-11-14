# Globetrottr — Group Travel Planning & Personalised AI Itinerary Platform

Globetrottr is a group travel planning application that enables travel companies to create master trips, generate three AI-curated itinerary alternatives (**Relaxed**, **Balanced**, and **Adventure**), review/edit/approve those alternatives, and deliver personalised individual or group itinerary recommendations to travellers along with road-routing and comfort analysis.

---

## Project Architecture

```text
Globetrottr/
├── README.md
├── .env.example
├── .gitignore
├── ai_ml/                              # AI/ML Generation, Validation, Recommendation & Comfort
│   ├── generate_itinerary.py           # Dynamic Groq LLM itinerary generator + strict rule validation
│   ├── prompts/
│   │   └── generate_itinerary.txt      # Structured system/user prompt template
│   ├── schemas/
│   │   ├── itinerary.schema.json       # Draft 2020-12 JSON Schema for 3 generated options
│   │   └── recommendation.schema.json  # Draft 2020-12 JSON Schema for recommendation output
│   ├── recommendation/
│   │   ├── approval_gate.py            # Enforces company approval before traveller recommendations
│   │   └── recommender.py              # Weighted scorer (40% interests, 30% activity level, 30% pace)
│   ├── comfort/
│   │   └── comfort_analyzer.py         # GPS turn-angle & winding-road motion-sickness comfort scorer
│   ├── integrations/
│   │   └── weather_api.py              # Open-Meteo weather forecast integration
│   ├── validators/
│   │   └── validate_itinerary.py       # Standalone schema & master-rule validator
│   └── tests/                          # AI/ML unit & contract test suite
└── backend/                            # FastAPI + PostgreSQL + SQLAlchemy Backend
    ├── main.py                         # FastAPI application & REST API endpoints
    ├── database.py                     # SQLAlchemy engine, SessionLocal & get_db dependency
    ├── init_db.py                      # Database table creation script
    ├── migrate_db.py                   # Safe, non-destructive schema migration script
    ├── requirements.txt                # Python package dependencies
    ├── API_DOCUMENTATION.md            # Complete API contract with request/response examples
    ├── SETUP.md                        # Step-by-step installation, DB, OSRM & test guide
    ├── ENVIRONMENT.md                  # Environment variables & security configuration
    ├── models/
    │   ├── db_models.py                # SQLAlchemy ORM models (trips, options, travellers, notifications)
    │   ├── trip.py                     # Trip, Day, Activity, Location Pydantic models
    │   ├── option.py                   # GeneratedOption & OptionUpdate Pydantic models
    │   ├── preferences.py              # TravellerPreferences, TravellerCreate, TripTravellerAssociate
    │   ├── recommendation.py           # Recommendation request/response Pydantic models
    │   ├── notification.py             # NotificationCreate Pydantic model
    │   └── routing.py                  # OSRM routing & schedule integration Pydantic models
    ├── services/
    │   ├── itinerary_generator.py      # Adapter mapping DB TripRecord -> AI/ML master_data
    │   ├── recommendation.py           # Group recommendation aggregation & tie-breaking service
    │   └── routing.py                  # Modular OSRM road distance, travel time & schedule service
    └── tests/
        └── test_backend.py             # Comprehensive backend & end-to-end workflow test suite
```

---

## Core Workflows

### 1. Master Trip & AI Itinerary Generation
1. A travel company creates a trip via `POST /trips` with destination, dates, days, and activities (`is_fixed`, `is_optional`, `walking_level`, coordinates, and timings).
2. Calling `POST /trips/{trip_id}/generate` passes the saved trip dynamically as `master_data` to `generate_itineraries(master_data=master_data, save_output=False)`.
3. Exactly three alternatives (`relaxed`, `balanced`, `adventure`) are generated with initial status `pending_approval` and validated against `ai_ml/schemas/itinerary.schema.json` and master activity rules:
   - **`is_fixed = true`**: Must remain in all 3 alternatives on its original day with all details and timings unaltered.
   - **`is_optional = false`**: Mandatory activity; must remain in all 3 alternatives on its original day.
   - **`is_optional = true`**: Optional activity; may be selected or omitted depending on itinerary style.
   - No invented activities are permitted, and schedules on each day are checked for non-overlapping valid `HH:MM` times.

### 2. Company Approval Gate
1. All generated alternatives start as `pending_approval`.
2. The company can inspect (`GET /trips/{trip_id}/options`), edit (`PUT /trips/{trip_id}/options/{option_id}`), approve (`PUT /trips/{trip_id}/options/{option_id}/approve`), or reject (`PUT /trips/{trip_id}/options/{option_id}/reject`) any alternative.
3. Editing an approved (or rejected) alternative validates the updated schedule against master constraints and automatically resets its status to `pending_approval`.
4. Traveller recommendations remain **blocked** (`409 Conflict`) until **all three** alternatives (`relaxed`, `balanced`, `adventure`) are `approved`.

### 3. Traveller Association & Personalised Recommendation
1. Travellers are registered and associated with trips via `POST /trips/{trip_id}/travellers` (or by passing `trip_id` in `PUT /travellers/{traveller_id}/preferences` or `POST /travellers`).
2. Individual recommendations (`POST /trips/{trip_id}/recommendation`) verify that:
   - The trip exists.
   - The traveller's preferences exist.
   - The traveller is associated with the requested trip.
   - All three trip options are approved by the company.
3. The recommender scores each approved option exclusively against that individual traveller's preferences (**40% interest match**, **30% activity level**, **30% preferred pace**) and returns both the match breakdown and the full recommended option.

### 4. OSRM Road Routing & Comfort Integration
- Kept modular in `backend/services/routing.py` (`POST /routing/distance`, `POST /routing/route`, `GET /trips/{trip_id}/routing`, `GET /trips/{trip_id}/options/{option_id}/routing`, `POST /trips/{trip_id}/options/{option_id}/schedule`).
- Calculates road distance, travel time, multi-stop routes, route ordering optimization, turn-angle comfort reports, and schedule conflict/overlap adjustments.
- Gracefully reports `"status": "unavailable"` with `null` distance/duration values when coordinates are missing or the OSRM service is unreachable—never inventing road metrics.

---

## Quick Start

### 1. Install Dependencies
```bash
./backend/venv/bin/pip install -r backend/requirements.txt
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` in the project root and set your `GROQ_API_KEY` and `DATABASE_URL`:
```bash
cp .env.example .env
```

### 3. Initialize / Migrate Database
```bash
./backend/venv/bin/python backend/init_db.py
./backend/venv/bin/python backend/migrate_db.py
```

### 4. Start the Backend Server
```bash
./backend/venv/bin/uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000
```
- **API Base URL**: `http://localhost:8000`
- **Swagger UI**: `http://localhost:8000/docs`
- **Frontend CORS**: Configured for `http://localhost:5173` by default.

### 5. Run Automated Tests
```bash
./backend/venv/bin/python -m pytest -v
```

---

## Documentation Links

- [Backend Setup Guide](file:///Users/aakanksha/Desktop/Globetrottr/backend/SETUP.md)
- [Environment Configuration Guide](file:///Users/aakanksha/Desktop/Globetrottr/backend/ENVIRONMENT.md)
- [API Contract & Documentation](file:///Users/aakanksha/Desktop/Globetrottr/backend/API_DOCUMENTATION.md)

## Authentication Status
Authentication is **not yet implemented** in this version of the backend. All endpoints are currently open to facilitate frontend integration and prototype testing.
