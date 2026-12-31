"""Adds the Firebase config to the Android app only when it really covers this app id.

Usage: add-firebase-config.py <app id>. Reads the config from GOOGLE_SERVICES_JSON.
Prints `push=on` or `push=off` and, on GitHub Actions, exports CAP_PUSH=1 when on.
A config without this app id must not be written: the Android build would fail on it,
and an app built without it must never be told it can register for notifications.
"""
import json
import os
import sys
from pathlib import Path


def covers(config: str, app_id: str) -> bool:
    try:
        data = json.loads(config)
    except (ValueError, TypeError):
        return False
    clients = data.get("client") if isinstance(data, dict) else None
    if not isinstance(clients, list):
        return False
    for client in clients:
        info = client.get("client_info", {}) if isinstance(client, dict) else {}
        if info.get("android_client_info", {}).get("package_name") == app_id:
            return True
    return False


def main() -> int:
    app_id = sys.argv[1]
    config = os.environ.get("GOOGLE_SERVICES_JSON", "")
    target = Path(__file__).resolve().parents[2] / "android/app/google-services.json"
    if not covers(config, app_id):
        target.unlink(missing_ok=True)
        print(f"push=off (no Firebase config for {app_id}; the app is built without phone notifications)")
        return 0
    target.write_text(config)
    env_file = os.environ.get("GITHUB_ENV")
    if env_file:
        with open(env_file, "a", encoding="utf-8") as handle:
            handle.write("CAP_PUSH=1\n")
    print(f"push=on (Firebase config added for {app_id})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
