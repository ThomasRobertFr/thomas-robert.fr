"""Room file round-trip and editor computations (no Home Assistant imports).

Used by the editor panel (editor.py) and by tools/ambiance_check.py:
- load / merge / dump keep comments, key order and quoting (ruamel round-trip);
- preview / state_at / live_targets run the real engine on an unsaved room body.
`sun(day)` returns local (sunrise, sunset) datetimes, like AmbianceManager.sun.
"""

from __future__ import annotations

import copy
import io
from datetime import date, datetime, time, tzinfo
from pathlib import Path

from ruamel.yaml import YAML
from ruamel.yaml.comments import CommentedMap, CommentedSeq
from ruamel.yaml.error import CommentMark
from ruamel.yaml.scalarstring import DoubleQuotedScalarString
from ruamel.yaml.tokens import CommentToken

try:
    from . import engine as E
except ImportError:  # loaded outside HA by tools/ambiance_check.py
    import ambiance_engine as E  # type: ignore[no-redef]


# --------------------------------------------------------------------------- #
# YAML round-trip
# --------------------------------------------------------------------------- #

def _yaml() -> YAML:
    y = YAML()
    y.preserve_quotes = True
    y.width = 4096
    y.indent(mapping=2, sequence=4, offset=2)
    return y


def load_doc(path: Path):
    return _yaml().load(path.read_text(encoding="utf-8")) or CommentedMap()


def to_plain(node):
    if isinstance(node, dict):
        return {str(k): to_plain(v) for k, v in node.items()}
    if isinstance(node, list):
        return [to_plain(v) for v in node]
    return node


_QUOTED_KEYS = {"at", "fade", "duration", "default_fade"}


def _scalar(k, v):
    """Times must stay quoted: HA's YAML 1.1 loader reads a bare 07:00 as 420."""
    if k in _QUOTED_KEYS and isinstance(v, str):
        return DoubleQuotedScalarString(v)
    return v


def _is_target(v) -> bool:
    return isinstance(v, dict) and set(v) <= {"b", "k", "rgb", "effect"}


def _compact(v) -> bool:
    """Small mappings written on one line, like the hand-written file:
    lamp targets, presets and inline ladder steps (not keyframes)."""
    if not isinstance(v, dict) or "at" in v:
        return False
    return all(not isinstance(x, (dict, list)) or _is_target(x)
               or (isinstance(x, list) and all(not isinstance(y, (dict, list)) for y in x))
               for x in v.values())


def _new_node(v, flow: bool = False):
    """Plain JSON -> ruamel node."""
    if isinstance(v, dict):
        m = CommentedMap()
        for k, x in v.items():
            m[k] = _scalar(k, _new_node(x))
        if flow or _compact(v):
            m.fa.set_flow_style()
        return m
    if isinstance(v, list):
        sq = CommentedSeq(_new_node(x) for x in v)
        if all(not isinstance(x, (dict, list)) for x in v):
            sq.fa.set_flow_style()
        return sq
    return v


def _item_key(x):
    """Identity of a list item across edits: keyframes / steps by name, names by value."""
    if isinstance(x, dict):
        return ("d", x.get("name")) if x.get("name") is not None else None
    if isinstance(x, (str, int, float, bool)):
        return ("s", x)
    return None


def merge(node, new):
    """Update ruamel `node` in place to equal `new`, keeping comments and styles
    wherever keys / items survive."""
    if isinstance(node, CommentedMap) and isinstance(new, dict):
        for k in list(node.keys()):
            if k not in new:
                del node[k]
        for k, v in new.items():
            cur = node.get(k) if k in node else None
            if isinstance(cur, CommentedMap) and isinstance(v, dict):
                merge(cur, v)
            elif isinstance(cur, CommentedSeq) and isinstance(v, list):
                merge(cur, v)
            elif k in node and cur == v and not isinstance(v, (dict, list)):
                continue
            else:
                node[k] = _scalar(k, _new_node(v))
        return node
    if isinstance(node, CommentedSeq) and isinstance(new, list):
        if node.fa.flow_style() and all(not isinstance(x, (dict, list)) for x in new):
            if list(node) != new:
                node[:] = new
            return node
        old_items = list(node)
        # 1. Lift the comment lines between items into "before item k" lists.
        #    ruamel stores them either on the list (seq.ca.items[k][1]) or at the
        #    end of the previous mapping's last key; adding a key to that mapping
        #    would strand them, so take them out before merging anything.
        pre = {k: _pre_comments(node, k) for k in range(len(old_items))}
        for k in range(1, len(old_items)):
            pre[k] = _take_post_comments(old_items[k - 1]) + pre[k]
        tail = _take_post_comments(old_items[-1], keep_blank=True) if old_items else []
        # 2. Match items by identity (name), falling back to position for an
        #    item renamed in place, and merge them.
        old_keys = [_item_key(to_plain(x)) for x in old_items]
        pool = {}
        for i, key in enumerate(old_keys):
            if key is not None and key not in pool:
                pool[key] = i
        match = [None] * len(new)  # new index -> old index
        for j, x in enumerate(new):
            key = _item_key(x)
            if key is not None and key in pool:
                match[j] = pool.pop(key)
        claimed = {i for i in match if i is not None}
        for j, x in enumerate(new):
            if match[j] is None and j < len(old_items) and j not in claimed \
                    and isinstance(x, dict) and isinstance(old_items[j], CommentedMap):
                match[j] = j
                claimed.add(j)
        out = []
        for j, x in enumerate(new):
            i = match[j]
            if i is None:
                out.append(_new_node(x))
                continue
            old = old_items[i]
            out.append(merge(old, x) if isinstance(old, (CommentedMap, CommentedSeq))
                       else (old if old == x else _new_node(x)))
        # 3. Put the comments back above the items they describe (comments of
        #    deleted items go with them) and the trailing block after the last.
        seq_level = {k: v for k, v in node.ca.items.items()}
        node[:] = out
        node.ca.items.clear()
        for j, i in enumerate(match):
            if i is None:
                continue
            entry = list(seq_level.get(i) or [None, None, None, None])
            entry += [None] * (4 - len(entry))
            entry[1] = pre.get(i) or None
            if any(e is not None for e in entry):
                node.ca.items[j] = entry
        if tail and out:
            _put_post_comments(out[-1], tail)
        return node
    return _new_node(new)


def _pre_comments(seq, k) -> list:
    e = seq.ca.items.get(k)
    return list(e[1]) if e and len(e) > 1 and e[1] else []


def _comment_lines(text: str, keep_blank: bool) -> list:
    out = []
    for line in text.splitlines(keepends=True):
        stripped = line.lstrip(" ")
        if stripped.startswith("#"):
            col = len(line) - len(stripped)
            out.append(CommentToken(stripped if stripped.endswith("\n") else stripped + "\n",
                                    CommentMark(col), None))
        elif keep_blank and not stripped.strip():
            out.append(CommentToken("\n", CommentMark(0), None))
    return out


def _take_post_comments(item, keep_blank: bool = False) -> list:
    """Detach the full comment lines after a mapping's last key; keep its EOL comment."""
    if not isinstance(item, CommentedMap) or not item:
        return []
    last = list(item.keys())[-1]
    e = item.ca.items.get(last)
    tok = e[2] if e and len(e) > 2 else None
    if not isinstance(tok, CommentToken) or not tok.value:
        return []
    v = tok.value
    nl = v.find("\n")
    eol, rest = (v[: nl + 1], v[nl + 1:]) if nl >= 0 else (v, "")
    lines = _comment_lines(rest, keep_blank)
    if not lines and not keep_blank:
        return []
    if eol.strip():
        tok.value = eol
    else:
        e[2] = None
    return lines


def _put_post_comments(item, lines: list) -> None:
    if not isinstance(item, CommentedMap) or not item or not lines:
        return
    last = list(item.keys())[-1]
    e = item.ca.items.setdefault(last, [None, None, None, None])
    e += [None] * (4 - len(e))
    text = "".join(" " * t.start_mark.column + t.value if t.value != "\n" else "\n" for t in lines)
    if isinstance(e[2], CommentToken) and e[2].value:
        e[2].value = e[2].value + text
    else:
        e[2] = CommentToken("\n" + text, CommentMark(0), None)


def dump(doc) -> str:
    buf = io.StringIO()
    _yaml().dump(doc, buf)
    return buf.getvalue()


# --------------------------------------------------------------------------- #
# Engine helpers
# --------------------------------------------------------------------------- #

def validate_all(cfg: dict, sun) -> dict[str, str]:
    """Errors by room key, for `{key: room body}`; "*" for one across rooms."""
    errors, rooms = {}, {}
    for key, body in cfg.items():
        try:
            rooms[key] = E.parse_room(key, copy.deepcopy(body))
            rooms[key].check_year(date.today(), sun)
        except E.ConfigError as err:
            errors[key] = str(err)
    if not errors:
        try:
            E.check_shared_lamps(rooms)
        except E.ConfigError as err:
            errors["*"] = str(err)
    return errors


def swatch(t):
    """[brightness %, display colour, effect] for an on target, None when off."""
    if not t.on:
        return None
    r, g, b = t.display_rgb()
    return [None if t.b is None else round(t.b, 1), f"#{r:02x}{g:02x}{b:02x}", t.effect]


def preview(key: str, body: dict, day: date, tz: tzinfo, sun, level: float = 0.0) -> dict:
    """The day sampled for the editor, the lanes moved `level` dimmer steps."""
    room = E.parse_room(key, copy.deepcopy(body))
    out = E.preview_day(room, day, tz, sun, level=level)
    out["level"] = level
    # Named presets only (keyframes are presets too, but they're on the timeline).
    out["presets"] = {
        name: {lamp: swatch(t) for lamp, t in room.presets[name].items()}
        for name in (body.get("presets") or {})
        if name in room.presets
    }
    used = {}
    for lname, lad in room.ladders.items():
        for side in ("up", "down"):
            for rung in getattr(lad, side):
                if rung.special is None and rung.name in out["presets"]:
                    used.setdefault(rung.name, []).append(f"{lname} {side}")
    out["preset_ladders"] = used
    # Swatches of every fixed ladder step (presets, keyframes and inline steps),
    # keyed "<ladder>/<up|down>/<index>".
    out["rungs"] = {
        f"{lname}/{side}/{i}": {lamp: swatch(t) for lamp, t in rung.targets.items()}
        for lname, lad in room.ladders.items()
        for side in ("up", "down")
        for i, rung in enumerate(getattr(lad, side))
        if rung.targets is not None
    }
    out["ladder_warnings"] = E.climb_warnings(room)
    try:
        room.check_year(date.today(), sun)
        out["year_error"] = None
    except E.ConfigError as err:
        out["year_error"] = str(err)
    now = datetime.now(tz)
    out["now"] = now.hour * 60 + now.minute if day == now.date() else None
    return out


def _when(day: date, minute: float, tz: tzinfo) -> datetime:
    return E.wall_to_datetime(datetime.combine(day, time(0), tzinfo=tz), float(minute))


def state_at(key: str, body: dict, day: date, minute: float, tz: tzinfo, sun,
             level: float = 0.0) -> dict:
    room = E.parse_room(key, copy.deepcopy(body))
    return {lamp: t.to_json() for lamp, t in room.state_at(_when(day, minute, tz), sun, level).items()}


DIM_AXIS = (-2.0, 3.0)  # the editor's dimmer view always shows at least this range
DIM_SAMPLE = 0.1        # presses between samples of the continuous view


def dim_range(key: str, body: dict, day: date, minute: float, tz: tzinfo, sun) -> dict:
    """The room at a moment for every dimmer position, for the editor's dimmer view.

    - `lanes`: {lamp: [swatch per sample]}, samples every DIM_SAMPLE presses over `axis`
      (at least DIM_AXIS, wider if a ladder of the room goes further);
    - `bounds`: how far the dimmer really goes at that moment (beyond it, it's clamped);
    - `marks`: where each step of the current ladder(s) is reached;
    - `labels`: the step each half-press position is on or heading to.
    """
    room = E.parse_room(key, copy.deepcopy(body))
    when = _when(day, minute, tz)
    lo, hi = room.level_bounds(when, sun)
    pm, pkf, nm, nkf, t = room._bracket(when, sun)
    ramping = t >= room.ramp_start(pm, nm, nkf)
    ladders = [pkf.ladder] + ([nkf.ladder] if ramping and nkf.ladder != pkf.ladder else [])
    lads = [room.ladders.get(n, E.DEFAULT_LADDER) for n in ladders]
    a_lo = min(DIM_AXIS[0], -max(l.reach("down") for l in room.ladders.values()))
    a_hi = max(DIM_AXIS[1], max(l.reach("up") for l in room.ladders.values()))

    def label(lv: float) -> str:
        names = []
        for lad in lads:  # both ladders while ramping into a keyframe with another one
            lab = lad.label(lv)
            if lab and lab[2:] not in names:
                names.append(lab[2:])
        return " → ".join(names) if names else ("Auto" if lv == 0 else "")

    n = round((a_hi - a_lo) / DIM_SAMPLE)
    samples = [round(a_lo + k * DIM_SAMPLE, 3) for k in range(n + 1)]
    lanes = {lamp: [] for lamp in room.lights}
    for lv in samples:
        for lamp, tg in room.state_at(when, sun, lv).items():
            lanes[lamp].append(swatch(tg))
    marks = [{"level": 0.0, "name": "Auto"}]
    for lad in lads:
        for side, sign in (("up", 1), ("down", -1)):
            for pos, name in lad.anchors(side):
                if not any(abs(m["level"] - sign * pos) < 1e-6 and m["name"] == name for m in marks):
                    marks.append({"level": sign * pos, "name": name})
    halves = [x / 2 for x in range(round(a_lo * 2), round(a_hi * 2) + 1)]
    return {
        "minute": minute, "bounds": [lo, hi], "axis": [a_lo, a_hi], "step": DIM_SAMPLE,
        "levels": samples, "lanes": lanes, "marks": sorted(marks, key=lambda m: m["level"]),
        "labels": [{"level": lv, "label": label(lv)} for lv in halves],
        "keyframe": pkf.name, "next_keyframe": nkf.name if ramping else None, "ladders": ladders,
    }


def live_targets(key: str, body: dict, day: date, tz: tzinfo, sun, minute=None, preset=None,
                 level: float = 0.0, state: dict | None = None) -> dict:
    """{entity_id: target} from the unsaved body: the room at a minute (moved `level`
    dimmer steps), a preset, or an explicit {lamp: target} state (lamps not listed: off)."""
    room = E.parse_room(key, copy.deepcopy(body))
    if state is not None:
        extra = set(state) - set(room.lights) - {"name"}
        if extra:
            raise E.ConfigError(f"unknown lamps {sorted(extra)}")
        st = {lamp: E.parse_target(state[lamp], lamp) if lamp in state else E.OFF
              for lamp in room.lights}
    elif preset is not None:
        if preset not in room.presets:
            raise E.ConfigError(f"no preset {preset!r}")
        st = room.presets[preset]
    else:
        st = room.state_at(_when(day, minute, tz), sun, level)
    return {room.lights[lamp]: t.to_json() for lamp, t in st.items()}


def resolve_at(at: str, day: date, sun) -> float:
    return E.parse_time(at, "at").resolve(day, sun)
