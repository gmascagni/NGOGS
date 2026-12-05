#!/usr/bin/env python3
"""
AEGIS Offline Full-Text PDF Search & RAG Indexer
Extracts page-level text from all PDF manuals in archives/library and writes a
portable SQLite FTS5 database (archives/search_index.db) with BM25 ranking.
"""

import os
import re
import time
import sqlite3
import argparse
import pymupdf


def clean_title(filename):
    stem = os.path.splitext(filename)[0]
    return re.sub(r'[_\-]+', ' ', stem).strip()


def normalize_text(raw):
    return re.sub(r'\s+', ' ', raw or '').strip()


def build_index(root_dir, out_path):
    lib_dir = os.path.join(root_dir, 'archives', 'library')
    if not os.path.isdir(lib_dir):
        raise FileNotFoundError(f"Library directory not found: {lib_dir}")

    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    tmp_path = out_path + '.tmp'
    if os.path.exists(tmp_path):
        os.remove(tmp_path)

    conn = sqlite3.connect(tmp_path)
    cur = conn.cursor()
    cur.execute('PRAGMA journal_mode=OFF;')
    cur.execute('PRAGMA synchronous=OFF;')
    cur.execute('PRAGMA temp_store=MEMORY;')

    cur.execute('''
        CREATE VIRTUAL TABLE pdf_pages USING fts5(
            title,
            category,
            rel_path UNINDEXED,
            page_num UNINDEXED,
            content,
            tokenize='porter unicode61'
        );
    ''')
    cur.execute('CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT);')

    pdf_files = []
    for dirpath, _, filenames in os.walk(lib_dir):
        for fn in sorted(filenames):
            if fn.lower().endswith('.pdf'):
                pdf_files.append(os.path.join(dirpath, fn))

    total_pdfs = 0
    total_pages = 0
    skipped_pages = 0
    t0 = time.time()

    for pdf_path in pdf_files:
        rel_path = os.path.relpath(pdf_path, root_dir).replace(os.sep, '/')
        parts = rel_path.split('/')
        category = parts[2] if len(parts) >= 4 else 'general'
        title = clean_title(os.path.basename(pdf_path))

        try:
            doc = pymupdf.open(pdf_path)
        except Exception as e:
            print(f"[!] Skipping unreadable PDF {rel_path}: {e}")
            continue

        total_pdfs += 1
        batch = []
        for idx in range(len(doc)):
            try:
                text = normalize_text(doc[idx].get_text('text'))
            except Exception:
                text = ''
            if len(text) < 20:
                skipped_pages += 1
                continue
            batch.append((title, category, rel_path, idx + 1, text))

        doc.close()
        if batch:
            cur.executemany(
                'INSERT INTO pdf_pages (title, category, rel_path, page_num, content) VALUES (?, ?, ?, ?, ?);',
                batch
            )
            total_pages += len(batch)
        print(f"  Indexed {rel_path}: {len(batch)} pages")

    indexed_at = time.strftime('%Y-%m-%d %H:%M:%S')
    cur.executemany(
        'INSERT INTO meta (key, value) VALUES (?, ?);',
        [
            ('total_pdfs', str(total_pdfs)),
            ('total_pages', str(total_pages)),
            ('skipped_pages', str(skipped_pages)),
            ('indexed_at', indexed_at),
        ]
    )
    conn.commit()
    conn.execute('INSERT INTO pdf_pages(pdf_pages) VALUES("optimize");')
    conn.commit()
    conn.close()

    os.replace(tmp_path, out_path)
    elapsed = time.time() - t0
    size_mb = os.path.getsize(out_path) / (1024 * 1024)
    print(f"\n[OK] Indexed {total_pdfs} PDFs ({total_pages} text pages, {skipped_pages} blank/scan pages) in {elapsed:.1f}s")
    print(f"[OK] Database saved to: {out_path} ({size_mb:.2f} MB)")


def main():
    parser = argparse.ArgumentParser(description="Build AEGIS SQLite FTS5 PDF search index")
    parser.add_argument('--root', default='D:\\', help='Drive root directory (default: D:\\)')
    parser.add_argument('--out', default=None, help='Output SQLite path (default: <root>/archives/search_index.db)')
    args = parser.parse_args()

    root_dir = os.path.abspath(args.root)
    out_path = args.out or os.path.join(root_dir, 'archives', 'search_index.db')
    build_index(root_dir, out_path)


if __name__ == '__main__':
    main()
