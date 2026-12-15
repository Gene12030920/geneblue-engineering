const units = entries => entries.map(([id, factor, label = id, offset = 0]) => ({id, label, factor, offset}));
export const footTW = 10 / 33;
export const unitsByGroup = {
  length: {name: '長度換算', base: 'm', icon: 'ruler', keys: 'length 公尺 公分 毫米 英吋 台尺 尺 cm mm feet inch', units: units([
    ['mm', .001], ['cm', .01], ['m', 1], ['km', 1000], ['台尺', footTW], ['台寸', footTW / 10], ['台分', footTW / 100], ['in', .0254, '英寸'], ['ft', .3048, '英尺'], ['yd', .9144, '碼'], ['mi', 1609.344, '英里']
  ])},
  area: {name: '面積換算', base: 'm²', icon: 'area', keys: 'area 平方公尺 坪數 玻璃才數 平方米 土地 sqm', units: units([
    ['mm²', 1e-6], ['cm²', 1e-4], ['m²', 1], ['km²', 1e6], ['坪', 400 / 121], ['才', 100 / 1089], ['平方台尺', 100 / 1089], ['ft²', .09290304, '平方英尺'], ['ha', 1e4, '公頃'], ['a', 100, '公畝'], ['甲', 2934 * 400 / 121], ['分', 293.4 * 400 / 121], ['厘', 29.34 * 400 / 121]
  ])},
  volume: {name: '體積換算', base: 'm³', icon: 'cube', keys: 'volume 公升 立方公尺 水 容積', units: units([
    ['mm³', 1e-9], ['cm³', 1e-6], ['m³', 1], ['L', .001], ['mL', 1e-6], ['ft³', .028316846592, '立方英尺'], ['yd³', .764554857984, '立方碼'], ['立方台尺', footTW ** 3]
  ])},
  mass: {name: '質量換算', base: 'kg', icon: 'weight', keys: 'mass weight 重量 公斤 公噸 台斤 磅', units: units([
    ['mg', 1e-6], ['g', .001], ['kg', 1], ['t', 1000, '公噸'], ['台斤', .6], ['台兩', .0375], ['lb', .45359237], ['oz', .028349523125]
  ])},
  pressure: {name: '壓力與強度換算', base: 'MPa', icon: 'gauge', keys: 'pressure concrete psi MPa kgf/cm2 材料強度', units: units([
    ['Pa', 1e-6], ['kPa', .001], ['MPa', 1], ['GPa', 1000], ['kgf/cm²', .0980665], ['kgf/m²', .00000980665], ['N/mm²', 1], ['kN/m²', .001], ['bar', .1], ['psi', .006894757293168]
  ])},
  force: {name: '力量換算', base: 'N', icon: 'bolt', keys: 'force 牛頓 tf', units: units([['N', 1], ['kN', 1000], ['kgf', 9.80665], ['tf', 9806.65], ['lbf', 4.4482216152605]])},
  angle: {name: '角度與坡度換算', base: '度', icon: 'slope', keys: 'angle slope 斜率 角度 坡度 百分比 角度 deg rad', units: units([['度', 1], ['rad', 180 / Math.PI, '弧度'], ['%', 1, '百分比'], ['‰', 1, '千分比'], ['1:N', 1]])},
  flow: {name: '流量換算', base: 'm³/s', icon: 'drop', keys: 'flow 水流 排水', units: units([['L/s', .001], ['L/min', .001 / 60], ['m³/s', 1], ['m³/min', 1 / 60], ['m³/h', 1 / 3600]])},
  power: {name: '功率換算', base: 'W', icon: 'bolt', keys: 'power 瓦 馬力 hp', units: units([['W', 1], ['kW', 1000], ['MW', 1e6], ['hp', 745.6998715822702, '英制馬力'], ['PS', 735.49875, '米制馬力']])},
  temperature: {name: '溫度換算', base: 'K', icon: 'gauge', keys: 'temperature 攝氏 華氏 kelvin', units: units([['°C', 1, '°C', 273.15], ['°F', 5 / 9, '°F', 459.67 * 5 / 9], ['K', 1]])},
  speed: {name: '速度換算', base: 'm/s', icon: 'gauge', keys: 'speed 時速', units: units([['m/s', 1], ['km/h', 1 / 3.6], ['mph', .44704]])},
  density: {name: '密度換算', base: 'kg/m³', icon: 'layers', keys: 'density 比重 容重', units: units([['kg/m³', 1], ['g/cm³', 1000], ['t/m³', 1000]])}
};

export const strengthChoices = [140, 175, 210, 245, 280, 315, 350, 420, 490, 560];
export const lengthFactors = {mm: .001, cm: .01, m: 1, 台尺: footTW};
