export function expression(input) {
  const source = String(input ?? '').trim().replaceAll('×', '*').replaceAll('÷', '/').replaceAll('−', '-').replace(/(?<=\d),(?=\d{3}(?!\d))/g, '');
  if (!source || source.length > 200) throw Error('請輸入數值或四則算式。');
  const tokens = source.match(/(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?|[()+*/-]|\S/gi) ?? [];
  let index = 0;
  function atom() {
    const token = tokens[index++];
    if (token === '-' || token === '+') return (token === '-' ? -1 : 1) * atom();
    if (token === '(') {
      const value = sum();
      if (tokens[index++] !== ')') throw Error('請檢查括號是否成對。');
      return value;
    }
    if (!token || !/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(token)) throw Error('請檢查數字與四則算式。');
    return finite(Number(token));
  }
  function product() {
    let value = atom();
    while (['*', '/'].includes(tokens[index])) {
      const op = tokens[index++];
      const right = atom();
      if (op === '/' && right === 0) throw Error('除數不可為零。');
      value = finite(op === '*' ? value * right : value / right);
    }
    return value;
  }
  function sum() {
    let value = product();
    while (['+', '-'].includes(tokens[index])) {
      const op = tokens[index++];
      const right = product();
      value = finite(op === '+' ? value + right : value - right);
    }
    return value;
  }
  const value = sum();
  if (index !== tokens.length) throw Error('請檢查數字與四則算式。');
  return finite(value);
}

export function finite(value) {
  if (!Number.isFinite(value)) throw Error('數值超出可計算範圍。');
  return value;
}

export function number(input, label, {min = -Infinity, max = Infinity, integer = false} = {}) {
  let value;
  try { value = expression(input); }
  catch (error) { throw Error(label + '｜' + error.message); }
  if (value < min || value > max || (integer && !Number.isSafeInteger(value))) throw Error(label + '超出允許範圍。');
  return value;
}

export const positive = (input, label) => number(input, label, {min: Number.MIN_VALUE});
export const nonnegative = (input, label) => number(input, label, {min: 0});
export const count = (input, label, min = 1) => number(input, label, {min, integer: true});
export const fraction = (input, label) => nonnegative(input, label) / 100;

export function ceilStep(value, step = 1) {
  const multiple = finite(value / step);
  const whole = Math.round(multiple);
  const close = whole !== 0 && Math.abs(multiple - whole) <= Number.EPSILON * Math.abs(multiple) * 4;
  return finite((close ? whole : Math.ceil(multiple)) * step);
}

export function format(value, options = {}) {
  if (typeof value !== 'number') return String(value ?? '—');
  if (!Number.isFinite(value)) return '—';
  const {digits = 4, grouping = true, rounding = 'halfExpand'} = options;
  const roundingMode = ['halfExpand', 'halfEven', 'ceil', 'floor', 'trunc'].includes(rounding) ? rounding : 'halfExpand';
  const normalized = Object.is(value, -0) ? 0 : value;
  if (options.scientific && (Math.abs(value) >= 1e13 || (value && Math.abs(value) < 10 ** -digits))) return normalized.toExponential(Math.min(digits, 8));
  const settings = {maximumFractionDigits: digits, useGrouping: grouping, roundingMode};
  const formatter = new Intl.NumberFormat('zh-TW', settings);
  if (roundingMode !== 'halfExpand' && !formatter.resolvedOptions().roundingMode) {
    const shift = (n, places) => {
      const [base, exponent = '0'] = n.toString().split('e');
      return Number(base + 'e' + (Number(exponent) + places));
    };
    const scaled = shift(normalized, digits);
    if (Number.isFinite(scaled) && Math.abs(scaled) < Number.MAX_SAFE_INTEGER) {
      const midpoint = Math.floor(scaled);
      const rounded = roundingMode === 'halfEven'
        ? (scaled - midpoint === 0.5 && midpoint % 2 === 0 ? midpoint : Math.round(scaled))
        : Math[roundingMode](scaled);
      return formatter.format(shift(rounded || 0, -digits));
    }
  }
  const result = formatter.format(normalized);
  return result === '-0' ? '0' : result;
}
