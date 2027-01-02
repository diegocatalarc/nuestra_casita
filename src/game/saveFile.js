// Guardar un archivo en el dispositivo. Dentro de una página de Claude las descargas normales están bloqueadas y hay que pedirlas por su vía.
const claudeDownloads = () => { const c = globalThis.claude; return c?.use ? Promise.race([c.use('downloads').catch(() => null), new Promise((r) => { setTimeout(r, 4000, null); })]) : null; };
let api = null;
/** Se pide al abrir el panel, para tenerla lista cuando se pulse el botón. */
export const prepareSave = () => { api ||= Promise.resolve(claudeDownloads()); return api; };

/** `data`: texto o Blob. Lanza un error si la persona no acepta o el navegador no puede. */
export async function saveFile(filename, data) {
  const d = await prepareSave();
  if (d) { await d.save({ filename, data }); return; }
  if (globalThis.claude?.use) { api = null; throw new Error('no-downloads'); }
  const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type: 'application/json' })), a = document.createElement('a');
  a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
