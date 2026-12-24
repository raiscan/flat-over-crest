/** Gives a photograph to the player: as a download, through Claude's own save window on a hosted page, or to look at and save by hand. */
interface Saver { save(file: { filename: string; data: Blob }): Promise<unknown> }
interface Host { use(name: string): Promise<unknown> }
let sheet: HTMLElement | null = null;

export function putAway(): void { sheet?.remove(); sheet = null; }
function show(blob: Blob): void {
  putAway(); const url = URL.createObjectURL(blob), img = document.createElement('img'), line = document.createElement('p'); sheet = document.createElement('div');
  img.src = url; img.alt = 'Your photograph'; img.style.cssText = 'max-width:92vw;max-height:82vh;box-shadow:0 1vh 6vh #000c'; img.onload = () => URL.revokeObjectURL(url);
  line.textContent = 'Right-click the picture and choose \u201cSave image\u201d. Click beside it to go back.'; line.style.cssText = 'margin:0;color:#f3f0e8;font:500 max(15px,1.9vh) system-ui,sans-serif';
  sheet.style.cssText = 'position:fixed;inset:0;z-index:50;background:#0b0d0fe6;display:grid;place-content:center;justify-items:center;gap:2.4vh'; sheet.append(img, line); sheet.addEventListener('click', e => { if (e.target !== img) putAway(); }); document.body.append(sheet);
}
export async function keep(blob: Blob, filename: string): Promise<string> {
  const host = (window as unknown as { claude?: Host }).claude;
  if (host?.use) {
    const saver = await Promise.race([host.use('downloads').catch(() => null), new Promise<null>(done => setTimeout(() => done(null), 2500))]) as Saver | null;
    if (!saver) { show(blob); return 'Here is your picture'; }
    try { await saver.save({ filename, data: blob }); return 'Picture saved'; }
    catch (problem) { const code = (problem as { code?: string })?.code; if (code === 'declined') return 'Picture not saved'; if (code === 'rate_limited') return 'One moment, then try again'; show(blob); return 'Here is your picture'; }
  }
  const url = URL.createObjectURL(blob), link = document.createElement('a'); link.href = url; link.download = filename; link.click(); setTimeout(() => URL.revokeObjectURL(url), 2000); return 'Picture saved';
}
