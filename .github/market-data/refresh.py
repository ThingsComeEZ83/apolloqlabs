#!/usr/bin/env python3
"""Refresh three free public market datasets independently, preserving each previous file on failure."""
import datetime, json, math, pathlib, subprocess, sys, tempfile

ROOT = pathlib.Path(__file__).resolve().parents[2]
FILES = [
    ('fetch-earnings-calendar.py', 'earnings-calendar.json'),
    ('fetch-short-volume.py', 'short-volume.json'),
    ('fetch-cot.py', 'cot.json'),
]

def require(ok, message):
    if not ok:
        raise ValueError(message)

def day(v):
    require(isinstance(v, str) and datetime.date.fromisoformat(v).isoformat() == v, 'invalid date')
    return v

def num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)

def stamp(v):
    t = datetime.datetime.fromisoformat(v.replace('Z', '+00:00'))
    require(t.tzinfo is not None, 'missing timezone')
    return t

def validate(name, d, old=None):
    old = old or {}
    require(isinstance(d, dict) and d.get('v') == 1, 'invalid version')
    require(isinstance(d.get('source'), str) and d['source'].strip(), 'missing source')
    fetched = stamp(d['fetchedAt'])
    if old.get('fetchedAt'):
        require(fetched >= stamp(old['fetchedAt']), 'older than existing data')
    if name == 'earnings-calendar.json':
        days, rows = d['days'], d['rows']
        require(isinstance(days, list) and days, 'missing earnings days')
        for x in days: day(x)
        require(isinstance(rows, list) and rows and d['count'] == len(rows), 'missing earnings rows')
        for r in rows:
            require(day(r['d']) in days and isinstance(r['s'], str) and r['s'], 'invalid earnings row')
            require(r['t'] in ('bmo', 'amc', 'na') and num(r['cap']) and r['cap'] >= d['minCap'], 'invalid earnings values')
    elif name == 'short-volume.json':
        dates, tickers = d['dates'], d['tickers']
        require(isinstance(dates, list) and dates, 'missing short-volume dates')
        for x in dates: day(x)
        require(isinstance(tickers, dict) and len(tickers) >= 20, 'too few short-volume tickers')
        if old.get('dates'):
            require(max(dates) >= max(old['dates']) and len(dates) >= len(old['dates']), 'incomplete or older short-volume data')
        for rows in tickers.values():
            require(isinstance(rows, list) and rows, 'empty short-volume ticker')
            for r in rows:
                require(day(r['d']) in dates and all(num(r[k]) for k in ('sv', 'tv', 'pct')), 'invalid short-volume row')
                require(0 <= r['sv'] <= r['tv'] + 1 and r['tv'] > 0 and 0 <= r['pct'] <= 100, 'invalid short volume')
    elif name == 'cot.json':
        markets = d['markets']
        require(isinstance(markets, dict) and set(markets) == {'es', 'vix'}, 'missing COT markets')
        for key, m in markets.items():
            weeks = m['weeks']
            previous = old.get('markets', {}).get(key, {}).get('weeks', [])
            require(isinstance(weeks, list) and len(weeks) >= max(4, len(previous)), 'incomplete COT history')
            for r in weeks:
                day(r['d'])
                require(all(num(r[k]) for k in ('oi', 'ncL', 'ncS', 'ncNet', 'cL', 'cS', 'cNet')) and r['oi'] > 0, 'invalid COT row')
                require(r['ncNet'] == r['ncL'] - r['ncS'] and r['cNet'] == r['cL'] - r['cS'], 'inconsistent COT row')
            if previous:
                require(weeks[0]['d'] >= previous[0]['d'], 'older COT data')

def main():
    failed = []
    with tempfile.TemporaryDirectory(prefix='aq-market-data-') as tmp:
        for script, name in FILES:
            dest = ROOT / name
            candidate = pathlib.Path(tmp) / name
            try:
                old = None
                if dest.exists():
                    try:
                        old = json.loads(dest.read_text())
                    except ValueError:
                        pass
                subprocess.run([sys.executable, str(ROOT / '.github/market-data' / script), str(candidate)],
                               cwd=ROOT, check=True, timeout=300)
                raw = candidate.read_bytes()
                validate(name, json.loads(raw), old)
                dest.write_bytes(raw)
                print(name + ': updated')
            except Exception as e:
                failed.append(name)
                print('::warning::' + name + ': kept previous data (' + str(e) + ')')
    return 0

if __name__ == '__main__':
    sys.exit(main())
