"""Read only the note identifiers to keep the production Data API active."""
import json
import re
import sys
import time
from urllib.request import Request, urlopen

CONFIG_URL = "https://aquaria.johnvitor.com/src/config.js"
DATABASE_URL = "https://erzwkhmipzikcsiqypjx.supabase.co"


def fetch(url, headers=None):
    with urlopen(Request(url, headers=headers or {}), timeout=20) as response:
        return response.read().decode("utf-8")


def check():
    source = fetch(CONFIG_URL)
    match = re.fullmatch(r"\s*export const config\s*=\s*(\{.*\})\s*;?\s*", source, re.DOTALL)
    if not match:
        raise ValueError("Unexpected production config format")
    config = json.loads(match.group(1))
    key = config.get("publishableKey", "")
    if config.get("url", "").rstrip("/") != DATABASE_URL or not key.startswith("sb_publishable_"):
        raise ValueError("Unexpected production database configuration")
    rows = json.loads(fetch(DATABASE_URL + "/rest/v1/development_notes?select=author&limit=2",
                            {"apikey": key, "Accept": "application/json"}))
    if not isinstance(rows, list) or {row["author"] for row in rows} != {"Rafael", "Joao"}:
        raise ValueError("Expected note records unavailable")


if __name__ == "__main__":
    for attempt in range(3):
        try:
            check()
            print("Aquaria production database is reachable.")
            sys.exit(0)
        except Exception as exc:
            # Never print request headers or response bodies.
            print(f"Database health check failed: {type(exc).__name__}", file=sys.stderr)
            if attempt < 2:
                time.sleep(10)
    sys.exit(1)
