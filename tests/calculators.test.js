import test from 'node:test';
import assert from 'node:assert/strict';
import {ceilStep,expression,format} from '../calculators/math.js';
import {convert} from '../calculators/conversion.js';
import {glass,glassDefaults,parseGlassPaste} from '../calculators/glass.js';
import {bar,caiMaterial,earth,elevation,material,rc,scale,slope,steel,strength,tile} from '../calculators/engineering.js';
import {convertPrice,priceEstimate} from '../calculators/price.js';
import {unitsByGroup} from '../data/units.js';
import {defaultsFor,findTools,registry,toolsList} from '../scripts/registry.js';
import {decodeState,emptyState,LocalWorkspace} from '../scripts/storage.js';
import {validResult} from '../components/tool-view.js';

const close = (actual,expected,tolerance=1e-10) => assert.ok(Math.abs(actual-expected)<=tolerance,`${actual} differs from ${expected}`);
const value = (result,label)=>result.values.find(row=>row[0]===label)[1];
const sample = (id,update={})=>({...defaultsFor(registry[id]),...update});

test('1 坪 = 400/121 m²',()=>close(convert('area',1,'坪','m²'),400/121));
test('100 m² = 30.25 坪',()=>close(convert('area',100,'m²','坪'),30.25));
test('1 m² = 10.89 才',()=>close(convert('area',1,'m²','才'),10.89));
test('1 坪 = 36 才',()=>close(convert('area',1,'坪','才'),36));
test('1200 × 2100 mm 玻璃五片面積與才數',()=>{
  const actual=glass(glassDefaults);
  close(value(actual,'實際總面積'),12.6);
  close(value(actual,'實際總才數'),137.214);
});
test('8 mm 玻璃五片重量 252 kg',()=>close(value(glass(glassDefaults),'實際總重量'),252));
test('1 kgf/cm² = 0.0980665 MPa',()=>close(convert('pressure',1,'kgf/cm²','MPa'),.0980665));
test('280 kgf/cm² = 27.45862 MPa',()=>close(value(strength(sample('strength')),'MPa'),27.45862));
test('1 公噸 = 1000 kg',()=>assert.equal(convert('mass',1,'t','kg'),1000));
test('1:100 圖面 10 mm = 實際 1 m',()=>close(value(scale({...sample('scale'),ratio:'100'}),'實際尺寸'),1));
test('水平 10 m 高差 1 m = 10%',()=>close(value(slope(sample('slope')),'坡度'),10));
test('RC 柱 60×60 cm 高 350 cm 十支為 12.6 m³ / 84 m²',()=>{
  const actual=rc('column',sample('rc-column'));
  close(value(actual,'混凝土淨量'),12.6);
  close(value(actual,'模板總面積'),84);
});
test('500 元/才 = 5445 元/m²',()=>close(convertPrice(500,'area','元/才','元/m²'),5445));
test('1000×1000×10 mm 鋼板重量 78.5 kg',()=>close(value(steel(sample('steel')),'總重量'),78.5));
test('空白、零、負值、非法算式與除零',()=>{
  assert.throws(()=>expression(''),/輸入/);
  assert.throws(()=>expression('2/(1-1)'),/不可為零/);
  assert.throws(()=>expression('alert(1)'),/四則/);
  assert.throws(()=>expression('3 4'),/四則/);
  assert.throws(()=>expression('2(3)'),/四則/);
  assert.equal(expression('3 × (2-5) + 9'),0);
  assert.equal(expression('−(1,000 + .5)'),-1000.5);
  assert.throws(()=>glass({...glassDefaults,width:-1}),/範圍/);
  assert.throws(()=>steel(sample('steel',{length:0})),/範圍/);
  assert.equal(value(slope(sample('slope',{rise:'0'})),'坡度'),0);
});
test('極大和極小值、溢位與格式化',()=>{
  assert.throws(()=>expression('1e308 * 10'),/超出/);
  assert.throws(()=>validResult(steel(sample('steel',{length:'1e308',width:'1e308'}))),/超出/);
  close(convert('length','1e-200','m','mm'),1e-197,1e-210);
  assert.match(format(1e-200,{digits:4,scientific:true}),/e-200/);
  assert.equal(format(Infinity),'—');
  assert.equal(format(-0),'0');
});
test('各線性換算群組雙向換算與溫標',()=>{
  for (const [group,config] of Object.entries(unitsByGroup)) {
    if (group==='angle') continue;
    for (const unit of config.units) {
      const anchor=config.units[0].id;
      const original=123.45;
      close(convert(group,convert(group,original,anchor,unit.id),unit.id,anchor),original,1e-4);
    }
  }
  close(convert('temperature',32,'°F','°C'),0);
  close(convert('temperature',-459.67,'°F','K'),0);
  assert.throws(()=>convert('temperature','-274','°C','K'),/絕對零度/);
  close(convert('angle',10,'1:N','%'),10);
  assert.equal(convert('angle',0,'%','1:N'),null);
  assert.equal(convert('angle','1e-310','%','1:N'),null);
});
test('浮點進位、極小值與顯示捨入',()=>{
  close(ceilStep(.1+.2,.1),.3);
  assert.equal(ceilStep(1.000000000001),2);
  assert.equal(ceilStep(1e-30),1);
  assert.equal(format(2.5,{digits:0,rounding:'halfEven'}),'2');
  assert.equal(format(-2.5,{digits:0,rounding:'halfExpand'}),'-3');
});
test('玻璃各模式、30 cm 基準、損耗與最低計價',()=>{
  const expected={exact:137.214,piece:140,total:138,sides:140};
  for (const [mode,cai] of Object.entries(expected)) close(value(glass({...glassDefaults,mode}),'計價總才數'),cai);
  close(value(glass({...glassDefaults,basis:'cm30'}),'實際總才數'),140);
  close(value(glass({...glassDefaults,basis:'custom',customBasis:10}),'實際總才數'),126);
  close(value(glass({...glassDefaults,mode:'total',minimum:30,waste:5}),'計價總才數'),150);
});
test('複層玻璃採玻璃層厚，安裝重量與磨邊不含計價損耗',()=>{
  const actual=glass({...glassDefaults,kind:'複層玻璃',layers:'5+6',thickness:24,waste:50,mode:'piece',processing:10,holes:2,holePrice:2,edge:10});
  close(value(actual,'實際總重量'),346.5);
  close(value(actual,'四周磨邊總長'),33);
  close(value(actual,'加工費'),50);
  close(value(actual,'磨邊費'),330);
  close(value(actual,'鑽孔費'),20);
  assert.throws(()=>glass({...glassDefaults,kind:'複層玻璃',layers:'24'}),/至少兩層/);
});
test('Excel 貼上依表頭或固定欄序，錯誤列拒收',()=>{
  const rows=parseGlassPaste('編號\t寬度\t高度\t厚度\t片數\t單位\nW3\t900\t1600\t8\t2\tmm\nW4\t100\t120\t10\t3\tcm');
  assert.equal(rows.length,2);
  assert.equal(rows[1].unit,'cm');
  assert.equal(parseGlassPaste('W7\t800\t1000')[0].id,'W7');
  assert.throws(()=>parseGlassPaste('W7\t-10\t1000'),/第 1 列/);
});
test('鋼筋公稱直徑與含損耗逆推',()=>{
  const actual=bar(sample('rebar',{waste:'5',price:'20000',priceUnit:'t'}));
  close(value(actual,'公稱直徑'),15.9);
  close(value(actual,'公稱截面積'),198.6);
  assert.equal(value(actual,'每公斤單價'),20);
  for (const [grade,diameter,section,weight] of [['D13',12.7,126.7,.994],['D29',28.7,646.9,5.08],['D32',32.2,814.3,6.39],['D50',50.2,1979,15.5],['D57',57.3,2579,20.2]]) {
    const entry=bar(sample('rebar',{grade}));
    assert.equal(value(entry,'公稱直徑'),diameter);
    assert.equal(value(entry,'公稱截面積'),section);
    assert.equal(value(entry,'單位重量'),weight);
  }
  const reverse=bar(sample('rebar',{waste:'5',direction:'reverse',weight:value(actual,'含損耗重量')}));
  close(value(reverse,'總長度'),60);
});
test('RC 梁、版、牆扣除與模板',()=>{
  const beam=rc('beam',sample('rc-beam'));
  close(value(beam,'混凝土淨量'),.35*.45*6);
  close(value(beam,'模板總面積'),(.35+2*.45)*6);
  const slab=rc('slab',sample('rc-slab',{open:2,perimeter:6,side:true}));
  close(value(slab,'混凝土淨量'),25*.15);
  close(value(slab,'模板總面積'),25+21*.15+6*.15);
  const wall=rc('wall',sample('rc-wall'));
  close(value(wall,'混凝土扣除量'),.9*2.1*.2);
  close(value(wall,'開口側邊模板'),(2*2.1+.9)*.2);
  assert.throws(()=>rc('slab',sample('rc-slab',{open:28})),/不可大於/);
  assert.throws(()=>rc('wall',sample('rc-wall',{openCount:12})),/不可大於/);
  assert.throws(()=>rc('beam',sample('rc-beam',{slab:999})),/不可超過/);
});
test('坡度反求、零坡、負向與矛盾資料',()=>{
  const actual=slope({run:'',rise:'',length:'10',percent:'-10',angle:'',ratio:''});
  close(value(actual,'坡度'),-10);
  assert.ok(value(actual,'高差')<0);
  assert.equal(value(slope({run:'3',rise:'',length:'5',percent:'',angle:'',ratio:''}),'高差'),4);
  assert.equal(value(slope(sample('slope',{run:'1',rise:'1e-310'})),'垂直：水平'),'比例超出範圍');
  assert.throws(()=>slope(sample('slope',{percent:'20'})),/不一致/);
  assert.throws(()=>slope(sample('slope',{run:'',rise:'5',length:'4'})),/須大於/);
});
test('工程單價密度、尺寸、箱裝與含稅費用',()=>{
  close(convertPrice(2500,'density','元/m³','元/公噸',{density:2500}),1000);
  close(convertPrice(36,'piece','元/片','元/m²',{width:.6,length:.6}),100);
  close(convertPrice(144,'piece','元/箱','元/片',{box:4}),36);
  const actual=priceEstimate(sample('price',{value:'1050',to:'元/才',taxMode:'gross',quantity:'2',waste:'10',labor:'800',management:'10'}));
  close(value(actual,'未稅合計'),3300);
  close(value(actual,'含稅合計'),3465);
});
test('P1 材料、才數、高程、土方、磁磚',()=>{
  close(value(material(sample('material')),'材料重量'),2300);
  close(value(caiMaterial(sample('cai')),'實際總才數'),.9*.6*10.89);
  assert.throws(()=>caiMaterial(sample('cai',{material:'木材'})),/自訂材積才係數/);
  close(value(elevation(sample('elevation',{basis:-10,value:-2})),'絕對高程 EL'),-12);
  assert.equal(value(earth(sample('earth')),'運輸車次'),13);
  const actual=tile(sample('tile'));
  assert.equal(value(actual,'採購片數'),37);
  assert.equal(value(actual,'採購箱數'),10);
});
test('所有註冊公式的預設輸出有限，關鍵字可搜尋',()=>{
  for (const tool of toolsList.filter(tool=>tool.calculate)) validResult(tool.calculate(defaultsFor(tool)));
  for (const key of ['坪','才','玻璃','D16','鋼筋','模板','RC','MPa','坡度']) assert.ok(findTools(key).length,key);
  assert.equal(findTools('Ｄ１６')[0].id,'rebar');
});
test('備份資料保存、驗證、還原與清理非法欄位',()=>{
  const memory=new Map();
  const storage=new LocalWorkspace({getItem:key=>memory.get(key),setItem:(key,val)=>memory.set(key,val)});
  assert.deepEqual(storage.load(),emptyState());
  assert.throws(()=>decodeState({version:2}),/備份/);
  const stored={...emptyState(),favorites:['glass','glass'],records:[{id:'a',tool:'glass',date:'2025-01-03',data:{rows:[{width:'42'}],object:{bad:1}}}]};
  assert.equal(storage.save(stored),true);
  assert.deepEqual(storage.load().favorites,['glass']);
  assert.deepEqual(storage.load().records[0].data,{rows:[{width:'42'}]});
  assert.equal(new LocalWorkspace({setItem:()=>{throw Error('full');}}).save(stored),false);
});
