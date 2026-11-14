import pytest

from ai_ml.comfort.comfort_analyzer import (
    calculate_turn_angle,
    detect_winding_sections,
    get_comfort_report,
)


def test_calculate_turn_angle():
    a = {"lat": 0, "lon": 0}
    b = {"lat": 0, "lon": 1}
    c = {"lat": 1, "lon": 1}

    angle = calculate_turn_angle(a, b, c)

    assert round(angle) == 90


def test_detect_winding_sections():
    angles = [40, 45, 50, 10, 40, 45, 50]

    assert detect_winding_sections(angles) == 2


def test_comfort_score():
    points = [
        {"lat": 0, "lon": 0},
        {"lat": 0, "lon": 1},
        {"lat": 1, "lon": 1},
        {"lat": 1, "lon": 2},
        {"lat": 2, "lon": 2},
    ]

    report = get_comfort_report(points, "medium")

    assert report["comfort_score"] == 70
    assert report["comfort_level"] == "moderate"
    assert report["sharp_turns"] == 3
    assert report["winding_sections"] == 1


def test_sensitivity_levels():
    points = [
        {"lat": 0, "lon": 0},
        {"lat": 0, "lon": 1},
        {"lat": 1, "lon": 1},
        {"lat": 1, "lon": 2},
        {"lat": 2, "lon": 2},
    ]

    assert get_comfort_report(points, "low")["comfort_score"] == 85
    assert get_comfort_report(points, "medium")["comfort_score"] == 70
    assert get_comfort_report(points, "high")["comfort_score"] == 55


def test_invalid_sensitivity():
    points = [
        {"lat": 0, "lon": 0},
        {"lat": 0, "lon": 1},
        {"lat": 1, "lon": 1},
    ]

    with pytest.raises(ValueError):
        get_comfort_report(points, "invalid")


def test_insufficient_route_points():
    points = [
        {"lat": 0, "lon": 0},
        {"lat": 0, "lon": 1},
    ]

    with pytest.raises(ValueError):
        get_comfort_report(points)


def test_invalid_coordinates():
    points = [
        {"lat": 0, "lon": 0},
        {"lat": 0, "lon": 1},
        {"lat": 100, "lon": 1},
    ]

    with pytest.raises(ValueError):
        get_comfort_report(points)
