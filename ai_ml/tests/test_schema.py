import json
from jsonschema import validate, ValidationError

# Load the schema
with open("ai_ml/schemas/itinerary.schema.json", "r") as file:
    schema = json.load(file)

# Load sample itinerary
with open("ai_ml/sample_data/sample_munnar_itinerary.json", "r") as file:
    itinerary = json.load(file)

# Validate
try:
    validate(instance=itinerary, schema=schema)
    print("SUCCESS: Itinerary JSON is valid!")
except ValidationError as e:
    print("VALIDATION FAILED:")
    print(e.message)
