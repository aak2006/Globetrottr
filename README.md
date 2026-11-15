# Globetrottr --- AI/ML Module

The `ai_ml` module powers Globetrottr's intelligent travel-planning
features. It contains the itinerary-generation workflow,
traveller-to-itinerary recommendation logic, route-comfort analysis,
weather integration, data contracts, validation utilities, and automated
tests.

The aim is to make group travel more personal without taking itinerary
control away from the travel company.

## Key capabilities

### 1. AI-powered itinerary generation

- Accepts a travel company's master itinerary as the source for
  itinerary generation.
- Uses the Groq API with the `openai/gpt-oss-120b` model.
- Generates up to three itinerary styles:
  - **Relaxed** --- a slower-paced option.
  - **Balanced** --- a mix of activities and downtime.
  - **Adventure** --- a more activity-focused option.
- Uses a generation prompt stored in `prompts/generate_itinerary.txt`.
- Validates generated itinerary data against the itinerary JSON schema
  before it is consumed by the application.
- Keeps the travel company in the approval workflow: generated options
  can be reviewed before being offered to travellers.

Main implementation: `generate_itinerary.py`

### 2. Personalised recommendation engine

The recommendation module matches a traveller's preferences with the
available itinerary styles.

Preference Weight

---

Interests 40%
Activity level 30%
Preferred pace 30%

The recommender calculates compatibility using these weighted
preferences and selects the best-matching option from the
company-approved itineraries.

Relevant files:

- `recommendation/recommender.py` --- recommendation logic.
- `recommendation/approval_gate.py` --- approval workflow support.
- `api_contract/recommendation_input.json` --- example/input contract.
- `api_contract/recommendation_output.json` --- example/output
  contract.
- `schemas/recommendation.schema.json` --- recommendation data schema.

### 3. Route comfort and motion-sickness support

The comfort module analyses route characteristics to identify sections
that may be uncomfortable, especially winding roads.

The analysis considers route geometry and curvature-related features and
produces a comfort-risk assessment. The module is intended to support
advance awareness and practical comfort suggestions; it should not be
interpreted as a medical diagnosis or a guaranteed prediction of motion
sickness.

Main implementation: `comfort/comfort_analyzer.py`

### 4. Weather integration

The integrations module contains the weather API integration used to
provide weather context for travel planning and itinerary generation.

Main implementation: `integrations/weather_api.py`

### 5. Data contracts and validation

The module includes structured examples and schemas to keep data
exchanged between components consistent.

- `schemas/itinerary.schema.json` --- itinerary structure.
- `schemas/recommendation.schema.json` --- recommendation structure.
- `api_contract/` --- sample recommendation inputs and outputs, plus
  sample data.
- `validators/validate_itinerary.py` --- itinerary validation utility.

## Project structure

```text
ai_ml/
├── api_contract/
│   ├── recommendation_input.json
│   ├── recommendation_output.json
│   ├── sample_input.json
│   └── sample_output.json
├── comfort/
│   └── comfort_analyzer.py
├── integrations/
│   ├── __init__.py
│   └── weather_api.py
├── prompts/
│   └── generate_itinerary.txt
├── recommendation/
│   ├── __init__.py
│   ├── approval_gate.py
│   └── recommender.py
├── sample_data/
│   ├── generated_itineraries.json
│   └── master_munnar_itinerary.json
├── schemas/
│   ├── itinerary.schema.json
│   └── recommendation.schema.json
├── tests/
│   ├── test_approval_gate.py
│   ├── test_comfort_analyzer.py
│   ├── test_group_recommendation.py
│   ├── test_recommendation_contract.py
│   ├── test_recommender.py
│   └── test_schema.py
├── validators/
│   └── validate_itinerary.py
├── generate_itinerary.py
├── groq_test.py
├── test_customer_profiles.py
├── test_groq.py
├── .env                 # local secrets; do not commit
├── .gitignore
└── README.md
```

## Technology stack

---

Technology / component Role

---

Python Core AI/ML implementation

Groq API Access to the language model

`openai/gpt-oss-120b` Itinerary-generation model

JSON Schema Validation of structured itinerary
and recommendation data

OpenStreetMap / route geometry data Geographic and road-route context
for comfort analysis

SRTM elevation data Elevation context where available

Open-Meteo Weather information integration

pytest Automated tests

---

The comfort-analysis tests and implementation are part of this
repository. Any separately explored classification models should only be
described as deployed models if they are present in the current
implementation.

## Setup

Run these commands from the repository root (the directory containing
`ai_ml`).

### 1. Create and activate a virtual environment

**Windows PowerShell**

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
```

**macOS / Linux**

```bash
python3 -m venv .venv
source .venv/bin/activate
```

### 2. Install dependencies

If the repository contains a dependency file for this module, install
from it:

```bash
pip install -r ai_ml/requirements.txt
```

If there is no `requirements.txt` yet, install the packages
listed/imported by the current implementation and add the verified
dependencies to a requirements file. Do not assume that a package is
required without checking the imports.

### 3. Configure environment variables

Create a local `.env` file in the location expected by the application
and add your Groq API key:

```env
GROQ_API_KEY=your_groq_api_key
```

Never commit `.env`, API keys, or other credentials. Keep `.env`
excluded through `.gitignore`.

## Running and checking the module

Run commands from the repository root unless stated otherwise.

### Test the Groq connection

```bash
python ai_ml/groq_test.py
```

### Run itinerary generation

```bash
python ai_ml/generate_itinerary.py
```

The script may require the expected master-itinerary input and
environment configuration. Check its configuration or function entry
point before running it in a new environment.

### Run the automated test suite

Install `pytest` if it is not already available, then run:

```bash
python -m pytest ai_ml/tests -v
```

The test directory includes coverage for:

- Approval-gate behaviour.
- Route-comfort analysis.
- Group recommendation.
- Recommendation input/output contracts.
- Recommendation logic.
- Schema validation.

### Validate itinerary data

The validation utility is:

```text
ai_ml/validators/validate_itinerary.py
```

Check the script's argument interface before invoking it; the expected
input path and command-line options depend on its implementation.

## Sample data

The `sample_data/` directory contains:

- `master_munnar_itinerary.json` --- sample master itinerary input.
- `generated_itineraries.json` --- sample generated itinerary data.

These files can be used when inspecting the expected data flow and
testing compatible components.

## Security and contribution notes

- Store API credentials only in local environment files or approved
  secret stores.
- Do not push `.env`, access tokens, or private keys.
- Keep generated and exchanged data consistent with the JSON schemas.
- Add or update tests when changing recommendation, approval,
  validation, or comfort-analysis behaviour.
- Do not describe experimental or planned functionality as
  production-ready until it has been implemented and tested.

---

**Globetrottr --- One group. Multiple personalised journeys. One
connected experience.**
