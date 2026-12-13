"""Runs in the browser (Pyodide): loads the integration's engine and the demo rooms, and answers the editor's commands.

web/fake_ha.js writes this file, answer.py, engine.py, yamlio.py and the rooms into /demo, then calls `answer_json`.
"""

import importlib.util
import json
import sys
from datetime import date
from functools import lru_cache
from pathlib import Path
from zoneinfo import ZoneInfo

import js  # the page: DEMO_DAY is the day shown

from astral import Observer
from astral.sun import sunrise, sunset

DEMO = Path("/demo")
DAY, TZ, PLACE = date.fromisoformat(js.DEMO_DAY), ZoneInfo("Europe/Paris"), Observer(48.85, 2.35)  # the demo's day and place


def load(name: str):
    spec = importlib.util.spec_from_file_location(name, DEMO / f"{name.removeprefix('ambiance_')}.py")
    mod = importlib.util.module_from_spec(spec)
    sys.modules[name] = mod
    spec.loader.exec_module(mod)
    return mod


engine, yamlio = load("ambiance_engine"), load("ambiance_yamlio")
sys.path.insert(0, str(DEMO))
from answer import make_answer  # noqa: E402


@lru_cache(maxsize=1024)
def sun(day: date):
    return sunrise(PLACE, day).astimezone(TZ), sunset(PLACE, day).astimezone(TZ)


cfg = {f.stem: yamlio.to_plain(yamlio.load_doc(f)) for f in sorted((DEMO / "rooms").glob("*.yaml"))}
_answer = make_answer(engine, yamlio, cfg, TZ, sun, DAY)


def answer_json(text: str) -> str:
    """The command (a JSON message) -> {"ok": result} or {"error": {code, message}}, as JSON."""
    try:
        result = _answer(json.loads(text))
        if js.DEMO_PICTURES and isinstance(result, dict) and "now" in result:
            result["now"] = None  # the docs' pictures show a day, not the moment
        return json.dumps({"ok": result})
    except Exception as err:  # noqa: BLE001 - shown in the page, like HA's errors
        return json.dumps({"error": {"code": "invalid", "message": str(err)}})
