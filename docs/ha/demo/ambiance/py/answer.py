"""The editor's `ambiance/editor/*` commands, answered by the integration's own engine, with no Home Assistant.

Run by tools/ambiance_ui/boot.py in the browser (Pyodide). It imports nothing from the integration: the caller
passes its `engine` and `yamlio` modules.
"""

from __future__ import annotations

from datetime import date
from zoneinfo import ZoneInfo


def lights_of(cfg: dict) -> list[dict]:
    """Made-up lamps: colour modes and effects from what the room files ask of them."""
    out = {}
    for body in cfg.values():
        lamps = body.get("lights") or {}
        targets = [kf for kf in body.get("timeline") or []] + list((body.get("presets") or {}).values())
        for key, ent in lamps.items():
            used = [t.get(key) for t in targets if isinstance(t.get(key), dict)]
            modes = ["brightness"]
            if any("rgb" in t or "effect" in t for t in used):
                modes = ["color_temp", "rgb"]
            elif any("k" in t for t in used):
                modes = ["color_temp"]
            if not used and any(t.get(key) == "on" for t in targets):
                modes = ["onoff"]
            effects = sorted({t["effect"] for t in used if "effect" in t})
            out[ent] = {"entity_id": ent, "name": key.replace("_", " ").capitalize(), "modes": modes,
                        "kmin": 2000, "kmax": 6500, "effects": effects, "state": "off"}
    return sorted(out.values(), key=lambda x: x["name"].lower())


def make_answer(engine, yamlio, cfg: dict, tz: ZoneInfo, sun, default_day: date | None = None):
    """The editor's `ambiance/editor/*` commands, answered by the integration's own engine: msg -> result.
    `engine` and `yamlio` are the integration's modules; `cfg` is {room key: room body}; saving writes nothing; `default_day` is the day shown (default: today)."""

    def day(msg) -> date:
        return date.fromisoformat(msg["date"]) if msg.get("date") else (default_day or date.today())

    def answer(msg: dict):
        t = msg["type"].removeprefix("ambiance/editor/")
        if t == "config":
            return {"config": cfg, "mtime": {k: 0 for k in cfg}, "default_fade": engine.DEFAULT_FADE_MIN,
                    "easings": list(engine.EASINGS), "ha_error": None,
                    "names": {k: k.replace("_", " ").title() for k in cfg}}
        if t == "lights":
            return {"lights": lights_of(cfg)}
        if t == "preview":
            try:
                return yamlio.preview(msg["room"], msg["body"], day(msg), tz, sun, float(msg.get("level") or 0))
            except engine.ConfigError as err:
                return {"error": str(err)}
        if t == "state_at":
            return {"state": yamlio.state_at(msg["room"], msg["body"], day(msg), float(msg["minute"]), tz, sun,
                                             float(msg.get("level") or 0))}
        if t == "range":
            return yamlio.dim_range(msg["room"], msg["body"], day(msg), float(msg["minute"]), tz, sun)
        if t == "resolve":
            return {"minute": yamlio.resolve_at(msg["at"], day(msg), sun)}
        if t == "save":
            errors = yamlio.validate_all(msg["config"], sun)
            if errors:
                raise ValueError("\n".join(f"{k}: {v}" for k, v in errors.items()))
            return {"saved": [], "mtime": {k: 0 for k in cfg}, "demo": "nothing written"}
        if t in ("live", "live_end"):
            return {}
        raise ValueError(f"unknown command {t}")

    return answer
