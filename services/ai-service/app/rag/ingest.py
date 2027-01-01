from __future__ import annotations

import re
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, ConfigDict

from app.rag.embedder import Embedder
from app.rag.normalize import detect_language, extract_concepts, normalize_text, tokenize

_DEFAULT_SAMPLE_DIR = Path(__file__).resolve().parents[2] / "data" / "sample_docs"


class DocumentChunk(BaseModel):
    """Structure-aware chunk keeping heading, doc metadata, language, and normalized index fields."""

    model_config = ConfigDict(extra="forbid")

    chunk_id: str
    doc_id: str
    doc_title: str
    section: str
    language: Literal["en", "ar"]
    is_sample: bool = True
    text: str
    normalized_text: str
    tokens: list[str]
    concepts: list[str]
    embedding: list[float]


def chunk_markdown_document(
    *,
    doc_id: str,
    markdown: str,
    max_chars: int = 700,
    is_sample: bool = True,
) -> list[dict[str, object]]:
    """
    Split a markdown policy document strictly along `## Section` headings.

    Preserves section integrity; only splits inside a section on paragraph boundaries
    if a single section exceeds `max_chars`.
    """
    lines = markdown.strip().splitlines()
    doc_title = doc_id
    sections: list[tuple[str, list[str]]] = []
    current_section = "Overview"
    current_lines: list[str] = []

    for raw_line in lines:
        line = raw_line.strip()
        if line.startswith("# ") and not line.startswith("## "):
            doc_title = line[2:].strip()
            continue
        if line.startswith("## "):
            if current_lines:
                sections.append((current_section, current_lines))
                current_lines = []
            current_section = line[3:].strip()
            continue
        if line:
            current_lines.append(line)

    if current_lines:
        sections.append((current_section, current_lines))

    language: Literal["en", "ar"] = "ar" if detect_language(markdown) == "ar" else "en"
    raw_chunks: list[dict[str, object]] = []

    for sec_idx, (section_name, body_lines) in enumerate(sections, start=1):
        buffer = ""
        part = 1
        for para in body_lines:
            candidate = f"{buffer}\n{para}".strip() if buffer else para
            if buffer and len(candidate) > max_chars:
                raw_chunks.append(
                    _make_raw_chunk(
                        doc_id=doc_id,
                        doc_title=doc_title,
                        section=section_name,
                        language=language,
                        chunk_id=f"{doc_id}#s{sec_idx}-p{part}",
                        text=buffer,
                        is_sample=is_sample,
                    )
                )
                buffer = para
                part += 1
            else:
                buffer = candidate
        if buffer:
            raw_chunks.append(
                _make_raw_chunk(
                    doc_id=doc_id,
                    doc_title=doc_title,
                    section=section_name,
                    language=language,
                    chunk_id=f"{doc_id}#s{sec_idx}-p{part}",
                    text=buffer,
                    is_sample=is_sample,
                )
            )

    return raw_chunks


def _make_raw_chunk(
    *,
    doc_id: str,
    doc_title: str,
    section: str,
    language: Literal["en", "ar"],
    chunk_id: str,
    text: str,
    is_sample: bool,
) -> dict[str, object]:
    index_text = f"{doc_title} {section} {text}"
    return {
        "chunk_id": chunk_id,
        "doc_id": doc_id,
        "doc_title": doc_title,
        "section": section,
        "language": language,
        "is_sample": is_sample,
        "text": text,
        "normalized_text": normalize_text(index_text),
        "tokens": tokenize(index_text),
        "concepts": sorted(extract_concepts(index_text)),
    }


def load_and_index_directory(
    *,
    embedder: Embedder,
    docs_dir: Path | None = None,
    max_chars: int = 700,
    is_sample: bool = True,
) -> list[DocumentChunk]:
    """Read markdown docs, chunk by section, normalize AR/EN, and embed all chunks."""
    target_dir = docs_dir or _DEFAULT_SAMPLE_DIR
    all_raw: list[dict[str, object]] = []
    for path in sorted(target_dir.glob("*.md")):
        doc_id = re.sub(r"[^a-zA-Z0-9_-]", "_", path.stem)
        markdown = path.read_text(encoding="utf-8")
        all_raw.extend(
            chunk_markdown_document(
                doc_id=doc_id,
                markdown=markdown,
                max_chars=max_chars,
                is_sample=is_sample,
            )
        )

    if not all_raw:
        return []

    texts_to_embed = [f"{c['doc_title']} | {c['section']} | {c['text']}" for c in all_raw]
    embeddings = embedder.embed_texts(texts_to_embed)

    return [
        DocumentChunk(**chunk_data, embedding=vector)  # type: ignore[arg-type]
        for chunk_data, vector in zip(all_raw, embeddings)
    ]
