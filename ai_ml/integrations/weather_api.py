import requests

BASE_URL = "https://api.open-meteo.com/v1/forecast"


def get_weather(latitude, longitude):

    params = {
        "latitude": latitude,
        "longitude": longitude,
        "current": [
            "temperature_2m",
            "relative_humidity_2m",
            "precipitation",
            "weather_code",
            "wind_speed_10m",
        ],
        "daily": [
            "temperature_2m_max",
            "temperature_2m_min",
            "precipitation_probability_max",
            "weather_code",
        ],
        "forecast_days": 3,
        "timezone": "Asia/Kolkata",
    }

    response = requests.get(BASE_URL, params=params, timeout=20)
    response.raise_for_status()

    return response.json()


if __name__ == "__main__":
    weather = get_weather(10.0889, 77.0595)
    print("Munnar Weather:")
    print(weather)
