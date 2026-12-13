"""Pure timeline engine for `ambiance`: config parsing, sun-relative keyframes,
easing, colour interpolation, wake ramps and update scheduling.

No Home Assistant imports, so it can be unit-tested on its own
(`custom_components/ambiance/tests`). The integration feeds it a `sun(date)`
callable and local, timezone-aware datetimes.

Conventions:
- A keyframe's time is the moment its target is *reached*. The ramp towards it
  lasts `fade` minutes (default 45) and never starts before the previous keyframe.
- Times inside a day are wall-clock minutes since local midnight (floats).
- Brightness is a percentage (1-100). It is interpolated in CIE L*, colour
  temperature in mired, RGB colours in OKLab.
"""

from __future__ import annotations

import math
import re
from dataclasses import dataclass, field
from datetime import date, datetime, time, timedelta, timezone, tzinfo
from typing import Callable, Iterable, Optional

DEFAULT_FADE_MIN = 45.0
MIN_GAP_MIN = 10.0
MIN_BRIGHTNESS = 1.0
DEFAULT_WAKE_MIN = 30.0
WAKE_STAGGER_SPAN = 2 / 3

# Update scheduling: send when the change is visible, within these bounds.
STEP_MIN_S = 20
STEP_MAX_S = 600
THRESH_LSTAR = 1.5
THRESH_MIRED = 5.0
THRESH_OKLAB = 0.02

SunFn = Callable[[date], tuple[Optional[datetime], Optional[datetime]]]


class ConfigError(ValueError):
    """The ambiance configuration is invalid. The message says where."""


# --------------------------------------------------------------------------- #
# Colour maths
# --------------------------------------------------------------------------- #

def kelvin_to_rgb(kelvin: float) -> tuple[float, float, float]:
    """Approximate sRGB (0-255) of a black body, as Home Assistant does."""
    t = max(1000.0, min(40000.0, kelvin)) / 100.0
    if t <= 66:
        r = 255.0
        g = 99.4708025861 * math.log(t) - 161.1195681661
        b = 0.0 if t <= 19 else 138.5177312231 * math.log(t - 10) - 305.0447927307
    else:
        r = 329.698727446 * ((t - 60) ** -0.1332047592)
        g = 288.1221695283 * ((t - 60) ** -0.0755148492)
        b = 255.0
    return tuple(max(0.0, min(255.0, c)) for c in (r, g, b))  # type: ignore[return-value]


def _srgb_to_linear(c: float) -> float:
    c /= 255.0
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def _linear_to_srgb(c: float) -> float:
    c = max(0.0, min(1.0, c))
    v = 12.92 * c if c <= 0.0031308 else 1.055 * c ** (1 / 2.4) - 0.055
    return v * 255.0


def rgb_to_oklab(rgb) -> tuple[float, float, float]:
    r, g, b = (_srgb_to_linear(c) for c in rgb)
    l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b
    m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b
    s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b
    l, m, s = (math.copysign(abs(x) ** (1 / 3), x) for x in (l, m, s))
    return (
        0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
        1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
        0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s,
    )


def oklab_to_rgb(lab) -> tuple[float, float, float]:
    L, a, b = lab
    l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
    m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
    s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3
    r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s
    g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s
    bb = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
    return tuple(_linear_to_srgb(c) for c in (r, g, bb))  # type: ignore[return-value]


def pct_to_lstar(pct: float) -> float:
    y = max(0.0, pct) / 100.0
    return 116.0 * y ** (1 / 3) - 16.0 if y > 0.008856 else 903.3 * y


def lstar_to_pct(lstar: float) -> float:
    y = ((lstar + 16.0) / 116.0) ** 3 if lstar > 8.0 else lstar / 903.3
    return max(0.0, min(100.0, y * 100.0))


def _lerp(a: float, b: float, p: float) -> float:
    return a + (b - a) * p


# --------------------------------------------------------------------------- #
# Easing
# --------------------------------------------------------------------------- #

@dataclass(frozen=True)
class Ease:
    """A CSS-style cubic Bézier from (0,0) to (1,1) with two handles."""

    x1: float
    y1: float
    x2: float
    y2: float
    label: str = ""

    def __call__(self, x: float) -> float:
        if x <= 0:
            return 0.0
        if x >= 1:
            return 1.0
        if (self.x1, self.y1, self.x2, self.y2) == (0, 0, 1, 1):
            return x
        # Solve bx(t) = x by bisection (monotonic since x1, x2 are in [0, 1]).
        lo, hi = 0.0, 1.0
        for _ in range(40):
            t = (lo + hi) / 2
            if self._bez(t, self.x1, self.x2) < x:
                lo = t
            else:
                hi = t
        return self._bez((lo + hi) / 2, self.y1, self.y2)

    @staticmethod
    def _bez(t: float, p1: float, p2: float) -> float:
        u = 1 - t
        return 3 * u * u * t * p1 + 3 * u * t * t * p2 + t ** 3

    def to_json(self) -> str:
        return self.label or f"bezier({self.x1}, {self.y1}, {self.x2}, {self.y2})"


EASINGS = {
    "linear": Ease(0, 0, 1, 1, "linear"),
    "ease": Ease(0.25, 0.1, 0.25, 1, "ease"),
    "ease-in": Ease(0.42, 0, 1, 1, "ease-in"),
    "ease-out": Ease(0, 0, 0.58, 1, "ease-out"),
    "ease-in-out": Ease(0.42, 0, 0.58, 1, "ease-in-out"),
}
_BEZIER_RE = re.compile(r"^\s*bezier\(([^)]*)\)\s*$")


def parse_ease(raw, where: str) -> Ease:
    if raw is None:
        return EASINGS["linear"]
    if isinstance(raw, str):
        if raw in EASINGS:
            return EASINGS[raw]
        m = _BEZIER_RE.match(raw)
        if not m:
            raise ConfigError(f"{where}: unknown easing {raw!r}")
        raw = [p for p in m.group(1).split(",")]
    if isinstance(raw, (list, tuple)) and len(raw) == 4:
        try:
            x1, y1, x2, y2 = (float(v) for v in raw)
        except (TypeError, ValueError) as err:
            raise ConfigError(f"{where}: bad bezier {raw!r}") from err
        if not (0 <= x1 <= 1 and 0 <= x2 <= 1):
            raise ConfigError(f"{where}: bezier x handles must be within 0..1")
        return Ease(x1, y1, x2, y2)
    raise ConfigError(f"{where}: bad easing {raw!r}")


# --------------------------------------------------------------------------- #
# Lamp targets
# --------------------------------------------------------------------------- #

@dataclass(frozen=True)
class Target:
    """What one lamp should do. `b` None on an `on` target means on/off only."""

    on: bool
    b: Optional[float] = None
    k: Optional[float] = None
    rgb: Optional[tuple[float, float, float]] = None
    effect: Optional[str] = None  # a lamp effect / scene (e.g. Govee, Hue): no colour blending

    def to_json(self):
        if not self.on:
            return "off"
        if self.b is None:
            return "on"
        out: dict = {"b": round(self.b, 2)}
        if self.k is not None:
            out["k"] = round(self.k)
        if self.rgb is not None:
            out["rgb"] = [round(c) for c in self.rgb]
        if self.effect is not None:
            out["effect"] = self.effect
        return out

    def display_rgb(self) -> tuple[int, int, int]:
        """A colour to draw this state with (white for brightness-only)."""
        if self.rgb is not None:
            c = self.rgb
        elif self.k is not None:
            c = kelvin_to_rgb(self.k)
        else:
            c = kelvin_to_rgb(3000)
        return tuple(int(round(v)) for v in c)  # type: ignore[return-value]


OFF = Target(False)


def parse_target(raw, where: str) -> Target:
    # YAML 1.1 turns bare on/off into booleans.
    if raw is False or raw == "off":
        return OFF
    if raw is True or raw == "on":
        return Target(True)
    if not isinstance(raw, dict):
        raise ConfigError(f"{where}: expected off, on or {{b: ..}}, got {raw!r}")
    unknown = set(raw) - {"b", "k", "rgb", "effect"}
    if unknown:
        raise ConfigError(f"{where}: unknown keys {sorted(unknown)}")
    if "b" not in raw:
        raise ConfigError(f"{where}: missing brightness `b`")
    try:
        b = float(raw["b"])
    except (TypeError, ValueError) as err:
        raise ConfigError(f"{where}: bad brightness {raw['b']!r}") from err
    if b <= 0:
        return OFF
    if b > 100:
        raise ConfigError(f"{where}: brightness above 100")
    if sum(x in raw for x in ("k", "rgb", "effect")) > 1:
        raise ConfigError(f"{where}: give only one of k, rgb or effect")
    k = rgb = effect = None
    if "effect" in raw:
        effect = raw["effect"]
        if not isinstance(effect, str) or not effect.strip():
            raise ConfigError(f"{where}: effect must be a name, e.g. \"Candle\"")
    if "k" in raw:
        k = float(raw["k"])
        if not 1000 <= k <= 10000:
            raise ConfigError(f"{where}: colour temperature {k} K out of range")
    if "rgb" in raw:
        v = raw["rgb"]
        if not (isinstance(v, (list, tuple)) and len(v) == 3):
            raise ConfigError(f"{where}: rgb must be [r, g, b]")
        rgb = tuple(float(c) for c in v)
        if not all(0 <= c <= 255 for c in rgb):
            raise ConfigError(f"{where}: rgb values must be 0..255")
    return Target(True, b, k, rgb, effect)  # type: ignore[arg-type]


def mix(a: Target, z: Target, pb: float, pc: float) -> Target:
    """State of a lamp `pb` / `pc` of the way (brightness / colour) from a to z.

    The result at p < 1 never jumps for dimmable lamps: a lamp coming on starts
    from MIN_BRIGHTNESS with its target colour, a lamp going off fades down to
    MIN_BRIGHTNESS with its current colour. On/off-only lamps are ON for the
    whole ramp if either side is on: they come on when the ramp starts and go off
    at the keyframe, so swapping spots for lamps never leaves a dark gap.
    """
    if not a.on and not z.on:
        return OFF
    if (a.on and a.b is None) or (z.on and z.b is None):
        return a if a.on else z
    if not a.on:  # coming on
        a = Target(True, MIN_BRIGHTNESS, z.k, z.rgb, z.effect)
    elif not z.on:  # going off
        z = Target(True, MIN_BRIGHTNESS, a.k, a.rgb, a.effect)
    b = lstar_to_pct(_lerp(pct_to_lstar(a.b), pct_to_lstar(z.b), pb))
    b = max(MIN_BRIGHTNESS, b)
    return Target(True, b, *_mix_colour(a, z, pc))


def _mix_colour(a: Target, z: Target, p: float):
    """(k, rgb, effect) part way from a to z.

    Effects can't be blended: an effect is kept until the keyframe itself, where
    the caller switches to z (same rule as on/off lamps). Brightness still fades.
    """
    if p <= 0:
        return a.k, a.rgb, a.effect
    if p >= 1:
        return z.k, z.rgb, z.effect
    if a.effect is not None or z.effect is not None:
        return a.k, a.rgb, a.effect
    if a.k is None and a.rgb is None:
        return z.k, z.rgb, None
    if z.k is None and z.rgb is None:
        return a.k, a.rgb, None
    if a.k is not None and z.k is not None:
        mired = _lerp(1e6 / a.k, 1e6 / z.k, p)
        return 1e6 / mired, None, None
    ca = a.rgb if a.rgb is not None else kelvin_to_rgb(a.k)  # type: ignore[arg-type]
    cz = z.rgb if z.rgb is not None else kelvin_to_rgb(z.k)  # type: ignore[arg-type]
    la, lz = rgb_to_oklab(ca), rgb_to_oklab(cz)
    return None, oklab_to_rgb(tuple(_lerp(x, y, p) for x, y in zip(la, lz))), None


def significant(a: Optional[Target], z: Target) -> bool:
    """Whether going from a to z is worth a command."""
    if a is None or a.on != z.on:
        return True
    if not z.on or z.b is None or a.b is None:
        return False
    if a.effect != z.effect:
        return True
    if abs(pct_to_lstar(a.b) - pct_to_lstar(z.b)) >= THRESH_LSTAR:
        return True
    if (a.k is None) != (z.k is None) or (a.rgb is None) != (z.rgb is None):
        return True
    if a.k is not None and z.k is not None:
        return abs(1e6 / a.k - 1e6 / z.k) >= THRESH_MIRED
    if a.rgb is not None and z.rgb is not None:
        la, lz = rgb_to_oklab(a.rgb), rgb_to_oklab(z.rgb)
        return math.dist(la, lz) >= THRESH_OKLAB
    return False


# --------------------------------------------------------------------------- #
# Keyframe times
# --------------------------------------------------------------------------- #

_HHMM = r"(\d{1,2}):(\d{2})"
_AT_RE = re.compile(
    rf"^\s*(?:(?P<sun>sunrise|sunset)\s*(?:(?P<sign>[+-])\s*{_HHMM})?|{_HHMM})"
    rf"(?:\s+in\s+{_HHMM}\s*\.\.\s*{_HHMM})?\s*$"
)


def _hhmm(h: str, m: str, where: str) -> float:
    hh, mm = int(h), int(m)
    if hh > 24 or mm > 59 or hh * 60 + mm > 1440:
        raise ConfigError(f"{where}: bad time {h}:{m}")
    return hh * 60.0 + mm


@dataclass(frozen=True)
class TimeSpec:
    raw: str
    sun: Optional[str]
    offset: float  # minutes; the fixed time when sun is None
    lo: Optional[float] = None
    hi: Optional[float] = None

    def resolve(self, day: date, sun: SunFn) -> float:
        if self.sun is None:
            t = self.offset
        else:
            rise, set_ = sun(day)
            ev = rise if self.sun == "sunrise" else set_
            if ev is None:
                raise ValueError(f"no {self.sun} on {day}")
            t = ev.hour * 60 + ev.minute + ev.second / 60 + self.offset
        if self.lo is not None:
            t = max(self.lo, t)
        if self.hi is not None:
            t = min(self.hi, t)
        return t


def parse_time(raw, where: str) -> TimeSpec:
    if not isinstance(raw, str):
        raise ConfigError(f"{where}: time must be a quoted string like \"07:00\", got {raw!r}")
    m = _AT_RE.match(raw)
    if not m:
        raise ConfigError(
            f"{where}: bad time {raw!r}; use \"HH:MM\", \"sunset-01:00\" or "
            "\"sunset-01:00 in 17:00..20:00\""
        )
    g = m.groups()
    # groups: sun, sign, oh, om, fh, fm, loh, lom, hih, him
    sun_ev, sign, oh, om, fh, fm, loh, lom, hih, him = g
    lo = hi = None
    if loh is not None:
        lo, hi = _hhmm(loh, lom, where), _hhmm(hih, him, where)
        if lo >= hi:
            raise ConfigError(f"{where}: clamp range is empty")
    if sun_ev:
        off = 0.0
        if sign:
            off = _hhmm(oh, om, where) * (-1 if sign == "-" else 1)
        return TimeSpec(raw, sun_ev, off, lo, hi)
    t = _hhmm(fh, fm, where)
    if t >= 1440:
        raise ConfigError(f"{where}: use 00:00 rather than 24:00")
    return TimeSpec(raw, None, t, lo, hi)


def parse_duration_min(raw, where: str) -> float:
    """"HH:MM", "HH:MM:SS", or a number of minutes."""
    if isinstance(raw, (int, float)) and not isinstance(raw, bool):
        return float(raw)
    if isinstance(raw, str):
        parts = raw.strip().split(":")
        if 2 <= len(parts) <= 3 and all(p.isdigit() for p in parts):
            h, m = int(parts[0]), int(parts[1])
            s = int(parts[2]) if len(parts) == 3 else 0
            return h * 60 + m + s / 60
    raise ConfigError(f"{where}: bad duration {raw!r}; use \"HH:MM\"")


# --------------------------------------------------------------------------- #
# Rooms
# --------------------------------------------------------------------------- #

FULL = math.inf  # `fade: full`


@dataclass
class Keyframe:
    name: str
    at: TimeSpec
    fade: Optional[float]  # minutes; None = room default; FULL = whole gap
    ease_b: Ease
    ease_c: Ease
    targets: dict[str, Target]
    ladder: str = "default"


def _onoff(a: Target, z: Target) -> bool:
    """Whether a lamp is on/off-only on either side (no brightness to blend)."""
    return (a.on and a.b is None) or (z.on and z.b is None)


@dataclass
class Rung:
    """One step of a dimmer ladder: fixed targets, or a special relative to auto."""

    name: str
    targets: Optional[dict[str, Target]] = None  # None for specials
    special: Optional[str] = None  # "dim" | "bright"
    span: float = 1.0  # dimmer presses (full steps) from the previous step to this one

    def resolve(self, auto: dict[str, Target]) -> dict[str, Target]:
        if self.targets is not None:
            return self.targets
        out = {}
        for lamp, t in auto.items():
            if not t.on or t.b is None:
                out[lamp] = t  # off stays off, on/off lamps can't dim
            else:
                b = MIN_BRIGHTNESS if self.special == "dim" else 100.0
                out[lamp] = Target(True, b, t.k, t.rgb, t.effect)
        return out


@dataclass
class Ladder:
    up: list[Rung]
    down: list[Rung]

    def reach(self, side: str) -> float:
        """How far the dimmer goes on that side: the sum of the steps' spans."""
        return sum(r.span for r in getattr(self, side))

    def _segment(self, rungs: list[Rung], x: float) -> tuple[int, float]:
        """(i, f): `x` presses out is f of the way from step i-1 (auto for i=0) to step i."""
        start = 0.0
        for i, r in enumerate(rungs):
            if x < start + r.span - 1e-9:
                return i, (x - start) / r.span
            start += r.span
        return len(rungs) - 1, 1.0

    def walk(self, auto: dict[str, Target], level: float) -> dict[str, Target]:
        """Auto, moved `level` presses up (>0) or down (<0), blending between steps."""
        if level == 0:
            return auto
        rungs = self.up if level > 0 else self.down
        if not rungs:
            return auto
        i, f = self._segment(rungs, abs(level))
        z = rungs[i].resolve(auto)
        if f >= 1 - 1e-9:
            return {lamp: z[lamp] for lamp in auto}  # exactly on a step; room's lamp order
        a = auto if i == 0 else rungs[i - 1].resolve(auto)
        if f <= 1e-9:
            return {lamp: a[lamp] for lamp in auto}
        # On/off-only lamps (spots, relays) can't fade: on the dimmer they keep the
        # previous step's state until this step is reached, so heading for a step
        # that has them on doesn't switch them on at the first press. (Keyframe
        # ramps keep mix()'s "on if either side is on" rule, which avoids dark gaps.)
        return {lamp: a[lamp] if _onoff(a[lamp], z[lamp]) else mix(a[lamp], z[lamp], f, f)
                for lamp in auto}

    def anchors(self, side: str) -> list[tuple[float, str]]:
        """(presses, name) where each step is reached, closest first."""
        out, pos = [], 0.0
        for r in getattr(self, side):
            pos += r.span
            out.append((pos, r.name))
        return out

    def label(self, level: float) -> str:
        """The step `level` is on, or heading to."""
        if level == 0:
            return ""
        rungs = self.up if level > 0 else self.down
        if not rungs:
            return ""
        i, f = self._segment(rungs, abs(level))
        if f <= 1e-9 and i > 0:
            i -= 1  # exactly on the previous step
        return ("↑ " if level > 0 else "↓ ") + rungs[i].name


DEFAULT_LADDER = Ladder(up=[Rung("bright", special="bright")],
                        down=[Rung("dim", special="dim", span=2.0)])


@dataclass
class WakeConfig:
    duration: float = DEFAULT_WAKE_MIN
    start: dict[str, Target] = field(default_factory=dict)
    order: list[str] = field(default_factory=list)
    ease: Ease = EASINGS["ease-in"]


@dataclass
class Room:
    key: str
    name: str
    enabled: bool
    lights: dict[str, str]  # short name -> entity_id
    timeline: list[Keyframe]
    presets: dict[str, dict[str, Target]]
    wake: WakeConfig
    default_fade: float = DEFAULT_FADE_MIN
    ladders: dict[str, Ladder] = field(default_factory=lambda: {"default": DEFAULT_LADDER})

    # -- dimmer ladders ------------------------------------------------------ #

    def ladder_of(self, kf: Keyframe) -> Ladder:
        return self.ladders.get(kf.ladder) or self.ladders.get("default") or DEFAULT_LADDER

    def level_bounds(self, when: datetime, sun: SunFn) -> tuple[float, float]:
        """How far down / up the dimmer can go right now (both ladders in a ramp)."""
        pm, pkf, nm, nkf, t = self._bracket(when, sun)
        lads = {id(self.ladder_of(pkf)): self.ladder_of(pkf)}
        if t >= self.ramp_start(pm, nm, nkf):  # ramping into the next ladder
            lads[id(self.ladder_of(nkf))] = self.ladder_of(nkf)
        return (-max(l.reach("down") for l in lads.values()), max(l.reach("up") for l in lads.values()))

    def level_label(self, when: datetime, sun: SunFn, level: float) -> str:
        _, pkf, _, _, _ = self._bracket(when, sun)
        return self.ladder_of(pkf).label(level)

    # -- timeline ---------------------------------------------------------- #

    def resolve(self, day: date, sun: SunFn) -> list[tuple[float, Keyframe]]:
        """Keyframes of `day` with their wall-clock minute, in config order."""
        return [(kf.at.resolve(day, sun), kf) for kf in self.timeline]

    def _bracket(self, when: datetime, sun: SunFn):
        """(prev_minute, prev_kf, next_minute, next_kf, t) around `when`.

        Minutes are relative to `when`'s local midnight; prev may be negative
        (yesterday) and next may exceed 1440 (tomorrow).
        """
        day = when.date()
        t = when.hour * 60 + when.minute + when.second / 60 + when.microsecond / 6e7
        today = self.resolve(day, sun)
        prev = nxt = None
        for m, kf in today:
            if m <= t:
                prev = (m, kf)
            elif nxt is None:
                nxt = (m, kf)
        if prev is None:
            m, kf = self.resolve(day - timedelta(days=1), sun)[-1]
            prev = (m - 1440, kf)
        if nxt is None:
            m, kf = self.resolve(day + timedelta(days=1), sun)[0]
            nxt = (m + 1440, kf)
        return prev[0], prev[1], nxt[0], nxt[1], t

    def state_at(self, when: datetime, sun: SunFn, level: float = 0.0) -> dict[str, Target]:
        """Timeline state at `when`, moved `level` rungs along the dimmer ladder.

        During a ramp between keyframes with different ladders, both walks are
        computed and blended with the ramp progress, so nothing jumps.
        """
        pm, pkf, nm, nkf, t = self._bracket(when, sun)
        start = self.ramp_start(pm, nm, nkf)
        if t < start:
            auto, x = dict(pkf.targets), 0.0
        else:
            span = nm - start
            x = 1.0 if span <= 0 else (t - start) / span
            auto = {
                lamp: mix(pkf.targets[lamp], nkf.targets[lamp], nkf.ease_b(x), nkf.ease_c(x))
                for lamp in self.lights
            }
        if level == 0:
            return auto
        lp, ln = self.ladder_of(pkf), self.ladder_of(nkf)
        walked = lp.walk(auto, level)
        if x <= 0 or lp is ln:
            return walked
        other = ln.walk(auto, level)
        return {lamp: mix(walked[lamp], other[lamp], x, x) for lamp in self.lights}

    def ramp_start(self, prev_m: float, next_m: float, kf: Keyframe) -> float:
        fade = self.default_fade if kf.fade is None else kf.fade
        return max(prev_m, next_m - fade)

    def phase(self, when: datetime, sun: SunFn) -> dict:
        """Current and next keyframe, for the sensor."""
        pm, pkf, nm, nkf, t = self._bracket(when, sun)
        start = self.ramp_start(pm, nm, nkf)
        midnight = when.replace(hour=0, minute=0, second=0, microsecond=0)
        return {
            "keyframe": pkf.name,
            "next_keyframe": nkf.name,
            "next_at": wall_to_datetime(midnight, nm),
            "ramp_start": wall_to_datetime(midnight, start),
            "ramping": t >= start,
        }

    def check_year(self, start: date, sun: SunFn, days: int = 366) -> None:
        """Raise ConfigError if keyframes cross or crowd on any day."""
        problems: list[str] = []
        names = [kf.name for kf in self.timeline]
        for i in range(days):
            day = start + timedelta(days=i)
            ms = [m for m, _ in self.resolve(day, sun)]
            for j in range(len(ms)):
                a = ms[j]
                b = ms[j + 1] if j + 1 < len(ms) else ms[0] + 1440
                if b - a < MIN_GAP_MIN:
                    nb = names[(j + 1) % len(ms)]
                    problems.append(f"{day}: {names[j]} ({_fmt(a)}) / {nb} ({_fmt(b)})")
        if problems:
            more = f" (+{len(problems) - 5} more days)" if len(problems) > 5 else ""
            raise ConfigError(
                f"{self.key}: keyframes cross or are less than {MIN_GAP_MIN:.0f} min "
                f"apart on some days; add a clamp (`in HH:MM..HH:MM`): "
                + "; ".join(problems[:5]) + more
            )

    # -- wake -------------------------------------------------------------- #

    def wake_state(
        self, began: datetime, minutes: float, when: datetime, sun: SunFn,
        start: Optional[dict[str, Target]] = None, order: Optional[list[str]] = None,
        ease: Optional[Ease] = None,
    ) -> dict[str, Target]:
        """State during a wake that began at `began` and lasts `minutes`.

        The target is the timeline state at the end of the wake. Lamps in `order`
        come on one after the other over the first 2/3 of the ramp; lamps not
        listed come on with the first one.
        """
        start = self.wake.start if start is None else start
        order = self.wake.order if order is None else order
        ease = ease or self.wake.ease
        end = began + timedelta(minutes=minutes)
        target = self.state_at(end, sun)
        x = (when - began).total_seconds() / 60 / minutes if minutes > 0 else 1.0
        if x >= 1:
            return target
        ranked = [l for l in order if l in self.lights]
        n = max(1, len(ranked))
        out = {}
        for lamp in self.lights:
            rank = ranked.index(lamp) if lamp in ranked else 0
            offset = WAKE_STAGGER_SPAN * rank / n if n > 1 else 0.0
            a = start.get(lamp, OFF)
            z = target[lamp]
            if x < offset:
                out[lamp] = a
                continue
            local = (x - offset) / (1 - offset)
            p = ease(max(0.0, min(1.0, local)))
            if z.on and z.b is None:  # on/off lamp: on at the end
                out[lamp] = a
            else:
                out[lamp] = mix(a, z, p, p)
        return out


def wall_to_datetime(midnight: datetime, minutes: float) -> datetime:
    """Local datetime for a wall-clock minute relative to `midnight`'s day.

    Built from date + time so DST days land on the right wall-clock time.
    """
    day = midnight.date() + timedelta(days=math.floor(minutes / 1440))
    m = minutes % 1440
    h, rest = divmod(m, 60)
    s = (rest - int(rest)) * 60
    return datetime.combine(
        day, time(int(h), int(rest), int(s)), tzinfo=midnight.tzinfo
    )


def _fmt(m: float) -> str:
    m %= 1440
    return f"{int(m // 60):02d}:{int(m % 60):02d}"


# --------------------------------------------------------------------------- #
# Config parsing
# --------------------------------------------------------------------------- #

_ROOM_KEYS = {"enabled", "lights", "timeline", "presets", "wake", "default_fade", "ladders"}
_KF_KEYS = {"at", "name", "fade", "ease", "ladder"}
_SPECIAL_RUNGS = {"dim", "bright"}
_KEY_RE = re.compile(r"^[a-z][a-z0-9_]*$")


def parse_config(raw) -> dict[str, Room]:
    """Several rooms at once, `{key: room body}` (tests and the command-line checker)."""
    if raw is None:
        return {}
    if not isinstance(raw, dict):
        raise ConfigError("expected a mapping of rooms")
    rooms = {}
    for key, body in raw.items():
        rooms[key] = parse_room(key, body)
    check_shared_lamps(rooms)
    return rooms


def check_shared_lamps(rooms: dict[str, "Room"]) -> None:
    """A lamp belongs to one room: two rooms driving it would fight over it."""
    owner: dict[str, str] = {}
    for key, room in rooms.items():
        for ent in room.lights.values():
            if ent in owner:
                raise ConfigError(f"{key}: {ent} is already a lamp of room {owner[ent]!r}")
            owner[ent] = key


def parse_room(key, body, name: Optional[str] = None) -> Room:
    """One room's file. `name` is its display name (the config entry's title)."""
    room_name = str(name or key.replace("_", " ").title()) if isinstance(key, str) else ""
    if not isinstance(key, str) or not _KEY_RE.match(key):
        raise ConfigError(f"room key {key!r} must be lowercase snake_case")
    if not isinstance(body, dict):
        raise ConfigError(f"{key}: expected a mapping")
    unknown = set(body) - _ROOM_KEYS
    if unknown:
        raise ConfigError(f"{key}: unknown keys {sorted(unknown)}")

    lights = body.get("lights")
    if not isinstance(lights, dict) or not lights:
        raise ConfigError(f"{key}: `lights` must map short names to light entities")
    for short, ent in lights.items():
        if not isinstance(short, str) or not _KEY_RE.match(short):
            raise ConfigError(f"{key}: lamp name {short!r} must be lowercase snake_case")
        if not isinstance(ent, str) or not ent.startswith("light."):
            raise ConfigError(f"{key}.{short}: {ent!r} is not a light entity")
    if len(set(lights.values())) != len(lights):
        raise ConfigError(f"{key}: the same light is listed twice")

    default_fade = DEFAULT_FADE_MIN
    if "default_fade" in body:
        default_fade = parse_duration_min(body["default_fade"], f"{key}.default_fade")

    def targets(raw_map, where, require_all: bool) -> dict[str, Target]:
        out = {}
        for lamp in lights:
            if lamp in raw_map:
                out[lamp] = parse_target(raw_map[lamp], f"{where}.{lamp}")
            elif require_all:
                raise ConfigError(f"{where}: no target for lamp `{lamp}`")
        extra = set(raw_map) - set(lights)
        if extra:
            raise ConfigError(f"{where}: unknown lamps {sorted(extra)}")
        return out

    tl_raw = body.get("timeline")
    if not isinstance(tl_raw, list) or len(tl_raw) < 2:
        raise ConfigError(f"{key}: `timeline` needs at least two keyframes")
    timeline = []
    seen_names = set()
    for i, kf_raw in enumerate(tl_raw):
        where = f"{key}.timeline[{i}]"
        if not isinstance(kf_raw, dict):
            raise ConfigError(f"{where}: expected a mapping")
        name = str(kf_raw.get("name") or f"#{i + 1}")
        where = f"{key}.{name}"
        if name in seen_names:
            raise ConfigError(f"{where}: duplicate keyframe name")
        seen_names.add(name)
        if "at" not in kf_raw:
            raise ConfigError(f"{where}: missing `at`")
        at = parse_time(kf_raw["at"], f"{where}.at")
        fade = None
        if "fade" in kf_raw:
            f = kf_raw["fade"]
            fade = FULL if f == "full" else parse_duration_min(f, f"{where}.fade")
        ease_raw = kf_raw.get("ease")
        if isinstance(ease_raw, dict):
            bad = set(ease_raw) - {"b", "colour"}
            if bad:
                raise ConfigError(f"{where}.ease: unknown keys {sorted(bad)}; use b / colour")
            ease_b = parse_ease(ease_raw.get("b"), f"{where}.ease.b")
            ease_c = parse_ease(ease_raw.get("colour"), f"{where}.ease.colour")
        else:
            ease_b = ease_c = parse_ease(ease_raw, f"{where}.ease")
        lamp_map = {k: v for k, v in kf_raw.items() if k not in _KF_KEYS}
        tg = targets(lamp_map, where, require_all=True)
        if not any(t.on for t in tg.values()):
            raise ConfigError(
                f"{where}: every lamp is off; end the evening with ambiance.room_off instead"
            )
        ladder_name = kf_raw.get("ladder", "default")
        if not isinstance(ladder_name, str):
            raise ConfigError(f"{where}.ladder: give a ladder name")
        timeline.append(Keyframe(name, at, fade, ease_b, ease_c, tg, ladder_name))

    presets = {}
    for pname, praw in (body.get("presets") or {}).items():
        where = f"{key}.presets.{pname}"
        if not isinstance(praw, dict):
            raise ConfigError(f"{where}: expected a mapping of lamps")
        tg = targets(praw, where, require_all=False)
        presets[str(pname)] = {lamp: tg.get(lamp, OFF) for lamp in lights}  # unlisted: off
    # Every keyframe is also a preset ("Night" from the dropdown), unless a preset
    # of the same name overrides it.
    presets = {**{kf.name: dict(kf.targets) for kf in timeline}, **presets}

    wake = WakeConfig()
    if body.get("wake") is not None:
        w = body["wake"]
        if not isinstance(w, dict):
            raise ConfigError(f"{key}.wake: expected a mapping")
        bad = set(w) - {"duration", "start", "order", "ease"}
        if bad:
            raise ConfigError(f"{key}.wake: unknown keys {sorted(bad)}")
        wake = parse_wake(w, lights, f"{key}.wake")

    ladders = {"default": DEFAULT_LADDER}
    raw_ladders = body.get("ladders") or {}
    if not isinstance(raw_ladders, dict):
        raise ConfigError(f"{key}.ladders: expected a mapping of ladder names")
    for lname, lraw in raw_ladders.items():
        where = f"{key}.ladders.{lname}"
        if not isinstance(lraw, dict) or set(lraw) - {"up", "down"}:
            raise ConfigError(f"{where}: expected {{up: [...], down: [...]}}")
        def named(it, i, w, span):
            if it in _SPECIAL_RUNGS:
                return Rung(it, special=it, span=span)
            if it in presets:
                return Rung(it, targets=presets[it], span=span)
            raise ConfigError(f"{w}[{i}]: {it!r} is neither a preset, a keyframe, `dim` nor `bright`")

        def rungs(items, w):
            out = []
            for i, it in enumerate(items or []):
                if isinstance(it, str):
                    out.append(named(it, i, w, 1.0))
                elif isinstance(it, dict):
                    span = it.get("span", 1)
                    if isinstance(span, bool) or not isinstance(span, (int, float)) or not 0.5 <= span <= 10:
                        raise ConfigError(f"{w}[{i}].span: expected a number of presses from 0.5 to 10")
                    if "step" in it:  # {step: <name>, span: n}: a named step taking n presses
                        if set(it) - {"step", "span"}:
                            raise ConfigError(f"{w}[{i}]: {{step: ..., span: ...}} takes no other keys")
                        out.append(named(str(it["step"]), i, w, float(span)))
                        continue
                    rname = str(it.get("name") or f"#{i + 1}")
                    tg = targets({k: v for k, v in it.items() if k not in ("name", "span")},
                                 f"{w}.{rname}", require_all=False)
                    out.append(Rung(rname, targets={lamp: tg.get(lamp, OFF) for lamp in lights},
                                    span=float(span)))
                else:
                    raise ConfigError(f"{w}[{i}]: expected a name or {{lamp: target}}")
            return out
        ladders[str(lname)] = Ladder(up=rungs(lraw.get("up"), f"{where}.up"),
                                     down=rungs(lraw.get("down"), f"{where}.down"))
    for kf in timeline:
        if kf.ladder not in ladders:
            raise ConfigError(f"{key}.{kf.name}.ladder: no ladder {kf.ladder!r} (known: {', '.join(ladders)})")

    return Room(
        key=key,
        name=room_name,
        enabled=bool(body.get("enabled", True)),
        lights=dict(lights),
        timeline=timeline,
        presets=presets,
        wake=wake,
        default_fade=default_fade,
        ladders=ladders,
    )


def _level(t: Target) -> float:
    """How lit a lamp is, to compare two states of the same lamp: off < any brightness."""
    return -1.0 if not t.on else (100.0 if t.b is None else t.b)


def climb_warnings(room: "Room") -> list[str]:
    """Dimmer steps out of order: going up, a step that dims some lamp and brightens none.

    For each keyframe, steps are compared from the lowest `down` step, through
    the keyframe's own state, to the highest `up` step. Steps that swap lamps
    (one up, another down) and steps equal to the one below (`bright` at a full
    keyframe) pass. Only the keyframe instants are checked, not the blends of a
    ramp. A warning, not an error: the room still loads.
    """
    out: list[str] = []
    for kf in room.timeline:
        auto = kf.targets
        ladder = room.ladder_of(kf)
        seq = ([(r.name, r.resolve(auto)) for r in reversed(ladder.down)] + [(kf.name, auto)]
               + [(r.name, r.resolve(auto)) for r in ladder.up])
        for (an, a), (bn, b) in zip(seq, seq[1:]):
            dims = [lamp for lamp in auto if _level(b[lamp]) < _level(a[lamp])]
            if dims and not any(_level(b[lamp]) > _level(a[lamp]) for lamp in auto):
                out.append(f"ladder {kf.ladder}, at keyframe {kf.name}: going up from {an} to {bn} "
                           f"only dims ({', '.join(dims)})")
    return out


def parse_wake(w: dict, lights: dict, where: str, base: Optional[WakeConfig] = None) -> WakeConfig:
    base = base or WakeConfig()
    duration = base.duration
    if w.get("duration") is not None:
        duration = parse_duration_min(w["duration"], f"{where}.duration")
        if duration <= 0:
            raise ConfigError(f"{where}.duration must be positive")
    start = dict(base.start)
    if w.get("start") is not None:
        start = {}
        for lamp, t in w["start"].items():
            if lamp not in lights:
                raise ConfigError(f"{where}.start: unknown lamp {lamp!r}")
            start[lamp] = parse_target(t, f"{where}.start.{lamp}")
    order = list(base.order)
    if w.get("order") is not None:
        order = list(w["order"])
        for lamp in order:
            if lamp not in lights:
                raise ConfigError(f"{where}.order: unknown lamp {lamp!r}")
    ease = base.ease
    if w.get("ease") is not None:
        ease = parse_ease(w["ease"], f"{where}.ease")
    return WakeConfig(duration, start, order, ease)


# --------------------------------------------------------------------------- #
# Scheduling and preview
# --------------------------------------------------------------------------- #

def next_step(state_fn: Callable[[datetime], dict[str, Target]], now: datetime,
              horizon: Optional[datetime] = None) -> datetime:
    """When the state next changes visibly after `now`.

    Scans in STEP_MIN_S steps up to STEP_MAX_S (or `horizon`, if earlier).
    """
    # Step in UTC: adding a timedelta to an aware local datetime is wall-clock
    # arithmetic, which is off by an hour across a DST change. Naive datetimes
    # (tests) keep plain arithmetic.
    tz = now.tzinfo
    to_utc = (lambda d: d) if tz is None else (lambda d: d.astimezone(timezone.utc))
    to_local = (lambda d: d) if tz is None else (lambda d: d.astimezone(tz))
    base = state_fn(now)
    start = to_utc(now)
    limit = start + timedelta(seconds=STEP_MAX_S)
    if horizon is not None and to_utc(horizon) < limit:
        limit = max(to_utc(horizon), start + timedelta(seconds=STEP_MIN_S))
    t = start
    while True:
        t = t + timedelta(seconds=STEP_MIN_S)
        if t >= limit:
            return to_local(limit)
        st = state_fn(to_local(t))
        if any(significant(base[l], st[l]) for l in base):
            return to_local(t)


def lookahead(now_state: dict[str, Target], next_state: dict[str, Target]) -> dict[str, Target]:
    """What to send now, with a transition lasting until the next step.

    The scheduler sends the state of the next step ahead of time and lets the
    lamp fade there. That only works for changes a lamp can fade through. A
    lamp turning on or off, or switching effect, would do it immediately, up to
    STEP_MAX_S early. So those lamps keep their current target, and the change
    goes out at the tick where it's due (next_step stops at it).

    Holding also matters for the off check: an `off` sent ahead would be
    recorded as sent, and the lamp reporting `on` right after room_on would be
    taken for a stale report and turned off again.
    """
    out = {}
    for lamp, z in next_state.items():
        a = now_state.get(lamp)
        out[lamp] = a if discrete(a, z) else z
    return out


def discrete(a: Optional[Target], z: Target) -> bool:
    """Whether going from a to z is a jump no transition can smooth: on/off or effect."""
    return a is not None and (a.on != z.on or (z.on and a.effect != z.effect))


def preview_day(room: Room, day: date, tz: tzinfo, sun: SunFn, step_min: int = 5,
                level: float = 0.0) -> dict:
    """Sampled timeline of one day, for the timeline card."""
    midnight = datetime.combine(day, time(0, 0), tzinfo=tz)
    lanes = {lamp: [] for lamp in room.lights}
    m = 0
    while m <= 1440:
        when = wall_to_datetime(midnight, m) if m < 1440 else wall_to_datetime(midnight, 1439.99)
        st = room.state_at(when, sun, level)
        for lamp, tg in st.items():
            if not tg.on:
                lanes[lamp].append(None)
            else:
                r, g, b = tg.display_rgb()
                sample = [None if tg.b is None else round(tg.b, 1), f"#{r:02x}{g:02x}{b:02x}"]  # None: on, brightness untouched
                if tg.effect is not None:
                    sample.append(tg.effect)
                lanes[lamp].append(sample)
        m += step_min
    kfs = []
    resolved = room.resolve(day, sun)
    for i, (minute, kf) in enumerate(resolved):
        prev_m = resolved[i - 1][0] - (1440 if i == 0 else 0)
        kfs.append({
            "name": kf.name,
            "minute": round(minute, 1),
            "at": kf.at.raw,
            "ramp_start": round(room.ramp_start(prev_m, minute, kf), 1),
        })
    rise, set_ = sun(day)
    return {
        "room": room.key,
        "date": day.isoformat(),
        "step": step_min,
        "lanes": lanes,
        "keyframes": kfs,
        "sunrise": None if rise is None else rise.hour * 60 + rise.minute,
        "sunset": None if set_ is None else set_.hour * 60 + set_.minute,
    }


# --------------------------------------------------------------------------- #
# The room as one light (light.<room>): brightness, colour, slider
# --------------------------------------------------------------------------- #

WARM_WHITE_K = 2700.0
LEVEL_SCALE = (-3.0, 3.0)  # dimmer levels shown on the room light's slider (1 .. 255)
LEVEL_SLIDER_STEP = 0.5    # slider positions snap to dimmer half presses (13 from -3 to +3)
LEVEL_SLIDER_ZERO = 0.4    # ... and anything this close to the middle is 0 (~13 % of the width)


def level_to_brightness(level: float) -> int:
    """The room light's brightness (1-255) for a dimmer level: -3 -> 1, 0 -> 128, +3 -> 255.

    A fixed scale for every room and every moment, so a slider position always means
    the same level. Levels outside the scale are pinned to its ends.
    """
    lo, hi = LEVEL_SCALE
    x = (max(lo, min(hi, level)) - lo) / (hi - lo)
    return max(1, min(255, round(1 + x * 254)))


def brightness_to_level(brightness: float) -> float:
    """Inverse of level_to_brightness(), snapped to LEVEL_SLIDER_STEP.

    Within LEVEL_SLIDER_ZERO of the middle it's exactly 0: a release "about in the
    middle" must give plain auto, not the first step down (which can swap lamps).
    """
    lo, hi = LEVEL_SCALE
    x = (max(1.0, min(255.0, brightness)) - 1) / 254
    lvl = lo + x * (hi - lo)
    if abs(lvl) < LEVEL_SLIDER_ZERO:
        return 0.0
    return round(round(lvl / LEVEL_SLIDER_STEP) * LEVEL_SLIDER_STEP, 3)


def average_colour(items: Iterable[tuple[tuple[float, float, float], float]]) -> Optional[tuple[int, int, int]]:
    """Mean colour of (rgb 0-255, brightness %) pairs, in OKLab, weighted by L*.

    Scaled to full brightness (HA's rgb_color carries none). None if empty.
    """
    acc = [0.0, 0.0, 0.0]
    total = 0.0
    for rgb, b in items:
        w = max(pct_to_lstar(b), 1.0)
        lab = rgb_to_oklab(rgb)
        for i in range(3):
            acc[i] += lab[i] * w
        total += w
    if not total:
        return None
    rgb = oklab_to_rgb(tuple(c / total for c in acc))
    peak = max(rgb) or 1.0
    return tuple(int(round(max(0.0, c) * 255.0 / peak)) for c in rgb)  # type: ignore[return-value]
