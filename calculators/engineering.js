import {ceilStep, count, finite, fraction, nonnegative, number, positive} from './math.js';
import {convert, metres} from './conversion.js';
import {lengthFactors} from '../data/units.js';
import {rebar, materials} from '../data/materials.js';

const result = (values, detail, diagram) => ({values, detail, diagram});
const dim = (input, label, unit) => metres(positive(input, label), unit);
const reduction = (whole, part, label) => {
  if (part > whole && part - whole > Number.EPSILON * whole * 4) throw Error(label + '不可大於原始數量。');
  return Math.max(0, whole - part);
};

export function steel(data) {
  const length = dim(data.length, '長度', data.unit);
  const width = dim(data.width, '寬度', data.unit);
  const thickness = dim(data.thickness, '厚度', data.thicknessUnit ?? 'mm');
  const quantity = count(data.quantity, '數量');
  const density = positive(data.density, '密度');
  const price = nonnegative(data.price, '每公斤單價');
  const area = length * width * quantity;
  const volume = area * thickness;
  const weight = volume * density;
  return result([['總重量',weight,'kg'],['總面積',area,'m²'],['總體積',volume,'m³'],['公噸',weight / 1000,'t'],['總價',weight * price,'元']],
    [`長寬與厚度換算為公尺 → ${length} × ${width} × ${thickness}。`, `體積 = ${length} × ${width} × ${thickness} × ${quantity}；重量 = 體積 × ${density}；總價 = 公斤 × ${price}。`]);
}

export function bar(data) {
  const spec = rebar[data.grade];
  if (!Array.isArray(spec)) throw Error('請選擇有效的鋼筋規格。');
  const [diameter, section, rate] = spec;
  const quantity = count(data.quantity, '支數');
  const loss = fraction(data.waste, '損耗率');
  const price = nonnegative(data.price, '單價') / (data.priceUnit === 't' ? 1000 : 1);
  const length = data.direction === 'reverse'
    ? nonnegative(data.weight, '採購重量') / rate / (1 + loss)
    : dim(data.length, '單支長度', data.unit) * quantity;
  const net = rate * length;
  const gross = net * (1 + loss);
  return result([['含損耗重量',gross,'kg'],['總長度',length,'m'],['淨重量',net,'kg'],['含損耗公噸',gross / 1000,'t'],['單支長度',length / quantity,'m'],
    ['公稱直徑',diameter,'mm'],['公稱截面積',section,'mm²'],['單位重量',rate,'kg/m'],['每公斤單價',price,'元/kg'],
    ['每公噸單價',price * 1000,'元/t'],['總價',gross * price,'元']],
    [`淨重量 = ${rate} kg/m × ${length} m；採購重量 = 淨重量 × (1 + ${loss})。`,
      '反推總長度 = 採購重量 ÷ 單位重量 ÷ (1 + 損耗率)。每公噸單價 = 每公斤單價 × 1000。']);
}

export function strength(data) {
  const input = nonnegative(data.value, '混凝土強度');
  return result([['MPa',convert('pressure',input,data.from,'MPa'),'MPa'],['kgf/cm²',convert('pressure',input,data.from,'kgf/cm²'),'kgf/cm²'],
    ['psi',convert('pressure',input,data.from,'psi'),'psi']], ['1 kgf/cm² = 0.0980665 MPa；1 psi ≈ 0.006894757293168 MPa。']);
}

export function scale(data) {
  const size = nonnegative(data.value, '尺寸');
  const ratio = positive(data.ratio, '比例分母');
  const power = data.measure === 'area' ? 2 : 1;
  const fromFactor = lengthFactors[data.from] ** power;
  const toFactor = lengthFactors[data.to] ** power;
  const multiplier = (data.direction === 'actual' ? ratio : 1 / ratio) ** power;
  const target = size * fromFactor * multiplier / toFactor;
  const targetRatio = positive(data.targetRatio, '目標比例分母');
  const suffix = power === 2 ? '²' : '';
  return result([[data.direction === 'actual' ? '實際尺寸' : '圖面尺寸',target,data.to + suffix],['圖面重繪倍率',ratio / targetRatio * 100,'%']],
    [`原始尺寸 = ${size} × ${fromFactor}（以 m${suffix} 表示）；乘上比例因子 ${multiplier} 後，再除以目標單位係數 ${toFactor}。`,
      '面積使用長度倍率的平方。列印請選實際大小或確認縮放比例，並以標註尺寸校對。']);
}

export function slope(data) {
  const raw = (key, label) => number(data[key], label);
  const runInput = data.run === '' ? null : positive(data.run, '水平距離');
  const riseInput = data.rise === '' ? null : raw('rise', '高差');
  const lengthInput = data.length === '' ? null : positive(data.length, '斜長');
  const grades = [];
  if (data.percent !== '') grades.push(raw('percent', '坡度') / 100);
  if (data.angle !== '') {
    const angle = raw('angle', '角度');
    if (Math.abs(angle) >= 90) throw Error('角度須介於 −90° 與 90° 之間。');
    grades.push(Math.tan(angle * Math.PI / 180));
  }
  if (data.ratio !== '') {
    const ratio = raw('ratio', '比例 N');
    if (ratio === 0) throw Error('比例 N 不可為零。');
    grades.push(finite(1 / ratio));
  }
  const g = grades[0];
  let run = runInput;
  let rise = riseInput;
  if (run === null && rise !== null && lengthInput !== null) {
    const relative = Math.abs(rise / lengthInput);
    if (relative >= 1) throw Error('斜長須大於絕對高差。');
    run = lengthInput * Math.sqrt((1 - relative) * (1 + relative));
  }
  if (g !== undefined) {
    if (run !== null && rise === null) rise = run * g;
    else if (run === null && rise !== null && g !== 0) run = rise / g;
    else if (run === null && rise === null && lengthInput !== null) {
      const norm = Math.hypot(1, g);
      run = lengthInput / norm;
      rise = lengthInput * (g / norm);
    }
  }
  if (rise === null && run !== null && lengthInput !== null) {
    if (lengthInput < run) throw Error('斜長不可小於水平距離。');
    const relative = run / lengthInput;
    rise = lengthInput * Math.sqrt((1 - relative) * (1 + relative));
  }
  if (run === null && rise === null && lengthInput === null && g !== undefined) {
    return slopeResult(null, null, null, g, grades);
  }
  if (!(run > 0) || rise === null) throw Error('請提供可求得水平距離與高差的已知條件。');
  const len = finite(Math.hypot(run,rise));
  if (lengthInput !== null && !agrees(len,lengthInput)) throw Error('已知尺寸彼此不一致。');
  return slopeResult(run, rise, len, finite(rise / run), grades);
}

const agrees = (a,b) => Math.abs(a-b) <= 1e-8 * Math.max(Math.abs(a),Math.abs(b),1);
function slopeResult(run,rise,length,grade,grades) {
  if (!grades.every(value => agrees(value, grade))) throw Error('已知坡度與尺寸或角度不一致。');
  const reciprocal = 1 / grade;
  const ratio = grade === 0 ? '水平' : Number.isFinite(reciprocal) ? `1:${Number(reciprocal.toPrecision(8))}` : '比例超出範圍';
  return result([['坡度',grade * 100,'%'],['角度',Math.atan(grade) * 180 / Math.PI,'°'],['垂直：水平',ratio,''],
    ['水平距離',run,'m'],['高差',rise,'m'],['斜長',length,'m']],
    [run === null ? '目前只有坡度資料，可換算比例與角度。加入任一長度後可得實際尺寸。' : `坡度百分比 = ${rise} ÷ ${run} × 100；斜長 = √(${run}² + ${rise}²)。`,
      '角度 = arctan(高差 ÷ 水平距離)；1:N 為垂直：水平（負高差以負 N 表示）。只有水平距離及斜長時以正高差推估。'],
    {kind:'slope', run:run ?? 1, rise:rise ?? grade, length});
}

export function rc(kind,data) {
  const n = count(data.quantity,'構件數量');
  const d = (key,label) => dim(data[key],label,data.unit);
  const d0 = (key,label) => metres(nonnegative(data[key],label),data.unit);
  const conversion = `每 1 ${data.unit} = ${lengthFactors[data.unit]} m；代入各式前將長度轉為公尺。共 ${n} 件。`;
  const note = '估算假設為矩形構件與可辨識開口。交接、搭接、梁柱重疊與契約扣除條件需另行核對。';
  let dimensions, original, deducted, form, extra, detail, openings;
  if (kind === 'column') {
    const w = d('width','柱寬'), z = d('depth','柱深'), h = d('height','柱高');
    const facesW = number(data.facesW,'寬面數',{min:0,max:2,integer:true});
    const facesZ = number(data.facesZ,'深面數',{min:0,max:2,integer:true});
    dimensions = [w,z,h];
    original = w*z*h*n;
    deducted = 0;
    form = (facesW*w + facesZ*z)*h*n;
    extra = [['四面全接觸模板',2*(w+z)*h*n,'m²'],['未接觸模板扣除',2*(w+z)*h*n-form,'m²']];
    detail = [`原始混凝土 = ${w} × ${z} × ${h} × ${n}；扣除 0 m³。`, `接觸模板 = (${facesW} × ${w} + ${facesZ} × ${z}) × ${h} × ${n}；四面模板 = 2 × (${w} + ${z}) × ${h} × ${n}。`];
  } else if (kind === 'beam') {
    const w = d('width','梁寬'), h = d('height','梁深'), l = d('length','梁長'), slab = d0('slab','樓板厚度');
    if (slab > h) throw Error('樓板厚度不可超過梁深。');
    const overlap = data.deduct ? slab : 0;
    dimensions = [l,w,h];
    original = w*h*l*n;
    deducted = w*overlap*l*n;
    form = (w+2*(h-overlap))*l*n;
    extra = [['底模面積',w*l*n,'m²'],['左側模面積',(h-overlap)*l*n,'m²'],['右側模面積',(h-overlap)*l*n,'m²'],['原始模板面積',(w+2*h)*l*n,'m²'],['重疊模板扣除',2*overlap*l*n,'m²']];
    detail = [`原始混凝土 = ${w} × ${h} × ${l} × ${n}；重疊扣除 = ${w} × ${overlap} × ${l} × ${n}。`,
      `底模 = ${w} × ${l} × ${n}；每側側模 = (${h} − ${overlap}) × ${l} × ${n}。梁端模板另計。`];
    if (overlap) openings = {mode:'beam', height:overlap};
  } else if (kind === 'slab') {
    const l = d('length','樓板長'), w = d('width','樓板寬'), t = d('thickness','樓板厚度');
    const open = nonnegative(data.open,'每片開口面積');
    const net = reduction(l*w,open,'開口面積');
    const outer = data.side ? 2*(l+w)*t*n : 0;
    const inner = open ? nonnegative(data.perimeter,'每片開口周長')*t*n : 0;
    dimensions = [l,w,t];
    original = l*w*t*n;
    deducted = open*t*n;
    form = net*n + outer + inner;
    if (open) openings = {mode:'slab', ratio:open/(l*w)};
    extra = [['原始底模',l*w*n,'m²'],['開口扣除',open*n,'m²'],['淨底模',net*n,'m²'],['外側模',outer,'m²'],['開口邊模',inner,'m²']];
    detail = [`原始混凝土 = ${l} × ${w} × ${t} × ${n}；開口混凝土扣除 = ${open} × ${t} × ${n}。`,
      `淨底模 = (${l} × ${w} − ${open}) × ${n}；外側模 = ${data.side ? 2*(l+w) : 0} × ${t} × ${n}；開口邊模 = ${open ? data.perimeter : 0} × ${t} × ${n}。`];
  } else if (kind === 'wall') {
    const l = d('length','牆長'), h = d('height','牆高'), t = d('thickness','牆厚');
    const q = count(data.openCount,'每面牆開口數',0);
    const w = q ? d('openWidth','開口寬度') : 0;
    const z = q ? d('openHeight','開口高度') : 0;
    if (w>l || z>h) throw Error('開口尺寸不可超過牆面尺寸。');
    const open = w*z*q;
    const net = reduction(l*h,open,'開口面積');
    const edges = (2*z + w*(data.openType === 'door' ? 1 : 2))*t*q*n;
    dimensions = [l,t,h];
    original = l*h*t*n;
    deducted = open*t*n;
    form = 2*net*n+edges;
    if (q) openings = {mode:'wall', ratio:open/(l*h), width:w, height:z, quantity:q, door:data.openType === 'door'};
    extra = [['原始單面模板',l*h*n,'m²'],['開口扣除（單面）',open*n,'m²'],['單面模板',net*n,'m²'],['雙面模板',2*net*n,'m²'],['開口側邊模板',edges,'m²']];
    detail = [`原始混凝土 = ${l} × ${h} × ${t} × ${n}；開口扣除 = ${w} × ${z} × ${q} × ${t} × ${n}。`,
      `單面模板 = (${l} × ${h} − ${open}) × ${n}；雙面 × 2。開口邊模 = (2 × ${z} + ${w} × ${data.openType === 'door' ? 1 : 2}) × ${t} × ${q} × ${n}。牆端及頂部模板另計。`];
  } else throw Error('請選擇有效的 RC 構件。');
  const net = reduction(original,deducted,'扣除量');
  return result([['混凝土淨量',net,'m³'],['模板總面積',form,'m²'],['混凝土原始量',original,'m³'],['混凝土扣除量',deducted,'m³'],...extra],
    [conversion,...detail,`最終混凝土量 = ${original} − ${deducted} = ${net} m³。`,note], {kind:'rc', member:kind, dimensions, openings});
}

export function material(data) {
  if (!Array.isArray(materials[data.material])) throw Error('請選擇有效的材料。');
  const [,condition,source] = materials[data.material];
  const density = positive(data.density,'密度');
  const value = nonnegative(data.value,'已知數值');
  const volume = data.direction === 'volume' ? value : value/density;
  return result([['材料重量',volume*density,'kg'],['材料體積',volume,'m³'],['重量（公噸）',volume*density/1000,'t']],
    [`重量 = 體積 × ${density}；體積 = 重量 ÷ ${density}。適用條件：${condition}`,source]);
}

export function tile(data) {
  const l = positive(data.length,'施工長度'), w = positive(data.width,'施工寬度');
  const tl = positive(data.tileLength,'磁磚長度')/1000, tw = positive(data.tileWidth,'磁磚寬度')/1000;
  const gap = nonnegative(data.gap,'縫寬')/1000;
  const loss = fraction(data.waste,'損耗率');
  const perBox = count(data.box,'每箱片數');
  const rows = ceilStep((l+gap)/(tl+gap)), cols = ceilStep((w+gap)/(tw+gap));
  const quantity = ceilStep(rows*cols*(1+loss));
  const boxes = ceilStep(quantity/perBox);
  return result([['採購片數',quantity,'片'],['採購箱數',boxes,'箱'],['施工面積',l*w,'m²'],['基準排列',rows*cols,'片'],['每片計價',quantity*nonnegative(data.piecePrice,'每片單價'),'元'],
    ['每箱計價',boxes*nonnegative(data.boxPrice,'每箱單價'),'元']],
    [`長向 = ⌈(${l} + ${gap}) ÷ (${tl} + ${gap})⌉ = ${rows}；寬向 = ⌈(${w} + ${gap}) ÷ (${tw} + ${gap})⌉ = ${cols}。`,
      `採購片數 = ⌈${rows} × ${cols} × (1 + ${loss})⌉；箱數 = ⌈片數 ÷ ${perBox}⌉。以直排概估，裁切餘料重用、錯縫與圖案需額外估算。`],
    {kind:'tile',rows,cols});
}

export function earth(data) {
  const input = nonnegative(data.volume,'已知土方');
  const bulking = positive(data.loose,'鬆方係數');
  const compaction = positive(data.compact,'壓實方係數');
  const truck = positive(data.truck,'車斗容積');
  const nature = input / ({nature:1,loose:bulking,compact:compaction}[data.mode]);
  const loose = nature * bulking;
  return result([['運輸車次',ceilStep(loose/truck),'車次'],['自然方',nature,'m³'],['鬆方',loose,'m³'],['壓實方',nature*compaction,'m³']],
    [`鬆方係數 = 鬆方 ÷ 自然方（${bulking}）；壓實方係數 = 壓實方 ÷ 自然方（${compaction}）。`, `車次 = ⌈${loose} ÷ ${truck}⌉，依鬆方運輸。載重限制與裝載效率需依車輛與現場確認。`]);
}

export function elevation(data) {
  const basis = number(data.basis,'基準高程');
  const input = number(data.value,'高程值');
  const absolute = data.mode === 'relative' ? basis + input : input;
  const relative = absolute - basis;
  const texts = String(data.floors).trim().split(/\s*[，,\n]\s*/).filter(Boolean);
  let current = absolute;
  const floors = texts.map((text,index) => [`樓層 ${index+1} FL`,current += number(text,`樓層 ${index+1} 層高`),'m']);
  return result([['絕對高程 EL',absolute,'m'],['相對高程／高程差',relative,'m'],[`基準 ${data.datum}`,basis,'m'],...floors],
    [`EL = 基準高程 ${basis} + 相對高程 ${relative}；高程差 = EL − 基準高程。`, '樓層 FL 以上一層高程加上層高逐層計算。GL、FL、EL 基準依專案定義。']);
}

export function caiMaterial(data) {
  const l = dim(data.length,'長度',data.unit), w = dim(data.width,'寬度',data.unit);
  const quantity = count(data.quantity,'數量');
  const volumeMode = ['木材','木板'].includes(data.material);
  const t = volumeMode ? dim(data.thickness,'厚度',data.unit) : 0;
  const factor = volumeMode ? positive(data.volumeBasis,'自訂材積才係數') : positive(data.areaBasis,'面積才係數');
  const actual = l*w*(volumeMode?t:1)*factor;
  const withWaste = Math.max(actual*(1+fraction(data.waste,'損耗率')),nonnegative(data.minimum,'每件最低量'));
  const step = positive(data.step,'進位級距');
  const bill = data.mode === 'each' ? ceilStep(withWaste,step)*quantity : data.mode === 'total' ? ceilStep(withWaste*quantity,step) : withWaste*quantity;
  const unit = volumeMode ? '材積才' : '面積才';
  return result([['實際總才數',actual*quantity,unit],['計價總才數',bill,unit],['總面積',l*w*quantity,'m²'],
    ...(volumeMode ? [['總材積',l*w*t*quantity,'m³'],['木料件數／張數',quantity,'件']] : []),
    ['材料費',bill*nonnegative(data.price,'單價'),'元']],
    [`換算後尺寸 = ${l} m × ${w} m${volumeMode ? ' × '+t+' m' : ''}；實際才數 = ${volumeMode ? '材積' : '面積'} × ${factor} × ${quantity}。`,
      '材積才定義依供應商，請核對係數。面積才與材積才使用各自的換算基準。']);
}
