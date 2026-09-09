#!/usr/bin/env python3
"""Extract DOCX paragraphs, tables, relationships, and media without rewriting content."""

from __future__ import annotations

import csv
import json
import shutil
import sys
import zipfile
from pathlib import Path

from docx import Document
from docx.table import Table
from docx.text.paragraph import Paragraph


def iter_blocks(document: Document):
    body = document.element.body
    for child in body.iterchildren():
        if child.tag.endswith("}p"):
            yield Paragraph(child, document)
        elif child.tag.endswith("}tbl"):
            yield Table(child, document)


def clean_cell(cell) -> str:
    return "\n".join(p.text for p in cell.paragraphs).strip()


def main() -> None:
    source = Path(sys.argv[1]).resolve()
    output = Path(sys.argv[2]).resolve()
    output.mkdir(parents=True, exist_ok=True)
    media_dir = output / "media"
    media_dir.mkdir(exist_ok=True)

    document = Document(source)
    markdown: list[str] = []
    tables: list[dict] = []
    paragraph_index = 0
    table_index = 0

    for block in iter_blocks(document):
        if isinstance(block, Paragraph):
            paragraph_index += 1
            text = block.text
            style = block.style.name if block.style else ""
            if not text.strip():
                markdown.append("")
                continue
            if style == "Title":
                markdown.append(f"# {text}")
            elif style.startswith("Heading "):
                try:
                    level = min(int(style.split()[-1]) + 1, 6)
                except ValueError:
                    level = 2
                markdown.append(f"{'#' * level} {text}")
            else:
                markdown.append(text)
        else:
            table_index += 1
            rows = [[clean_cell(cell) for cell in row.cells] for row in block.rows]
            tables.append({"table": table_index, "rows": rows})
            markdown.append(f"\n<!-- TABLE {table_index} -->")
            for row in rows:
                markdown.append(" | ".join(value.replace("\n", " / ") for value in row))
            markdown.append(f"<!-- END TABLE {table_index} -->\n")

    (output / "source.md").write_text("\n".join(markdown), encoding="utf-8")
    (output / "tables.json").write_text(
        json.dumps(tables, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    with (output / "tables.csv").open("w", encoding="utf-8", newline="") as handle:
        writer = csv.writer(handle)
        writer.writerow(["table", "row", "column", "value"])
        for table in tables:
            for row_i, row in enumerate(table["rows"], 1):
                for col_i, value in enumerate(row, 1):
                    writer.writerow([table["table"], row_i, col_i, value])

    with zipfile.ZipFile(source) as archive:
        media = sorted(name for name in archive.namelist() if name.startswith("word/media/"))
        for name in media:
            target = media_dir / Path(name).name
            with archive.open(name) as src, target.open("wb") as dst:
                shutil.copyfileobj(src, dst)
        rels = archive.read("word/_rels/document.xml.rels")
        (output / "document.xml.rels").write_bytes(rels)

    summary = {
        "source": str(source),
        "paragraphs": paragraph_index,
        "tables": table_index,
        "media": [path.name for path in sorted(media_dir.iterdir())],
    }
    (output / "extraction.json").write_text(
        json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(json.dumps(summary, ensure_ascii=False))


if __name__ == "__main__":
    main()
