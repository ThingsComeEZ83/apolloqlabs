#!/usr/bin/env python3
"""Refresh data/daily-report.json (Cboe put/call ratios) from Cboe's free daily market statistics JSON.

Source (public, no API key): https://cdn.cboe.com/data/us/options/market_statistics/daily/YYYY-MM-DD_daily_options
This is the same data Cboe shows at https://www.cboe.com/us/options/market_statistics/daily/?dt=YYYY-MM-DD.
Keeps each row's existing normal range, watch levels and note (ApolloQLabs rules of thumb are never recalculated here);
only the session values, prior values, change, volume and the status against those existing levels are updated.
If Cboe has nothing newer than the file already holds, the file is left alone.

  python3 scripts/fetch-putcall.py
"""
import datetime as dt, json, pathlib, sys, urllib.request
from zoneinfo import ZoneInfo

HERE = pathlib.Path(__file__).resolve().parent
# Source tree: scripts/ next to data/. Pages repo: this file sits at the repo root and daily-report.json is beside it.
if (HERE.parent / 'data').is_dir():
    ROOT = HERE.parent; PATH = ROOT / 'data' / 'daily-report.json'; SITE_PATH = ROOT / 'site' / 'daily-report.json' if (ROOT / 'site').is_dir() else None
else:
    ROOT = HERE; PATH = HERE / 'daily-report.json'; SITE_PATH = None
URL = 'https://cdn.cboe.com/data/us/options/market_statistics/daily/{}_daily_options'
UA = {'User-Agent': 'ApolloQLabs data refresh', 'Accept': 'application/json'}
VOL_KEY = {'TOTAL PUT/CALL RATIO': 'SUM OF ALL PRODUCTS', 'INDEX PUT/CALL RATIO': 'INDEX OPTIONS',
           'EQUITY PUT/CALL RATIO': 'EQUITY OPTIONS', 'EXCHANGE TRADED PRODUCTS PUT/CALL RATIO': 'EXCHANGE TRADED PRODUCTS'}
SHORT = {'TOTAL PUT/CALL RATIO': 'Total', 'EQUITY PUT/CALL RATIO': 'Equity', 'INDEX PUT/CALL RATIO': 'Index',
         'SPX + SPXW + SPXO PUT/CALL RATIO': 'SPX', 'EXCHANGE TRADED PRODUCTS PUT/CALL RATIO': 'ETP',
         'CBOE VOLATILITY INDEX (VIX) PUT/CALL RATIO': 'VIX', 'KPI BINARY OPTIONS PUT/CALL RATIO': 'KPI Binary'}
MAIN = ('Total', 'Equity', 'Index', 'SPX')


def fetch(day):
    try:
        with urllib.request.urlopen(urllib.request.Request(URL.format(day.isoformat()), headers=UA), timeout=30) as r:
            j = json.loads(r.read().decode())
        return j if isinstance(j, dict) and j.get('ratios') else None
    except Exception:
        return None


def latest(before, limit=12):
    d = before
    for _ in range(limit):
        if d.weekday() < 5:
            j = fetch(d)
            if j:
                return d, j
        d -= dt.timedelta(days=1)
    return None, None


def num(v):
    try:
        return round(float(v), 2)
    except Exception:
        return None


def vol(j, official):
    key = VOL_KEY.get(official) or official.replace(' PUT/CALL RATIO', '')
    for row in j.get(key) or []:
        if isinstance(row, dict) and row.get('name') == 'VOLUME':
            try:
                return {'call': int(row['call']), 'put': int(row['put']), 'total': int(row['total'])}
            except Exception:
                return None
    return None


def status(r):
    v, n = r.get('value'), r.get('normal')
    if v is None or not n:
        return 'none', 'No range yet'
    if n[0] <= v <= n[1]:
        return 'green', 'Normal'
    if r.get('watch_high') is not None and v >= r['watch_high']:
        return 'red', r.get('watch_high_label') or 'Watch'
    if r.get('watch_low') is not None and v <= r['watch_low']:
        return 'red', r.get('watch_low_label') or 'Watch'
    return 'yellow', 'Near edge'


def long_date(d):
    return d.strftime('%A, %B ') + str(d.day) + d.strftime(', %Y')


def main():
    old = json.loads(PATH.read_text()) if PATH.exists() else {}
    now = dt.datetime.now(ZoneInfo('America/Chicago'))
    sess, cur = latest(now.date())
    if not cur:
        print('putcall: Cboe has no session in the last 12 days; left unchanged'); return 1
    if old.get('session') and old['session'] >= sess.isoformat():
        print('putcall: already up to date', old['session']); return 0
    prior_day, prv = latest(sess - dt.timedelta(days=1))
    prior_vals = {x.get('name'): num(x.get('value')) for x in (prv or {}).get('ratios', [])}
    keep = {r.get('official_name'): r for r in old.get('rows', []) if isinstance(r, dict)}
    rows = []
    for x in cur['ratios']:
        off = str(x.get('name') or '').strip()
        if not off.endswith('PUT/CALL RATIO'):
            continue
        base = keep.get(off) or {}
        name = base.get('name') or SHORT.get(off) or off.replace(' PUT/CALL RATIO', '')
        r = {'name': name, 'official_name': off, 'value': num(x.get('value')), 'prior': prior_vals.get(off)}
        r['change'] = round(r['value'] - r['prior'], 2) if r['value'] is not None and r['prior'] is not None else None
        for k in ('normal', 'watch_high', 'watch_high_label', 'watch_low', 'watch_low_label'):
            r[k] = base.get(k, None if k in ('normal', 'watch_high', 'watch_low') else '')
        r['status'], r['status_label'] = status(r)
        r['group'] = 'main' if name in MAIN else 'indexes'
        if base.get('note'):
            r['note'] = base['note']
        v = vol(cur, off)
        if v:
            r['volume'] = v
        rows.append(r)
    main_rows = {r['name']: r for r in rows if r['group'] == 'main'}
    bits = [f"{n.lower() if n != 'SPX' else n} was {main_rows[n]['value']:.2f} ({main_rows[n]['status_label'].lower()})" for n in MAIN if n in main_rows]
    read = (f"For {long_date(sess)}, the " + ', '.join(bits[:-1]) + ', and ' + bits[-1]
            + (f", versus {long_date(prior_day)}." if prior_day else '.')
            + ' This is context for how options were used that session, not a forecast or a recommendation to buy or sell anything.')
    read = read.replace('the total was', 'the total put/call ratio was', 1)
    out = {'session': sess.isoformat(), 'prior_session': prior_day.isoformat() if prior_day else None,
           'generated_at': now.isoformat(timespec='seconds'), 'schema_notes': old.get('schema_notes', []),
           'rows': rows, 'read': read, 'explanations': old.get('explanations', []),
           'sources': [{'label': f"Cboe Daily Market Statistics ({sess.strftime('%B')} {sess.day}, {sess.year})",
                        'url': f'https://www.cboe.com/us/options/market_statistics/daily/?dt={sess.isoformat()}'}]
                      + ([{'label': f"Cboe Daily Market Statistics ({prior_day.strftime('%B')} {prior_day.day}, {prior_day.year})",
                           'url': f'https://www.cboe.com/us/options/market_statistics/daily/?dt={prior_day.isoformat()}'}] if prior_day else [])
                      + [{'label': 'Cboe Volume & Put/Call Ratios (historical)', 'url': 'https://www.cboe.com/us/options/market_statistics/historical_data/'}]}
    PATH.write_text(json.dumps(out, indent=1) + '\n')
    if SITE_PATH: SITE_PATH.write_text(json.dumps(out, indent=1) + '\n')
    print('putcall: wrote', out['session'], 'prior', out['prior_session'], '|', read[:160])
    return 0


if __name__ == '__main__':
    sys.exit(main())
