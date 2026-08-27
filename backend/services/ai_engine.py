"""AI intelligence engine: anomaly detection, fault prediction, RUL — trained on live data."""

from dataclasses import dataclass, asdict

import numpy as np
from sklearn.ensemble import IsolationForest, RandomForestClassifier
from sklearn.preprocessing import StandardScaler


FAULT_CLASSES = [
    "Normal",
    "Overheating",
    "Lubrication Issue",
    "Injector Issue",
    "Misfire",
    "Sensor Drift",
    "Combustion Instability",
    "Mechanical Vibration Issue",
]

MIN_TRAIN_SAMPLES = 30


@dataclass
class AIInsight:
    anomaly_score: float
    anomaly_status: str
    predicted_fault: str
    fault_confidence: float
    fault_severity: str
    health_index: float
    health_status: str
    rul_hours: float
    rul_confidence: float
    rul_range_low: float
    rul_range_high: float
    mission_risk: str
    recommendation: str
    contributing_factors: list[dict]
    subsystem: str
    insight_text: str
    virtual_sensors: dict
    model_status: str


class AIEngine:
    """Hybrid physics + ML intelligence layer — models learn from ingested telemetry."""

    def __init__(self):
        self.scaler = StandardScaler()
        self.anomaly_model = IsolationForest(contamination=0.08, random_state=42, n_estimators=100)
        self.fault_model = RandomForestClassifier(n_estimators=80, random_state=42)
        self._trained = False
        self._train_samples = 0
        self._history_size = 0

    def _feature_vector(self, reading: dict) -> np.ndarray:
        return np.array([[
            reading.get("rpm", 0),
            reading.get("cht", 0),
            reading.get("egt", 0),
            reading.get("oil_pressure", 0),
            reading.get("oil_temperature", 0),
            reading.get("fuel_flow", 0),
            reading.get("vibration", 0),
        ]])

    def _labels_from_deviations(self, deviations: dict) -> int:
        oil_dev = abs(deviations.get("oil_pressure", {}).get("delta_pct", 0))
        egt_dev = abs(deviations.get("egt", {}).get("delta_pct", 0))
        vib_dev = abs(deviations.get("vibration", {}).get("delta_pct", 0))
        fuel_dev = abs(deviations.get("fuel_flow", {}).get("delta_pct", 0))
        rpm_dev = abs(deviations.get("rpm", {}).get("delta_pct", 0))

        if oil_dev > 8:
            return 2
        if egt_dev > 6:
            return 1
        if fuel_dev > 5:
            return 3
        if rpm_dev > 4 and vib_dev > 5:
            return 4
        if vib_dev > 8:
            return 7
        return 0

    def train_from_history(self, history: list[dict], deviation_fn) -> bool:
        """Retrain models from accumulated live telemetry."""
        if len(history) < MIN_TRAIN_SAMPLES:
            return False

        X, y = [], []
        for record in history[-2000:]:
            features = self._feature_vector(record)
            X.append(features[0])
            if deviation_fn:
                y.append(self._labels_from_deviations(deviation_fn(record)))
            else:
                y.append(0)

        X_arr = np.array(X)
        y_arr = np.array(y)
        self.scaler.fit(X_arr)
        X_scaled = self.scaler.transform(X_arr)
        self.anomaly_model.fit(X_scaled)
        self.fault_model.fit(X_scaled, y_arr)
        self._trained = True
        self._train_samples = len(X)
        return True

    def analyze(self, reading: dict, deviations: dict) -> AIInsight:
        oil_dev = abs(deviations.get("oil_pressure", {}).get("delta_pct", 0))
        oil_t_dev = abs(deviations.get("oil_temperature", {}).get("delta_pct", 0))
        egt_dev = abs(deviations.get("egt", {}).get("delta_pct", 0))
        vib_dev = abs(deviations.get("vibration", {}).get("delta_pct", 0))
        rpm_dev = abs(deviations.get("rpm", {}).get("delta_pct", 0))

        if self._trained:
            features = self._feature_vector(reading)
            scaled = self.scaler.transform(features)
            raw_score = -self.anomaly_model.decision_function(scaled)[0]
            anomaly_score = min(1.0, max(0.0, (raw_score + 0.15) / 0.35))
            fault_idx = int(self.fault_model.predict(scaled)[0])
            proba = self.fault_model.predict_proba(scaled)[0]
            fault_confidence = float(max(proba)) * 100
            predicted_fault = FAULT_CLASSES[fault_idx]
            model_status = f"TRAINED ({self._train_samples} samples)"
        else:
            anomaly_score = self._deviation_anomaly_score(deviations)
            fault_idx = self._labels_from_deviations(deviations)
            predicted_fault = FAULT_CLASSES[fault_idx]
            fault_confidence = self._deviation_confidence(deviations, fault_idx)
            needed = max(0, MIN_TRAIN_SAMPLES - self._history_size)
            model_status = f"BASELINE (need {needed} more readings)"

        anomaly_status = (
            "NORMAL" if anomaly_score < 0.45
            else "INVESTIGATION REQUIRED" if anomaly_score < 0.7
            else "ABNORMAL"
        )
        subsystem = self._subsystem_for_fault(predicted_fault)
        health_index = self._compute_health(anomaly_score, deviations, reading)
        health_status = "HEALTHY" if health_index >= 85 else ("DEGRADED" if health_index >= 65 else "CRITICAL")
        rul = self._estimate_rul(health_index, deviations)
        mission_risk = "LOW" if health_index >= 85 else ("MEDIUM" if health_index >= 70 else "HIGH")

        severity = "LOW"
        if fault_confidence > 80 or health_index < 70:
            severity = "HIGH"
        elif fault_confidence > 60 or health_index < 85:
            severity = "MEDIUM"

        factors = self._contributing_factors(oil_dev, oil_t_dev, egt_dev, vib_dev, rpm_dev)
        recommendation = self._recommendation(predicted_fault, health_index, mission_risk)
        insight = self._generate_insight(health_index, predicted_fault, deviations, anomaly_status)
        virtual = self._virtual_sensors(reading, deviations)

        return AIInsight(
            anomaly_score=round(anomaly_score, 2),
            anomaly_status=anomaly_status,
            predicted_fault=predicted_fault,
            fault_confidence=round(min(99, fault_confidence), 1),
            fault_severity=severity,
            health_index=round(health_index, 1),
            health_status=health_status,
            rul_hours=round(rul, 0),
            rul_confidence=round(86 - anomaly_score * 10, 1),
            rul_range_low=round(rul * 0.86, 0),
            rul_range_high=round(rul * 1.14, 0),
            mission_risk=mission_risk,
            recommendation=recommendation,
            contributing_factors=factors,
            subsystem=subsystem,
            insight_text=insight,
            virtual_sensors=virtual,
            model_status=model_status,
        )

    def _deviation_anomaly_score(self, deviations: dict) -> float:
        total = 0.0
        for key in ["oil_pressure", "oil_temperature", "egt", "vibration", "rpm"]:
            total += abs(deviations.get(key, {}).get("delta_pct", 0))
        return min(1.0, total / 40)

    def _deviation_confidence(self, deviations: dict, fault_idx: int) -> float:
        if fault_idx == 0:
            return max(60, 100 - self._deviation_anomaly_score(deviations) * 40)
        key_map = {1: "egt", 2: "oil_pressure", 3: "fuel_flow", 4: "rpm", 7: "vibration"}
        key = key_map.get(fault_idx, "oil_pressure")
        dev = abs(deviations.get(key, {}).get("delta_pct", 0))
        return min(95, 55 + dev * 3)

    def _subsystem_for_fault(self, fault: str) -> str:
        mapping = {
            "Normal": "All Systems",
            "Overheating": "Combustion / Thermal",
            "Lubrication Issue": "Lubrication / Mechanical",
            "Injector Issue": "Fuel / Injection",
            "Misfire": "Combustion",
            "Sensor Drift": "Instrumentation",
            "Combustion Instability": "Combustion / Thermal",
            "Mechanical Vibration Issue": "Mechanical",
        }
        return mapping.get(fault, "Engine")

    def _compute_health(self, anomaly_score: float, deviations: dict, reading: dict) -> float:
        base = 96 - anomaly_score * 35
        for key in ["oil_pressure", "oil_temperature", "egt", "vibration"]:
            dev = abs(deviations.get(key, {}).get("delta_pct", 0))
            base -= dev * 0.35
        if reading.get("oil_pressure", 50) < 38:
            base -= 15
        if reading.get("oil_temperature", 90) > 105:
            base -= 10
        return max(25, min(100, base))

    def _estimate_rul(self, health: float, deviations: dict) -> float:
        base_rul = (health / 100) * 180
        oil_dev = abs(deviations.get("oil_pressure", {}).get("delta_pct", 0))
        base_rul -= oil_dev * 1.5
        return max(15, base_rul)

    def _contributing_factors(self, oil_d, oil_t, egt, vib, rpm) -> list[dict]:
        raw = [
            ("Oil Pressure Deviation", oil_d),
            ("Oil Temperature Increase", oil_t),
            ("EGT Deviation", egt),
            ("Vibration Pattern", vib),
            ("RPM Instability", rpm),
        ]
        total = sum(v for _, v in raw) or 1
        return [{"factor": k, "contribution": round(v / total * 100, 1)} for k, v in sorted(raw, key=lambda x: -x[1])[:4]]

    def _recommendation(self, fault: str, health: float, risk: str) -> str:
        if health < 65 or risk == "HIGH":
            return "INSPECTION REQUIRED BEFORE NEXT EXTENDED MISSION"
        if fault != "Normal" and health < 85:
            return "SCHEDULE MAINTENANCE — MONITOR CRITICAL PARAMETERS"
        if health < 85:
            return "ENHANCED MONITORING ADVISED"
        return "CONTINUE NORMAL OPERATIONS"

    def _generate_insight(self, health: float, fault: str, deviations: dict, anomaly: str) -> str:
        if fault == "Lubrication Issue":
            return "Increasing deviation between actual and expected oil pressure detected. Lubrication system degradation probable."
        if fault == "Overheating":
            return "Thermal envelope exceeded. EGT and CHT trending above digital twin expectations."
        if anomaly == "NORMAL" and health >= 85:
            return "Engine operating within predicted performance envelope. All subsystems nominal."
        oil_dev = deviations.get("oil_pressure", {}).get("delta", 0)
        if abs(oil_dev) > 3:
            return f"Deviation detected. Oil pressure delta {oil_dev:+.1f} PSI from twin expectation."
        return "Engine parameters within acceptable range. Continuous monitoring active."

    def _virtual_sensors(self, reading: dict, deviations: dict) -> dict:
        egt_dev = abs(deviations.get("egt", {}).get("delta_pct", 0))
        result = {}
        if egt_dev > 5 or reading.get("egt", 0) == 0:
            est = reading.get("rpm", 0) * 0.14 + reading.get("fuel_flow", 0) * 12 + 80
            result["egt"] = {
                "status": "SUSPECTED FAILURE" if egt_dev > 8 else "ESTIMATED",
                "physical_value": reading.get("egt"),
                "virtual_value": round(est, 1),
                "confidence": round(88 - egt_dev, 1),
            }
        return result

    def to_dict(self, insight: AIInsight) -> dict:
        return asdict(insight)
