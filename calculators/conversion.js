import {finite, number} from './math.js';
import {unitsByGroup, lengthFactors} from '../data/units.js';

export function metres(value, unit) {
  if (!Object.hasOwn(lengthFactors, unit)) throw Error('請選擇有效的長度單位。');
  return finite(value * lengthFactors[unit]);
}

export function convert(group, input, from, to) {
  const items = unitsByGroup[group]?.units ?? [];
  const a = items.find(unit => unit.id === from);
  const b = items.find(unit => unit.id === to);
  if (!a || !b) throw Error('請選擇有效的單位。');
  const value = number(input, '輸入數值');
  if (group !== 'angle') {
    const base = finite(value * a.factor + a.offset);
    if (group === 'temperature' && base < -1e-12) throw Error('溫度低於絕對零度。');
    return from === to ? value : finite(((group === 'temperature' && Math.abs(base) < 1e-12 ? 0 : base) - b.offset) / b.factor);
  }
  if (from === '1:N' && value === 0) throw Error('比例的水平項 N 不可為零。');
  const slopeUnits = ['%', '‰', '1:N'];
  const slope = from === '%' ? value / 100 : from === '‰' ? value / 1000 : from === '1:N' ? 1 / value : null;
  const degrees = slope === null ? value * a.factor : Math.atan(slope) * 180 / Math.PI;
  if (from === to) return value;
  if (!slopeUnits.includes(to)) return finite(degrees / b.factor);
  if (Math.abs(degrees) >= 90 && slope === null) return null;
  const gradient = slope ?? Math.tan(degrees * Math.PI / 180);
  if (to === '1:N') {
    const reciprocal = 1 / gradient;
    return Number.isFinite(reciprocal) ? reciprocal : null;
  }
  return finite(gradient * (to === '%' ? 100 : 1000));
}

export function conversionFormula(group, from, to) {
  if (group === 'angle') return '坡度比 = 高差 ÷ 水平距離 = tan(角度)；坡度百分比 = 坡度比 × 100；千分比 = 坡度比 × 1000；1:N 的 N = 1 ÷ 坡度比。角度換算以 π rad = 180° 為基準。';
  if (group === 'temperature') return 'K = °C + 273.15；°C = (°F − 32) × 5 ÷ 9。';
  const {units, base} = unitsByGroup[group];
  const a = units.find(unit => unit.id === from);
  const b = units.find(unit => unit.id === to);
  return `1 ${a.label} = ${a.factor} ${base}；1 ${b.label} = ${b.factor} ${base}。換算值 = 輸入值 × 來源係數 ÷ 目標係數。`;
}
