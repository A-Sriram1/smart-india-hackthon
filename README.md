# AeroTwin AI

**AI-Enabled Digital Twin System for Real-Time Health Monitoring, Fault Prediction and Mission Reliability Enhancement of Aero Piston Engines**

> FROM ENGINE DATA TO MISSION INTELLIGENCE.

## Quick Start

### 1. Backend (Python FastAPI)

```bash
cd backend
python -m venv venv
venv\Scripts\activate        # Windows
pip install -r requirements.txt
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

### 2. Frontend (React + Vite)

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173** in Chrome.

## Features (MVP)

- Real-time telemetry simulator (RPM, CHT, EGT, Oil Pressure, etc.)
- Physics-based Digital Twin with deviation analysis
- AI anomaly detection (Isolation Forest)
- Fault classification (Random Forest)
- Engine Health Index (0–100%)
- RUL estimation with confidence range
- Mission reliability simulator
- Mission replay with timeline
- Explainable AI contributing factors
- Defence command & control dashboard UI

## Demo Scenario

Select **Lubrication Failure** from the scenario dropdown. Watch oil pressure degrade while the Digital Twin predicts expected values. AI detects deviation and predicts lubrication system degradation.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React, Vite, Tailwind CSS, Recharts |
| Backend | Python, FastAPI, WebSocket |
| AI/ML | scikit-learn, XGBoost |
| Real-time | WebSocket streaming |

## API Endpoints

- `GET /api/health` — System status
- `GET /api/state` — Current engine state
- `GET /api/history` — Historical telemetry & predictions
- `POST /api/scenario` — Change fault scenario
- `POST /api/mission/simulate` — Run mission simulation
- `WS /ws/telemetry` — Real-time telemetry stream
