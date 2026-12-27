#!/usr/bin/env python3
"""FINRA daily short-sale volume (PREVIEW dataset) -> data/short-volume.json.
Source: FINRA's free Reg SHO "Consolidated NMS" daily short sale volume file, cdn.finra.org/equity/regsho/daily/CNMSshvolYYYYMMDD.txt
(pipe-delimited: Date|Symbol|ShortVolume|ShortExemptVolume|TotalVolume|Market; posted by 6 PM ET each trading day; ~540 KB).
Covers off-exchange (FINRA trade reporting facility) trades only, not all trading. Run box-side; one file per trading day.
Keeps the last DAYS trading days (default 5) for a fixed list of popular stocks and ETFs.
Usage: python3 scripts/fetch-short-volume.py [out.json] [--days N]. Old file kept on failure (exit 1). No key, no sign-up."""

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

TICKERS = ['SPY', 'QQQ', 'IWM', 'DIA', 'TLT', 'GLD', 'XLF', 'XLE', 'SMH', 'ARKK',
           'AAPL', 'MSFT', 'NVDA', 'AMZN', 'GOOGL', 'META', 'TSLA', 'AMD', 'NFLX', 'AVGO',
           'INTC', 'PLTR', 'UBER', 'COIN', 'BAC', 'JPM', 'DIS', 'BA', 'KO', 'WMT',
           'COST', 'ORCL', 'CRM', 'MU', 'SOFI', 'F', 'T', 'PFE', 'NKE', 'MSTR']
def parse(text, want):
    out = {}
    for line in text.splitlines()[1:]:
        p = line.split('|')
        if len(p) < 5 or p[1] not in want: continue
        try: sv, se, tv = float(p[2]), float(p[3]), float(p[4])
        except ValueError: continue
        if tv <= 0: continue
        out[p[1]] = {'sv': round(sv), 'tv': round(tv), 'pct': round(100.0 * sv / tv, 1)}
    return out
def main(argv):
    out_path = 'data/short-volume.json'; days = 5; a = list(argv)
    while a:
        x = a.pop(0)
        if x == '--days': days = int(a.pop(0))
        else: out_path = x
    want = set(TICKERS); d = datetime.date.today(); got = []; tries = 0
    while len(got) < days and tries < 15:
        tries += 1
        if d.weekday() < 5:
            st, body = get('https://cdn.finra.org/equity/regsho/daily/CNMSshvol%s.txt' % d.strftime('%Y%m%d'))
            if st == 200 and body.count(b'|') > 100:
                got.append({'date': d.isoformat(), 'rows': parse(body.decode('utf-8', 'replace'), want)})
            time.sleep(1)
        d -= datetime.timedelta(days=1)
    if not got: raise RuntimeError('no FINRA files found')
    tick = {}
    for t in TICKERS:
        hist = [{'d': g['date'], **g['rows'][t]} for g in got if t in g['rows']]
        if hist: tick[t] = hist
    write_json(out_path, {'v': 1, 'source': 'FINRA Reg SHO daily short sale volume (Consolidated NMS), finra.org', 'fetchedAt': now_utc(),
                          'dates': [g['date'] for g in got], 'tickers': tick})
    print('short-volume: %d tickers x %d days (latest %s) -> %s' % (len(tick), len(got), got[0]['date'], out_path))
if __name__ == '__main__':
    try: main(sys.argv[1:])
    except Exception as e: print('short-volume: FAILED, old file kept:', e, file=sys.stderr); sys.exit(1)
