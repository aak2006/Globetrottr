# Globetrottr Backend — Setup, Database, OSRM & Testing Guide

## 1. Prerequisites

- **Python**: Python 3.11+ (project virtual environment located at `backend/venv`)
- **PostgreSQL**: Local PostgreSQL server running on port `5432` with database `globetrottr_db`
- **Groq API Key**: Required for live AI/ML itinerary generation (`GROQ_API_KEY` in `.env`)
- **OSRM (Optional)**: Local Docker OSRM instance on port `5000` for live road routing

---

## 2. Installation Steps

From the project root (`/Users/aakanksha/Desktop/Globetrottr`):

```bash
# Activate the existing virtual environment (or use ./backend/venv/bin/python directly)
source backend/venv/bin/activate

# Install all required dependencies
pip install -r backend/requirements.txt
```

---

## 3. Database Setup & Safe Migrations

1. Ensure PostgreSQL is running locally and the database `globetrottr_db` exists:
   ```bash
   psql -l | grep globetrottr_db
   # If not created yet:
   createdb globetrottr_db
   ```

2. Verify the database connection:
   ```bash
   ./backend/venv/bin/python backend/database.py
   ```

3. Create any missing tables:
   ```bash
   ./backend/venv/bin/python backend/init_db.py
   ```

4. Run the non-destructive schema migration script (adds `trip_travellers` table, `name` and `email` columns on `traveller_preferences`, deduplicates legacy `(trip_id, style)` rows in `generated_options`, and adds `unique_trip_option_style`):
   ```bash
   ./backend/venv/bin/python backend/migrate_db.py
   ```

---

## 4. Starting the Backend Server

You can start the FastAPI server either from the project root or from the `backend/` directory:

### Option A: From Project Root (Recommended)
```bash
./backend/venv/bin/uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000
```

### Option B: From `backend/` Directory
```bash
cd backend
./venv/bin/uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

Once running:
- **Base URL**: `http://localhost:8000`
- **Health Check**: `http://localhost:8000/health`
- **Interactive Swagger Docs**: `http://localhost:8000/docs`
- **OpenAPI JSON**: `http://localhost:8000/openapi.json`

---

## 5. OSRM Routing Configuration & Running Locally

The routing module (`backend/services/routing.py`) connects to an OSRM server configured via `OSRM_BASE_URL`.
- When `OSRM_BASE_URL` is set in `.env` or the environment (e.g. `http://localhost:5000`), it always takes precedence.
- When `OSRM_BASE_URL` is unset or empty, it falls back to `https://router.project-osrm.org` for development and hackathon demo convenience (for production, run a self-hosted OSRM instance).

### Running OSRM Locally with Docker (Example for India / Southern Zone)
```bash
# 1. Download OpenStreetMap extract (e.g. southern-zone-latest.osm.pbf from Geofabrik)
mkdir -p osrm-data && cd osrm-data
curl -L -O https://download.geofabrik.de/asia/india/southern-zone-latest.osm.pbf

# 2. Extract, partition and customize road graph
docker run -t -v "${PWD}:/data" ghcr.io/project-osrm/osrm-backend osrm-extract -p /opt/car.lua /data/southern-zone-latest.osm.pbf
docker run -t -v "${PWD}:/data" ghcr.io/project-osrm/osrm-backend osrm-partition /data/southern-zone-latest.osrm
docker run -t -v "${PWD}:/data" ghcr.io/project-osrm/osrm-backend osrm-customize /data/southern-zone-latest.osrm

# 3. Start OSRM HTTP server on port 5000
docker run -t -i -p 5000:5000 -v "${PWD}:/data" ghcr.io/project-osrm/osrm-backend osrm-routed --algorithm mld /data/southern-zone-latest.osrm
```

Then set in `.env`:
```env
OSRM_BASE_URL=http://localhost:5000
OSRM_PROFILE=driving
OSRM_TIMEOUT_SECONDS=10.0
```

If OSRM is not running, the backend continues operating normally and all routing endpoints gracefully return `"status": "unavailable"` with `null` distance and travel-time fields.

---

## 6. Running Automated Tests

All automated tests use an isolated in-memory test database via FastAPI dependency overrides so your real PostgreSQL `globetrottr_db` data is **never** modified or overwritten during testing.

```bash
# Run the complete AI/ML and Backend test suite
./backend/venv/bin/python -m pytest -v

# Run standalone itinerary contract & rule validator
./backend/venv/bin/python ai_ml/validators/validate_itinerary.py
```

To also run the live Groq LLM integration test (requires network access and a valid `GROQ_API_KEY` in `.env`):
```bash
RUN_LIVE_AI_TESTS=1 ./backend/venv/bin/python -m pytest -v
```
