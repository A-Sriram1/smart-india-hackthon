"""Physics-based digital twin for aero piston engine expected behaviour."""

from dataclasses import dataclass


@dataclass
class TwinPrediction:
    expected_rpm: float
    expected_cht: float
    expected_egt: float
    expected_oil_pressure: float
    expected_oil_temp: float
    expected_fuel_flow: float
    expected_vibration: float
    deviations: dict
    sync_status: str


class DigitalTwin:
    """Virtual engine model producing expected sensor values from operating conditions."""

    def predict(
        self,
        rpm: float,
        throttle: float,
        altitude: float,
        ambient_temp: float,
        health_factor: float = 1.0,
    ) -> TwinPrediction:
        alt_factor = 1.0 - (altitude / 50000) * 0.08
        temp_factor = 1.0 + (ambient_temp - 15) * 0.004

        expected_rpm = 4200 + 600 * throttle
        expected_cht = (165 + 25 * throttle) * temp_factor
        expected_egt = (610 + 80 * throttle) * alt_factor * temp_factor
        expected_oil_pressure = (49 + 4 * throttle) * health_factor
        expected_oil_temp = 86 + 12 * throttle + (ambient_temp - 15) * 0.3
        expected_fuel_flow = 8.5 + 3.2 * throttle
        expected_vibration = 0.11 + 0.04 * throttle

        return TwinPrediction(
            expected_rpm=round(expected_rpm, 1),
            expected_cht=round(expected_cht, 1),
            expected_egt=round(expected_egt, 1),
            expected_oil_pressure=round(expected_oil_pressure, 1),
            expected_oil_temp=round(expected_oil_temp, 1),
            expected_fuel_flow=round(expected_fuel_flow, 2),
            expected_vibration=round(expected_vibration, 3),
            deviations={},
            sync_status="SYNCHRONIZED",
        )

    def compute_deviations(self, actual: dict, expected: TwinPrediction) -> dict:
        mapping = {
            "rpm": expected.expected_rpm,
            "cht": expected.expected_cht,
            "egt": expected.expected_egt,
            "oil_pressure": expected.expected_oil_pressure,
            "oil_temperature": expected.expected_oil_temp,
            "fuel_flow": expected.expected_fuel_flow,
            "vibration": expected.expected_vibration,
        }
        deviations = {}
        for key, exp_val in mapping.items():
            act_val = actual.get(key, exp_val)
            if exp_val != 0:
                pct = ((act_val - exp_val) / abs(exp_val)) * 100
            else:
                pct = 0.0
            deviations[key] = {
                "actual": act_val,
                "expected": exp_val,
                "delta": round(act_val - exp_val, 2),
                "delta_pct": round(pct, 1),
            }
        return deviations

    def simulate_mission(
        self,
        duration_hours: float,
        altitude: float,
        ambient_temp: float,
        throttle_profile: str,
        health_index: float,
    ) -> dict:
        health_factor = health_index / 100.0
        steps = max(10, int(duration_hours * 12))
        thermal_risk = 0.0
        lube_risk = 0.0
        mech_risk = 0.0

        for i in range(steps):
            t = i / steps
            if throttle_profile == "variable":
                throttle = 0.5 + 0.4 * (0.5 + 0.5 * __import__("math").sin(t * 6.28))
            elif throttle_profile == "cruise":
                throttle = 0.7
            else:
                throttle = 0.85

            pred = self.predict(4200, throttle, altitude, ambient_temp, health_factor)
            if pred.expected_egt > 680:
                thermal_risk += 1
            if pred.expected_oil_pressure < 42:
                lube_risk += 1
            if pred.expected_vibration > 0.25:
                mech_risk += 1

        thermal_pct = min(100, (thermal_risk / steps) * 100 * (2 - health_factor))
        lube_pct = min(100, (lube_risk / steps) * 100 * (1.5 - health_factor * 0.5))
        mech_pct = min(100, (mech_risk / steps) * 100)

        reliability = max(55, 100 - (thermal_pct * 0.35 + lube_pct * 0.4 + mech_pct * 0.25))

        def risk_label(pct: float) -> str:
            if pct < 25:
                return "LOW"
            if pct < 55:
                return "MEDIUM"
            return "HIGH"

        if reliability >= 90:
            recommendation = "MISSION CAPABLE"
        elif reliability >= 75:
            recommendation = "MISSION CAPABLE WITH MONITORING"
        elif reliability >= 60:
            recommendation = "ENHANCED MONITORING ADVISED"
        else:
            recommendation = "MISSION NOT RECOMMENDED"

        return {
            "mission_duration_hours": duration_hours,
            "altitude_ft": altitude,
            "ambient_temp_c": ambient_temp,
            "throttle_profile": throttle_profile,
            "predicted_reliability": round(reliability, 1),
            "thermal_risk": risk_label(thermal_pct),
            "lubrication_risk": risk_label(lube_pct),
            "mechanical_risk": risk_label(mech_pct),
            "recommendation": recommendation,
            "overheating_risk": risk_label(thermal_pct),
        }
