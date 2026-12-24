"""Asks OpenRouter, above all for spoken lines. The key is read when needed and goes nowhere but into the request header.

Every answer is kept in cache/audio/codriver, so nothing is paid for twice.
"""
import hashlib, json, os, subprocess, time, urllib.error, urllib.request
from pathlib import Path

CACHE = Path(__file__).resolve().parents[3] / 'cache/audio/codriver'
URL = 'https://openrouter.ai/api/v1'


def _headers():
    key = Path('~/.config/openrouter/api-key').expanduser().read_text().strip()
    return {'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json', 'User-Agent': 'asset-fetch/1.0'}


def post(path, ask, raw=False):
    """asks, and asks again when the service is busy -> the answer, or (bytes, content type) if raw"""
    for again in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(URL + path, data=json.dumps(ask).encode(), headers=_headers(), method='POST'), timeout=180) as r: return (r.read(), r.headers.get('Content-Type', '')) if raw else json.load(r)
        except urllib.error.HTTPError as e:
            said = e.read()[:400].decode(errors='replace')
            if (e.code in (429, 500, 502, 503, 504, 529) or 'in_flight' in said) and again < 4: time.sleep(2 + 4 * again); continue
            raise RuntimeError(f"{ask.get('model')} {ask.get('voice', '')}: {e.code} {said}") from None


def left():
    """dollars left on the account"""
    with urllib.request.urlopen(urllib.request.Request(URL + '/credits', headers=_headers()), timeout=30) as r: d = json.load(r)['data']
    return d['total_credits'] - d['total_usage']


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
