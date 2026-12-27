#!/usr/bin/env python3
"""Earnings calendar (PREVIEW dataset) -> data/earnings-calendar.json.
Source: Nasdaq's public earnings calendar JSON (api.nasdaq.com/api/calendar/earnings?date=YYYY-MM-DD), one request per
weekday for the next N weekdays (default 10), run box-side (the API sends no CORS headers, so browsers can't read it).
Keeps companies with a market cap of at least MIN_CAP (default $2B) so the file stays small; counts every row.
Time of day: 'bmo' = before the open, 'amc' = after the close, 'na' = not given.
Usage: python3 scripts/fetch-earnings-calendar.py [out.json] [--days N] [--min-cap DOLLARS]
If Nasdaq fails, use TradingView's free public scanner. If both fail the old file is left alone (exit 1). No key, no sign-up."""

import json, os, sys, time, urllib.request, urllib.error, datetime, pathlib, tempfile
UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36 ApolloQLabs-data/1.0'
def get(url, headers=None, timeout=25, tries=3):
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers=dict({'User-Agent': UA, 'Accept': '*/*'}, **(headers or {})))
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.status, r.read()
        except urllib.error.HTTPError as e:
            if e.code in (403, 404): return e.code, b''
            last = e
        except Exception as e:
            last = e
        time.sleep(2 * (i + 1))
    raise RuntimeError('fetch failed: %s (%s)' % (url, last))
def write_json(path, obj):
    path = pathlib.Path(path); path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=str(path.parent), prefix='.' + path.name + '.')
    with os.fdopen(fd, 'w') as f: json.dump(obj, f, separators=(',', ':'))
    os.chmod(tmp, 0o644)
    os.replace(tmp, path)
def now_utc(): return datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0).isoformat().replace('+00:00', 'Z')

TIME = {'time-pre-market': 'bmo', 'time-after-hours': 'amc'}
def money(s):
    s = (s or '').replace('$', '').replace(',', '').strip()
    neg = s.startswith('(') and s.endswith(')'); s = s.strip('()')
    try: v = float(s)
    except ValueError: return None
    return -v if neg else v
def parse_day(day, payload, min_cap):
    rows = ((payload or {}).get('data') or {}).get('rows') or []
    out = []
    for r in rows:
        sym = (r.get('symbol') or '').strip().upper()
        if not sym: continue
        cap = money(r.get('marketCap'))
        if cap is None or cap < min_cap: continue
        eps = money(r.get('epsForecast'))
        ests = r.get('noOfEsts'); ests = int(ests) if str(ests).isdigit() else None
        out.append({'d': day, 's': sym, 'n': (r.get('name') or '').strip()[:80], 't': TIME.get(r.get('time'), 'na'),
                    'cap': round(cap), 'eps': eps, 'ests': ests, 'q': (r.get('fiscalQuarterEnding') or '').strip()})
    return out, len(rows)
def weekdays(start, n):
    d, out = start, []
    while len(out) < n:
        if d.weekday() < 5: out.append(d)
        d += datetime.timedelta(days=1)
    return out
def fetch_tradingview(got, min_cap):
    """Free fallback: TradingView's public US stock scanner, no key required."""
    from zoneinfo import ZoneInfo
    et = ZoneInfo('America/New_York')
    start = datetime.datetime.combine(datetime.date.fromisoformat(got[0]), datetime.time(), et)
    end = datetime.datetime.combine(datetime.date.fromisoformat(got[-1]) + datetime.timedelta(days=1), datetime.time(), et)
    exchanges = {'NASDAQ', 'NYSE', 'AMEX', 'NYSE ARCA', 'CBOE', 'BATS'}
    base_filters = [
        {'left': 'earnings_release_next_date', 'operation': 'in_range', 'right': [int(start.timestamp()), int(end.timestamp()) - 1]},
        {'left': 'type', 'operation': 'in_range', 'right': ['stock', 'dr']},
        {'left': 'exchange', 'operation': 'in_range', 'right': sorted(exchanges)},
    ]
    def scan(filters, offset, limit):
        body = {'filter': filters, 'options': {'lang': 'en'}, 'markets': ['america'],
                'symbols': {'query': {'types': []}, 'tickers': []},
                'columns': ['name', 'description', 'market_cap_basic', 'earnings_release_next_date', 'earnings_per_share_forecast_next_fq'],
                'sort': {'sortBy': 'market_cap_basic', 'sortOrder': 'desc'}, 'range': [offset, offset + limit]}
        req = urllib.request.Request('https://scanner.tradingview.com/america/scan', data=json.dumps(body).encode(),
                                     headers={'User-Agent': UA, 'Content-Type': 'application/json', 'Accept': 'application/json'})
        with urllib.request.urlopen(req, timeout=15) as r:
            d = json.load(r)
        if not isinstance(d, dict) or not isinstance(d.get('data'), list) or not isinstance(d.get('totalCount'), int):
            raise RuntimeError('TradingView returned an unexpected earnings response')
        return d
    filters = base_filters + [{'left': 'market_cap_basic', 'operation': 'egreater', 'right': min_cap}]
    rows, seen, offset = [], set(), 0
    while True:
        d = scan(filters, offset, 500)
        for item in d['data']:
            sym, name, cap, ts, eps = item['d']
            sym = (sym or '').strip().upper()
            if not sym or cap is None or cap < min_cap or ts is None: continue
            dt = datetime.datetime.fromtimestamp(ts, et)
            day = dt.date().isoformat()
            if day not in got or (day, sym) in seen: continue
            seen.add((day, sym))
            minutes = dt.hour * 60 + dt.minute
            t = 'bmo' if 0 < minutes < 570 else 'amc' if minutes >= 960 else 'na'
            rows.append({'d': day, 's': sym, 'n': (name or sym).strip()[:80], 't': t, 'cap': round(cap),
                         'eps': round(float(eps), 2) if isinstance(eps, (int, float)) else None, 'ests': None, 'q': ''})
        offset += len(d['data'])
        if offset >= d['totalCount']: break
        if not d['data']: raise RuntimeError('TradingView earnings response was incomplete')
    if not rows: raise RuntimeError('TradingView returned no earnings rows')
    total = scan(base_filters, 0, 1)['totalCount']
    return rows, total

def main(argv):
    out_path = 'data/earnings-calendar.json'; days = 10; min_cap = 2e9; a = list(argv)
    while a:
        x = a.pop(0)
        if x == '--days': days = int(a.pop(0))
        elif x == '--min-cap': min_cap = float(a.pop(0))
        else: out_path = x
    et = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(hours=5)
    rows, total, got = [], 0, [d.isoformat() for d in weekdays(et.date(), days)]
    source = 'Nasdaq earnings calendar (nasdaq.com/market-activity/earnings)'
    try:
        for i, ds in enumerate(got):
            st, body = get('https://api.nasdaq.com/api/calendar/earnings?date=' + ds, {'Accept': 'application/json', 'Origin': 'https://www.nasdaq.com', 'Referer': 'https://www.nasdaq.com/'}, timeout=8, tries=1)
            if st != 200: raise RuntimeError('nasdaq HTTP %s for %s' % (st, ds))
            r, n = parse_day(ds, json.loads(body or b'null'), min_cap)
            rows += r; total += n
            if i < len(got) - 1: time.sleep(1.5)  # polite: about one request every 1.5 s
    except Exception as e:
        print('earnings-calendar: Nasdaq unavailable (%s); trying TradingView' % e, file=sys.stderr)
        rows, total = fetch_tradingview(got, min_cap)
        source = 'TradingView earnings calendar (tradingview.com)'
    rows.sort(key=lambda r: (r['d'], -r['cap']))
    write_json(out_path, {'v': 1, 'source': source, 'fetchedAt': now_utc(),
                          'days': got, 'minCap': min_cap, 'totalListed': total, 'count': len(rows), 'rows': rows})
    print('earnings-calendar: %d rows (of %d listed) for %s..%s -> %s' % (len(rows), total, got[0], got[-1], out_path))
if __name__ == '__main__':
    try: main(sys.argv[1:])
    except Exception as e: print('earnings-calendar: FAILED, old file kept:', e, file=sys.stderr); sys.exit(1)
