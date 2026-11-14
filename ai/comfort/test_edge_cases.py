
import unittest

from ai.comfort.comfort_analyzer import analyse_route


# Straight route: no direction changes.
STRAIGHT_ROUTE = [
    {"lat": 17.000, "lng": 78.000},
    {"lat": 17.010, "lng": 78.000},
    {"lat": 17.020, "lng": 78.000},
    {"lat": 17.030, "lng": 78.000},
]


# Moderate route: several 90-degree turns over longer segments.
MODERATE_ROUTE = [
    {"lat": 17.000, "lng": 78.000},
    {"lat": 17.010, "lng": 78.000},
    {"lat": 17.010, "lng": 78.010},
    {"lat": 17.020, "lng": 78.010},
    {"lat": 17.020, "lng": 78.020},
]


# Highly winding route: frequent turns over shorter segments.
HIGHLY_WINDING_ROUTE = [
    {"lat": 17.0000, "lng": 78.0000},
    {"lat": 17.0000, "lng": 78.0010},
    {"lat": 17.0010, "lng": 78.0010},
    {"lat": 17.0010, "lng": 78.0000},
    {"lat": 17.0020, "lng": 78.0000},
    {"lat": 17.0020, "lng": 78.0010},
    {"lat": 17.0030, "lng": 78.0010},
]


class ComfortEdgeCaseTests(unittest.TestCase):

    # ------------------------------------------
    # ROUTE CLASSIFICATION
    # ------------------------------------------

    def test_straight_route(self):
        result = analyse_route(STRAIGHT_ROUTE, "medium")

        self.assertEqual(result["comfort_risk"], "low")
        self.assertAlmostEqual(
            result["curvature_degrees_per_km"], 0, places=1
        )

    def test_moderately_winding_route(self):
        result = analyse_route(MODERATE_ROUTE, "medium")

        self.assertEqual(result["comfort_risk"], "medium")

    def test_highly_winding_route(self):
        result = analyse_route(HIGHLY_WINDING_ROUTE, "medium")

        self.assertEqual(result["comfort_risk"], "high")

    # ------------------------------------------
    # SENSITIVITY TESTS
    # ------------------------------------------

    def test_low_sensitivity(self):
        result = analyse_route(MODERATE_ROUTE, "low")
        self.assertEqual(result["comfort_risk"], "medium")

    def test_medium_sensitivity(self):
        result = analyse_route(MODERATE_ROUTE, "medium")
        self.assertEqual(result["comfort_risk"], "medium")

    def test_high_sensitivity(self):
        result = analyse_route(MODERATE_ROUTE, "high")
        self.assertEqual(result["comfort_risk"], "high")

    def test_high_sensitivity_on_straight_route(self):
        result = analyse_route(STRAIGHT_ROUTE, "high")
        self.assertEqual(result["comfort_risk"], "medium")

    # ------------------------------------------
    # INVALID INPUT TESTS
    # ------------------------------------------

    def test_invalid_sensitivity(self):
        with self.assertRaises(ValueError):
            analyse_route(STRAIGHT_ROUTE, "extreme")

    def test_insufficient_route_points(self):
        with self.assertRaises(ValueError):
            analyse_route(
                [{"lat": 17.0, "lng": 78.0}],
                "medium"
            )

    def test_invalid_latitude(self):
        route = [
            {"lat": 95, "lng": 78},
            {"lat": 17, "lng": 78},
            {"lat": 18, "lng": 78},
        ]

        with self.assertRaises(ValueError):
            analyse_route(route, "medium")

    def test_invalid_longitude(self):
        route = [
            {"lat": 17, "lng": 200},
            {"lat": 18, "lng": 78},
            {"lat": 19, "lng": 78},
        ]

        with self.assertRaises(ValueError):
            analyse_route(route, "medium")

    def test_zero_distance_route(self):
        route = [
            {"lat": 17.0, "lng": 78.0},
            {"lat": 17.0, "lng": 78.0},
            {"lat": 17.0, "lng": 78.0},
        ]

        with self.assertRaises(ValueError):
            analyse_route(route, "medium")

    def test_missing_coordinate(self):
        route = [
            {"lat": 17.0, "lng": 78.0},
            {"lat": 18.0},
            {"lat": 19.0, "lng": 78.0},
        ]

        with self.assertRaises(ValueError):
            analyse_route(route, "medium")


if __name__ == "__main__":
    unittest.main(verbosity=2)
