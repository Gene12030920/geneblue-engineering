import {decodeState,emptyState} from './storage.js';

export function personalData(data = {}) {
  const {favorites,records} = decodeState({...emptyState(),favorites:data.favorites ?? [],records:data.records ?? []});
  return {favorites,records:records.sort((a,b)=>Date.parse(b.date)-Date.parse(a.date))};
}

export const documentId = (kind,id)=>kind[0]+'-'+encodeURIComponent(id);
const entries = data=>new Map([
  ...data.favorites.map(id=>[documentId('favorite',id),{kind:'favorite',value:id}]),
  ...data.records.map(record=>[documentId('record',record.id),{kind:'record',value:record}])
]);

export function changesBetween(previous,next) {
  const before=entries(previous),after=entries(next);
  return new Map([...new Set([...before.keys(),...after.keys()])].flatMap(id=>{
    const value=after.get(id) ?? null;
    return JSON.stringify(before.get(id)??null)===JSON.stringify(value) ? [] : [[id,value]];
  }));
}

export function dataFromEntries(items) {
  const favorites=[],records=[];
  for (const item of items) {
    if (item?.kind==='favorite') favorites.push(item.value);
    if (item?.kind==='record') records.push(item.value);
  }
  return personalData({favorites,records});
}

export function applyChanges(data,changes) {
  const all=entries(data);
  for(const [id,value] of changes) {
    if(value===null) all.delete(id);
    else all.set(id,value);
  }
  return dataFromEntries(all.values());
}

export function mergeGuest(account,guest) {
  const records=new Map(account.records.map(record=>[record.id,record]));
  for(const record of guest.records) if(!records.has(record.id)) records.set(record.id,record);
  const combined=[...records.values()].sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
  return personalData({favorites:[...account.favorites,...guest.favorites],records:combined});
}
