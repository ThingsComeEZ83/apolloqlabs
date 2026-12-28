#!/usr/bin/env python3
"""Forward-only SHA-256 signal logger for ApolloQLabs public track record.
Appends real-time tool/signal entries to track-record/signals.jsonl going forward.
Never backfills or invents historical outcomes."""
import argparse, datetime as dt, hashlib, json, os

HERE = os.path.dirname(os.path.abspath(__file__))
LEDGER = os.path.join(HERE, 'signals.jsonl')

def last_hash():
    if not os.path.exists(LEDGER):
        return 'GENESIS'
    last = 'GENESIS'
    with open(LEDGER, 'r', encoding='utf-8') as f:
        for line in f:
            line = line.strip()
            if line:
                last = json.loads(line).get('sha256', last)
    return last

def append_signal(tool, ticker, direction, note=''):
    now = dt.datetime.now(dt.timezone.utc).isoformat()
    rec = {
        'logged_at_utc': now,
        'tool': tool,
        'ticker': ticker.upper(),
        'direction': direction,
        'note': note,
        'status': 'open',
        'prev_sha256': last_hash(),
    }
    payload = json.dumps(rec, sort_keys=True, separators=(',', ':')).encode('utf-8')
    rec['sha256'] = hashlib.sha256(payload).hexdigest()
    with open(LEDGER, 'a', encoding='utf-8') as f:
        f.write(json.dumps(rec, sort_keys=True) + '\n')
    print('Logged:', rec['sha256'][:12], tool, ticker.upper(), direction)

if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--tool', required=True)
    ap.add_argument('--ticker', required=True)
    ap.add_argument('--direction', required=True)
    ap.add_argument('--note', default='')
    a = ap.parse_args()
    append_signal(a.tool, a.ticker, a.direction, a.note)
