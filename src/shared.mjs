export const groups = { V:'가치관', T:'소속 적합성', M:'음악 취향' };
export const score = value => value == null ? '—' : value.toFixed(1);
export const pad = value => String(value).padStart(2,'0');
export async function loadData() {
  const names = ['model','questions','bands'];
  const values = await Promise.all(names.map(async name => {
    const response = await fetch(new URL('../data/'+name+'.json',import.meta.url));
    if (!response.ok) throw Error('데이터를 불러올 수 없어요.');
    return response.json();
  }));
  return Object.fromEntries(names.map((name,i)=>[name,values[i]]));
}
export function storageKey(model) {
  return 'find-your-band:' + new URL('../',import.meta.url).pathname;
}
export function revision(model) {
  return [1, model.version, model.questionVersion, model.bandProfileVersion].join('/');
}
export function loadSession(model,questions,bands) {
  const key = storageKey(model);
  try {
    const stored = localStorage.getItem(key);
    if (!stored) return null;
    const s = JSON.parse(stored);
    if (s.version !== revision(model) || !['quiz','result','home'].includes(s.page)
        || !Number.isInteger(s.index) || s.index < 0 || s.index >= questions.length
        || !s.answers || typeof s.answers !== 'object' || Array.isArray(s.answers)
        || !(s.favorite === '' || bands.some(b=>b.id===s.favorite))) throw Error();
    const keys = Object.keys(s.answers);
    const valid = questions.every((q,i) => {
      if (i >= keys.length) return !Object.hasOwn(s.answers,q.id);
      const x = s.answers[q.id];
      return Number.isInteger(x) && x >= 1 && x <= 5 || x === null && q.allowUnknown;
    });
    if (!valid || keys.length > questions.length || s.index > keys.length
        || s.page === 'result' && keys.length !== questions.length) throw Error();
    return s;
  } catch {
    try { localStorage.removeItem(key); } catch {}
    return null;
  }
}
export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const field = document.createElement('textarea');
    field.value = text; field.style.cssText='position:fixed;top:0;left:0;opacity:0';
    document.body.append(field); field.select();
    let success=false;
    try { success=document.execCommand('copy'); } catch {}
    field.remove(); return success;
  }
}
