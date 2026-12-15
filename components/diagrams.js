import {esc,checked} from './html.js';
import {format} from '../calculators/math.js';
const fmt = n=>format(n,{digits:3,grouping:false,scientific:true});
const poly = (points,cls) => `<polygon class="${cls}" points="${points.map(p=>p.join(',')).join(' ')}"/>`;
const line = (a,b,cls='dim-line') => `<line class="${cls}" x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/>`;
const label = (x,y,t) => `<text x="${x}" y="${y}" text-anchor="middle">${esc(t)}</text>`;
const svg = (name,body) => `<svg class="diagram-svg" viewBox="0 0 340 212" role="img" aria-label="${name}"><defs><pattern id="diagram-grid" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M 16 0 H 0 V 16" class="diagram-grid" fill="none"/></pattern></defs><rect width="340" height="212" fill="url(#diagram-grid)"/>${body}</svg>`;

export function diagramView(data, flags) {
  if (!data) return '';
  if (data.kind === 'glass') {
    const ratio = data.width / data.height;
    const w = Math.max(14, Math.min(206,128*ratio)), h = Math.max(14,Math.min(128,206/ratio));
    const x = 159-w/2,y = 97-h/2;
    return svg('玻璃尺寸示意圖',`<rect class="diagram-glass" x="${x}" y="${y}" width="${w}" height="${h}" rx="2"/>${line([x,y+h+12],[x+w,y+h+12])}${line([x,y+h+7],[x,y+h+17])}${line([x+w,y+h+7],[x+w,y+h+17])}${label(159,y+h+23,fmt(data.width)+' m')}${line([x+w+12,y],[x+w+12,y+h])}${line([x+w+7,y],[x+w+17,y])}${line([x+w+7,y+h],[x+w+17,y+h])}${label(Math.min(x+w+45,304),97,fmt(data.height)+' m')}${label(159,201,'玻璃厚度 '+data.layers.map(fmt).join(' + ')+' mm')}`);
  }
  if (data.kind === 'slope') {
    const up = data.rise >= 0;
    const grade = Math.abs(data.rise / data.run);
    const height = data.rise === 0 ? 0 : Math.max(15,Math.min(110,185*grade));
    const x = 56,y = 150 - (up ? 0 : height), end = [254,y+(up?-height:height)];
    const base = [56,y],right = [254,y];
    return svg('坡度三角形示意圖',`${poly([base,right,end],'diagram-concrete')}${line(base,right)}${line(right,end)}${label(150,y+(up?22:-9),data.length===null?'水平距離':fmt(data.run)+' m 水平')}${label(293,(y+end[1])/2+4,data.length===null?'高差':fmt(data.rise)+' m')}${data.length===null?'':label(145,(y+end[1])/2-10,fmt(data.length)+' m 斜長')}`);
  }
  if (data.kind === 'tile') {
    const rows = Math.min(12,data.rows), cols = Math.min(12,data.cols);
    const w = Math.min(28,242/rows,144/cols);
    const x = (340-rows*w)/2,y = 22+(144-cols*w)/2;
    const cells = Array.from({length:rows*cols},(_,i)=>`<rect class="diagram-glass" x="${x+(i%rows)*w}" y="${y+Math.floor(i/rows)*w}" width="${w-2}" height="${w-2}"/>`).join('');
    return svg('磁磚直排示意圖',cells+label(170,190,`${data.rows} × ${data.cols} 片（示意最多 12 × 12）`));
  }
  const [w,d,h]=data.dimensions;
  const max = Math.max(w,d,h);
  const width = Math.max(32,158*w/max), depth = Math.max(12,58*d/max), height = Math.max(12,115*h/max);
  const a = [167-(width+depth)/2,147], b = [a[0]+width,a[1]], c = [b[0]+depth,b[1]-depth*.52], e = [a[0]+depth,a[1]-depth*.52];
  const top = p=>[p[0],p[1]-height];
  const front = [a,b,top(b),top(a)], side = [b,c,top(c),top(b)], surface = [top(a),top(b),top(c),top(e)];
  let body = flags.concrete ? poly(front,'diagram-concrete')+poly(side,'diagram-side')+poly(surface,'diagram-top') : '';
  if (flags.form) body += poly([a,b,[b[0],b[1]-8],[a[0],a[1]-8]],'diagram-form')+poly([b,c,[c[0],c[1]-8],[b[0],b[1]-8]],'diagram-form');
  if (flags.rebar) {
    body += [0.18,.42,.66,.85].map(t=>data.member==='column'
      ? line([a[0]+width*t,a[1]-6],[a[0]+width*t,a[1]-height+5],'diagram-rebar')
      : line([a[0]+5,a[1]-height*t],[b[0]-5,b[1]-height*t],'diagram-rebar')).join('');
  }
  if (flags.deduct && data.openings) {
    const opening = data.openings;
    if (opening.mode === 'beam') {
      const span = Math.min(height,Math.max(4,height*opening.height/h));
      body += poly([top(a),top(b),[b[0],b[1]-height+span],[a[0],a[1]-height+span]],'diagram-deduct');
    } else if (opening.mode === 'slab') {
      const factor = Math.max(.16,Math.min(1,Math.sqrt(opening.ratio)));
      const offset = (1-factor)/2;
      const uv = (u,v)=>[a[0]+width*u+depth*v,a[1]-height-depth*.52*v];
      body += poly([uv(offset,offset),uv(1-offset,offset),uv(1-offset,1-offset),uv(offset,1-offset)],'diagram-deduct');
    } else {
      const ow = Math.max(5,Math.min(width,width*opening.width/w));
      const oh = Math.max(5,Math.min(height,height*opening.height/h));
      const x = a[0]+(width-ow)/2;
      const y = a[1]-oh-(opening.door?0:(height-oh)/2);
      body += `<rect class="diagram-deduct" x="${x}" y="${y}" width="${ow}" height="${oh}"/>`;
    }
  }
  body += line([a[0],162],[b[0],162])+label((a[0]+b[0])/2,180,`長／寬 ${fmt(w)} m`);
  body += line([b[0]+15,b[1]+9],[c[0]+15,c[1]+9])+label((b[0]+c[0])/2+20,191,`深／寬 ${fmt(d)} m`);
  body += line([a[0]-11,a[1]],[a[0]-11,a[1]-height])+label(Math.max(34,a[0]-43),a[1]-height/2,`${fmt(h)} m`);
  return svg('RC 構件及模板示意圖',body);
}

export function diagramToggles(flags) {
  return `<div class="diagram-options">${[['concrete','混凝土'],['form','模板'],['rebar','鋼筋'],['deduct','扣除']].map(([key,label])=>`<label><input type="checkbox" data-layer="${key}"${checked(flags[key])}><i class="${key}"></i>${label}</label>`).join('')}</div>`;
}
