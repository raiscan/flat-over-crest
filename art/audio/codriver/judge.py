# a second pair of ears: a model that hears audio ranks the auditions (key read here only)
import base64, json, os, sys, urllib.request, glob, subprocess
key = open(os.path.expanduser('~/.config/openrouter/api-key')).read().strip()
H = {'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json', 'User-Agent': 'asset-fetch/1.0'}
def models():
    d = json.load(urllib.request.urlopen(urllib.request.Request('https://openrouter.ai/api/v1/models', headers=H), timeout=30))['data']
    return [(x['id'], x['pricing'].get('prompt'), x['pricing'].get('audio')) for x in d if 'audio' in x['architecture'].get('input_modalities', [])]
if sys.argv[1] == 'models':
    for m in models(): print(*m)
    sys.exit()
model, files = sys.argv[1], sys.argv[2:]; own = None
if '--ask' in files: i = files.index('--ask'); own = files[i + 1]; del files[i:i + 2]   # another question than the one about auditions
parts = [{'type': 'text', 'text': own or "These are auditions for the co-driver's voice in a realistic rally game (British setting, 1990s feel). The co-driver reads pace notes at speed: clipped, rhythmic, precise, urgent yet calm, raised over engine noise. Listen to every clip. For each give: the exact words you hear if they differ from the script, accent (and whether it is convincing), marks out of 10 for clarity, for urgency/rhythm, for sounding like a real human co-driver in a car (not a narrator), and one short remark. Then rank them best first. Be critical and concise."}]
for f in files:
    mp3 = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-b:a', '96k', '-f', 'mp3', '-'], capture_output=True, check=True).stdout
    parts += [{'type': 'text', 'text': 'Clip ' + os.path.basename(f).rsplit('.', 1)[0] + ':'}, {'type': 'input_audio', 'input_audio': {'data': base64.b64encode(mp3).decode(), 'format': 'mp3'}}]
q = urllib.request.Request('https://openrouter.ai/api/v1/chat/completions', data=json.dumps({'model': model, 'messages': [{'role': 'user', 'content': parts}], 'max_tokens': 6000}).encode(), headers=H)
d = json.load(urllib.request.urlopen(q, timeout=240)); print(d['choices'][0]['message']['content']); print(d.get('usage', {}).get('cost'))
