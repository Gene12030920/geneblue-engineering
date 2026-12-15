import {badge,button,esc,formField,optionList,titleRow} from './html.js';
import {icon} from './icons.js';
import {diagramToggles,diagramView} from './diagrams.js';
import {categories} from '../scripts/registry.js';
import {unitsByGroup,strengthChoices} from '../data/units.js';
import {materials,pipes} from '../data/materials.js';
import {conversionFormula,convert} from '../calculators/conversion.js';
import {glassModes} from '../calculators/glass.js';
import {finite,format} from '../calculators/math.js';
import {priceEstimate,priceGroups} from '../calculators/price.js';

export const unitDefaults = {length:['m','cm','1'],area:['m²','坪','100'],volume:['m³','L','1'],mass:['kg','t','1000'],pressure:['kgf/cm²','MPa','280'],
  force:['N','kgf','100'],angle:['%','度','10'],flow:['L/s','m³/h','1'],power:['kW','W','1'],temperature:['°C','°F','25'],speed:['km/h','m/s','60'],density:['kg/m³','g/cm³','1000']};

const unitChoices = group=>unitsByGroup[group].units.map(u=>[u.id,u.id===u.label ? u.id : u.label+' ('+u.id+')']);
export function unitForm(tool,data) {
  return `<div class="unit-pair">${['from','to'].map((key,i)=>`${i ? `<div class="unit-swap">${button('','unit-swap','swap','icon-button','aria-label="交換單位" title="交換單位"')}</div>`:''}
    <div class="unit-field"><label for="unit-${key}">${i?'目標單位':'來源單位'}</label><select data-key="${key}" id="unit-${key}">${optionList(unitChoices(tool.group),data[key])}</select>
    <label class="sr-only" for="unit-value-${i}">${i?'目標數值':'來源數值'}</label><input type="text" inputmode="decimal" autocomplete="off" id="unit-value-${i}" data-key="${i?'targetValue':'value'}" value="${i?'':esc(data.value)}" placeholder="輸入數值或算式"></div>`).join('')}</div>
    <p class="hint">可直接編輯任一欄。支援四則運算與括號。</p>
    <details class="display-units"><summary>選擇其他顯示單位</summary><div class="unit-checks">${unitChoices(tool.group).map(([id,label])=>`<label><input type="checkbox" data-unit-pref="${esc(id)}" ${(!data.prefs||data.prefs.includes(id))?'checked':''}>${esc(label)}</label>`).join('')}</div></details>`;
}

export function unitResult(tool,data,reverse = false) {
  const from = reverse ? data.to : data.from;
  const to = reverse ? data.from : data.to;
  const value = reverse ? data.targetValue : data.value;
  const output = convert(tool.group,value,from,to);
  const others = unitsByGroup[tool.group].units.filter(u=>u.id!==to && (!data.prefs||data.prefs.includes(u.id)));
  return {output, values:[[to,output,to],...others.map(u=>[u.label,convert(tool.group,value,from,u.id),u.id])],
    detail:[conversionFormula(tool.group,from,to),`輸入 ${value} ${from} → ${output===null?'無有限值':output} ${to}。`]};
}

function toolReference(tool,data) {
  if (tool.reference==='strength') return `<details class="panel extra-panel"><summary>常用混凝土強度對照</summary><div class="table-scroll"><table><thead><tr><th>kgf/cm²</th><th>MPa</th><th>psi</th></tr></thead>
    <tbody>${strengthChoices.map(n=>`<tr><td>${n}</td><td>${format(convert('pressure',n,'kgf/cm²','MPa'))}</td><td>${format(convert('pressure',n,'kgf/cm²','psi'))}</td></tr>`).join('')}</tbody></table></div></details>`;
  if (tool.reference==='material') return `<details class="panel extra-panel"><summary>材料密度參考表</summary><div class="table-scroll"><table><thead><tr><th>材料</th><th>kg/m³</th><th>適用條件</th></tr></thead><tbody>
    ${Object.entries(materials).map(([k,[v,t,s]])=>`<tr><td>${k}</td><td>${v}</td><td>${t}<small class="block">${s}</small></td></tr>`).join('')}</tbody></table></div></details>`;
  return '';
}
export function pipeRows(query='') {
  const aliases = {'⅛':'1/8','¼':'1/4','⅜':'3/8','½':'1/2','¾':'3/4','1¼':'1 1/4','1½':'1 1/2','2½':'2 1/2','4 分':'四分管','6 分':'六分管'};
  const q = query.toLowerCase().trim().replace(/\s/g,'');
  return pipes.filter(row=>[...row,...row.map(v=>aliases[v]??''),'DN '+row[2], 'NPS '+row[0]].join(' ').toLowerCase().replace(/\s/g,'').includes(q)).map(row=>`<tr>${row.map(value=>`<td>${esc(value)}</td>`).join('')}</tr>`).join('')||'<tr><td colspan="5">找不到符合的管徑。</td></tr>';
}

export function toolView(tool,data,state,active,mode) {
  const category = categories.find(c=>c.id===tool.category);
  const fav = state.favorites.includes(tool.id);
  const common = `<div class="tool-heading"><a href="#/${category.id}" class="backlink">${icon('chevron',15)} ${category.name}</a>
    <div class="tool-title">${badge(tool.icon,tool.color??category.color,24)}<div><h1>${tool.name}</h1><p>${tool.desc}</p></div>
    ${button(fav?'已收藏':'收藏','favorite','star','button star-button '+(fav?'starred':''),`data-id="${tool.id}" aria-pressed="${fav}"`)}</div></div>`;
  if (tool.type==='pipe') return common+`<section class="panel input-panel">${titleRow('管徑搜尋',button('CSV','csv-pipe','download'))}
    <label class="field">查詢英寸、分管或 DN<input id="pipe-query" type="search" placeholder="例如 4 分、DN 15、1/2"></label>
    <p class="hint">DN、NPS 與分管皆為公稱對照。實際外徑依材質與規格，內徑還取決於管厚。</p>
    <div class="table-scroll"><table><thead><tr><th>英寸 NPS</th><th>台灣俗稱</th><th>DN</th><th>碳鋼 B36.10 OD (mm)</th><th>不鏽鋼 B36.19 OD (mm)</th></tr></thead><tbody id="pipe-rows">${pipeRows()}</tbody></table></div>
    <p class="hint">基準 <a href="https://www.asme.org/codes-standards/find-codes-standards/b36-10m-welded-seamless-wrought-steel-pipe" target="_blank" rel="noreferrer">ASME B36.10</a> 與 <a href="https://www.asme.org/codes-standards/find-codes-standards/b36-19m-stainless-steel-pipe" target="_blank" rel="noreferrer">ASME B36.19</a>。欄值採不同公厘顯示精度。</p></section>`;
  const fields = tool.type==='unit' ? unitForm(tool,data) : `<div class="field-grid">${tool.fields.filter(f=>!f.advanced).map(f=>formField(f,data)).join('')}</div>
    ${tool.fields.some(f=>f.advanced)?`<details class="advanced"><summary>計價基準、費用與進階設定</summary><div class="field-grid">${tool.fields.filter(f=>f.advanced).map(f=>formField(f,data)).join('')}</div></details>`:''}`;
  return common + (tool.learning ? `<div class="mode-tabs" role="group" aria-label="學習模式">${[['quick','快速計算'],['diagram','圖解學習'],['formula','公式與過程']].map(([key,label])=>`<button type="button" data-action="mode" data-id="${key}" aria-pressed="${mode===key}">${label}</button>`).join('')}</div>` : '') +
    `<div class="calculator-layout ${mode==='diagram'?'diagram-mode':''}"><div class="input-column">
      <section class="panel input-panel">${titleRow(tool.batch==='glass'?`玻璃尺寸 <span class="row-tag">第 ${active+1} 筆</span>`:tool.batch==='rebar'? `鋼筋規格 <span class="row-tag">第 ${active+1} 筆</span>`:'輸入條件',
        `<div class="small-actions">${button('清除','clear','clear','small-button')}${button('重設','reset','refresh','small-button')}</div>`)}
        ${tool.advice?`<p class="form-advice">${icon('info',16)} ${esc(tool.advice)}</p>`:''}
        ${tool.reference==='strength'?`<div class="preset-list">${strengthChoices.map(n=>button(String(n),'strength-preset',null,'preset','data-id="'+n+'"')).join('')}</div>`:''}
        ${fields}
        <div class="numeric-assist"><span>算式符號</span>${['−','+','×','÷','(',')'].map(key=>button(key,'numeric-key',null,'small-button','data-id="'+key+'"')).join('')}</div>
        ${tool.source?`<p class="hint"><a href="${tool.source.url}" target="_blank" rel="noreferrer">${tool.source.label} ${icon('external',13)}</a><br><a href="${tool.source.dataUrl}" target="_blank" rel="noreferrer">${tool.source.dataLabel} ${icon('external',13)}</a></p>`:''}
      </section>
      ${tool.batch?`<section class="panel input-panel batch-panel">${titleRow(({glass:'玻璃批次清單',rebar:'鋼筋批次清單',price:'廠商報價比較'})[tool.batch])}
        <div class="batch-actions">${button(tool.batch==='price'?'加入廠商':'新增一筆','new-row','plus','button primary-outline')}
          ${tool.batch!=='price'?button('複製上一筆','duplicate-row','copy'):''}${tool.batch==='glass'?button('貼上 Excel','paste','list'):''}</div><div id="batch-table"></div></section>`:''}
      ${toolReference(tool,data)}
    </div><div class="output-column"><div id="results"></div></div></div>
    <div class="mobile-result" id="mobile-result" hidden></div>`;
}

export function resultView(result,error,settings,flags,mode,open) {
  const detailed = result?.detail ?? [];
  const visible = (result?.values ?? []).map(([title,value,unit],i)=>{
    const printed = format(value,{...settings,scientific:true});
    return `<button type="button" data-action="copy-one" data-id="${i}" class="result-row" ${value==null?'disabled':''}><span>${esc(title)}</span><strong>${esc(printed)} <small>${esc(unit)}</small></strong>${icon('copy',14)}</button>`;
  });
  const chart = result?.diagram ? `<section class="panel diagram-panel">${titleRow('尺寸示意圖')}<div id="diagram">${diagramView(result.diagram,flags)}</div>${result.diagram.kind==='rc'?diagramToggles(flags):''}</section>` : '';
  const more = result?.bills && result.compare ? `<details class="panel extra-panel" open><summary>計價方式比較</summary>
    <div class="table-scroll"><table><thead><tr><th>方式</th><th>計價才數</th><th>材料費（元）</th></tr></thead><tbody>${Object.entries(result.bills).map(([key,n])=>`<tr><th>${glassModes[key]}</th><td>${format(n,settings)}</td><td>${format(n*result.price,settings)}</td></tr>`).join('')}</tbody></table></div></details>` : '';
  const summary = `<section id="results-panel" class="panel results-panel">${titleRow('計算結果',`<span class="live-label"><i></i> 即時</span>`)}
    ${error ? `<div class="error-message" role="status">${icon('info',18)} ${esc(error)}</div>` : `<div class="result-values">${visible.join('')}</div>
    <div class="result-actions">${button('複製結果','copy-result','copy')}${button('儲存紀錄','save-record','save','button primary')}
    ${button('CSV','csv-result','download')}${button('列印／PDF','print','print')}</div>`}</section>`;
  const formula = detailed.length? `<details class="panel extra-panel formula-panel" id="formula-panel" ${mode==='formula'||open?'open':''}><summary>公式與計算過程</summary><ol>${detailed.map(line=>`<li>${esc(line)}</li>`).join('')}</ol>
    ${button('複製完整算式','copy-formula','copy')}</details>`:'';
  return mode==='diagram' ? chart+summary+formula+more : mode==='formula' ? formula+summary+chart+more : summary+chart+formula+more;
}

export function batchView(tool,rows,calculations,active,settings) {
  const isGlass = tool.batch==='glass', isBar = tool.batch==='rebar';
  const headers = isGlass ? ['編號','尺寸','片數','實際才','計價才','kg','含稅（元）'] :
    isBar ? ['規格','支數','總長 m','kg','金額（元）'] : ['廠商','原報價','目標單位','未稅單價','含稅單價'];
  const values = calculations.map(c=>c.result?.values ?? []);
  const at = (i,label)=>values[i].find(entry=>entry[0]===label)?.[1];
  const cell = data=>`<td>${esc(typeof data==='number'?format(data,{...settings,scientific:true}):data ?? '—')}</td>`;
  const map = (r,i)=>isGlass?[r.id,`${r.width} × ${r.height} ${r.unit}`,r.quantity,at(i,'實際總才數'),at(i,'計價總才數'),at(i,'實際總重量'),at(i,'含稅總價')]
    : isBar?[r.grade,r.quantity,at(i,'總長度'),at(i,'含損耗重量'),at(i,'總價')] : [r.id,r.value+' '+r.from,values[i][0]?.[2],at(i,'換算後未稅單價'),at(i,'換算後含稅單價')];
  const totalLabels = isGlass ? ['實際總才數','計價總才數','實際總重量','含稅總價'] : ['總長度','含損耗重量','總價'];
  const totals = totalLabels.map(label=>calculations.every(c=>!c.error) ? calculations.reduce((s,_,i)=>s+(at(i,label)??0),0) : null);
  if (!rows.length) return '<p class="subtle-empty">加入廠商後，可以同一目標單位比較報價。</p>';
  return `<div class="table-scroll"><table><thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}<th>操作</th></tr></thead><tbody>
    ${rows.map((row,i)=>`<tr class="${i===active&&tool.batch!=='price'?'selected-row':''}" title="${esc(calculations[i]?.error??'')}">${map(row,i).map(cell).join('')}
    <td><div class="table-actions">${button('編輯','select-row',null,'small-button','data-id="'+i+'"')}${button('','remove-row','clear','icon-button','data-id="'+i+'" aria-label="刪除第 '+(i+1)+' 筆"')}</div></td></tr>`).join('')}</tbody>
    ${tool.batch==='price'?'':`<tfoot><tr><th colspan="${isGlass?3:2}">合計</th>${totals.map(cell).join('')}<td></td></tr></tfoot>`}</table></div>
    ${calculations.some(c=>c.error)?`<p class="hint">${calculations.map((c,i)=>c.error?`第 ${i+1} 筆｜${esc(c.error)}`:'').filter(Boolean).join('<br>')}</p>`:''}
    <div class="batch-export">${button('匯出批次 CSV','csv-batch','download')}</div>`;
}

export function validResult(result) {
  for (const [,value] of result.values) if (typeof value==='number') finite(value);
  if (result.bills) for (const n of Object.values(result.bills)) finite(n*result.price);
  return result;
}

export function quoteResult(row,data) {
  const group = priceGroups[data.group];
  const from = Object.hasOwn(group.units,row.from) ? row.from : Object.keys(group.units)[0];
  const quote = {...data,...row,group:data.group,from,to:data.to};
  return {quote,result:validResult(priceEstimate(quote))};
}
