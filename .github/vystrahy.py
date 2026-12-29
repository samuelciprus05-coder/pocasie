"""Copies the official warnings from MeteoAlarm into small files the app can read (browsers may not read the feed itself)."""
import concurrent.futures as cf, datetime as dt, json, os, sys, urllib.request

FEEDS = dict(SK='slovakia', CZ='czechia', AT='austria', PL='poland', HU='hungary', HR='croatia', IT='italy', DE='germany')
HERE, OUT = os.path.dirname(os.path.abspath(__file__)), sys.argv[1]
OLD = f"https://raw.githubusercontent.com/{os.environ.get('GITHUB_REPOSITORY', '-')}/data/"
alias, now = json.load(open(HERE + '/aliasy.json')), dt.datetime.now(dt.timezone.utc)

def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'pocasie-app'}), timeout=60) as r:
        return json.load(r)

def time(s):
    return dt.datetime.fromisoformat(s.replace('Z', '+00:00').replace('-00:00', '+00:00'))

def country(cc, feed):
    warnings = feed['warnings']
    replaced = {r.split(',')[1] for w in warnings if w['alert'].get('msgType') in ('Update', 'Cancel')
                for r in (w['alert'].get('references') or '').split() if r.count(',') >= 2}
    out = {}
    for w in warnings:
        a = w['alert']
        if a.get('status') != 'Actual' or a.get('msgType') not in ('Alert', 'Update') or a['identifier'] in replaced: continue
        # One warning comes in several languages: Slovak or Czech if there is one, else English
        langs = {(i.get('language') or '')[:2] for i in a.get('info', [])}
        lang = next((l for l in ('sk', 'cs', 'en') if l in langs), None)
        for i in a.get('info', []):
            if lang and (i.get('language') or '')[:2] != lang: continue
            par = {p['valueName']: p['value'] for p in i.get('parameter') or []}
            level = int(par.get('awareness_level', '0').split(';')[0] or 0)
            if level < 2 or not i.get('expires') or time(i['expires']) <= now: continue
            codes = {c for r in i.get('area') or [] for g in r.get('geocode') or [] for c in alias.get(g['value'], [g['value']])}
            x = dict(l=level, t=int(par.get('awareness_type', '0').split(';')[0] or 0), od=i.get('onset') or i.get('effective') or a['sent'], do=i['expires'],
                     h=i.get('headline') or i.get('event') or '', x=i.get('description') or '', r=i.get('instruction') or '', kto=i.get('senderName') or '')
            for k in ('od', 'do'): x[k] = int(time(x[k]).timestamp())
            out.setdefault(json.dumps(x, sort_keys=True), (x, set()))[1].update(c for c in codes if c.startswith(cc))
    return [dict(x, kde=sorted(c)) for x, c in out.values() if c]

def run(cc):
    try:
        data = dict(at=int(now.timestamp()), w=country(cc, get('https://feeds.meteoalarm.org/api/v1/warnings/feeds-' + FEEDS[cc])))
    except Exception as e:
        # Keep the last good copy with its old time, so the app can tell that it is old
        print(cc, 'failed:', repr(e))
        try: data = get(OLD + cc + '.json')
        except Exception: return False
        ok = False
    else: ok = True
    json.dump(data, open(f'{OUT}/{cc}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print(cc, len(data['w'])); return ok

if __name__ == '__main__':
    with cf.ThreadPoolExecutor(4) as pool: ok = list(pool.map(run, FEEDS))
    sys.exit(0 if any(ok) else 1)
