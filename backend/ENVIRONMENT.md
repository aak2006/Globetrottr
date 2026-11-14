# Globetrottr Backend — Environment & Configuration Guide

This document describes all environment variables, database connection settings, CORS rules, AI/ML credentials, and OSRM routing settings used by the Globetrottr backend.

---

## 1. Environment File Location

Place your `.env` file in the project root directory (`/Users/aakanksha/Desktop/Globetrottr/.env`).
- `.env` and `.env.*` are excluded from Git in `.gitignore`.
- A template is provided at `.env.example`.
- Never commit API keys or database passwords to version control.

---

## 2. Environment Variables Reference

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `DATABASE_URL` | No (uses default local DB) | `postgresql+psycopg2:///globetrottr_db` | SQLAlchemy connection URL for PostgreSQL. |
| `GROQ_API_KEY` | Yes (for live AI generation) | None | Groq API key used by `ai_ml/generate_itinerary.py`. |
| `GROQ_MODEL` | No | `openai/gpt-oss-120b` | LLM model name used for itinerary generation. |
| `CORS_ORIGINS` | No | `http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000` | Comma-separated list of allowed frontend origins. Wildcard `*` is filtered out. |
| `OSRM_BASE_URL` | No | `http://localhost:5000` | Base URL for the OSRM routing server. |
| `OSRM_PROFILE` | No | `driving` | OSRM routing profile (`driving`, `walking`, `cycling`). |
| `OSRM_TIMEOUT_SECONDS` | No | `10.0` | Timeout in seconds for HTTP calls to OSRM. |
| `RUN_LIVE_AI_TESTS` | No | `0` | Set to `1` alongside `GROQ_API_KEY` to enable live Groq LLM calls during `pytest`. |

---

## 3. Example `.env`

```env
DATABASE_URL=postgresql+psycopg2:///globetrottr_db
GROQ_API_KEY=gsk_your_actual_groq_key_here
GROQ_MODEL=openai/gpt-oss-120b
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000
OSRM_BASE_URL=http://localhost:5000
OSRM_PROFILE=driving
OSRM_TIMEOUT_SECONDS=10.0
```

---

## 4. Security & Error Handling Behavior

- **Missing `GROQ_API_KEY`**: Calling `POST /trips/{trip_id}/generate` without `GROQ_API_KEY` configured returns `503 Service Unavailable` with `"AI itinerary generation service is not configured (missing GROQ_API_KEY)."` without exposing any internal credentials or stack traces.
- **CORS Protection**: `backend/main.py` strips any `"*"` wildcard from `CORS_ORIGINS` and explicitly restricts allowed origins to the configured frontend URLs (including `http://localhost:5173`), allowing `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, and `OPTIONS`.
- **Unavailable OSRM Service**: If the OSRM server at `OSRM_BASE_URL` is offline or unreachable, routing endpoints return HTTP `200` with `"status": "unavailable"`, `"available": false`, and `null` distance/duration fields rather than crashing or inventing distances.
- **Authentication**: Authentication and role-based access control (company vs. traveller tokens) are not yet implemented; endpoints currently accept unauthenticated requests for local frontend integration.
