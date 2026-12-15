import {count, fraction, nonnegative, positive} from './math.js';
import {footTW} from '../data/units.js';

export const priceGroups = {
  area: {name: '面積單價', units: {'元/才': '才', '元/m²': 'm²', '元/坪': '坪'}},
  mass: {name: '重量單價', units: {'元/kg': 'kg', '元/公噸': '公噸'}},
  length: {name: '長度單價', units: {'元/m': 'm', '元/cm': 'cm', '元/台尺': '台尺'}},
  density: {name: '材積與重量', units: {'元/m³': 'm³', '元/公噸': '公噸'}},
  piece: {name: '片材與箱裝', units: {'元/片': '片', '元/m²': 'm²', '元/箱': '箱'}}
};

export function priceUnitSize(unit, group, context = {}) {
  const factors = {
    area: {'元/才': 100 / 1089, '元/m²': 1, '元/坪': 400 / 121},
    mass: {'元/kg': 1, '元/公噸': 1000},
    length: {'元/m': 1, '元/cm': .01, '元/台尺': footTW},
    density: {'元/m³': 1, '元/公噸': () => 1000 / positive(context.density, '密度')},
    piece: {'元/片': 1, '元/m²': () => 1 / (positive(context.width, '片材寬度') * positive(context.length, '片材長度')), '元/箱': () => count(context.box, '每箱片數')}
  };
  const factor = factors[group]?.[unit];
  if (factor === undefined) throw Error('請選擇有效的報價單位。');
  return typeof factor === 'function' ? factor() : factor;
}

export function convertPrice(value, group, from, to, context = {}) {
  return nonnegative(value, '報價') / priceUnitSize(from, group, context) * priceUnitSize(to, group, context);
}

export function priceEstimate(data) {
  const tax = fraction(data.tax, '稅率');
  const converted = convertPrice(data.value, data.group, data.from, data.to, data);
  const net = data.taxMode === 'gross' ? converted / (1 + tax) : converted;
  const quantity = nonnegative(data.quantity, '計價數量');
  const material = net * quantity;
  const waste = material * fraction(data.waste, '損耗率');
  const labor = nonnegative(data.labor, '工資');
  const management = (material + waste + labor) * fraction(data.management, '管理費率');
  const subtotal = material + waste + labor + management;
  return {
    values: [['換算後未稅單價', net, data.to], ['換算後含稅單價', net * (1 + tax), data.to], ['材料費', material, '元'],
      ['損耗費', waste, '元'], ['工資', labor, '元'], ['管理費', management, '元'], ['未稅合計', subtotal, '元'], ['含稅合計', subtotal * (1 + tax), '元']],
    detail: [`換算單價 = ${data.value} ÷ 來源每單位基準量 ${priceUnitSize(data.from, data.group, data)} × 目標每單位基準量 ${priceUnitSize(data.to, data.group, data)}。`,
      `材料費 = 未稅單價 × ${quantity}。損耗以材料費為基準，管理費以材料、損耗與工資合計為基準。含稅 = 未稅 × (1 + ${tax})。`]
  };
}
