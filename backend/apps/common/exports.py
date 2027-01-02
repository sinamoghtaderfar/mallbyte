"""Spreadsheet export cells are data, never executable formula expressions."""

import csv
import re

# XML 1.0 Char excludes these code points. Preserve tabs, CR, LF and supplementary characters.
_INVALID_XML = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\ud800-\udfff\ufffe\uffff]")

# An export asks the database for this many rows at a time, and holds no more of them in memory.
ROWS_PER_FETCH = 1000


def safe_spreadsheet_value(value):
    if value is None:
        return ""
    if not isinstance(value, str):
        return value
    text = _INVALID_XML.sub("", value)
    # Spreadsheet importers may ignore leading whitespace/control characters.
    if text.lstrip(" \t\r\n\x00\ufeff").startswith(("=", "+", "-", "@")) or text.startswith(("\t", "\r", "\n")):
        return "'" + text
    return text


class _Line:
    """A file for csv.writer that hands each line back instead of keeping it."""

    def write(self, text):
        return text


def csv_lines(headers, rows):
    """The lines of a CSV file, one at a time."""
    writer = csv.writer(_Line())
    yield writer.writerow(headers)
    for row in rows:
        yield writer.writerow([safe_spreadsheet_value(value) for value in row])
