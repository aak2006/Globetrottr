import json
from pathlib import Path
from jsonschema import validate, ValidationError

BASE_DIR = Path(__file__).resolve().parents[1]


def test_sample_itinerary_schema():
    with open(BASE_DIR / "schemas/itinerary.schema.json", "r", encoding="utf-8") as file:
        schema = json.load(file)

    with open(BASE_DIR / "sample_data/sample_munnar_itinerary.json", "r", encoding="utf-8") as file:
        itinerary = json.load(file)

    validate(instance=itinerary, schema=schema)


if __name__ == "__main__":
    try:
        test_sample_itinerary_schema()
        print("SUCCESS: Itinerary JSON is valid!")
    except ValidationError as e:
        print("VALIDATION FAILED:")
        print(e.message)
