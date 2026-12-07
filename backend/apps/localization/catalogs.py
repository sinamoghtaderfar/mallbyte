"""Backend message catalogs without GNU gettext.

``makemessages``/``compilemessages`` need the gettext binaries, which neither
the Windows development hosts nor the Python images ship. This module extracts
translatable strings from Python sources with ``ast``, merges them into one
``django.po`` per app and language, and compiles ``django.mo`` files that are
committed next to them, so deployments need no extra system packages.

Run ``python manage.py localization_catalogs`` after changing backend strings;
``--check`` (used by the test suite) fails when a catalog is stale, incomplete
or has mismatched placeholders.
"""

from __future__ import annotations

import ast
import re
import struct
from dataclasses import dataclass, field
from pathlib import Path

from .languages import DEFAULT_LANGUAGE, SUPPORTED_LANGUAGES

TRANSLATED_LANGUAGES = tuple(code for code in SUPPORTED_LANGUAGES if code != DEFAULT_LANGUAGE)
PLURAL_FORMS = {
    "fa": "nplurals=2; plural=(n > 1);",
    "de": "nplurals=2; plural=(n != 1);",
    "tr": "nplurals=2; plural=(n > 1);",
}
SINGULAR = {"_", "gettext", "gettext_lazy", "_l", "gettext_noop", "N_"}
PLURAL = {"ngettext", "ngettext_lazy"}
CONTEXT = {"pgettext", "pgettext_lazy"}
CONTEXT_PLURAL = {"npgettext", "npgettext_lazy"}
_PLACEHOLDER = re.compile(r"%\([A-Za-z_][A-Za-z0-9_]*\)[sdif]|%[sdif]|\{[A-Za-z_][A-Za-z0-9_]*\}")


@dataclass
class Message:
    msgid: str
    context: str | None = None
    plural: str | None = None
    locations: list[str] = field(default_factory=list)
    msgstr: list[str] = field(default_factory=list)

    @property
    def key(self):
        return (self.context, self.msgid)


def placeholders(text: str) -> list[str]:
    return sorted(_PLACEHOLDER.findall(text or ""))


# --------------------------------------------------------------------------- extraction


def _call_name(node: ast.Call) -> str | None:
    if isinstance(node.func, ast.Name):
        return node.func.id
    if isinstance(node.func, ast.Attribute):
        return node.func.attr
    return None


def _string(node) -> str | None:
    return node.value if isinstance(node, ast.Constant) and isinstance(node.value, str) else None


def extract_file(path: Path, root: Path) -> list[Message]:
    tree = ast.parse(path.read_text(encoding="utf-8"), filename=str(path))
    found = []
    for node in ast.walk(tree):
        if not isinstance(node, ast.Call):
            continue
        name = _call_name(node)
        args = [_string(arg) for arg in node.args]
        # File only: line numbers would make every unrelated edit look like a stale catalog.
        location = path.relative_to(root).as_posix()
        if name in SINGULAR and args and args[0] is not None:
            found.append(Message(args[0], locations=[location]))
        elif name in PLURAL and len(args) >= 2 and None not in args[:2]:
            found.append(Message(args[0], plural=args[1], locations=[location]))
        elif name in CONTEXT and len(args) >= 2 and None not in args[:2]:
            found.append(Message(args[1], context=args[0], locations=[location]))
        elif name in CONTEXT_PLURAL and len(args) >= 3 and None not in args[:3]:
            found.append(Message(args[1], context=args[0], plural=args[2], locations=[location]))
    return found


def extract_app(app_dir: Path) -> dict:
    messages: dict = {}
    for path in sorted(app_dir.rglob("*.py")):
        parts = set(path.relative_to(app_dir).parts)
        if parts & {"tests", "migrations", "__pycache__"} or path.name.startswith("test_"):
            continue
        for message in extract_file(path, app_dir.parent.parent):
            existing = messages.get(message.key)
            if existing is None:
                messages[message.key] = message
            else:
                existing.locations.extend(message.locations)
                existing.plural = existing.plural or message.plural
    return messages


# --------------------------------------------------------------------------- .po files


def _escape(text: str) -> str:
    return text.replace("\\", "\\\\").replace('"', '\\"').replace("\n", "\\n").replace("\t", "\\t")


def _unescape(text: str) -> str:
    return re.sub(r'\\(["\\nt])', lambda m: {"n": "\n", "t": "\t"}.get(m.group(1), m.group(1)), text)


def _po_string(keyword: str, text: str) -> str:
    if "\n" in text[:-1]:
        lines = [f'{keyword} ""']
        chunks = text.split("\n")
        for index, chunk in enumerate(chunks):
            piece = chunk + ("\n" if index < len(chunks) - 1 else "")
            if piece:
                lines.append(f'"{_escape(piece)}"')
        return "\n".join(lines)
    return f'{keyword} "{_escape(text)}"'


def read_po(path: Path) -> dict:
    if not path.exists():
        return {}
    messages: dict = {}
    current: dict = {}
    last = None

    def flush():
        if "msgid" in current and current["msgid"]:
            message = Message(
                current["msgid"], context=current.get("msgctxt"), plural=current.get("msgid_plural"),
                msgstr=[current[key] for key in sorted(k for k in current if k.startswith("msgstr"))],
            )
            messages[message.key] = message

    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            if not line and current:
                flush()
                current, last = {}, None
            continue
        if line.startswith('"'):
            current[last] += _unescape(line[1:-1])
            continue
        keyword, _space, value = line.partition(" ")
        if keyword == "msgstr":
            keyword = "msgstr[0]"
        if keyword == "msgctxt" and "msgid" in current:
            flush()
            current = {}
        current[keyword] = _unescape(value[1:-1])
        last = keyword
    flush()
    return messages


def render_po(messages: list[Message], language: str) -> str:
    header = (
        'msgid ""\nmsgstr ""\n'
        f'"Project-Id-Version: Mallbyte\\n"\n"Language: {language}\\n"\n'
        '"MIME-Version: 1.0\\n"\n"Content-Type: text/plain; charset=UTF-8\\n"\n'
        '"Content-Transfer-Encoding: 8bit\\n"\n'
        f'"Plural-Forms: {PLURAL_FORMS[language]}\\n"\n'
    )
    blocks = ["# Mallbyte backend messages. Generated by `manage.py localization_catalogs`;\n"
              "# edit only the msgstr lines.\n" + header]
    for message in messages:
        lines = [f"#: {location}" for location in sorted(set(message.locations))[:5]]
        if placeholders(message.msgid) or "%" in message.msgid or "{" in message.msgid:
            lines.append("#, python-format" if "%" in message.msgid else "#, python-brace-format")
        if message.context is not None:
            lines.append(_po_string("msgctxt", message.context))
        lines.append(_po_string("msgid", message.msgid))
        if message.plural is not None:
            lines.append(_po_string("msgid_plural", message.plural))
            forms = (message.msgstr + ["", ""])[:2]
            lines.extend(_po_string(f"msgstr[{index}]", form) for index, form in enumerate(forms))
        else:
            lines.append(_po_string("msgstr", (message.msgstr or [""])[0]))
        blocks.append("\n".join(lines) + "\n")
    return "\n".join(blocks)


# --------------------------------------------------------------------------- .mo files


def compile_mo(messages: list[Message], language: str) -> bytes:
    """GNU .mo bytes for translated messages, sorted by msgid as the format requires."""
    header = (
        f"Project-Id-Version: Mallbyte\nLanguage: {language}\nMIME-Version: 1.0\n"
        f"Content-Type: text/plain; charset=UTF-8\nContent-Transfer-Encoding: 8bit\n"
        f"Plural-Forms: {PLURAL_FORMS[language]}\n"
    )
    entries = {"": header}
    for message in messages:
        if not message.msgstr or not all(message.msgstr):
            continue
        key = message.msgid if message.context is None else f"{message.context}\x04{message.msgid}"
        if message.plural is not None:
            entries[f"{key}\x00{message.plural}"] = "\x00".join(message.msgstr)
        else:
            entries[key] = message.msgstr[0]
    keys = sorted(entries, key=lambda item: item.encode("utf-8"))
    ids = b""
    strs = b""
    offsets = []
    for key in keys:
        encoded_id, encoded_str = key.encode("utf-8"), entries[key].encode("utf-8")
        offsets.append((len(ids), len(encoded_id), len(strs), len(encoded_str)))
        ids += encoded_id + b"\x00"
        strs += encoded_str + b"\x00"
    count = len(keys)
    key_start = 7 * 4 + 16 * count
    value_start = key_start + len(ids)
    key_table = []
    value_table = []
    for id_offset, id_length, str_offset, str_length in offsets:
        key_table += [id_length, key_start + id_offset]
        value_table += [str_length, value_start + str_offset]
    output = struct.pack("<Iiiiiii", 0x950412DE, 0, count, 7 * 4, 7 * 4 + count * 8, 0, 0)
    output += struct.pack(f"<{len(key_table)}i", *key_table)
    output += struct.pack(f"<{len(value_table)}i", *value_table)
    return output + ids + strs


# --------------------------------------------------------------------------- synchronization


@dataclass
class CatalogReport:
    stale: list[str] = field(default_factory=list)
    untranslated: list[str] = field(default_factory=list)
    placeholder_errors: list[str] = field(default_factory=list)

    @property
    def ok(self) -> bool:
        return not (self.stale or self.untranslated or self.placeholder_errors)


def catalog_paths(app_dir: Path, language: str) -> tuple[Path, Path]:
    folder = app_dir / "locale" / language / "LC_MESSAGES"
    return folder / "django.po", folder / "django.mo"


def merged_messages(app_dir: Path, language: str) -> list[Message]:
    extracted = extract_app(app_dir)
    existing = read_po(catalog_paths(app_dir, language)[0])
    merged = []
    for key in sorted(extracted, key=lambda item: (item[1], item[0] or "")):
        message = extracted[key]
        previous = existing.get(key)
        message.msgstr = list(previous.msgstr) if previous else []
        merged.append(message)
    return merged


def sync_app(app_dir: Path, *, check: bool) -> CatalogReport:
    report = CatalogReport()
    if not extract_app(app_dir) and not (app_dir / "locale").exists():
        return report
    for language in TRANSLATED_LANGUAGES:
        po_path, mo_path = catalog_paths(app_dir, language)
        messages = merged_messages(app_dir, language)
        po_text = render_po(messages, language)
        mo_bytes = compile_mo(messages, language)
        current_po = po_path.read_text(encoding="utf-8") if po_path.exists() else None
        current_mo = mo_path.read_bytes() if mo_path.exists() else None
        name = f"{app_dir.name}/{language}"
        if current_po != po_text or current_mo != mo_bytes:
            report.stale.append(name)
        for message in messages:
            label = f"{name}: {message.msgid[:60]!r}"
            if not message.msgstr or not all(message.msgstr):
                report.untranslated.append(label)
                continue
            expected = placeholders(message.msgid)
            plural_expected = placeholders(message.plural) if message.plural else expected
            for index, translated in enumerate(message.msgstr):
                wanted = expected if index == 0 and message.plural is None else plural_expected
                found = placeholders(translated)
                # Plural forms may drop the count placeholder (e.g. "one item"); never invent others.
                if (message.plural and not set(found) <= set(wanted + expected)) or (not message.plural and found != wanted):
                    report.placeholder_errors.append(f"{label} -> {translated[:60]!r}")
        if not check:
            po_path.parent.mkdir(parents=True, exist_ok=True)
            po_path.write_text(po_text, encoding="utf-8", newline="\n")
            mo_path.write_bytes(mo_bytes)
    return report
