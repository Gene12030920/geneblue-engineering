import {defaultsFor,findTools,registry} from './registry.js';
import {AccountSync,accountAvailable} from './account-sync.js';
import {mergeGuest} from './sync-model.js';
import {decodeState,LocalWorkspace} from './storage.js';
import {format} from '../calculators/math.js';
import {convert} from '../calculators/conversion.js';
import {parseGlassPaste} from '../calculators/glass.js';
import {priceGroups} from '../calculators/price.js';
import {materials,pipes} from '../data/materials.js';
import {badge,button,checked,esc,optionList} from '../components/html.js';
import {icon} from '../components/icons.js';
import {browseView,home,navigation,quickSelect,shell} from '../components/screens.js';
import {batchView,pipeRows,quoteResult,resultView,toolView,unitDefaults,unitResult,validResult} from '../components/tool-view.js';

const $ = (selector,scope=document)=>scope.querySelector(selector);
const $$ = (selector,scope=document)=>[...scope.querySelectorAll(selector)];
let localStore;
try { localStore = window.localStorage; } catch { localStore = null; }
const workspace = new LocalWorkspace(localStore);
let state = workspace.load();
let signedIn = null, syncStatus = '';
let route = 'home', tool = null, entry = null, result = null, batch = [], errorMessage = '', installPrompt = null, offlineReady = false;
let toastTimer, pendingEntry = null, searchIndex = -1, lastNumeric = null;
const sessions = new Map();
const textStyle = () => ({...state.settings,scientific:true});
const dialog = $('#dialog');
const media = matchMedia('(prefers-color-scheme: dark)');
const quickInitial = {area:['m²','坪','100'],length:['m','cm','1'],pressure:['kgf/cm²','MPa','280'],mass:['kg','t','1000']};
const quick = {group:'area',from:'m²',to:'坪',value:'100'};

$('#shell').innerHTML = shell();
const main = $('#content');
const search = $('#search');
const searchResults = $('#search-results');

function flash(text) {
  const toast = $('#toast');
  toast.textContent = text;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=>{toast.hidden=true;},2800);
}
const accountSync = new AccountSync({
  storage:localStore,
  onAccount(user,personal) {
    const guest=workspace.load();
    signedIn=user;
    state=user?{...guest,...personal,recent:[]}:guest;
    sessions.clear();
    Object.assign(quick,{group:'area',from:'m²',to:'坪',value:'100'});
    closeSearch();
    entry=pendingEntry=incoming=null;
    if(dialog.open) dialog.close();
    renderPage();
    if(user) {
      flash('已登入 Google 帳號');
      if(guest.records.length || guest.favorites.length) settingsView();
    }
  },
  onData(personal) {
    if(JSON.stringify([state.favorites,state.records])===JSON.stringify([personal.favorites,personal.records])) return;
    Object.assign(state,personal);
    if(!tool) renderPage();
    else {
      const star=$('.star-button',main);
      if(star) setStar(star,state.favorites.includes(tool.id));
    }
  },
  onStatus(status) {
    syncStatus=status;
    const indicator=$('#sync-status');
    if(indicator) indicator.textContent=status;
    const merge=$('[data-action="merge-guest"]',dialog);
    if (merge) merge.disabled=!accountSync.ready;
  }
});

function save() {
  const deviceState = signedIn ? {...workspace.load(),settings:state.settings,unitPrefs:state.unitPrefs} : state;
  const localSaved=workspace.save(deviceState);
  const accountSaved=!signedIn || accountSync.save(state);
  if(!localSaved || !accountSaved) flash('瀏覽器儲存空間無法寫入，請先匯出備份。');
}

function setStar(node,included) {
  node.setAttribute('aria-pressed',String(included));
  node.classList.toggle('starred',included);
  $('span',node).textContent=included?'已收藏':'收藏';
}
function applySettings() {
  const dark = state.settings.theme==='dark' || (state.settings.theme==='system' && media.matches);
  document.documentElement.dataset.theme = dark?'dark':'light';
  document.documentElement.classList.toggle('sidebar-closed',state.settings.sidebar);
  $('meta[name="theme-color"]').content = dark?'#111d2c':'#f7f9fc';
  $('.theme-button').innerHTML = icon(dark?'sun':'moon',19);
  $('.sidebar-toggle').setAttribute('aria-expanded',String(!state.settings.sidebar));
}
media.addEventListener?.('change',applySettings);

function offlineLabel() {
  const label = !navigator.onLine?'離線使用中':offlineReady?'可離線使用':'瀏覽器本機運算';
  $('#offline-status').innerHTML = `<span class="status-dot"></span><span>${label}</span>`;
}

function newEntry(t,source = null) {
  const defaults = defaultsFor(t);
  const fresh = {data:{...defaults}, rows:[], active:0, mode:'quick',reverse:false, flags:{concrete:true,form:true,rebar:false,deduct:true}, inherited:null, quoteGroups:new Map(), materialRules:new Map()};
  if (t.type==='unit') {
    const [from,to,value] = unitDefaults[t.group];
    Object.assign(fresh.data,{from,to,value},source);
    if (source?.reverse === true) fresh.reverse = true;
  } else if (t.batch && t.batch!=='price') {
    const rows = Array.isArray(source?.rows) ? source.rows : [source??defaults];
    fresh.rows = rows.length ? rows.map(row=>({...defaults,...row})) : [defaults];
    fresh.active = Math.max(0,Math.min(fresh.rows.length-1,Number.isInteger(source?.active)?source.active:0));
  } else if (t.batch==='price') {
    Object.assign(fresh.data,source);
    delete fresh.data.rows;
    fresh.rows = Array.isArray(source?.rows) ? source.rows : [];
  } else Object.assign(fresh.data,source);
  return fresh;
}
const currentData = () => tool?.batch && tool.batch!=='price' ? entry.rows[entry.active] : entry?.data;

function renderPage({scroll=false}={}) {
  lastNumeric = null;
  const [page, id] = location.hash.replace(/^#\/?/,'').split('/');
  route = page || 'home';
  tool = route==='tool'?registry[id]:null;
  if (route==='tool'&&!tool) route='all';
  if (tool) {
    entry = pendingEntry?.id===id ? pendingEntry.entry : sessions.get(id) ?? newEntry(tool);
    pendingEntry = null;
    sessions.set(id,entry);
    if (state.recent[0]!==id) {state.recent=[id,...state.recent.filter(k=>k!==id)].slice(0,12);save();}
  } else entry = null;
  const active = tool?.category ?? route;
  const nav = navigation(active);
  $('#desktop-nav').innerHTML = nav.desktop;
  $('#mobile-nav').innerHTML = nav.mobile;
  const titles = {home:'首頁',convert:'單位換算',material:'材料計算',quantity:'工程計算',learning:'RC 圖解學習',favorites:'我的收藏',history:'計算紀錄',all:'所有工具'};
  $('#crumb').textContent = tool?.name ?? titles[route] ?? '所有工具';
  document.title = (tool?.name ?? titles[route] ?? '所有工具')+'｜GeneBlue Engineering';
  main.className = tool?'page-main tool-page':'page-main';
  if (tool) {
    if (tool.type==='unit') currentData().prefs = state.unitPrefs[tool.group];
    main.innerHTML = toolView(tool,currentData(),state,entry.active,entry.mode);
    renderResults();
  } else {
    main.innerHTML = route==='home'?home(state,quick):browseView(route,state);
    if (route==='home') renderQuick();
  }
  if (scroll) window.scrollTo({top:0,behavior:'instant'});
}
function go(path) {
  const hash = '#/'+path;
  if (location.hash===hash) renderPage({scroll:true});
  else location.hash = hash;
}
function openTool(id,snapshot,record=null) {
  if (snapshot && registry[id]) {
    const entered = newEntry(registry[id],snapshot);
    entered.inherited = record;
    pendingEntry = {id,entry:entered};
  }
  closeSearch();
  go('tool/'+id);
}
window.addEventListener('hashchange',()=>{closeSearch();renderPage({scroll:true});});
$('.skip').addEventListener('click',event=>{event.preventDefault(); main.focus();});

function setQuickGroup(group) {
  if (!Object.hasOwn(quickInitial,group)) return;
  const [from,to,value] = quickInitial[group];
  Object.assign(quick,{group,from,to,value});
  $$('.quick-tabs button').forEach(node=>node.setAttribute('aria-pressed',String(node.dataset.id===group)));
  $('#quick-from').innerHTML=quickSelect(group,from);
  $('#quick-to').innerHTML=quickSelect(group,to);
  $('#quick-input').value=value;
  renderQuick();
}
function renderQuick() {
  const label = $('#quick-note');
  const target = $('#quick-output');
  if (!target) return;
  try {
    const value = convert(quick.group,quick.value,quick.from,quick.to);
    const basis = convert(quick.group,1,quick.from,quick.to);
    target.textContent = format(value,textStyle());
    target.disabled = false;
    label.textContent = `1 ${quick.from} = ${format(basis,{digits:8,scientific:true})} ${quick.to}`;
  } catch (error) {
    target.textContent='—';
    target.disabled=true;
    label.textContent=error.message;
  }
}

function calculate(run) {
  try { return {result:validResult(run()),error:''}; }
  catch (error) { return {result:null,error:error.message}; }
}

function renderResults() {
  const target = $('#results');
  if (!tool || !target) return;
  const data = currentData();
  const formulaOpen = $('#formula-panel')?.open;
  const comparisonOpen = $('.output-column details[open]:not(#formula-panel)')?.open;
  const calculation = calculate(()=>tool.type==='unit'?unitResult(tool,data,entry.reverse):tool.calculate(data));
  result=calculation.result;
  errorMessage=calculation.error;
  if (result && tool.batch==='glass') result.compare=data.compare;
  if (tool.type==='unit') {
    const key=entry.reverse?'value':'targetValue';
    const output=$(`[data-key="${key}"]`, main);
    output.value=result?format(result.output,textStyle()):'';
    output.placeholder=result&&result.output===null?'無有限值':'輸入數值或算式';
    if (entry.reverse) data.value=result?.output===null||!result?'':String(result.output);
    else data.targetValue=result?.output===null||!result?'':String(result.output);
    // Preserve the expression in the actively edited input when route or form markup changes.
    const source=$(`[data-key="${entry.reverse?'targetValue':'value'}"]`,main);
    if (document.activeElement!==source) source.value=entry.reverse?(data.targetValue??''):data.value;
  }
  target.innerHTML=resultView(result,errorMessage,state.settings,entry.flags,entry.mode,formulaOpen);
  if (comparisonOpen) $('.output-column details:not(#formula-panel)')?.setAttribute('open','');
  const mobile=$('#mobile-result');
  if (mobile) {
    mobile.hidden = !state.settings.pinned || !result;
    if (!mobile.hidden) {
      const [label,value,unit]=result.values[0];
      mobile.innerHTML=`<button type="button" data-action="jump-result"><span>${esc(label)}</span><strong>${esc(format(value,textStyle()))} <small>${esc(unit)}</small></strong>${icon('chevron',17)}</button>`;
    }
  }
  if (tool.batch) {
    batch = entry.rows.map(row=>tool.batch==='price'
      ? calculate(()=>quoteResult(row,data).result)
      : calculate(()=>tool.calculate(row)));
    $('#batch-table').innerHTML=batchView(tool,entry.rows,batch,entry.active,state.settings);
  } else batch=[];
}

function updateVisibility() {
  const data=currentData();
  (tool.fields??[]).forEach(field=>{
    const node=$(`[data-field="${field.key}"]`,main);
    if (node && field.show) node.hidden=!field.show(data);
  });
}
function updateData(node) {
  if (!tool || !node.dataset.key) return;
  const key=node.dataset.key, data=currentData();
  const previous=data[key];
  data[key]=node.type==='checkbox'?node.checked:node.value;
  if (tool.type==='unit') {
    if (key==='value') entry.reverse=false;
    if (key==='targetValue') entry.reverse=true;
  }
  if (tool.id==='scale' && key==='measure') {
    for (const name of ['from','to']) {
      const field=tool.fields.find(item=>item.key===name);
      $(`[data-key="${name}"]`,main).innerHTML=optionList(field.choices(data),data[name]);
    }
  }
  if (tool.id==='material' && key==='material') {
    data.density=String(materials[data.material][0]);
    $('[data-key="density"]',main).value=data.density;
  }
  if (tool.id==='cai' && key==='material') {
    const keys=['areaBasis','volumeBasis','mode','step','minimum','price','waste'];
    const previousRules=Object.fromEntries(keys.map(name=>[name,data[name]]));
    entry.materialRules.set(previous,previousRules);
    const newRules=entry.materialRules.get(data.material)??defaultsFor(tool);
    keys.forEach(name=>{
      data[name]=newRules[name];
      $(`[data-key="${name}"]`,main).value=data[name];
    });
  }
  if (tool.id==='price' && key==='group') {
    const choices=Object.keys(priceGroups[data.group].units);
    [data.from,data.to]=choices;
    entry.quoteGroups.set(previous,entry.rows);
    entry.rows=entry.quoteGroups.get(data.group)??[];
    for (const name of ['from','to']) $(`[data-key="${name}"]`,main).innerHTML=optionList(choices,data[name]);
  }
  updateVisibility();
  renderResults();
}

function searchView() {
  const term=search.value.trim();
  searchIndex=-1;
  if (!term) {closeSearch(false);return;}
  const matches=findTools(term).slice(0,14);
  searchResults.hidden=false;
  search.setAttribute('aria-expanded','true');
  searchResults.innerHTML=matches.length?`<p>搜尋結果 <span>${matches.length}</span></p>`+matches.map(t=>`<a href="#/tool/${t.id}" data-search-link>${badge(t.icon,t.color??'blue',16)}<span><strong>${esc(t.name)}</strong><small>${esc(t.desc)}</small></span>${icon('chevron',14)}</a>`).join(''):'<p>找不到符合的工具。試試其他名稱或單位。</p>';
}
function closeSearch(clear=true) {
  searchResults.hidden=true;
  search.setAttribute('aria-expanded','false');
  if (clear) search.value='';
  searchIndex=-1;
}
search.addEventListener('focus',()=>{if(search.value)searchView();});
search.addEventListener('keydown',event=>{
  if (event.key==='Escape') {closeSearch();return;}
  if (searchResults.hidden) return;
  const links=$$('[data-search-link]',searchResults);
  if (!links.length) return;
  if (event.key==='Enter') {event.preventDefault();links[Math.max(0,searchIndex)].click();search.blur();}
  if (['ArrowDown','ArrowUp'].includes(event.key)) {
    event.preventDefault();
    searchIndex=(searchIndex+(event.key==='ArrowDown'?1:-1)+links.length)%links.length;
    links.forEach((link,i)=>link.classList.toggle('selected-search',i===searchIndex));
    links[searchIndex].scrollIntoView({block:'nearest'});
  }
});

document.addEventListener('focusin',event=>{
  if (event.target.matches('#content input[inputmode]')) lastNumeric=event.target;
});
document.addEventListener('keydown',event=>{
  if (event.key==='/' && !event.ctrlKey && !event.metaKey && !dialog.open && !event.target.matches('input,textarea,select,[contenteditable]')) {
    event.preventDefault(); search.focus();
  }
});
document.addEventListener('input',event=>{
  const node=event.target;
  if (node===search) {searchView();return;}
  if (node.id==='quick-input') {quick.value=node.value;renderQuick();return;}
  if (node.id==='pipe-query') {$('#pipe-rows').innerHTML=pipeRows(node.value);return;}
  if (node.matches('#content input[data-key]:not([type="checkbox"])')) updateData(node);
});
document.addEventListener('change',event=>{
  const node=event.target;
  if (node.id==='quick-from' || node.id==='quick-to') {
    quick[node.id==='quick-from'?'from':'to']=node.value;
    renderQuick();
  } else if (node.matches('#content select[data-key],#content input[type="checkbox"][data-key]')) updateData(node);
  else if (node.dataset.layer && entry) {entry.flags[node.dataset.layer]=node.checked;renderResults();$('[data-layer="'+node.dataset.layer+'"]')?.focus();}
  else if (node.dataset.unitPref && tool?.type==='unit') {
    const ids=$$('[data-unit-pref]:checked',main).map(n=>n.dataset.unitPref);
    state.unitPrefs[tool.group]=ids;currentData().prefs=ids;save();renderResults();
  } else if (node.id==='backup-file') importFile(node.files[0]);
  else if (node.id==='app-theme' || node.id==='app-digits' || node.id==='app-rounding' || node.id==='app-grouping'||node.id==='app-pinned') {
    const key=node.id.replace('app-','');
    state.settings[key]=key==='digits'?Number(node.value):node.type==='checkbox'?node.checked:node.value;
    applySettings();save();route==='home'?renderQuick():renderResults();
  }
});

function modal(title,body) {
  if (dialog.open) dialog.close();
  dialog.innerHTML=`<div class="dialog-head"><h2>${title}</h2>${button('','close-dialog','x','icon-button','aria-label="關閉"')}</div>${body}`;
  dialog.showModal();
}
function settingsView() {
  const config=state.settings;
  const guest=workspace.load();
  const accountSection = signedIn
    ? `<p class="hint">${esc(signedIn.label)} · <span id="sync-status" role="status">${esc(syncStatus)}</span></p>
       <p class="hint">收藏與已儲存的計算紀錄會同步到你的帳號。</p>
       <div class="dialog-actions">${guest.favorites.length||guest.records.length?button('合併訪客資料','merge-guest','list','button',accountSync.ready?'':'disabled'):''}${button('登出','sign-out',null)}</div>`
    : `<p class="hint">訪客可使用全部計算工具並在此瀏覽器儲存紀錄。${accountAvailable?'登入後可同步自己的紀錄與收藏。':'雲端登入等待網站管理員設定。'}</p>
       ${accountAvailable?button('使用 Google 登入','sign-in',null,'button primary'):''}`;
  modal('個人設定',`<div class="dialog-body"><h3>帳號與同步</h3>${accountSection}<h3>顯示設定</h3><div class="field-grid">
    <label class="field">外觀<select id="app-theme">${optionList([['system','跟隨系統'],['light','淺色'],['dark','深色']],config.theme)}</select></label>
    <label class="field">小數位數<select id="app-digits">${optionList(Array.from({length:9},(_,i)=>i),config.digits)}</select></label>
    <label class="field">捨入方式<select id="app-rounding">${optionList([['halfExpand','四捨五入'],['halfEven','四捨六入五成雙'],['ceil','向正無限大進位'],['floor','向負無限大捨去'],['trunc','直接截位']],config.rounding)}</select></label>
    <div class="settings-checks"><label><input type="checkbox" id="app-grouping"${checked(config.grouping)}> 千分位</label><label><input type="checkbox" id="app-pinned"${checked(config.pinned)}> 手機固定計算結果</label></div></div>
    <h3>資料備份</h3><p class="hint">備份包含設定、收藏、最近使用與已儲存的計算紀錄。匯入前會要求確認。</p>
    <div class="dialog-actions">${button('匯出 JSON','export-json','download')}${button('匯入 JSON','import-json','list')}<input id="backup-file" type="file" accept=".json,application/json" hidden></div>
    <h3>安裝與離線</h3><p class="hint">${offlineReady?'離線快取已就緒。':'首次讀取完成後會建立離線快取。'} iPhone 或 iPad 可在 Safari 分享選單選擇「加入主畫面」。Chrome 或 Edge 可由瀏覽器的安裝選單加入。</p>
    ${installPrompt?button('安裝工具箱','install','download','button primary'):''}</div>`);
}
function saveView() {
  if (!result) return;
  const prior=entry.inherited;
  const suggested=prior?.name ?? tool.name;
  modal('儲存計算紀錄',`<form id="save-form" class="dialog-body"><label class="field">紀錄名稱<input name="name" type="text" required maxlength="160" value="${esc(suggested)}"></label>
    <label class="field">工程案名<input name="project" type="text" maxlength="160" value="${esc(prior?.project??'')}"></label>
    <label class="field">備註<textarea name="notes" rows="3" maxlength="1000">${esc(prior?.notes??'')}</textarea></label>
    <div class="dialog-actions"><button class="button primary" type="submit">${icon('save',17)}<span>儲存紀錄</span></button></div></form>`);
}
function pasteView() {
  modal('貼上 Excel 玻璃清單',`<form id="paste-form" class="dialog-body"><p class="hint">從 Excel 複製 Tab 分隔的多列資料。欄位順序為編號、寬度、高度、厚度、片數、單位。也可貼包含「寬度」「高度」的表頭，其他欄位名稱可用編號、種類、厚度、片數、單位、每才單價、損耗率、玻璃層厚。</p>
    <label class="field">Excel 表格<textarea name="paste" rows="6" placeholder="W2&#9;900&#9;1500&#9;8&#9;3&#9;mm" required></textarea></label><p id="modal-error" class="modal-error" role="status"></p>
    <div class="dialog-actions"><button class="button primary" type="submit">${icon('plus',17)}<span>加入批次</span></button></div></form>`);
}
function quoteView(index=null) {
  const data=currentData(),row=entry.rows[index]??{id:'',value:data.value,from:data.from,taxMode:data.taxMode,tax:data.tax};
  modal(index===null?'新增廠商報價':'編輯廠商報價',`<form id="quote-form" class="dialog-body" data-index="${index??''}"><div class="field-grid">
    <label class="field">廠商名稱<input name="id" type="text" required maxlength="80" value="${esc(row.id)}"></label>
    <label class="field">原始單價<input name="value" type="text" inputmode="decimal" required value="${esc(row.value)}"></label>
    <label class="field">原報價單位<select name="from">${optionList(Object.keys(priceGroups[data.group].units),row.from)}</select></label>
    <label class="field">稅別<select name="taxMode">${optionList([['net','未稅'],['gross','含稅']],row.taxMode)}</select></label>
    <label class="field">稅率 %<input name="tax" type="text" inputmode="decimal" required value="${esc(row.tax)}"></label></div>
    <p class="hint">採用主表單的尺寸、密度與每箱片數設定，統一換算為 ${esc(data.to)}。</p><p id="modal-error" class="modal-error" role="status"></p>
    <div class="dialog-actions"><button class="button primary" type="submit">儲存報價</button></div></form>`);
}

function snapshot() {
  const {prefs,...data}=currentData();
  if (tool.type==='unit') return {...data,reverse:entry.reverse};
  if (tool.batch==='price') return {...data,rows:entry.rows};
  if (tool.batch) return {rows:entry.rows,active:entry.active};
  return {...data};
}

dialog.addEventListener('submit',event=>{
  event.preventDefault();
  const form=event.target;
  const fields=Object.fromEntries(new FormData(form));
  try {
    if (form.id==='save-form') {
      const [title,value,unit]=result.values[0];
      if (!fields.name.trim()) throw Error('請輸入紀錄名稱。');
      state.records.unshift({id:crypto.randomUUID?.()??String(Date.now()),tool:tool.id,date:new Date().toISOString(),...fields,
        name:fields.name.trim(),summary:`${title} ${format(value,textStyle())} ${unit}`,data:JSON.parse(JSON.stringify(snapshot()))});
      state.records=state.records.slice(0,500);save();flash('已儲存計算紀錄');
    } else if (form.id==='paste-form') {
      const rows=parseGlassPaste(fields.paste,currentData());
      if (entry.rows.length+rows.length>250) throw Error('批次最多可容納 250 筆。');
      entry.active=entry.rows.length;entry.rows.push(...rows);renderPage();flash(`已加入 ${rows.length} 筆玻璃資料`);
    } else if (form.getAttribute('id')==='quote-form') {
      const selected=form.dataset.index;
      quoteResult(fields,currentData());
      if (selected==='') entry.rows.push(fields);
      else entry.rows[Number(selected)]=fields;
      renderResults();
    }
    dialog.close();
  } catch (error) {
    const status=$('#modal-error');
    if (status) status.textContent=error.message;
    else flash(error.message);
  }
});

let incoming=null;
async function importFile(file) {
  if (!file) return;
  try {
    if (file.size>8_000_000) throw Error('備份檔案過大。');
    incoming=decodeState(await file.text());
    modal('還原個人資料',`<div class="dialog-body"><p>這份備份有 ${incoming.records.length} 筆紀錄、${incoming.favorites.length} 個收藏。${signedIn?'收藏及紀錄會合併到目前帳號。':'還原會取代此瀏覽器的訪客資料。'}</p>
      <div class="dialog-actions">${button('取消','close-dialog',null)}${button('還原備份','confirm-import','download','button primary')}</div></div>`);
  } catch (error) {flash(error.message);}
}
async function copy(text) {
  try {
    if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(String(text));
    else {
      const node=document.createElement('textarea');
      node.value=String(text);node.setAttribute('readonly','');node.style.position='fixed';node.style.opacity='0';
      document.body.append(node);node.select();
      const success=document.execCommand('copy');
      node.remove();
      if (!success) throw Error();
    }
    flash('已複製到剪貼簿');
  } catch {flash('剪貼簿無法使用，請手動選取內容。');}
}
function download(filename,text,type) {
  const url=URL.createObjectURL(new Blob([text],{type}));
  const anchor=document.createElement('a');
  anchor.href=url;anchor.download=filename;document.body.append(anchor);anchor.click();anchor.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function csv(name,rows) {
  const cell=value=>{
    let text=String(value??'');
    if (typeof value==='string' && /^[\s\uFEFF]*[=+\-@]/.test(value)) text="'"+text;
    return '"'+text.replaceAll('"','""')+'"';
  };
  download(name+'.csv','\uFEFF'+rows.map(row=>row.map(cell).join(',')).join('\r\n'),'text/csv;charset=utf-8');
}
function exportBatch() {
  const headers = [...new Set(batch.flatMap(member=>member.result?.values.map(([label,,unit])=>label+' ('+unit+')')??[]))];
  const columns = tool.batch==='glass'?['id','kind','width','height','unit','thickness','layers','quantity','price','waste','basis','mode','density']:
    tool.batch==='rebar'?['grade','direction','length','unit','quantity','weight','waste','price','priceUnit']:['id','value','from','taxMode','tax'];
  const legends={id:tool.batch==='price'?'廠商':'編號',kind:'種類',width:'寬度',height:'高度',unit:'尺寸單位',thickness:'厚度 mm',layers:'玻璃層厚',
    quantity:'數量',price:'報價',waste:'損耗率',basis:'換算基準',mode:'計價方式',density:'密度',grade:'規格',direction:'計算方向',length:'單支長度',weight:'已知重量',
    priceUnit:'報價單位',value:'原始單價',from:'來源單位',taxMode:'稅別',tax:'稅率'};
  const rows=entry.rows.map((row,i)=>{
    const values=Object.fromEntries((batch[i]?.result?.values??[]).map(([label,value,unit])=>[label+' ('+unit+')',value]));
    return [...columns.map(key=>row[key]),...headers.map(header=>values[header]),batch[i]?.error??''];
  });
  if (tool.batch!=='price'&&batch.every(row=>!row.error) && rows.length) {
    const totals=headers.map((label,i)=>/^(實際總|計價總|總長度|淨重量|含損耗重量|含損耗公噸|總價|未稅總價|含稅總價|材料費|加工費|磨邊費|鑽孔費|搬運費|安裝費|四周磨邊總長)/.test(label)?
      rows.reduce((sum,row)=>sum+(typeof row[columns.length+i]==='number'?row[columns.length+i]:0),0):'');
    rows.push(['合計',...Array(columns.length-1).fill(''),...totals.map(total=>Number.isFinite(total)?total:''),'']);
  }
  csv('GeneBlue-'+tool.id+'-批次',[[...columns.map(key=>legends[key]),...headers,'檢核'],...rows]);
}

function nameForNextRow(rows) {
  const names=new Set(rows.map(row=>row.id));
  let number=rows.length+1;
  while (names.has('W'+number)) number++;
  return 'W'+number;
}
function resetCurrent(clear=false) {
  const data=currentData();
  const fresh=newEntry(tool);
  if (tool.type==='unit') {
    entry.data=fresh.data;entry.reverse=false;
    if (clear) entry.data.value='';
  } else {
    const replacement=defaultsFor(tool);
    if (clear) {
      for (const field of tool.fields??[]) if (!['checkbox','select'].includes(field.type)) replacement[field.key]='';
    }
    if (tool.batch && tool.batch!=='price') entry.rows[entry.active]=replacement;
    else entry.data=replacement;
  }
  if (tool.batch==='price' && !clear && entry.rows.length && data.group!==entry.data.group) entry.rows=[];
  renderPage();
}
function swapUnits(data,reverse=false) {
  const source=reverse?data.to:data.from,target=reverse?data.from:data.to;
  let out;
  try {out=convert(data.group??tool.group,reverse?data.targetValue:data.value,source,target);}
  catch {out=null;}
  [data.from,data.to]=[data.to,data.from];
  if (out!==null) {
    if (reverse) data.targetValue=String(out);
    else data.value=String(out);
  } else if (reverse) {
    data.targetValue='';
  } else data.value='';
}
async function action(node) {
  const key=node.dataset.action,id=node.dataset.id;
  switch (key) {
    case 'sidebar': state.settings.sidebar=!state.settings.sidebar;applySettings();save();break;
    case 'theme': state.settings.theme=document.documentElement.dataset.theme==='dark'?'light':'dark';applySettings();save();break;
    case 'browse': go('all');break;
    case 'settings': settingsView();break;
    case 'sign-in':
      node.disabled=true;
      try {await accountSync.signIn();}
      catch(error) {flash(error.message);}
      finally {node.disabled=false;}
      break;
    case 'sign-out': await accountSync.signOut();flash('已登出，現在使用訪客模式');break;
    case 'merge-guest': {
      if(!accountSync.ready) break;
      const visitor=workspace.load();
      modal('合併訪客資料',`<div class="dialog-body"><p>將這個瀏覽器的 ${visitor.records.length} 筆訪客紀錄與 ${visitor.favorites.length} 個收藏合併到 ${esc(signedIn.label)}。</p>
        <div class="dialog-actions">${button('取消','settings',null)}${button('確認合併','confirm-merge-guest',null,'button primary')}</div></div>`);
      break;
    }
    case 'confirm-merge-guest':
      if(signedIn && accountSync.ready) {Object.assign(state,mergeGuest(state,workspace.load()));save();renderPage();settingsView();flash('訪客資料已合併');}
      break;
    case 'close-dialog': dialog.close();break;
    case 'favorite': {
      const included=state.favorites.includes(id);
      state.favorites=included?state.favorites.filter(item=>item!==id):[...state.favorites,id];
      save();
      if (tool) {
        setStar(node,!included);
      } else renderPage();
      flash(included?'已取消收藏':'已加入收藏');break;
    }
    case 'quick-group': setQuickGroup(id);break;
    case 'quick-swap': swapUnits(quick);$('#quick-input').value=quick.value;$('#quick-from').value=quick.from;$('#quick-to').value=quick.to;renderQuick();break;
    case 'quick-copy': copy(node.textContent.trim());break;
    case 'full-convert': openTool('unit-'+quick.group,{from:quick.from,to:quick.to,value:quick.value});break;
    case 'unit-swap': swapUnits(currentData(),entry.reverse);renderPage();break;
    case 'copy-one': if(result) copy(result.values[Number(id)].slice(1).filter(v=>v!=null).map(v=>typeof v==='number'?format(v,textStyle()):v).join(' '));break;
    case 'copy-result': if(result) copy(result.values.map(([t,v,u])=>`${t}：${format(v,textStyle())} ${u}`).join('\n'));break;
    case 'copy-formula': if(result) copy(result.detail.join('\n'));break;
    case 'reset': resetCurrent();break;
    case 'clear': resetCurrent(true);break;
    case 'print': window.print();break;
    case 'csv-result': if(result) csv('GeneBlue-'+tool.id,[['項目','數值','單位'],...result.values,['計算過程'],...result.detail.map(line=>[line])]);break;
    case 'csv-pipe': csv('GeneBlue-管徑對照',[['英寸','台灣俗稱','DN','B36.10 OD mm','B36.19 OD mm'],...pipes]);break;
    case 'csv-batch': exportBatch();break;
    case 'save-record': saveView();break;
    case 'open-record': {
      const record=state.records.find(r=>r.id===id);
      if (record) openTool(record.tool,record.data,record);break;
    }
    case 'delete-record': {
      const existing=state.records.find(r=>r.id===id);
      if (existing) modal('刪除計算紀錄',`<div class="dialog-body"><p>要刪除「${esc(existing.name)}」這筆紀錄嗎？${signedIn?'登入同一帳號的其他裝置也會同步刪除。':''}</p><div class="dialog-actions">${button('取消','close-dialog',null)}
      ${button('刪除紀錄','confirm-delete','clear','button danger',`data-id="${esc(id)}"`)}</div></div>`);
      break;
    }
    case 'confirm-delete': state.records=state.records.filter(r=>r.id!==id);save();dialog.close();renderPage();flash('已刪除計算紀錄');break;
    case 'export-json': download('GeneBlue-備份.json',JSON.stringify(state,null,2),'application/json');break;
    case 'import-json':
      if(signedIn&&!accountSync.ready) flash('請等帳號資料載入後再匯入。');
      else $('#backup-file').click();
      break;
    case 'confirm-import':
      if(incoming){
        state=signedIn?{...state,...mergeGuest(state,incoming)}:incoming;
        incoming=null;save();applySettings();dialog.close();renderPage();flash('已還原個人資料');
      }
      break;
    case 'paste': pasteView();break;
    case 'new-row':
    case 'duplicate-row': {
      if(entry.rows.length>=250){flash('批次最多可容納 250 筆。');break;}
      if(tool.batch==='price') {quoteView();break;}
      const row=key==='duplicate-row'?{...entry.rows.at(-1)}:defaultsFor(tool);
      if(tool.batch==='glass')row.id=nameForNextRow(entry.rows);
      entry.active=entry.rows.length;entry.rows.push(row);renderPage();break;
    }
    case 'select-row': if(tool.batch==='price') quoteView(Number(id));else {entry.active=Number(id);renderPage();$('.input-panel')?.scrollIntoView({block:'start',behavior:'smooth'});}break;
    case 'remove-row': {
      const index=Number(id);
      if(tool.batch!=='price'&&entry.rows.length===1){flash('至少保留一筆資料，可使用清除或重設。');break;}
      entry.rows.splice(index,1);
      if(entry.active>index)entry.active--;
      entry.active=Math.max(0,Math.min(entry.active,entry.rows.length-1));
      renderPage();break;
    }
    case 'strength-preset': Object.assign(currentData(),{value:id,from:'kgf/cm²'});renderPage();break;
    case 'mode': entry.mode=id;renderPage();$('[data-action="mode"][data-id="'+id+'"]')?.focus();break;
    case 'jump-result': $('#results-panel')?.scrollIntoView({behavior:'smooth',block:'start'});break;
    case 'numeric-key': {
      if (!lastNumeric?.isConnected) lastNumeric=$('#content input[inputmode]');
      if (!lastNumeric) break;
      const start=lastNumeric.selectionStart??lastNumeric.value.length;
      const end=lastNumeric.selectionEnd??start;
      lastNumeric.setRangeText(id,start,end,'end');lastNumeric.focus();
      lastNumeric.dispatchEvent(new Event('input',{bubbles:true}));break;
    }
    case 'install': if (installPrompt) {await installPrompt.prompt();installPrompt=null;settingsView();}break;
  }
}
document.addEventListener('click',event=>{
  const node=event.target.closest('[data-action]');
  if (!event.target.closest('.search-box')) closeSearch();
  if (event.target.closest('[data-search-link]')) closeSearch();
  if (node) action(node).catch(()=>flash('操作未完成，請重試。'));
});
dialog.addEventListener('click',event=>{if(event.target===dialog) dialog.close();});
window.addEventListener('online',()=>{offlineLabel();accountSync.flush();});
window.addEventListener('offline',offlineLabel);
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;});
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./service-worker.js').then(()=>navigator.serviceWorker.ready).then(()=>{offlineReady=true;offlineLabel();}).catch(()=>offlineLabel());
}
applySettings();offlineLabel();renderPage();

if(accountAvailable) accountSync.start().catch(()=>{syncStatus='目前無法連線至雲端';});
