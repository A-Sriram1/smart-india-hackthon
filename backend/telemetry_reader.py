"""Read live engine telemetry from a serial port and forward to AeroTwin API."""

import asyncio
import json
import os
import sys

import httpx

API_URL = os.environ.get("AEROTWIN_API", "http://localhost:8000")


async def serial_reader_loop(port: str, baud: float = 115200):
    """Background task: read JSON lines from serial and POST to ingest API."""
    import serial

    print(f"[AeroTwin] Serial reader on {port} @ {baud} baud → {API_URL}")
    async with httpx.AsyncClient(timeout=5.0) as client:
        while True:
            try:
                with serial.Serial(port, int(baud), timeout=1) as ser:
                    while True:
                        line = ser.readline().decode("utf-8", errors="ignore").strip()
                        if not line:
                            await asyncio.sleep(0.01)
                            continue
                        payload = json.loads(line)
                        resp = await client.post(f"{API_URL}/api/telemetry/ingest", json=payload)
                        resp.raise_for_status()
            except Exception as e:
                print(f"[AeroTwin] Serial error: {e} — retrying in 3s")
                await asyncio.sleep(3)


def main():
    port = os.environ.get("SERIAL_PORT") or (sys.argv[1] if len(sys.argv) > 1 else None)
    if not port:
        print("Usage: python telemetry_reader.py COM3")
        print("  or set SERIAL_PORT=COM3 environment variable")
        sys.exit(1)
    baud = float(os.environ.get("SERIAL_BAUD", "115200"))
    asyncio.run(serial_reader_loop(port, baud))


if __name__ == "__main__":
    main()
