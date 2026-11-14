# Groq Model Benchmark – Results

## Objective
Evaluate three Groq-hosted models for generating personalised group travel itineraries using the same synthetic Munnar master itinerary, prompt, and generation settings.

## Results

| Model | Successful Runs | Pass Rate | Average Successful Latency |
|---|---:|---:|---:|
| openai/gpt-oss-20b | 5/5 | 100% | 5.61 seconds |
| openai/gpt-oss-120b | 5/5 | 100% | 2.62 seconds |
| qwen/qwen3.8-27b | 1/5 | 20% | 1.39 seconds |



*Latency is averaged over successful runs only.*

## Validation Findings

- GPT-OSS-20B passed all five validation runs.
- GPT-OSS-120B passed all five validation runs.
- Qwen failed four runs because its three itinerary options did not satisfy the schedule-diversity validation check.
- No provider-side JSON rejections occurred during this benchmark.

## Model Selection

**Selected primary model: openai/gpt-oss-120b**

GPT-OSS-120B demonstrated the strongest overall performance, achieving a 100% validation pass rate and the lowest average successful response time among the three models.

GPT-OSS-20B is retained as a potential fallback because it also achieved a 100% pass rate.

Qwen is not selected because it failed the itinerary-diversity requirement in four out of five runs.

## Limitations

- Only five runs were conducted per model.
- The benchmark uses synthetic demonstration data, not company production data.
- Results reflect the current prompt, model settings, and validation rules.
- Further testing is required before treating the results as conclusive.

## Benchmark Configuration

| Parameter | Value |
|---|---|
| Benchmark date | November 14, 2026 |
| Dataset | Synthetic Munnar master itinerary |
| Models tested | 3 |
| Runs per model | 5 |
| Temperature | 0.2 |
| Maximum completion tokens | 6000 |
| Response format | JSON Object |
| Primary model | openai/gpt-oss-120b |
| Fallback candidate | openai/gpt-oss-20b |

## Validation Criteria

Each generated itinerary was checked for:

1. Exactly three itinerary options.
2. Required styles: Relaxed, Balanced and Adventure.
3. Only activity IDs present in the master itinerary.
4. No duplicate activity IDs.
5. Activities remaining on their original day.
6. Unchanged activity durations.
7. Valid 24-hour start times.
8. No overlapping activities.
9. Preservation of fixed activities, including their original day, start time and duration.
10. Three distinct itinerary schedules.

## Benchmark Results

| Model | Passing Runs | Pass Rate | Average Successful Latency |
|---|---:|---:|---:|
| openai/gpt-oss-20b | 5/5 | 100% | 5.61 seconds |
| openai/gpt-oss-120b | 5/5 | 100% | 2.62 seconds |
| qwen/qwen3.8-27b | 1/5 | 20% | 1.39 seconds |

Latency is calculated using successful runs only.

## Model Selection

**Selected model: openai/gpt-oss-120b**

GPT-OSS-120B achieved a 100% validation pass rate and the lowest average successful response time among the tested models.

GPT-OSS-20B is retained as a fallback candidate.

Qwen failed four runs because its generated itinerary options did not satisfy the schedule-diversity validation criterion.

## Limitations

- Only five runs were conducted per model.
- The benchmark uses synthetic demonstration data.
- Results depend on the tested prompt and generation settings.
- The validator checks the implemented rules, not every possible company-specific itinerary constraint.
- More testing is needed before treating the results as conclusive.

## Traveller-Explanation Prompt Testing

**Prompt:** `prompts/traveller-explanation-v1.md`

**Model:** `openai/gpt-oss-120b`

**Test data:** Synthetic Munnar itinerary and fictional traveller preferences.

### Test Results

| Test | Result |
|---|---|
| Initial prompt test | Valid JSON, but contained unsupported claims about budget and activity duration |
| Revised prompt test | Corrected unsupported claims and identified genuine itinerary trade-offs |

### Final Validation

- Correctly identified traveller interests.
- Matched the relaxed pace preference.
- Identified the walking-tolerance limitation.
- Recognised that rest breaks were not explicitly scheduled.
- Avoided unsupported budget claims.
- Returned valid structured JSON.

**Outcome:** Prompt revised and successfully retested. Further testing is required to establish consistency across different traveller profiles.
