# Motion-Sickness Comfort Module

## 1. Overview

The Motion-Sickness Comfort Module analyses travel-route characteristics and traveller sensitivity to estimate route-based comfort risk and provide practical recommendations.

## 2. Implementation

**Route analysis – Python**

- Calculates distance between GPS coordinates using the Haversine formula.
- Calculates direction (bearing) between consecutive GPS points.
- Measures cumulative heading changes.
- Calculates curvature as total heading change per kilometre.
- Classifies route comfort risk as Low, Medium or High.

**Traveller personalisation**

Traveller sensitivity (Low, Medium or High) influences the calculated comfort-risk classification. High sensitivity increases the risk by one level.

**AI recommendations – Groq**

Groq generates contextual explanations and practical suggestions based on the Python-generated analysis. The AI cannot override the calculated risk level.

**Offline fallback**

If the Groq API is unavailable or returns an invalid response, deterministic Python rules generate comfort suggestions.

## 3. Demonstration Results

A synthetic winding route was tested with three traveller profiles.

| Traveller | Sensitivity | Comfort Risk |
|---|---|---|
| Traveller A | Low | Medium |
| Traveller B | Medium | Medium |
| Traveller C | High | High |

All three travellers used the same route, demonstrating sensitivity-based personalisation.

## 4. Validation

The module was tested for:
- Straight, moderately winding and highly winding routes.
- All three sensitivity levels.
- Invalid GPS coordinates.
- Insufficient route points.
- Zero-distance routes.
- AI recommendation generation.
- Offline fallback behaviour.

All 12 edge-case tests passed.

## 5. Technology

- Python
- Groq API
- GPT-OSS-120B
- GPS coordinate processing
- Rule-based risk classification

## 6. Limitations

- Curvature thresholds are prototype heuristics, not clinically validated thresholds.
- GPS noise and coordinate sampling frequency can affect curvature estimates.
- Elevation and road-condition information are not yet incorporated.
- Comfort-risk levels are not medical predictions.
- AI-generated suggestions depend on the information supplied to the model.

## 7. Integration Interface

```python
from ai.comfort import get_comfort_report

report = get_comfort_report(
    route_points,
    sensitivity="high"
)
```

The function returns route analysis and comfort recommendations, including whether suggestions came from Groq or the offline fallback.

## Prompt Testing

**Prompt:** `prompts/comfort-suggestions.md`

**Model:** `openai/gpt-oss-120b`

- Successfully generated practical suggestions for a high-risk winding route.
- Verified that the AI preserves the Python-calculated risk level.
- Tested offline fallback when the Groq API key is unavailable.
- Confirmed that offline suggestions are returned without requiring an AI response.

**Outcome:** AI suggestion generation and rule-based fallback tested successfully.
