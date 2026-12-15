export const STORAGE_KEY = 'geneblue-engineering-v1';
export const defaultSettings = {theme:'system',digits:4,grouping:true,rounding:'halfExpand',pinned:true,sidebar:false};
export const emptyState = () => ({version:1,settings:{...defaultSettings},favorites:[],recent:[],records:[],unitPrefs:{}});

function validList(list) {
  return [...new Set(Array.isArray(list) ? list.filter(item=>typeof item === 'string' && item.length <= 60) : [])].slice(0,100);
}
const scalar = value => ['string','boolean','number'].includes(typeof value);
const plain = value => value && typeof value === 'object' && !Array.isArray(value);
function cleanData(input) {
  if (!plain(input)) return {};
  return Object.fromEntries(Object.entries(input).filter(([key,val]) => /^[A-Za-z][\w-]*$/.test(key) && (scalar(val) || (key === 'rows' && Array.isArray(val))))
    .map(([key,val])=>[key,key === 'rows' && Array.isArray(val) ? val.slice(0,250).filter(plain).map(row=>Object.fromEntries(Object.entries(row).filter(([,v])=>scalar(v)))) : val]));
}
export function decodeState(input) {
  const source = typeof input === 'string' ? JSON.parse(input) : input;
  if (!plain(source) || source.version !== 1 || !Array.isArray(source.records) || !Array.isArray(source.favorites)) throw Error('此檔案不是可辨識的 GeneBlue 備份。');
  const defaults = emptyState();
  const raw = plain(source.settings) ? source.settings : {};
  const settings = {...defaults.settings};
  if (['system','light','dark'].includes(raw.theme)) settings.theme = raw.theme;
  if (Number.isInteger(raw.digits) && raw.digits >= 0 && raw.digits <= 8) settings.digits = raw.digits;
  if (['halfExpand','halfEven','ceil','floor','trunc'].includes(raw.rounding)) settings.rounding = raw.rounding;
  for (const key of ['grouping','pinned','sidebar']) if (typeof raw[key] === 'boolean') settings[key] = raw[key];
  const records = source.records.filter(item=>plain(item) && typeof item.tool === 'string' && typeof item.id === 'string' && Number.isFinite(Date.parse(item.date)))
    .slice(0,500).map(item=>({
      id:item.id.slice(0,100),tool:item.tool.slice(0,60),date:item.date,name:String(item.name ?? '').slice(0,160),
      project:String(item.project ?? '').slice(0,160),notes:String(item.notes ?? '').slice(0,1000), summary:String(item.summary ?? '').slice(0,180),data:cleanData(item.data)
    }));
  const unitPrefs = plain(source.unitPrefs) ? Object.fromEntries(Object.entries(source.unitPrefs).filter(([key,list])=>/^[a-z]+$/.test(key)&&Array.isArray(list)).map(([key,list])=>[key,validList(list)])) : {};
  return {version:1,settings,favorites:validList(source.favorites),recent:validList(source.recent).slice(0,12),records,unitPrefs};
}

export class LocalWorkspace {
  #storage;
  constructor(storage) { this.#storage = storage; }
  load() {
    try {
      const stored = this.#storage?.getItem(STORAGE_KEY);
      return stored ? decodeState(stored) : emptyState();
    } catch { return emptyState(); }
  }
  save(state) {
    try {
      if (!this.#storage) return false;
      this.#storage.setItem(STORAGE_KEY,JSON.stringify(state));
      return true;
    } catch { return false; }
  }
}

// A future synchronization provider can implement load() and save(state)
// with the same versioned data model. LocalWorkspace is the active provider.
