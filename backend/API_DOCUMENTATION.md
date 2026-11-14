# Globetrottr Backend — API Documentation & Frontend Integration Contract

- **Base URL**: `http://localhost:8000`
- **Swagger UI**: `http://localhost:8000/docs`
- **Allowed Frontend Origin (CORS)**: `http://localhost:5173`
- **Authentication**: Not yet implemented (endpoints are currently open for frontend integration).

---

## Summary of Endpoints

| Category | Method | Endpoint | Description |
| :--- | :--- | :--- | :--- |
| **Health** | `GET` | `/` | Welcome message |
| **Health** | `GET` | `/health` | Health check (`{"status": "ok"}`) |
| **Trips** | `POST` | `/trips` | Create a new master trip |
| **Trips** | `GET` | `/trips` | List all trips with day, option and traveller counts |
| **Trips** | `GET` | `/trips/{trip_id}` | Retrieve full details of a trip |
| **Trips** | `PUT` / `PATCH` | `/trips/{trip_id}` | Update trip details (resets option approvals if `days` change) |
| **Itineraries** | `POST` | `/trips/{trip_id}/generate` | Generate 3 AI itinerary alternatives (`?regenerate=true` to regenerate unapproved options) |
| **Itineraries** | `POST` | `/trips/{trip_id}/regenerate` | Alias to regenerate unapproved itinerary options |
| **Itineraries** | `GET` | `/trips/{trip_id}/options` | List the 3 generated itinerary alternatives for a trip |
| **Itineraries** | `GET` | `/trips/{trip_id}/options/{option_id}` | Retrieve a single generated alternative |
| **Itineraries** | `PUT` / `PATCH` | `/trips/{trip_id}/options/{option_id}` | Edit an alternative (`summary`, `days`) and reset status to `pending_approval` |
| **Approval** | `PUT` | `/trips/{trip_id}/options/{option_id}/approve` | Approve a `pending_approval` alternative |
| **Approval** | `PUT` | `/trips/{trip_id}/options/{option_id}/reject` | Reject a `pending_approval` alternative |
| **Travellers** | `POST` | `/travellers` | Register a new traveller (optionally associating with `trip_id`) |
| **Travellers** | `GET` | `/travellers` | List all travellers and their preferences |
| **Travellers** | `GET` | `/travellers/{traveller_id}` | Retrieve a traveller's profile, preferences and associated `trip_ids` |
| **Preferences** | `PUT` | `/travellers/{traveller_id}/preferences` | Save or update traveller preferences (supports optional `trip_id` association) |
| **Preferences** | `GET` | `/travellers/{traveller_id}/preferences` | Retrieve a traveller's preferences and associated `trip_ids` |
| **Trip Travellers** | `POST` | `/trips/{trip_id}/travellers` | Associate a traveller with a trip |
| **Trip Travellers** | `GET` | `/trips/{trip_id}/travellers` | List all travellers associated with a trip |
| **Trip Travellers** | `PUT` | `/trips/{trip_id}/travellers/{traveller_id}/preferences` | Save preferences and associate traveller with trip in one call |
| **Trip Travellers** | `DELETE` | `/trips/{trip_id}/travellers/{traveller_id}` | Remove a traveller from a trip |
| **Recommendation** | `POST` | `/trips/{trip_id}/recommendation` | Request an individual AI recommendation for a trip traveller |
| **Recommendation** | `POST` | `/trips/{trip_id}/recommend` | Request a group recommendation (via `individual_scores` or trip travellers) |
| **Routing (OSRM)** | `POST` | `/routing/distance` | Calculate road distance, travel time and comfort report between two points |
| **Routing (OSRM)** | `POST` | `/routing/route` | Calculate multi-stop road route (with optional `optimize: true`) |
| **Routing (OSRM)** | `GET` | `/trips/{trip_id}/routing` | Get road routing and schedule validation report for a master trip |
| **Routing (OSRM)** | `GET` | `/trips/{trip_id}/options/{option_id}/routing` | Get road routing and schedule validation report for a generated option |
| **Routing (OSRM)** | `POST` | `/trips/{trip_id}/options/{option_id}/schedule` | Integrate road travel times into an option's flexible schedule |
| **Notifications** | `POST` | `/trips/{trip_id}/notifications` | Create a notification for explicit or all trip travellers |
| **Notifications** | `GET` | `/trips/{trip_id}/notifications` | List notifications created for a trip |
| **Notifications** | `GET` | `/travellers/{traveller_id}/notifications` | List notifications for a traveller (`?include_dismissed=false`) |
| **Notifications** | `GET` | `/travellers/{traveller_id}/notifications/unread-count` | Get unread notification count for a traveller |
| **Notifications** | `PATCH` | `/travellers/{traveller_id}/notifications/{notification_id}/read` | Mark one notification as read |
| **Notifications** | `PATCH` | `/travellers/{traveller_id}/notifications/read-all` | Mark all unread notifications for a traveller as read |
| **Notifications** | `PATCH` | `/travellers/{traveller_id}/notifications/{notification_id}/pin` | Pin or unpin a notification |
| **Notifications** | `PATCH` | `/travellers/{traveller_id}/notifications/{notification_id}/dismiss` | Dismiss a notification |

---

## Detailed Endpoint Specifications & Examples

### 1. Create a Trip — `POST /trips`

- **Status Code**: `201 Created` (`400 Bad Request` on duplicate activity/day IDs or overlapping schedules)

**Request Body:**
```json
{
  "title": "Jaipur Royal Heritage & Desert Cultural Tour",
  "destination": "Jaipur, Rajasthan, India",
  "start_date": "2026-12-10",
  "group_size": 4,
  "days": [
    {
      "day_number": 1,
      "activities": [
        {
          "activity_id": "JPR-101",
          "name": "Amber Fort Guided Heritage Walk",
          "description": "Guided tour of the hilltop Amber Fort and Sheesh Mahal.",
          "location": {
            "name": "Amber Fort, Jaipur",
            "latitude": 26.9855,
            "longitude": 75.8513
          },
          "duration": 120,
          "category": "heritage",
          "interest_tags": ["history", "architecture", "culture"],
          "is_fixed": true,
          "is_optional": false,
          "walking_level": "moderate",
          "start_time": "09:00",
          "end_time": "11:00"
        },
        {
          "activity_id": "JPR-102",
          "name": "City Palace Museum Visit",
          "description": "Explore royal courtyards, textiles and museum galleries.",
          "location": {
            "name": "City Palace, Jaipur",
            "latitude": 26.9258,
            "longitude": 75.8237
          },
          "duration": 90,
          "category": "culture",
          "interest_tags": ["history", "culture", "museums"],
          "is_fixed": false,
          "is_optional": false,
          "walking_level": "easy",
          "start_time": "13:00",
          "end_time": "14:30"
        },
        {
          "activity_id": "JPR-103",
          "name": "Nahargarh Fort Sunset Trek",
          "description": "Steep scenic hike up to Nahargarh Fort ridge.",
          "location": {
            "name": "Nahargarh Fort, Jaipur",
            "latitude": 26.9373,
            "longitude": 75.8155
          },
          "duration": 90,
          "category": "adventure",
          "interest_tags": ["trekking", "photography", "outdoor"],
          "is_fixed": false,
          "is_optional": true,
          "walking_level": "strenuous",
          "start_time": "16:30",
          "end_time": "18:00"
        }
      ]
    }
  ]
}
```

**Response (`201 Created`):**
```json
{
  "trip_id": "TRIP-8F4A2C19",
  "title": "Jaipur Royal Heritage & Desert Cultural Tour",
  "destination": "Jaipur, Rajasthan, India",
  "days": [
    {
      "day_number": 1,
      "activities": [
        {
          "activity_id": "JPR-101",
          "name": "Amber Fort Guided Heritage Walk",
          "description": "Guided tour of the hilltop Amber Fort and Sheesh Mahal.",
          "location": {
            "name": "Amber Fort, Jaipur",
            "latitude": 26.9855,
            "longitude": 75.8513
          },
          "duration": 120,
          "category": "heritage",
          "interest_tags": ["history", "architecture", "culture"],
          "is_fixed": true,
          "is_optional": false,
          "walking_level": "moderate",
          "start_time": "09:00",
          "end_time": "11:00"
        }
      ]
    }
  ],
  "start_date": "2026-12-10",
  "group_size": 4
}
```

---

### 2. List All Trips — `GET /trips`

**Response (`200 OK`):**
```json
[
  {
    "trip_id": "TRIP-8F4A2C19",
    "title": "Jaipur Royal Heritage & Desert Cultural Tour",
    "destination": "Jaipur, Rajasthan, India",
    "day_count": 1,
    "option_counts": {
      "pending_approval": 3,
      "approved": 0,
      "rejected": 0
    },
    "traveller_count": 2,
    "start_date": "2026-12-10",
    "group_size": 4
  }
]
```

---

### 3. Generate Three Itinerary Alternatives — `POST /trips/{trip_id}/generate`

- **Query Parameters**: `regenerate` (`bool`, default `false`).
- **Status Codes**:
  - `200 OK`: Three options generated and saved with status `pending_approval`.
  - `404 Not Found`: Trip not found.
  - `409 Conflict`: Options already exist (`regenerate=false`) or at least one option is already `approved`.
  - `503 Service Unavailable`: `GROQ_API_KEY` is missing.

**Response (`200 OK`):**
```json
{
  "message": "Three AI-generated itinerary options created successfully",
  "trip_id": "TRIP-8F4A2C19",
  "options": [
    {
      "option_id": "TRIP-8F4A2C19_relaxed",
      "trip_id": "TRIP-8F4A2C19",
      "style": "relaxed",
      "status": "pending_approval",
      "summary": "Relaxed itinerary for Jaipur, Rajasthan, India.",
      "days": [
        {
          "day_number": 1,
          "activities": [
            {
              "activity_id": "JPR-101",
              "name": "Amber Fort Guided Heritage Walk",
              "description": "Guided tour of the hilltop Amber Fort and Sheesh Mahal.",
              "location": {
                "name": "Amber Fort, Jaipur",
                "latitude": 26.9855,
                "longitude": 75.8513
              },
              "duration": 120,
              "category": "heritage",
              "is_fixed": true,
              "is_optional": false,
              "walking_level": "moderate",
              "start_time": "09:00",
              "end_time": "11:00"
            },
            {
              "activity_id": "JPR-102",
              "name": "City Palace Museum Visit",
              "description": "Explore royal courtyards, textiles and museum galleries.",
              "location": {
                "name": "City Palace, Jaipur",
                "latitude": 26.9258,
                "longitude": 75.8237
              },
              "duration": 90,
              "category": "culture",
              "is_fixed": false,
              "is_optional": false,
              "walking_level": "easy",
              "start_time": "13:00",
              "end_time": "14:30"
            }
          ]
        }
      ]
    },
    {
      "option_id": "TRIP-8F4A2C19_balanced",
      "trip_id": "TRIP-8F4A2C19",
      "style": "balanced",
      "status": "pending_approval",
      "summary": "Balanced itinerary for Jaipur, Rajasthan, India.",
      "days": [...]
    },
    {
      "option_id": "TRIP-8F4A2C19_adventure",
      "trip_id": "TRIP-8F4A2C19",
      "style": "adventure",
      "status": "pending_approval",
      "summary": "Adventure itinerary for Jaipur, Rajasthan, India.",
      "days": [...]
    }
  ]
}
```

---

### 4. Edit an Itinerary Alternative — `PUT /trips/{trip_id}/options/{option_id}`

- Validates that no invented activities are added, fixed/mandatory activities are preserved on their original days, and schedules do not overlap.
- Automatically resets `status` to `"pending_approval"` (even if previously `"approved"` or `"rejected"`).

**Request Body:**
```json
{
  "summary": "Company-reviewed relaxed Jaipur itinerary with extended lunch break"
}
```

**Response (`200 OK`):**
```json
{
  "message": "Option updated successfully and status reset to pending_approval",
  "option_id": "TRIP-8F4A2C19_relaxed",
  "trip_id": "TRIP-8F4A2C19",
  "style": "relaxed",
  "status": "pending_approval",
  "summary": "Company-reviewed relaxed Jaipur itinerary with extended lunch break",
  "days": [...]
}
```

---

### 5. Approve or Reject an Alternative

- `PUT /trips/{trip_id}/options/{option_id}/approve`
- `PUT /trips/{trip_id}/options/{option_id}/reject`
- Requires the option to be in `"pending_approval"` state (`400 Bad Request` otherwise).

**Response (`200 OK`):**
```json
{
  "message": "Option approved successfully",
  "option_id": "TRIP-8F4A2C19_relaxed",
  "trip_id": "TRIP-8F4A2C19",
  "style": "relaxed",
  "status": "approved",
  "summary": "Company-reviewed relaxed Jaipur itinerary with extended lunch break",
  "days": [...]
}
```

---

### 6. Associate Traveller with Trip & Save Preferences

#### `POST /trips/{trip_id}/travellers`
**Request Body:**
```json
{
  "traveller_id": "TRAV-JAIPUR-1",
  "name": "Aarav Sharma",
  "interests": ["trekking", "photography", "outdoor", "food"],
  "preferred_pace": "fast",
  "activity_level": "high"
}
```

**Response (`201 Created`):**
```json
{
  "message": "Traveller associated with trip successfully",
  "trip_id": "TRIP-8F4A2C19",
  "traveller_id": "TRAV-JAIPUR-1",
  "joined_at": "2026-11-14T15:10:00+00:00",
  "preferences": {
    "traveller_id": "TRAV-JAIPUR-1",
    "name": "Aarav Sharma",
    "email": null,
    "interests": ["trekking", "photography", "outdoor", "food"],
    "preferred_pace": "fast",
    "activity_level": "high",
    "budget": null,
    "walking_preference": null,
    "rest_preference": null,
    "motion_sickness_sensitivity": null,
    "trip_ids": ["TRIP-8F4A2C19"]
  }
}
```

#### `PUT /travellers/{traveller_id}/preferences`
**Request Body:**
```json
{
  "traveller_id": "TRAV-JAIPUR-1",
  "trip_id": "TRIP-8F4A2C19",
  "interests": ["trekking", "photography", "outdoor"],
  "preferred_pace": "fast",
  "activity_level": "high",
  "budget": "moderate",
  "walking_preference": "strenuous",
  "rest_preference": "minimal",
  "motion_sickness_sensitivity": "low"
}
```

---

### 7. Individual Traveller Recommendation — `POST /trips/{trip_id}/recommendation`

- **Status Codes**:
  - `200 OK`: Returns personalised recommendation and full recommended option.
  - `400 Bad Request`: Traveller is not associated with the requested trip.
  - `404 Not Found`: Trip or traveller preferences not found.
  - `409 Conflict`: Blocked because not all 3 itinerary options are approved yet.

**Request Body:**
```json
{
  "traveller_id": "TRAV-JAIPUR-1"
}
```

**Blocked Response (`409 Conflict` when any option is pending/rejected):**
```json
{
  "detail": {
    "status": "blocked",
    "message": "All three itinerary options must be approved before recommendations are available."
  }
}
```

**Approved Response (`200 OK`):**
```json
{
  "status": "success",
  "traveller_id": "TRAV-JAIPUR-1",
  "trip_id": "TRIP-8F4A2C19",
  "recommended_itinerary_id": "TRIP-8F4A2C19_adventure",
  "recommended_style": "adventure",
  "match_score": 73.33,
  "explanation": "The adventure itinerary best matches the traveller's interests, activity level and preferred pace.",
  "all_scores": {
    "adventure": 73.33,
    "balanced": 58.33,
    "relaxed": 22.5
  },
  "recommendation": {
    "recommended_itinerary_id": "TRIP-8F4A2C19_adventure",
    "recommended_style": "adventure",
    "match_score": 73.33,
    "explanation": "The adventure itinerary best matches the traveller's interests, activity level and preferred pace.",
    "all_scores": {
      "adventure": 73.33,
      "balanced": 58.33,
      "relaxed": 22.5
    }
  },
  "recommended_option": {
    "option_id": "TRIP-8F4A2C19_adventure",
    "trip_id": "TRIP-8F4A2C19",
    "style": "adventure",
    "status": "approved",
    "summary": "Adventure itinerary for Jaipur, Rajasthan, India.",
    "days": [...]
  }
}
```

---

### 8. OSRM Routing Endpoints

#### `POST /routing/distance`
**Request Body:**
```json
{
  "origin": {
    "name": "Amber Fort",
    "latitude": 26.9855,
    "longitude": 75.8513
  },
  "destination": {
    "name": "City Palace",
    "latitude": 26.9258,
    "longitude": 75.8237
  },
  "sensitivity": "medium"
}
```

**Response (`200 OK` when OSRM is available):**
```json
{
  "status": "ok",
  "available": true,
  "reason": null,
  "message": "Route calculated successfully.",
  "origin": {
    "name": "Amber Fort",
    "latitude": 26.9855,
    "longitude": 75.8513
  },
  "destination": {
    "name": "City Palace",
    "latitude": 26.9258,
    "longitude": 75.8237
  },
  "distance_meters": 11450.0,
  "distance_km": 11.45,
  "duration_seconds": 1380.0,
  "duration_minutes": 23.0,
  "geometry": [
    {"lat": 26.9855, "lon": 75.8513},
    {"lat": 26.95, "lon": 75.84},
    {"lat": 26.9258, "lon": 75.8237}
  ],
  "comfort": {
    "comfort_score": 100,
    "comfort_level": "comfortable",
    "sharp_turns": 0,
    "turn_angles": [4.95],
    "winding_sections": 0,
    "sensitivity": "medium",
    "explanation": "Detected 0 sharp turns and 0 winding sections. Comfort score adjusted for medium sensitivity."
  }
}
```

**Response (`200 OK` when coordinates are missing or OSRM is unavailable):**
```json
{
  "status": "unavailable",
  "available": false,
  "reason": "missing_coordinates",
  "message": "Road routing is unavailable because one or more locations are missing coordinates.",
  "origin": {"name": "Amber Fort", "latitude": null, "longitude": null},
  "destination": {"name": "City Palace", "latitude": 26.9258, "longitude": 75.8237},
  "distance_meters": null,
  "distance_km": null,
  "duration_seconds": null,
  "duration_minutes": null,
  "geometry": [],
  "comfort": null
}
```
