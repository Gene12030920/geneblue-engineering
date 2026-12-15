import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {toolsList} from '../scripts/registry.js';

const base=process.env.TEST_URL || 'http://localhost:3000/';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
const sizes=[360,390,768,1366,1920];
const errors=[];
const checks=new Set();
const pageFor=async width=>{
  const context=await browser.newContext({viewport:{width,height:900},isMobile:width<600,hasTouch:width<600,acceptDownloads:true});
  const page=await context.newPage();
  page.on('pageerror',error=>errors.push(error.message));
  return {page,context};
};
const clickAction=(page,name)=>page.locator(`[data-action="${name}"]:visible`).first().click();
async function open(page,id) {
  await page.goto(base+'#/tool/'+id);
  await page.locator('.tool-heading h1').filter({hasText:toolsList.find(tool=>tool.id===id).name}).waitFor();
}
const contains=async(page,selector,expected)=>assert.match(await page.locator(selector).first().innerText(),expected);
async function bounds(page,width) {
  const geometry=await page.evaluate(()=>{
    const header=document.querySelector('.topbar').getBoundingClientRect();
    const search=document.querySelector('.search-box').getBoundingClientRect();
    const actions=[...document.querySelectorAll('.header-actions .icon-button')].filter(el=>el.getClientRects().length).map(el=>el.getBoundingClientRect());
    const nav=[...document.querySelectorAll('.mobile-nav .navlink')].filter(el=>el.getClientRects().length).map(el=>el.getBoundingClientRect());
    return {scrollWidth:document.documentElement.scrollWidth, viewport:innerWidth, headerRight:header.right,searchRight:search.right,
      actionLeft:actions[0].left,lastRight:actions.at(-1).right,navBounds:nav.map(el=>[el.left,el.right,el.height])};
  });
  assert.equal(geometry.scrollWidth,geometry.viewport,`horizontal overflow at ${width}px`);
  assert.ok(geometry.searchRight<=geometry.actionLeft && geometry.lastRight<=geometry.headerRight,`header collision at ${width}px`);
  for (const [left,right,height] of geometry.navBounds) assert.ok(left>=0&&right<=width&&height>=44,`mobile navigation at ${width}px`);
}

try {
  for (const width of sizes) {
    const {page,context}=await pageFor(width);
    await page.goto(base);
    await page.locator('.hero h1').waitFor();
    await bounds(page,width);
    assert.equal(await page.locator('#quick-input').getAttribute('inputmode'),'decimal');
    await contains(page,'#quick-output',/30\.25/);
    await open(page,'glass');
    await bounds(page,width);
    assert.equal(await page.locator('[data-key="width"]').getAttribute('inputmode'),'decimal');
    assert.equal(await page.locator('[data-key="quantity"]').getAttribute('inputmode'),'numeric');
    await page.locator('[data-key="width"]').fill('1500');
    await contains(page,'.result-row:first-child',/171\.5175/);
    if (width<768) {
      const box=await page.locator('#mobile-result').boundingBox();
      const nav=await page.locator('#mobile-nav').boundingBox();
      assert.ok(box.y+box.height<=nav.y,`result overlap at ${width}px`);
      await page.locator('[data-key="width"]').fill('1500');
      await page.locator('[data-key="width"]').press('End');
      await page.locator('[data-action="numeric-key"][data-id="+"]').click();
      await page.locator('[data-key="width"]').press('1');
      await contains(page,'.result-row:first-child',/171\.6318/);
    }
    await open(page,'unit-area');
    await bounds(page,width);
    await open(page,'rc-column');
    await bounds(page,width);
    await contains(page,'.result-row:first-child',/12\.6/);
    await context.close();
    checks.add(width+'px 首頁、玻璃、面積、RC 柱');
  }
  const {page,context}=await pageFor(1366);
  await page.goto(base);
  await page.locator('#search').fill('D16');
  await page.locator('#search').press('Enter');
  await page.locator('.tool-heading h1').filter({hasText:'鋼筋'}).waitFor();
  await contains(page,'.result-values',/15\.9/);
  await clickAction(page,'duplicate-row');
  await contains(page,'.batch-panel tfoot',/187\.2/);
  await page.locator('[data-action="remove-row"]').last().click();
  await contains(page,'.batch-panel tfoot',/93\.6/);
  checks.add('全域搜尋、鋼筋批次與公稱規格');

  await open(page,'glass');
  await page.locator('.star-button').click();
  await clickAction(page,'paste');
  await page.locator('#paste-form textarea').fill('W2\t900\t1500\t8\t2\tmm\nW3\t1200\t1000\t6\t2\tmm');
  await page.locator('#paste-form button[type=submit]').click();
  assert.equal(await page.locator('.batch-panel tbody tr').count(),3);
  await page.locator('.advanced summary').click();
  await page.locator('[data-key="density"]').fill('2600');
  await page.locator('[data-key="kind"]').selectOption('複層玻璃');
  await page.locator('[data-key="layers"]').fill('6+6');
  await contains(page,'.result-values',/84\.24/);
  const batchCsvPromise=page.waitForEvent('download');
  await clickAction(page,'csv-batch');
  assert.match((await batchCsvPromise).suggestedFilename(),/批次\.csv/);
  await clickAction(page,'save-record');
  await page.locator('#save-form [name=name]').fill('測試窗戶');
  await page.locator('#save-form [name=project]').fill('A 工程');
  await page.locator('#save-form [name=notes]').fill('依實際玻璃層厚');
  await page.locator('#save-form button[type=submit]').click();
  await page.goto(base+'#/history');
  await contains(page,'.record-open',/測試窗戶/);
  await clickAction(page,'open-record');
  await page.locator('.tool-heading h1').filter({hasText:'玻璃'}).waitFor();
  assert.equal(await page.locator('.batch-panel tbody tr').count(),3);
  assert.equal(await page.locator('[data-key="kind"]').inputValue(),'複層玻璃');
  checks.add('玻璃 Excel 貼上、分層重量、批次 CSV、紀錄回放');

  await open(page,'unit-area');
  await page.locator('#unit-value-1').fill('36');
  assert.equal(await page.locator('#unit-value-0').inputValue(),'119.0083');
  await clickAction(page,'unit-swap');
  assert.equal(await page.locator('#unit-from').inputValue(),'坪');
  assert.equal(await page.locator('#unit-value-0').inputValue(),'36');
  await page.locator('.display-units summary').click();
  await page.locator('[data-unit-pref="甲"]').uncheck();
  assert.equal(await page.locator('.result-row').filter({hasText:/^甲/}).count(),0);
  await page.locator('#unit-value-0').fill('1/0');
  await contains(page,'.error-message',/除數不可為零/);
  assert.equal(await page.getByText('Infinity',{exact:true}).count(),0);
  await clickAction(page,'reset');
  checks.add('雙向換算、單位互換、顯示偏好、除零處理');

  await open(page,'price');
  await clickAction(page,'new-row');
  await page.locator('#quote-form [name=id]').fill('玻璃行');
  await page.locator('#quote-form [name=value]').fill('500');
  await page.locator('#quote-form button[type=submit]').click();
  await contains(page,'.batch-panel tbody',/5,445/);
  await page.locator('[data-key="to"]').selectOption('元/坪');
  await contains(page,'.batch-panel tbody',/18,000/);
  checks.add('廠商報價自動以統一單位比較');

  await open(page,'rc-column');
  await page.locator('[data-action="mode"][data-id="diagram"]').click();
  assert.equal(await page.locator('.diagram-rebar').count(),0);
  await page.locator('[data-layer="rebar"]').check();
  assert.ok(await page.locator('.diagram-rebar').count()>0);
  await page.locator('[data-action="mode"][data-id="formula"]').click();
  assert.equal(await page.locator('#formula-panel').getAttribute('open'),'');
  await contains(page,'#formula-panel',/84|模板/);
  checks.add('RC 圖層與公式展開');

  for (const tool of toolsList) {
    await open(page,tool.id);
    if(tool.type==='pipe') {
      await page.locator('#pipe-query').fill('四分管');
      await contains(page,'#pipe-rows',/21\.3/);
    } else {
      assert.equal(await page.locator('.error-message').count(),0,tool.id);
      assert.ok(await page.locator('.result-row').count()>0,tool.id);
    }
  }
  checks.add(`${toolsList.length} 項註冊工具正常入口`);
  await clickAction(page,'settings');
  await contains(page,'#dialog',/訪客可使用全部計算工具/);
  const backupPromise=page.waitForEvent('download');
  await clickAction(page,'export-json');
  const backup=await backupPromise;
  assert.match(backup.suggestedFilename(),/\.json$/);
  await page.locator('#backup-file').setInputFiles(await backup.path());
  await clickAction(page,'confirm-import');
  await clickAction(page,'theme');
  await page.reload();
  assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
  await page.goto(base+'#/favorites');
  await page.locator('.tool-card').filter({hasText:'玻璃才數'}).waitFor();
  checks.add('JSON 備份還原、收藏與深色模式重載');

  await page.evaluate(async()=>{
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) await new Promise(resolve=>navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true}));
  });
  await context.setOffline(true);
  await page.reload();
  await page.locator('.tool-card').filter({hasText:'玻璃才數'}).waitFor();
  await open(page,'glass');
  await contains(page,'.result-values',/252/);
  await page.locator('[data-key="quantity"]').fill('1');
  await contains(page,'.result-values',/50\.4/);
  checks.add('Service Worker 斷網後重載、路由與實際運算');
  await context.close();
  assert.deepEqual(errors,[]);
  console.log([...checks].map(check=>'✓ '+check).join('\n'));
} finally {await browser.close();}
