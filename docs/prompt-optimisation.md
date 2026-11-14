# Groq Prompt Optimisation – Globetrottr

**Date:** 14 November 2026  
**Selected model:** `openai/gpt-oss-120b`

## 1. Traveller Explanation Prompt

**File:** `prompts/traveller-explanation-v1.md`

**Objective:** Generate a concise explanation of why the selected itinerary matches a traveller's preferences.

### Input considerations
- Traveller interests
- Budget preference
- Preferred travel pace
- Walking tolerance
- Rest preference
- Selected itinerary details
- Compatibility score, when available

### Testing

A synthetic traveller profile was used to test the prompt.

**Test 1 – Initial prompt**
- Identified relevant traveller preferences.
- Made an unsupported budget suitability claim.
- Incorrectly described activity durations.

**Test 2 – Optimised prompt**
- Correctly represented activity durations.
- Avoided unsupported budget claims.
- Identified walking-tolerance limitations.
- Recognised that explicit rest breaks were not included.
- Returned valid structured JSON.

### Improvements made
- Added strict factual-grounding requirements.
- Prohibited unsupported budget assumptions.
- Required accurate activity-duration references.
- Prevented invented rest breaks.
- Required genuine trade-offs to be identified.

**Result:** Second prompt test passed the expected quality checks.

## 2. Itinerary Generation Prompt

The itinerary-generation prompt must be coordinated with Akshitha, who owns the main itinerary-generation pipeline.

## 3. Limitations

- Testing used synthetic demonstration data.
- Prompt quality was evaluated using a limited number of test runs.
- Passing the test does not guarantee hallucination-free responses.
- Backend validation remains necessary.

## 4. Model Selection

`openai/gpt-oss-120b` was selected based on the comparative benchmark:

- 5/5 validation passes.
- 2.62 seconds average successful response latency.

`openai/gpt-oss-20b` remains a fallback candidate with 5/5 validation passes.
