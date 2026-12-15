import {unitsByGroup} from '../data/units.js';
import {rebar, rebarSource, materials} from '../data/materials.js';
import {glass, glassDefaults, glassKinds, glassModes} from '../calculators/glass.js';
import {priceEstimate, priceGroups} from '../calculators/price.js';
import {bar, caiMaterial, earth, elevation, material, rc, scale, slope, steel, strength, tile} from '../calculators/engineering.js';

export const field = (key, label, initial = '', unit = '', options = {}) => ({key,label,initial,unit,...options});
const select = (key,label,initial,choices,options) => field(key,label,initial,'',{type:'select',choices,...options});
const checkbox = (key,label,initial = false,options) => field(key,label,initial,'',{type:'checkbox',...options});
const text = (key,label,initial,options) => field(key,label,initial,'',{type:'text',...options});
const when = (key, value) => data => data[key] === value;
const dimensions = ['mm','cm','m','台尺'];
const dimensionUnit = initial => select('unit','尺寸單位',initial,dimensions);
const qty = (initial = '1',label = '數量') => field('quantity',label,initial,'',{integer:true});
const rate = (key,label,initial = '0') => field(key,label,initial,'%');
const money = (key,label,initial = '0',unit = '元') => field(key,label,initial,unit);
const big = {advanced:true};
const loss = rate('waste','損耗率');
const scaleChoices = [1,5,10,20,25,30,50,75,100,150,200,300,500,1000].map(n=>[String(n),'1:'+n]);

const glassFields = [
  text('id','玻璃編號','W1'), select('kind','玻璃種類','普通玻璃',glassKinds), dimensionUnit('mm'),
  field('width','寬度','1200'), field('height','高度','2100'), qty('5','片數'),
  field('thickness','玻璃厚度','8','mm',{show:d=>!d.layered && !['膠合玻璃','複層玻璃'].includes(d.kind)}),
  text('layers','各玻璃層厚度','5+5',{placeholder:'例如 5+5（mm）',show:d=>d.layered || ['膠合玻璃','複層玻璃'].includes(d.kind)}),
  checkbox('layered','以多層玻璃計算',false,{...big,show:d=>!['膠合玻璃','複層玻璃'].includes(d.kind)}),
  money('price','每才單價','500','元／才'), loss,
  select('mode','計價方式','exact',Object.entries(glassModes)), checkbox('compare','比較各種計價方式',true),
  select('basis','才數基準','tw',[['tw','台尺（10.89 才/m²）'],['cm30','30 × 30 cm 簡算'],['custom','自訂基準']],big),
  field('customBasis','自訂每平方公尺才數','10.89','才/m²',{...big,show:when('basis','custom')}),
  field('step','進位級距','1','',{...big}), field('minimum','每片最低計價','0','才',big), field('density','玻璃密度','2500','kg/m³',big),
  {...money('processing','每片加工費'),...big}, {...money('edge','每公尺磨邊費'),...big}, field('holes','每片鑽孔數','0','孔',{...big,integer:true}),
  {...money('holePrice','每孔費用'),...big},{...money('shipping','搬運費'),...big},{...money('mounting','安裝費'),...big},{...rate('tax','稅率','5'),...big}
];

const rebarFields = [
  select('grade','鋼筋規格','D16',Object.keys(rebar)), select('direction','計算方向','forward',[['forward','長度 → 重量'],['reverse','重量 → 長度']]),
  field('length','單支長度','6','',{show:when('direction','forward')}), {...dimensionUnit('m'),show:when('direction','forward')}, qty('10','支數'),
  field('weight','含損耗重量','100','kg',{show:when('direction','reverse')}), loss,
  money('price','報價單價','0'), select('priceUnit','報價單位','kg',[['kg','元／公斤'],['t','元／公噸']])
];

const rcFields = {
  column: [field('width','柱寬','60'),field('depth','柱深','60'),field('height','柱高','350'),qty('10'),select('facesW','接觸模板寬面數','2',['0','1','2']),select('facesZ','接觸模板深面數','2',['0','1','2'])],
  beam: [field('width','梁寬','35'),field('height','梁深','60'),field('length','梁長','600'),field('slab','樓板厚度','15'),qty(),checkbox('deduct','扣除樓板重疊部分',true)],
  slab: [field('length','樓板長度','600'),field('width','樓板寬度','450'),field('thickness','樓板厚度','15'),field('open','每片開口面積','0','m²'),qty(),checkbox('side','計入外側模板'),field('perimeter','每片開口周長','0','m')],
  wall: [field('length','牆長','450'),field('height','牆高','300'),field('thickness','牆厚','20'),qty(),field('openWidth','開口寬度','90'),field('openHeight','開口高度','210'),field('openCount','每面牆開口數','1','',{integer:true}),select('openType','開口類型','door',[['door','門洞（底部省略）'],['window','窗洞（四邊）']])]
};

export const categories = [
  {id:'convert',name:'單位換算',nav:'單位換算',icon:'swap',color:'blue',desc:'長度、面積、體積與常用工程單位'},
  {id:'material',name:'材料計算',nav:'材料計算',icon:'layers',color:'teal',desc:'玻璃才數、鋼筋重量、鋼板與密度'},
  {id:'quantity',name:'工程數量',nav:'工程計算',icon:'cube',color:'purple',desc:'單價、圖面比例、坡度與施工估算'},
  {id:'learning',name:'工程學習',nav:'RC 圖解學習',icon:'book',color:'amber',desc:'RC 柱、梁、樓板、牆的數量圖解'}
];

export const toolsList = [
  ...Object.entries(unitsByGroup).map(([group,config]) => ({
    id:'unit-'+group, category:'convert', group, type:'unit', name:config.name, icon:config.icon,
    desc:config.units.slice(0,5).map(i=>i.label).join('、')+' 等', keys:config.keys+' '+config.units.map(x=>x.id+' '+x.label).join(' ')
  })),
  {id:'glass', category:'material', name:'玻璃才數計算', icon:'glass', color:'blue', desc:'面積、才數、重量與計價', keys:'glass glazing W1 強化 low-e 玻璃才數 才', fields:glassFields, defaults:glassDefaults, calculate:glass, batch:'glass', advice:'才數依所選基準與計價方式。重量以實際玻璃厚度及片數估算。'},
  {id:'rebar', category:'material', name:'鋼筋重量計算', icon:'rebar', color:'teal', desc:'公稱規格、重量與支數', keys:'rebar steel '+Object.keys(rebar).join(' '), fields:rebarFields, calculate:bar, batch:'rebar', source:rebarSource, advice:'公稱規格資料供估算。採購與驗收請依適用版 CNS 原文及廠商證明。'},
  {id:'strength',category:'material',name:'混凝土強度換算',icon:'gauge',color:'purple',desc:'MPa、kgf/cm² 與 psi',keys:'RC concrete fc fc′ MPa kgf/cm2 psi 抗壓 強度', fields:[field('value','強度數值','280'),select('from','輸入單位','kgf/cm²',['kgf/cm²','MPa','psi'])],calculate:strength, reference:'strength'},
  {id:'steel',category:'material',name:'鋼板重量計算',icon:'layers',color:'teal',desc:'鋼板體積、重量與金額',keys:'steel plate 鐵板',fields:[dimensionUnit('mm'),field('length','長度','1000'),field('width','寬度','1000'),field('thickness','厚度','10'),select('thicknessUnit','厚度單位','mm',dimensions),qty(),field('density','材質密度','7850','kg/m³'),money('price','每公斤單價','0','元/kg')],calculate:steel},
  {id:'material',category:'material',name:'材料重量與密度',icon:'weight',desc:'常見材料密度與體積估算',keys:'density mass 材料資料庫 容重 比重 '+Object.keys(materials).join(' '),
    fields:[select('material','選擇材料','普通混凝土',Object.keys(materials)),select('direction','計算方向','volume',[['volume','體積 → 重量'],['weight','重量 → 體積']]),field('value','已知數值','1'),field('density','參考或自訂密度','2300','kg/m³')],calculate:material,reference:'material'},
  {id:'cai',category:'material',name:'材料才數計算',icon:'area',desc:'鏡子、石材、鋁窗與木材',keys:'鏡子 石材 鋁窗 木板 才 材積 area',
    fields:[select('material','材料','鏡子',['鏡子','石材','鋁窗','木材','木板']),dimensionUnit('cm'),field('length','長度','90'),field('width','寬度','60'),
      field('thickness','厚度','2','',{show:d=>['木材','木板'].includes(d.material)}),qty(),field('areaBasis','面積才係數','10.89','才/m²',{show:d=>!['木材','木板'].includes(d.material)}),
      field('volumeBasis','自訂材積才係數','','才/m³',{show:d=>['木材','木板'].includes(d.material)}),select('mode','計價方式','exact',[['exact','精確計算'],['each','每件進位'],['total','總量進位']]),
      field('step','進位級距','1'),field('minimum','每件最低計價量','0'),loss,money('price','每才單價')],calculate:caiMaterial},
  {id:'pipe',category:'material',name:'管徑對照表',icon:'pipe',desc:'英寸、分管、DN 與外徑',keys:'管路 pvc pipe schedule DN NPS 四分管 六分管',type:'pipe'},
  {id:'price',category:'quantity',name:'工程單價換算',icon:'receipt',color:'blue',desc:'統一報價單位與含稅比較',keys:'price cost 價格 報價 價目 成本 才 坪',
    fields:[select('group','換算類型','area',Object.entries(priceGroups).map(([id,g])=>[id,g.name])),money('value','原始單價','500'),
      select('from','原報價單位','元/才',d=>Object.keys(priceGroups[d.group].units)),select('to','目標報價單位','元/m²',d=>Object.keys(priceGroups[d.group].units)),
      select('taxMode','原報價稅別','net',[['net','未稅'],['gross','含稅']]),rate('tax','稅率','5'),qty('1','計價數量'),
      field('density','材料密度','2500','kg/m³',{show:when('group','density')}),field('width','片材寬度','0.6','m',{show:when('group','piece')}),
      field('length','片材長度','0.6','m',{show:when('group','piece')}),field('box','每箱片數','4','片',{integer:true,show:when('group','piece')}),
      {...loss,...big},{...money('labor','工資'),...big},{...rate('management','管理費率'),...big}], calculate:priceEstimate,batch:'price'},
  {id:'scale',category:'quantity',name:'CAD 圖面比例',icon:'scale',color:'purple',desc:'圖面、實際尺寸與縮放倍率',keys:'CAD scale 圖面 比例尺 1:100 列印',
    fields:[select('direction','計算方向','actual',[['actual','圖面 → 實際'],['drawing','實際 → 圖面']]),select('measure','計算項目','length',[['length','長度'],['area','面積']]),
      select('ratioPreset','原圖比例','100',[...scaleChoices,['custom','自訂比例']]),field('ratio','自訂比例 1:N','100','',{show:when('ratioPreset','custom')}),
      field('value','原始尺寸','10'),select('from','來源單位','mm',d=>dimensions.map(unit=>[unit,unit+(d.measure==='area'?'²':'')])),select('to','目標單位','m',d=>dimensions.map(unit=>[unit,unit+(d.measure==='area'?'²':'')])),
      field('targetRatio','重繪目標比例 1:N','50')],
    calculate:data=>scale({...data,ratio:data.ratioPreset==='custom'?data.ratio:data.ratioPreset}),
    advice:'面積模式使用對應平方單位。列印後用圖面標註尺寸確認比例。'},
  {id:'slope',category:'quantity',name:'坡度計算',icon:'slope',color:'amber',desc:'高差、坡度、角度與斜長',keys:'slope gradient 百分比 角度 斜率 1:N',
    fields:[field('run','水平距離','10','m'),field('rise','高差','1','m'),field('length','斜長','','m'),field('percent','坡度百分比','','%'),field('angle','角度','','°'),field('ratio','垂直與水平比 1:N','','N')],
    calculate:slope,advice:'填入足夠的已知條件，其餘可留空。負高差代表下降。'},
  {id:'elevation',category:'quantity',name:'高程計算',icon:'slope',desc:'基準標高與樓層累加',keys:'elevation GL FL EL 標高 層高 水準',
    fields:[select('datum','基準標示','GL',['GL','FL','EL']),field('basis','基準高程','100','m'),select('mode','已知高程種類','relative',[['relative','相對高程'],['absolute','絕對高程']]),field('value','已知高程','2.5','m'),text('floors','樓層高差（逗號分隔）','3.2,3.2,3.2')],calculate:elevation},
  {id:'tile',category:'quantity',name:'磁磚數量計算',icon:'area',desc:'面積、排列、片數與箱數',keys:'tile 磁磚 拼貼 地磚 瓷磚',
    fields:[field('length','施工長度','4','m'),field('width','施工寬度','3','m'),field('tileLength','磁磚長度','600','mm'),field('tileWidth','磁磚寬度','600','mm'),
      field('gap','縫寬','3','mm'),field('box','每箱片數','4','片',{integer:true}),rate('waste','損耗率','5'),money('piecePrice','每片單價'),money('boxPrice','每箱單價')],calculate:tile},
  {id:'earth',category:'quantity',name:'土方計算',icon:'truck',desc:'自然方、鬆方、壓實方與車次',keys:'earth excavation 挖方 填方 回填 鬆實係數',
    fields:[select('mode','已知方量','nature',[['nature','自然方'],['loose','鬆方'],['compact','壓實方']]),field('volume','已知體積','100','m³'),field('loose','鬆方 ÷ 自然方','1.25'),field('compact','壓實方 ÷ 自然方','0.9'),field('truck','車斗容量','10','m³')],calculate:earth},
  ...Object.entries(rcFields).map(([kind,fields])=>({
    id:'rc-'+kind, category:'learning', name:'RC '+({column:'柱',beam:'梁',slab:'樓板',wall:'牆'}[kind])+'數量計算', icon:'cube',
    desc:'混凝土、模板、扣除與圖解', keys:'rc '+kind+' 鋼筋混凝土 模板 數量計算 版',
    fields:[dimensionUnit('cm'),...fields], calculate:data=>rc(kind,data), learning:true, advice:'教學估算以矩形構件為基礎。正式計價與結算請核對圖說、規範與契約。'
  }))
];

export const registry = Object.fromEntries(toolsList.map(tool=>[tool.id,tool]));
export const featured = ['glass','rebar','strength','price','scale','slope'];

export function defaultsFor(tool) {
  if (tool.defaults) return {...tool.defaults};
  return Object.fromEntries((tool.fields ?? []).map(item=>[item.key,item.initial]));
}

const normalize = value => String(value).normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim();
export function findTools(query) {
  const terms = normalize(query).split(' ').filter(Boolean);
  if (!terms.length) return [];
  return toolsList.map(tool=>{
    const name = normalize(tool.name);
    const searchable = normalize([tool.name,tool.desc,tool.keys].join(' '));
    return [tool,terms.every(term=>searchable.includes(term)) ? (terms.every(term=>name.includes(term)) ? 2 : 1) : 0];
  }).filter(([,score])=>score).sort((a,b)=>b[1]-a[1]).map(([tool])=>tool);
}
