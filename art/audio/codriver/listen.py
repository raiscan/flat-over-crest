"""The recogniser on one's own graphics card: whisper-large-v3, the very model that OpenRouter runs, but listening costs nothing and waits for nobody.

    <a python with torch for the card, and numpy> art/audio/codriver/listen.py [--port 5290] [--batch 8] [--model folder]
    EARS=http://127.0.0.1:5290 cache/audio/codriver-venv/bin/python art/audio/codriver/make.py rory

The model is Systran/faster-whisper-large-v3 from Hugging Face (3 GB); without --model it is looked for where Hugging Face keeps its files. Takes 6 GB on the card for eight clips at a time.
"""
import argparse, json, re, struct, sys, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F

HEADS = 20; RATE = 16000; SPAN = 30 * RATE       # it always looks at half a minute
KIND = {0: np.float32, 1: np.int8, 2: np.int16, 3: np.int32, 4: np.float16}


def weights(file):
    """{name: tensor on the card}: names, shapes and numbers one after the other, as CTranslate2 writes them"""
    data = np.memmap(file, np.uint8, 'r'); at = 0; got = {}
    def number(form):
        nonlocal at
        q = struct.unpack_from('<' + form, data, at)[0]; at += struct.calcsize(form); return q
    def word():
        nonlocal at
        n = number('H'); at += n; return bytes(data[at - n:at - 1]).decode()
    if number('I') != 6 or word() != 'WhisperSpec': sys.exit(f'{file} is not the model of faster-whisper')
    number('I')
    for _ in range(number('I')):
        name = word(); shape = [number('I') for _ in range(number('B'))]; kind = KIND[number('B')]; size = number('I'); at += size
        if shape: got[name] = torch.from_numpy(np.array(data[at - size:at]).view(kind).reshape(shape)).to(CARD, NUMBER)
    return got


def filters(bands=128, size=400):
    """Slaney's scale: even steps up to 1 kHz, then even ratios"""
    step = np.log(6.4) / 27; m = np.linspace(0, 15 + np.log(RATE / 2000) / step, bands + 2); f = np.where(m < 15, m * 200 / 3, 1000 * np.exp((m - 15) * step)); hz = np.fft.rfftfreq(size, 1 / RATE)
    up = (hz - f[:-2, None]) / (f[1:-1] - f[:-2])[:, None]; down = (f[2:, None] - hz) / (f[2:] - f[1:-1])[:, None]
    return np.maximum(0, np.minimum(up, down)) * (2 / (f[2:] - f[:-2]))[:, None]


class Ears:
    def __init__(self, folder):
        self.w = weights(folder / 'model.bin'); c = json.loads((folder / 'config.json').read_text()); t = json.loads((folder / 'tokenizer.json').read_text())
        self.mel = torch.tensor(filters(), dtype=torch.float32, device=CARD); self.window = torch.hann_window(400, device=CARD); self.token = {q['content']: q['id'] for q in t['added_tokens']}
        # every byte has a letter of its own: the printable ones themselves, the others from 256 on
        plain = [*range(33, 127), *range(161, 173), *range(174, 256)]; letter = {chr(b): b for b in plain} | {chr(256 + i): b for i, b in enumerate(b for b in range(256) if b not in plain)}
        self.piece = {i: bytes(letter[q] for q in p) for p, i in t['model']['vocab'].items() if all(q in letter for q in p)}; self.end = self.token['<|endoftext|>']
        never = torch.zeros(self.w['decoder/embeddings/weight'].shape[0], dtype=torch.bool, device=CARD); never[c['suppress_ids']] = True; never[self.token['<|notimestamps|>']:] = True; first = never.clone(); first[c['suppress_ids_begin']] = True; self.never = (first, never)

    def linear(self, name, x): return F.linear(x, self.w[name + '/weight'], self.w[name + '/bias'])
    def norm(self, name, x): return F.layer_norm(x, x.shape[-1:], self.w[name + '/layer_norm/gamma'], self.w[name + '/layer_norm/beta'], 1e-5)
    def feed(self, name, x): return x + self.linear(name + '/ffn/linear_1', F.gelu(self.linear(name + '/ffn/linear_0', self.norm(name + '/ffn', x))))
    def look(self, q, k, v, causal=False):
        q, k, v = (t.view(len(t), -1, HEADS, t.shape[-1] // HEADS).transpose(1, 2) for t in (q, k, v)); return F.scaled_dot_product_attention(q, k, v, is_causal=causal).transpose(1, 2).flatten(2)

    def encode(self, sound):
        s = torch.stft(sound, 400, 160, window=self.window, center=True, pad_mode='reflect', return_complex=True)[..., :-1].abs() ** 2; s = (self.mel @ s).clamp(min=1e-10).log10(); s = (torch.maximum(s, s.amax((1, 2), keepdim=True) - 8) + 4) / 4
        w = self.w; x = F.gelu(F.conv1d(s.to(NUMBER), w['encoder/conv1/weight'], w['encoder/conv1/bias'], padding=1)); x = F.gelu(F.conv1d(x, w['encoder/conv2/weight'], w['encoder/conv2/bias'], stride=2, padding=1)).transpose(1, 2) + w['encoder/position_encodings/encodings']
        for i in range(32):
            n = f'encoder/layer_{i}'; x = x + self.linear(n + '/self_attention/linear_1', self.look(*self.linear(n + '/self_attention/linear_0', self.norm(n + '/self_attention', x)).chunk(3, -1))); x = self.feed(n, x)
        return self.norm('encoder', x)

    @torch.inference_mode()
    def hear(self, clips, language, most=120):
        """clips: whole numbers at 16 kHz -> what is said in each. The likeliest word every time, no times, no hint"""
        x = torch.zeros(len(clips), SPAN, device=CARD)
        for i, q in enumerate(clips): q = q[:SPAN]; x[i, :len(q)] = torch.from_numpy(q.astype(np.float32) / 32768).to(CARD)
        x = self.encode(x); w = self.w; seen = [self.linear(f'decoder/layer_{i}/attention/linear_1', x).chunk(2, -1) for i in range(32)]; past = [None] * 32
        now = torch.tensor([[self.token[q] for q in ('<|startoftranscript|>', f'<|{language}|>', '<|transcribe|>', '<|notimestamps|>')]] * len(clips), device=CARD); at = 0; said = []; done = torch.zeros(len(clips), dtype=torch.bool, device=CARD)
        for turn in range(most):
            y = F.embedding(now, w['decoder/embeddings/weight']) + w['decoder/position_encodings/encodings'][at:at + now.shape[1]]; at += now.shape[1]
            for i in range(32):
                n = f'decoder/layer_{i}'; q, k, v = self.linear(n + '/self_attention/linear_0', self.norm(n + '/self_attention', y)).chunk(3, -1)
                if past[i]: k, v = torch.cat([past[i][0], k], 1), torch.cat([past[i][1], v], 1)
                past[i] = (k, v); y = y + self.linear(n + '/self_attention/linear_1', self.look(q, k, v, causal=turn == 0)); y = y + self.linear(n + '/attention/linear_2', self.look(self.linear(n + '/attention/linear_0', self.norm(n + '/attention', y)), *seen[i])); y = self.feed(n, y)
            likely = (self.norm('decoder', y[:, -1:]) @ w['decoder/embeddings/weight'].T)[:, 0].float().masked_fill(self.never[turn > 0], -torch.inf); now = torch.where(done, self.end, likely.argmax(-1))[:, None]; said.append(now); done |= now[:, 0] == self.end
            if turn % 4 == 3 and done.all(): break
        return [b''.join(self.piece.get(t, b'') for t in row if t < self.end).decode(errors='replace').strip() for row in torch.cat(said, 1).tolist()]


def serve(ears, port, batch):
    one = threading.Lock(); count = [0, 0.0]
    class Desk(BaseHTTPRequestHandler):
        """a line of JSON {"language": "en", "lengths": [...]}, then the clips one after the other as 16-bit numbers -> a list of texts"""
        def do_POST(self):
            head, sound = self.rfile.read(int(self.headers['Content-Length'])).split(b'\n', 1); head = json.loads(head); clips = np.split(np.frombuffer(sound, '<i2'), np.cumsum(head['lengths'])[:-1]); out = []
            for i in range(0, len(clips), batch):
                with one: t = time.time(); out += ears.hear(clips[i:i + batch], head['language']); count[0] += len(clips[i:i + batch]); count[1] += time.time() - t
            answer = json.dumps(out).encode(); self.send_response(200); self.send_header('Content-Length', str(len(answer))); self.end_headers(); self.wfile.write(answer)
        def do_GET(self): self.send_response(200); self.end_headers(); self.wfile.write(f'{count[0]} clips, {count[1]:.0f} s\n'.encode())
        def log_message(self, *_): pass
    print(f'listening on http://127.0.0.1:{port}', flush=True); ThreadingHTTPServer(('127.0.0.1', port), Desk).serve_forever()


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__.split('\n')[0]); p.add_argument('--port', type=int, default=5290); p.add_argument('--batch', type=int, default=8); p.add_argument('--model', type=Path); a = p.parse_args()
    CARD = 'cuda' if torch.cuda.is_available() else 'cpu'; NUMBER = torch.float16 if CARD == 'cuda' else torch.float32
    folder = a.model or next(Path('~/.cache/huggingface/hub/models--Systran--faster-whisper-large-v3/snapshots').expanduser().glob('*'), None)
    if not folder: sys.exit('the model is not here: Systran/faster-whisper-large-v3 from Hugging Face')
    serve(Ears(folder), a.port, a.batch)
