import {icon} from './icons.js';
import {badge,button,esc,optionList,titleRow} from './html.js';
import {categories,featured,registry,toolsList} from '../scripts/registry.js';
import {unitsByGroup} from '../data/units.js';

export const navLinks = [
  ['home','首頁','home'],['convert','單位換算','swap'],['material','材料計算','layers'],['quantity','工程計算','cube'],['learning','RC 圖解學習','book'],
  ['favorites','我的收藏','star'],['history','計算紀錄','clock']
];
const mobileLinks = [['home','首頁','home'],['convert','換算','swap'],['quantity','工程計算','cube'],['learning','學習','book'],['favorites','收藏','star']];
const link = ([id,name,ico], active) => `<a href="#/${id}" class="navlink ${active===id?'active':''}" ${active===id?'aria-current="page"':''} title="${name}">${icon(ico,19)}<span>${name}</span></a>`;

export function shell() {
  return `<aside class="sidebar"><a href="#/home" class="brand" aria-label="GeneBlue Engineering 首頁"><img src="./icons/brand.svg" alt="" width="38" height="38"><span><b>GeneBlue</b><i>ENGINEERING</i></span></a>
    <div class="sidebar-scroll"><p class="nav-caption">工作區</p><nav id="desktop-nav" aria-label="主導覽"></nav></div>
    <div class="sidebar-bottom">${button('個人設定','settings','settings','navlink settings-link','title="個人設定"')}<div class="offline-status" id="offline-status"></div></div></aside>
    <div class="workspace"><header class="topbar"><div class="topbar-inner"><div class="breadcrumb">${button('','sidebar','sidebar','icon-button sidebar-toggle','aria-label="收合或展開側邊欄" title="收合或展開側邊欄"')}<span class="crumb-root">工作台</span>${icon('chevron',12)}<b id="crumb">首頁</b></div>
      <div class="header-actions"><div class="search-box">${icon('search',18)}<input id="search" type="search" placeholder="搜尋工具，例如 坪、D16、坡度" aria-label="全域搜尋工具" aria-controls="search-results" aria-expanded="false" autocomplete="off"><kbd>/</kbd><div id="search-results" class="search-results" hidden></div></div>
      ${button('','theme','moon','icon-button theme-button','aria-label="切換深色模式" title="切換深色模式"')}${button('','settings','settings','icon-button mobile-settings','aria-label="個人設定" title="個人設定"')}</div></div></header>
      <main id="content" tabindex="-1"></main></div><nav id="mobile-nav" class="mobile-nav" aria-label="手機導覽"></nav>`;
}

export function navigation(active) {
  return {
    desktop:navLinks.slice(0,5).map(item=>link(item,active)).join('')+'<p class="nav-caption personal-caption">個人空間</p>'+navLinks.slice(5).map(item=>link(item,active)).join(''),
    mobile:mobileLinks.map(item=>link(item,active==='material'?'quantity':active)).join('')
  };
}

export function toolCard(tool,state) {
  const isFavorite = state.favorites.includes(tool.id);
  const color = tool.color ?? categories.find(c=>c.id===tool.category)?.color;
  return `<article class="tool-card"><a href="#/tool/${tool.id}" aria-label="${esc(tool.name)}">${badge(tool.icon,color)}<h3>${esc(tool.name)}</h3><p>${esc(tool.desc)}</p></a>
    <button type="button" class="mini-star ${isFavorite?'starred':''}" data-action="favorite" data-id="${tool.id}" aria-label="${isFavorite?'從收藏移除':'收藏'}${esc(tool.name)}" aria-pressed="${isFavorite}" title="${isFavorite?'取消收藏':'收藏工具'}">${icon('star',16)}</button></article>`;
}
const allLink = (path,label) => `<a class="text-link" href="#/${path}">${label}${icon('arrow',15)}</a>`;

function categoryCard(category) {
  const count = toolsList.filter(tool=>tool.category===category.id).length;
  return `<a href="#/${category.id}" class="category-card">${badge(category.icon,category.color,19)}<div><strong>${category.name}</strong><small>${count} 項工具</small></div>${icon('chevron',15)}</a>`;
}

export function recordList(records, compact = false) {
  if (!records.length) return `<div class="empty mini-empty">${badge('clock','slate',19)}<strong>目前沒有計算紀錄</strong><p>在工具中選擇「儲存紀錄」即可在這裡查看。</p></div>`;
  return `<div class="records">${records.map(record=>`<article class="record-row">
    <button type="button" class="record-open" data-action="open-record" data-id="${esc(record.id)}">${badge(registry[record.tool]?.icon ?? 'clock','slate',17)}<span><strong>${esc(record.name)}</strong><small>${esc([record.project,record.summary].filter(Boolean).join(' · '))}</small></span></button>
    <div class="record-end"><time datetime="${esc(record.date)}">${new Intl.DateTimeFormat('zh-TW',{month:'numeric',day:'numeric',...(!compact?{year:'numeric'}:{})}).format(new Date(record.date))}</time>
    ${compact?'':button('','delete-record','clear','icon-button','aria-label="刪除紀錄" data-id="'+esc(record.id)+'"')}</div></article>`).join('')}</div>`;
}

export function quickSelect(group, current) {
  return optionList(unitsByGroup[group].units.map(unit=>[unit.id,unit.id===unit.label ? unit.id : unit.label+' '+unit.id]),current);
}

export function home(state,quick) {
  const shortcuts = [['area','面積'],['length','長度'],['pressure','壓力'],['mass','質量']];
  const recent = state.recent.filter(id=>registry[id]).slice(0,5);
  return `<section class="hero"><div class="hero-content">
    <div class="hero-kicker"><i></i> GENEBLUE ENGINEERING</div>
    <h1>工程計算工具箱</h1>
    <p>工程單位換算、材料估算與 RC 數量圖解，<br class="hero-break">集中在一個工作台。</p>
    <button type="button" class="hero-action" data-action="browse">瀏覽工具 ${icon('arrow',17)}</button>
  </div><img src="./icons/blueprint.svg" class="hero-art" alt=""></section>
  <div class="dashboard">
    <div class="dash-main">
      <section id="popular">${titleRow('常用工具',allLink('all','所有工具'),'快速開啟日常工程計算')}
        <div class="tool-grid">${featured.map(id=>toolCard(registry[id],state)).join('')}</div>
      </section>
      <section>${titleRow('工具分類',allLink('all','瀏覽分類'))}<div class="category-grid">${categories.map(categoryCard).join('')}</div></section>
      <section class="home-favorites">${titleRow('我的收藏',allLink('favorites','查看收藏'))}
        ${state.favorites.filter(id=>registry[id]).length?`<div class="shortcut-list">${state.favorites.filter(id=>registry[id]).slice(0,6).map(id=>`<a href="#/tool/${id}">${icon(registry[id].icon,16)}${esc(registry[id].name)}</a>`).join('')}</div>`:'<div class="subtle-empty">按下工具旁的星號，即可在這裡快速開啟。</div>'}</section>
    </div>
    <div class="dash-side">
      <section class="quick-panel panel">${titleRow(badge('swap','blue',17)+'快速換算')}
        <div class="quick-tabs" role="group" aria-label="快速換算類別">${shortcuts.map(([id,label])=>`<button data-action="quick-group" data-id="${id}" aria-pressed="${id===quick.group}">${label}</button>`).join('')}</div>
        <label class="quick-label" for="quick-input">輸入數值</label><div class="quick-row"><input id="quick-input" aria-label="快速換算輸入數值" type="text" inputmode="decimal" value="${esc(quick.value)}"><select id="quick-from" aria-label="來源單位">${quickSelect(quick.group,quick.from)}</select></div>
        <div class="quick-divider"><i></i>${button('','quick-swap','swap','quick-swap','title="交換單位" aria-label="交換快速換算單位"')}<i></i></div>
        <label class="quick-label" for="quick-output">換算結果</label><div class="quick-row quick-result"><button type="button" id="quick-output" data-action="quick-copy" aria-label="複製快速換算結果">—</button><select id="quick-to" aria-label="目標單位">${quickSelect(quick.group,quick.to)}</select></div>
        <div id="quick-note" class="quick-note"></div>
        <button type="button" class="quick-link" data-action="full-convert">開啟完整換算器 ${icon('arrow',15)}</button>
      </section>
      <section class="panel activity-panel">${titleRow('最近計算紀錄',allLink('history','查看全部'))}${recordList(state.records.filter(r=>registry[r.tool]).slice(0,3),true)}</section>
      <section class="panel activity-panel">${titleRow('最近使用')}${recent.length?`<div class="recent-list">${recent.map(id=>`<a href="#/tool/${id}">${icon(registry[id].icon,17)}<span>${esc(registry[id].name)}</span>${icon('chevron',14)}</a>`).join('')}</div>`:'<p class="subtle-empty">開啟工具後會顯示在這裡。</p>'}</section>
    </div>
  </div><footer class="footer"><b>GeneBlue Engineering</b><span>工程計算工具箱 · v1.0.0</span></footer>`;
}

export function browseView(page,state) {
  if (page === 'history') return `<div class="page-heading"><h1>計算紀錄</h1><p>查看已儲存的輸入、結果與工程備註。</p></div><section class="panel activity-panel">${recordList(state.records.filter(r=>registry[r.tool]))}</section>`;
  if (page === 'favorites') {
    const list = state.favorites.map(id=>registry[id]).filter(Boolean);
    return `<div class="page-heading"><h1>我的收藏</h1><p>快速開啟你常用的工程工具。</p></div>${list.length?`<div class="tool-grid browse-grid">${list.map(tool=>toolCard(tool,state)).join('')}</div>`:
      `<div class="panel empty">${badge('star','blue',22)}<strong>還沒有收藏工具</strong><p>在工具卡片或計算頁按一下星號。</p>${allLink('all','瀏覽所有工具')}</div>`}`;
  }
  const selected = categories.find(c=>c.id===page);
  return `<div class="page-heading"><h1>${selected?.name ?? '所有工程工具'}</h1><p>${selected?.desc ?? '依工作需求選擇換算、估算或圖解工具。'}</p></div>
    <div class="browse-sections">${(selected?[selected]:categories).map(c=>`<section>${selected?'':titleRow(c.name)}<div class="tool-grid browse-grid">${toolsList.filter(t=>t.category===c.id).map(t=>toolCard(t,state)).join('')}</div></section>`).join('')}
    ${page==='quantity'? `<section>${titleRow('材料計算',allLink('material','所有材料工具'))}<div class="tool-grid browse-grid">${toolsList.filter(t=>t.category==='material').slice(0,4).map(t=>toolCard(t,state)).join('')}</div></section>`:''}</div>`;
}
