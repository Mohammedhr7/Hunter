import csv
import os
from pathlib import Path
from typing import List, Tuple, Dict

DATA_PATH = Path(__file__).parent / 'data' / 'users.csv'
OUTPUT_HTML = Path(__file__).parent / 'data' / 'users_table.html'
UPLOADS_DIR = Path(__file__).parent / 'uploads'

# Columns to display per user (signup + latest upload)
STRUCTURED_COLUMNS: List[str] = [
    'timestamp',           # latest upload timestamp if exists, else signup timestamp
    'email',
    'username',
    'firstName',
    'lastName',
    'imageName',          # from latest upload
    'location',           # from latest upload
    'description',        # from latest upload
    'imageStoredName',    # stored filename in uploads/
]

# Expected raw CSV header when no header is present in file
EXPECTED_HEADER: List[str] = [
    'rowId',
    'type',
    'timestamp',
    'userId',
    'email',
    'username',
    'firstName',
    'lastName',
    'imageOriginalName',
    'imageStoredName',
    'imageName',
    'location',
    'description',
    'fileSizeBytes',
    'mimeType',
]

def sniff_dialect(sample: str) -> csv.Dialect:
    try:
        return csv.Sniffer().sniff(sample, delimiters=[',', ';', '\t', '|'])
    except Exception:
        class Default(csv.Dialect):
            delimiter = ','
            quotechar = '"'
            doublequote = True
            skipinitialspace = False
            lineterminator = '\n'
            quoting = csv.QUOTE_MINIMAL
        return Default


def read_csv(path: Path) -> Tuple[List[str], List[dict]]:
    with path.open('r', encoding='utf-8-sig', newline='') as f:
        sample = f.read(4096)
        f.seek(0)
        dialect = sniff_dialect(sample)
        dict_reader = csv.DictReader(f, dialect=dialect)
        fieldnames = list(dict_reader.fieldnames or [])
        rows = [row for row in dict_reader]
        if 'type' in fieldnames:
            return fieldnames, rows
        # Fallback: map rows to EXPECTED_HEADER
        f.seek(0)
        reader = csv.reader(f, dialect=dialect)
        raw_rows = [r for r in reader]
        mapped: List[dict] = []
        for r in raw_rows:
            if not r:
                continue
            padded = (r + [''] * len(EXPECTED_HEADER))[:len(EXPECTED_HEADER)]
            mapped.append({h: v for h, v in zip(EXPECTED_HEADER, padded)})
        return EXPECTED_HEADER, mapped


def aggregate_by_user(rows: List[dict]) -> List[dict]:
    users: Dict[str, dict] = {}
    for r in rows:
        user_id = (r.get('userId') or '').strip()
        if not user_id:
            continue
        r_type = (r.get('type') or '').strip().lower()
        if user_id not in users:
            users[user_id] = {
                'signup_ts': '',
                'email': '',
                'username': '',
                'firstName': '',
                'lastName': '',
                'latest_upload_ts': '',
                'imageName': '',
                'location': '',
                'description': '',
                'imageStoredName': ''
            }
        u = users[user_id]
        for k in ('email', 'username', 'firstName', 'lastName'):
            val = (r.get(k) or '').strip()
            if val:
                u[k] = val
        ts = (r.get('timestamp') or '').strip()
        if r_type == 'signup':
            if not u['signup_ts']:
                u['signup_ts'] = ts
        else:
            if ts and (not u['latest_upload_ts'] or ts > u['latest_upload_ts']):
                u['latest_upload_ts'] = ts
                u['imageName'] = (r.get('imageName') or '').strip()
                u['location'] = (r.get('location') or '').strip()
                u['description'] = (r.get('description') or '').strip()
                u['imageStoredName'] = (r.get('imageStoredName') or '').strip()
    out_rows: List[dict] = []
    for u in users.values():
        timestamp = u['latest_upload_ts'] or u['signup_ts']
        out_rows.append({
            'timestamp': timestamp,
            'email': u['email'],
            'username': u['username'],
            'firstName': u['firstName'],
            'lastName': u['lastName'],
            'imageName': u['imageName'],
            'location': u['location'],
            'description': u['description'],
            'imageStoredName': u['imageStoredName']
        })
    out_rows.sort(key=lambda x: x.get('timestamp', ''), reverse=True)
    return out_rows


def to_console(headers: List[str], rows: List[dict]) -> None:
    if not rows:
        print('No rows found.')
        return
    widths = [max(len(h), *(len(str(r.get(h, ''))) for r in rows)) for h in headers]
    def fmt_row(vals):
        return ' | '.join(str(v).ljust(w) for v, w in zip(vals, widths))

    print(fmt_row(headers))
    print('-+-'.join('-' * w for w in widths))
    for r in rows:
        print(fmt_row([r.get(h, '') for h in headers]))


def to_html(headers: List[str], rows: List[dict], out: Path) -> Path:
    out.parent.mkdir(parents=True, exist_ok=True)
    with out.open('w', encoding='utf-8') as f:
        f.write('<!doctype html><meta charset="utf-8"><title>users.csv</title>')
        f.write('<style>body{font:14px sans-serif;margin:20px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #ddd;padding:6px 8px}th{background:#f3f4f6;text-align:left;position:sticky;top:0}tbody tr:nth-child(even){background:#fafafa}img.thumb{max-height:80px;border-radius:6px;border:1px solid #ddd}</style>')
        f.write('<h2>Users with Latest Upload</h2>')
        if not rows:
            f.write('<p>No rows found.</p>')
            return out
        f.write('<table>')
        f.write('<thead><tr>')
        for h in headers:
            label = 'imageUrl' if h == 'imageStoredName' else h
            f.write(f'<th>{label}</th>')
        f.write('</tr></thead><tbody>')
        for r in rows:
            f.write('<tr>')
            for h in headers:
                if h == 'imageStoredName':
                    stored = r.get('imageStoredName', '')
                    if stored:
                        abs_path = (UPLOADS_DIR / stored)
                        rel_path = os.path.relpath(abs_path, out.parent)
                        src = rel_path.replace('\\', '/')
                        f.write(f'<td><a href="{src}" target="_blank"><img class="thumb" src="{src}" alt="image"></a></td>')
                    else:
                        f.write('<td></td>')
                else:
                    v = r.get(h, '')
                    f.write(f'<td>{v}</td>')
            f.write('</tr>')
        f.write('</tbody></table>')
    return out


def main():
    if not DATA_PATH.exists():
        print(f'CSV not found: {DATA_PATH}')
        return
    _, all_rows = read_csv(DATA_PATH)
    aggregated = aggregate_by_user(all_rows)
    headers = STRUCTURED_COLUMNS
    to_console(headers, aggregated)
    out = to_html(headers, aggregated, OUTPUT_HTML)
    print(f'HTML table written to: {out}')

if __name__ == '__main__':
    main()
