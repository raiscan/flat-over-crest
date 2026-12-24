"""Asks OpenRouter, above all for spoken lines. The key is read when needed and goes nowhere but into the request header.

Every answer is kept in cache/audio/codriver, so nothing is paid for twice.
"""
import fcntl, hashlib, json, os, random, subprocess, time, urllib.error, urllib.request
from pathlib import Path

CACHE = Path(__file__).resolve().parents[3] / 'cache/audio/codriver'
URL = 'https://openrouter.ai/api/v1'
PER_MINUTE = 50          # the service allows an account 60 requests a minute (since 24 December 2026, 18:02 UTC); others may want some, too


def _headers():
    key = Path('~/.config/openrouter/api-key').expanduser().read_text().strip()
    return {'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json', 'User-Agent': 'asset-fetch/1.0'}


def _turn():
    """waits until everything that runs here together has asked fewer than PER_MINUTE times in the last minute"""
    CACHE.mkdir(parents=True, exist_ok=True)
    while True:
        with open(CACHE / 'pace.json', 'a+') as f:
            fcntl.flock(f, fcntl.LOCK_EX); f.seek(0); now = time.time(); last = [t for t in json.loads(f.read() or '[]') if now - 60 < t <= now]
            if len(last) < PER_MINUTE: f.seek(0); f.truncate(); f.write(json.dumps([*last, now])); return
        time.sleep(max(0.2, last[0] + 60 - now) + random.random())


def post(path, ask, raw=False):
    """asks, and asks again when the service is busy -> the answer, or (bytes, content type) if raw"""
    for again in range(40):
        _turn()
        try:
            with urllib.request.urlopen(urllib.request.Request(URL + path, data=json.dumps(ask).encode(), headers=_headers(), method='POST'), timeout=180) as r: return (r.read(), r.headers.get('Content-Type', '')) if raw else json.load(r)
        except urllib.error.HTTPError as e:
            said = e.read()[:400].decode(errors='replace')
            if 'in_flight' in said and again < 39: time.sleep(random.uniform(3, 12)); continue       # too many questions at once: that passes
            if e.code == 429 and 'per minute' in said and again < 39: time.sleep(random.uniform(15, 40)); continue
            if e.code in (429, 500, 502, 503, 504, 529) and again < 4: time.sleep(2 + 4 * again); continue
            raise RuntimeError(f"{ask.get('model')} {ask.get('voice', '')}: {e.code} {said}") from None


def _account():
    with urllib.request.urlopen(urllib.request.Request(URL + '/credits', headers=_headers()), timeout=30) as r: return json.load(r)['data']


def left():
    """dollars left on the account"""
    d = _account(); return d['total_credits'] - d['total_usage']


def used():
    """dollars ever used: what a run costs is the difference of two of these. (Not of two left(): somebody may pay in meanwhile)"""
    return _account()['total_usage']


def _key():
    """dollars the key itself may still use: it has a limit of its own, whatever lies on the account"""
    with urllib.request.urlopen(urllib.request.Request(URL + '/key', headers=_headers()), timeout=30) as r: q = json.load(r)['data'].get('limit_remaining')
    return float('inf') if q is None else q


def allowed():
    """dollars that may still be used, by cache/audio/codriver/budget.json {"start": used() at the beginning, "most": dollars, "keep": what must stay on the account, "key": what must stay on the key}"""
    file = CACHE / 'budget.json'
    if not file.exists(): return min(left(), _key())
    b, d = json.loads(file.read_text()), _account(); return min(b['start'] + b['most'] - d['total_usage'], d['total_credits'] - d['total_usage'] - b['keep'], _key() - b.get('key', 0.0))


def speak(model, text, voice=None, instructions=None, take=0, **more):
    """-> path of a 24 kHz mono wav; the same request with the same take comes from the cache"""
    ask = {'model': model, 'input': text, 'response_format': 'pcm', **({'voice': voice} if voice else {}), **({'instructions': instructions} if instructions else {}), **more}
    name = hashlib.sha256(json.dumps([ask, take], sort_keys=True).encode()).hexdigest()[:20]; out = CACHE / f'{name}.wav'
    if out.exists(): return out
    CACHE.mkdir(parents=True, exist_ok=True); raw, kind = post('/audio/speech', ask, raw=True)
    rate = 24000
    for part in kind.split(';'):
        if part.strip().startswith('rate='): rate = int(part.split('=')[1])
    form = ['-f', 's16le', '-ar', str(rate), '-ac', '1'] if 'pcm' in kind or 'L16' in kind or 'octet' in kind else []
    part = out.with_suffix('.part.wav'); subprocess.run(['ffmpeg', '-v', 'error', '-y', *form, '-i', '-', '-ac', '1', '-ar', '24000', str(part)], input=raw, check=True); part.rename(out)
    with open(CACHE / 'log.jsonl', 'a') as f: f.write(json.dumps({'file': out.name, 'type': kind, 'take': take, **ask}) + '\n')
    return out
