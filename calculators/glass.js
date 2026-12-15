import {ceilStep, count, finite, fraction, nonnegative, positive} from './math.js';
import {metres} from './conversion.js';
import {footTW} from '../data/units.js';

export const glassKinds = ['普通玻璃', '強化玻璃', '膠合玻璃', '複層玻璃', 'Low-E玻璃', '烤漆玻璃', '鏡面玻璃', '自訂'];
export const glassModes = {exact: '精確計算', piece: '每片才數進位', total: '總才數進位', sides: '長寬分別進位'};
export const glassDefaults = {
  id: 'W1', kind: '普通玻璃', width: '1200', height: '2100', unit: 'mm', thickness: '8', layers: '5+5', quantity: '5',
  density: '2500', price: '500', waste: '0', basis: 'tw', customBasis: '10.89', mode: 'exact', step: '1', minimum: '0',
  processing: '0', edge: '0', holes: '0', holePrice: '0', shipping: '0', mounting: '0', tax: '5', compare: true, layered: false
};

export function glass(row) {
  const width = metres(positive(row.width, '寬度'), row.unit);
  const height = metres(positive(row.height, '高度'), row.unit);
  const quantity = count(row.quantity, '片數');
  const layered = row.layered || ['膠合玻璃', '複層玻璃'].includes(row.kind);
  const layers = layered ? String(row.layers).split(/[+,，、]/).map((item, index) => positive(item.trim(), `玻璃層 ${index + 1} 厚度`))
    : [positive(row.thickness, '厚度')];
  if (layered && layers.length < 2) throw Error('請分別輸入至少兩層玻璃厚度，例如 5+5。');
  const thickness = layers.reduce((sum, layer) => finite(sum + layer), 0);
  const density = positive(row.density, '密度');
  const price = nonnegative(row.price, '每才單價');
  const step = positive(row.step, '進位級距');
  const minimum = nonnegative(row.minimum, '每片最低計價才數');
  const loss = fraction(row.waste, '損耗率');
  const tax = fraction(row.tax, '稅率');
  const side = row.basis === 'cm30' ? .3 : row.basis === 'custom' ? 1 / Math.sqrt(positive(row.customBasis, '自訂才／m²')) : footTW;
  const factor = 1 / side ** 2;
  const area = width * height;
  const totalArea = area * quantity;
  const eachCai = area * factor;
  const rawBill = Math.max(eachCai * (1 + loss), minimum);
  const bills = {
    exact: rawBill * quantity,
    piece: ceilStep(rawBill, step) * quantity,
    total: ceilStep(rawBill * quantity, step),
    sides: Math.max(ceilStep(width / side, step) * ceilStep(height / side, step) * (1 + loss), minimum) * quantity
  };
  const bill = bills[row.mode];
  if (bill === undefined) throw Error('請選擇計價方式。');
  const eachWeight = area * (thickness / 1000) * density;
  const edgeLength = 2 * (width + height) * quantity;
  const fees = {
    material: bill * price,
    processing: nonnegative(row.processing, '每片加工費') * quantity,
    edge: edgeLength * nonnegative(row.edge, '每公尺磨邊費'),
    holes: count(row.holes, '每片孔數', 0) * nonnegative(row.holePrice, '每孔費用') * quantity,
    shipping: nonnegative(row.shipping, '搬運費'),
    mounting: nonnegative(row.mounting, '安裝費')
  };
  const subtotal = Object.values(fees).reduce((sum, fee) => sum + fee, 0);
  const gross = subtotal * (1 + tax);
  const values = [
    ['實際總才數', eachCai * quantity, '才'], ['實際總面積', totalArea, 'm²'], ['實際總重量', eachWeight * quantity, 'kg'],
    ['計價總才數', bill, '才'], ['單片面積', area, 'm²'], ['單片才數', eachCai, '才'], ['單片重量', eachWeight, 'kg'],
    ['四周磨邊總長', edgeLength, 'm'], ['材料費', fees.material, '元'], ['加工費', fees.processing, '元'], ['磨邊費', fees.edge, '元'],
    ['鑽孔費', fees.holes, '元'], ['搬運費', fees.shipping, '元'], ['安裝費', fees.mounting, '元'],
    ['未稅總價', subtotal, '元'], ['含稅總價', gross, '元'], ['含稅每平方公尺', gross / totalArea, '元/m²']
  ];
  return {
    values, bills, price, factor, diagram: {kind: 'glass', width, height, thickness, layers},
    detail: [
      `尺寸換算 = ${row.width} × ${row.height} ${row.unit} → ${width} m × ${height} m。`,
      `總面積 = ${width} × ${height} × ${quantity} = ${totalArea} m²；實際才數 = 總面積 × ${Number(factor.toPrecision(12))}。`,
      `總重量 = ${totalArea} × (${layers.join(' + ')}) ÷ 1000 × ${density} kg/m³；採各玻璃層厚度，磨邊與重量以實際片數計。`,
      `計價單片基準 = max(單片才 × (1 + ${loss}), ${minimum})。四種比較採同一損耗與最低計價。長寬模式先以級距 ${step}（邊長單位）分別進位再相乘。`,
      `含稅總價 = (計價才數 × ${price} + 各項費用) × (1 + ${tax})。`
    ]
  };
}

export function parseGlassPaste(text, defaults = glassDefaults) {
  const rows = String(text).trim().split(/\r?\n/).filter(line => line.trim()).map((line) => line.split('\t').map(cell => cell.trim()));
  if (!rows.length) throw Error('請先貼上 Excel 表格。');
  const aliases = {
    編號: 'id', 玻璃編號: 'id', 門窗編號: 'id', id: 'id', 種類: 'kind', 寬: 'width', 寬度: 'width', width: 'width',
    高: 'height', 高度: 'height', height: 'height', 厚: 'thickness', 厚度: 'thickness', thickness: 'thickness',
    片數: 'quantity', 數量: 'quantity', quantity: 'quantity', 單位: 'unit', unit: 'unit', 每才單價: 'price', 損耗率: 'waste', 玻璃層厚: 'layers'
  };
  const header = rows[0].map(cell => aliases[cell.toLowerCase()]);
  const hasHeader = header.includes('width') && header.includes('height');
  const columns = hasHeader ? header : ['id', 'width', 'height', 'thickness', 'quantity', 'unit'];
  const records = hasHeader ? rows.slice(1) : rows;
  if (!records.length) throw Error('表頭下方需要至少一筆資料。');
  if (records.length > 250) throw Error('每次最多貼上 250 筆。');
  return records.map((cells, index) => {
    const line = index + (hasHeader ? 2 : 1);
    const entry = Object.fromEntries(columns.flatMap((key, i) => key && cells[i] ? [[key, cells[i]]] : []));
    if (!entry.width || !entry.height || (!hasHeader && cells.length > columns.length)) throw Error(`第 ${line} 列格式有誤，需包含寬度與高度。`);
    const row = {...defaults, id: 'W' + (index + 1), ...entry};
    try { glass(row).values.forEach(([, value]) => finite(value)); }
    catch (error) { throw Error(`第 ${line} 列｜${error.message}`); }
    return row;
  });
}
