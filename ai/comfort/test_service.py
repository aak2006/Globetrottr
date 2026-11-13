
from ai.comfort import get_comfort_report


route = [
    {"lat": 17.0000, "lng": 78.0000},
    {"lat": 17.0100, "lng": 78.0000},
    {"lat": 17.0100, "lng": 78.0100},
    {"lat": 17.0200, "lng": 78.0100},
    {"lat": 17.0200, "lng": 78.0000},
    {"lat": 17.0300, "lng": 78.0000},
]

report = get_comfort_report(
    route,
    sensitivity="high"
)

print("\nCOMPLETE COMFORT REPORT")
print(report)
