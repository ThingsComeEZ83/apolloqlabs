#!/usr/bin/env python3
"""Build data/vix.json from Cboe's free daily index history CSVs.

Sources (no API key):
  https://cdn.cboe.com/api/global/us_indices/daily_prices/VIX_History.csv
  https://cdn.cboe.com/api/global/us_indices/daily_prices/VIX9D_History.csv
  https://cdn.cboe.com/api/global/us_indices/daily_prices/VIX3M_History.csv

Writes official end-of-day closes (an as-of session date, not a 15-minute
delayed quote). Run alongside the weekday daily put/call report refresh:

  python3 scripts/fetch-vix.py
"""
from __future__ import annotations
import csv
import datetime as dt
import io
import json
import os
import urllib.request
from zoneinfo import ZoneInfo

HERE = os.path.dirname(os.path.abspath(__file__))
if os.path.isdir(os.path.join(HERE, 'data')):
    ROOT = HERE
elif os.path.basename(HERE) == 'scripts' and os.path.isdir(os.path.join(os.path.dirname(HERE), 'data')):
    ROOT = os.path.dirname(HERE)
else:
    ROOT = HERE

# In the Pages repo (scripts copied to the repo root, no data/ folder) the file is written next to the page as vix.json.
PAGES_LAYOUT = not os.path.isdir(os.path.join(ROOT, 'data'))
DST = os.path.join(ROOT, 'vix.json') if PAGES_LAYOUT else os.path.join(ROOT, 'data', 'vix.json')
SITE_DST = os.path.join(ROOT, 'site', 'vix.json')
CT = ZoneInfo('America/Chicago')

URLS = {
    'vix': 'https://cdn.cboe.com/api/global/us_indices/daily_prices/VIX_History.csv',
    'vix9d': 'https://cdn.cboe.com/api/global/us_indices/daily_prices/VIX9D_History.csv',
    'vix3m': 'https://cdn.cboe.com/api/global/us_indices/daily_prices/VIX3M_History.csv',
}

UA = {'User-Agent': 'ApolloQLabs VIX snapshot (education app) / 1.0', 'Accept': 'text/csv,*/*'}


def fetch_text(url: str, timeout: int = 45) -> str:
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read().decode('utf-8', 'replace')


def parse_date(s: str) -> dt.date | None:
    s = (s or '').strip()
    for fmt in ('%m/%d/%Y', '%Y-%m-%d', '%m/%d/%y'):
        try:
            return dt.datetime.strptime(s, fmt).date()
        except ValueError:
            continue
    return None


def parse_num(s: str) -> float | None:
    try:
        v = float(str(s).strip())
    except (TypeError, ValueError):
        return None
    if v != v or v <= 0 or v > 200:
        return None
    return v


def parse_cboe_csv(text: str) -> list[dict]:
    rows = []
    reader = csv.DictReader(io.StringIO(text))
    # Headers are DATE,OPEN,HIGH,LOW,CLOSE (sometimes quoted or spaced).
    def get(row, *names):
        lower = {str(k).strip().upper(): v for k, v in row.items() if k}
        for n in names:
            if n in lower:
                return lower[n]
        return None

    for raw in reader:
        d = parse_date(get(raw, 'DATE', 'TRADE DATE', 'TRADE_DATE') or '')
        close = parse_num(get(raw, 'CLOSE', 'CLOSE_PRICE', 'PX_LAST') or '')
        if not d or close is None:
            continue
        rows.append({
            'date': d,
            'open': parse_num(get(raw, 'OPEN') or ''),
            'high': parse_num(get(raw, 'HIGH') or ''),
            'low': parse_num(get(raw, 'LOW') or ''),
            'close': close,
        })
    rows.sort(key=lambda x: x['date'])
    return rows


def as_map(rows: list[dict]) -> dict[dt.date, dict]:
    return {r['date']: r for r in rows}


def zone_for(value: float) -> tuple[str, str, str]:
    """Return (zone_id, status_color, status_label). Boundaries are rules of thumb."""
    if value < 12:
        return 'calm', 'green', 'Calm / complacent'
    if value < 20:
        return 'normal', 'green', 'Normal'
    if value < 30:
        return 'elevated', 'yellow', 'Elevated fear'
    return 'high', 'red', 'High fear'


def option_read(value: float, zone: str) -> str:
    n = f'{value:.2f}'
    if zone == 'calm':
        return (
            f'At {n}, the VIX is in the calm / complacent zone. Option prices tend to be '
            'cheaper than usual because the market is pricing in smaller everyday moves. '
            'Quiet periods can change quickly.'
        )
    if zone == 'normal':
        return (
            f'At {n}, the VIX is in its normal zone. Option prices are near typical levels — '
            'neither unusually cheap nor unusually expensive.'
        )
    if zone == 'elevated':
        return (
            f'At {n}, the VIX is in the elevated-fear zone. Option prices are richer than in a '
            'calm market, because traders are paying more for protection and for the chance of '
            'larger swings.'
        )
    return (
        f'At {n}, the VIX is in the high-fear zone. Option prices are expensive: large moves '
        'are already priced in, so both protection and speculation cost more.'
    )


def term_shape(vix9d: float | None, vix: float | None, vix3m: float | None) -> tuple[str, str]:
    if vix9d is None or vix3m is None:
        return '', ''
    diff = vix3m - vix9d
    if abs(diff) < 0.15:
        return 'flat', 'The near-term and 3-month VIX are almost even (a flat term structure).'
    if diff > 0:
        return 'contango', (
            'The term structure is in contango (near-term VIX below the 3-month VIX), '
            'the usual pattern: the market is pricing a bit more volatility further out.'
        )
    return 'backwardation', (
        'The term structure is in backwardation (near-term VIX above the 3-month VIX), '
        'which often appears after a scare: the market is pricing calmer conditions further out.'
    )


def year_range(rows: list[dict], end: dt.date) -> dict:
    start = end - dt.timedelta(days=365)
    window = [r for r in rows if start <= r['date'] <= end]
    if not window:
        return {}
    # Prefer traded high/low when present; fall back to closes.
    hi_row = max(window, key=lambda r: (r['high'] if r['high'] is not None else r['close']))
    lo_row = min(window, key=lambda r: (r['low'] if r['low'] is not None else r['close']))
    year_high = hi_row['high'] if hi_row['high'] is not None else hi_row['close']
    year_low = lo_row['low'] if lo_row['low'] is not None else lo_row['close']
    return {
        'year_low': round(year_low, 2),
        'year_high': round(year_high, 2),
        'year_low_date': lo_row['date'].isoformat(),
        'year_high_date': hi_row['date'].isoformat(),
    }


def main() -> None:
    texts = {}
    errors = []
    for key, url in URLS.items():
        try:
            texts[key] = fetch_text(url)
            print(f'ok {key}: {len(texts[key])} bytes from {url}')
        except Exception as e:
            errors.append(f'{key}: {e}')
            print(f'FAIL {key}: {e}')

    if 'vix' not in texts:
        raise SystemExit('fetch-vix.py: could not download VIX_History.csv')

    vix_rows = parse_cboe_csv(texts['vix'])
    if len(vix_rows) < 2:
        raise SystemExit('fetch-vix.py: VIX history had fewer than 2 closable rows')

    last = vix_rows[-1]
    prior = vix_rows[-2]
    value = round(last['close'], 2)
    prior_close = round(prior['close'], 2)
    change = round(value - prior_close, 2)
    change_pct = round((value / prior_close - 1.0) * 100.0, 2) if prior_close else None
    zone, status, status_label = zone_for(value)

    nine = as_map(parse_cboe_csv(texts['vix9d'])) if 'vix9d' in texts else {}
    three = as_map(parse_cboe_csv(texts['vix3m'])) if 'vix3m' in texts else {}
    # Prefer the same session date; otherwise the latest print on or before it, within 5 days.
    def lookup(m: dict, target: dt.date) -> float | None:
        if target in m:
            return round(m[target]['close'], 2)
        best = None
        for d, r in m.items():
            if d <= target and (target - d).days <= 5:
                if best is None or d > best[0]:
                    best = (d, r['close'])
        return round(best[1], 2) if best else None

    vix9d = lookup(nine, last['date'])
    vix3m = lookup(three, last['date'])
    shape, shape_note = term_shape(vix9d, value, vix3m)
    term = None
    if vix9d is not None or vix3m is not None:
        term = {
            'vix9d': vix9d,
            'vix': value,
            'vix3m': vix3m,
            'shape': shape or None,
            'note': shape_note or '',
        }

    now = dt.datetime.now(CT)
    yr = year_range(vix_rows, last['date'])
    sources = [
        {
            'label': 'Cboe VIX daily prices',
            'url': URLS['vix'],
        },
        {
            'label': 'Cboe VIX9D daily prices',
            'url': URLS['vix9d'],
        },
        {
            'label': 'Cboe VIX3M daily prices',
            'url': URLS['vix3m'],
        },
        {
            'label': 'Cboe VIX overview',
            'url': 'https://www.cboe.com/tradable_products/vix/',
        },
    ]

    doc = {
        'session': last['date'].isoformat(),
        'prior_session': prior['date'].isoformat(),
        'generated_at': now.isoformat(timespec='seconds'),
        'as_of': last['date'].isoformat(),
        'as_of_kind': 'close',
        'source': 'Cboe Volatility Index (VIX) official daily history',
        'value': value,
        'prior': prior_close,
        'change': change,
        'change_pct': change_pct,
        'open': round(last['open'], 2) if last['open'] is not None else None,
        'high': round(last['high'], 2) if last['high'] is not None else None,
        'low': round(last['low'], 2) if last['low'] is not None else None,
        **yr,
        'status': status,
        'status_label': status_label,
        'zone': zone,
        'zones': [
            {'id': 'calm', 'label': 'Calm / complacent', 'min': 0, 'max': 12},
            {'id': 'normal', 'label': 'Normal', 'min': 12, 'max': 20},
            {'id': 'elevated', 'label': 'Elevated fear', 'min': 20, 'max': 30},
            {'id': 'high', 'label': 'High fear', 'min': 30, 'max': None},
        ],
        'term': term,
        'read': option_read(value, zone),
        'sources': sources,
        'errors': errors,
    }

    os.makedirs(os.path.dirname(DST), exist_ok=True)
    with open(DST, 'w', encoding='utf-8') as f:
        json.dump(doc, f, indent=1)
        f.write('\n')
    if not PAGES_LAYOUT and os.path.isdir(os.path.join(ROOT, 'site')):
        with open(SITE_DST, 'w', encoding='utf-8') as f:
            json.dump(doc, f, indent=1)
            f.write('\n')
    print(
        f"wrote {DST} session={doc['session']} VIX={value} ({change:+.2f}, {change_pct}%) "
        f"zone={zone} 9D={vix9d} 3M={vix3m} shape={shape or '-'} "
        f"1y={doc.get('year_low')}–{doc.get('year_high')}"
    )


if __name__ == '__main__':
    main()
