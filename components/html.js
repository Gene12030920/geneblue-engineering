import {icon} from './icons.js';
export const esc = value => String(value ?? '').replace(/[&<>"']/g, char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
export const checked = value => value ? ' checked' : '';
export const optionList = (choices, current) => choices.map(item=>{
  const [value,label] = Array.isArray(item) ? item : [item,item];
  return `<option value="${esc(value)}"${String(value)===String(current)?' selected':''}>${esc(label)}</option>`;
}).join('');
export const button = (label, action, ico, classes = 'button', attrs = '') => `<button type="button" class="${classes}" data-action="${action}" ${attrs}>${ico?icon(ico,17):''}${label ? `<span>${label}</span>` : ''}</button>`;
export const badge = (ico,color='blue',size=20) => `<span class="iconbadge ${color}">${icon(ico,size)}</span>`;
export const titleRow = (title, right = '', subtitle = '') => `<div class="section-head"><div><h2>${title}</h2>${subtitle?'<p>'+subtitle+'</p>':''}</div>${right}</div>`;
export function formField(item, data) {
  const value = data[item.key];
  const label = esc(item.label);
  const key = esc(item.key);
  const hidden = item.show && !item.show(data) ? ' hidden' : '';
  if (item.type === 'checkbox') return `<label class="field check-field" data-field="${key}"${hidden}><input type="checkbox" data-key="${key}"${checked(value)}> <span>${label}</span></label>`;
  const options = typeof item.choices === 'function' ? item.choices(data) : item.choices;
  return `<label class="field" data-field="${key}"${hidden}><span>${label}</span><span class="input-wrap">${item.type === 'select'
    ? `<select data-key="${key}">${optionList(options,value)}</select>`
    : `<input data-key="${key}" type="text" value="${esc(value)}" ${item.type !== 'text' ? `inputmode="${item.integer ? 'numeric' : 'decimal'}" autocomplete="off" spellcheck="false"` : ''} ${item.placeholder ? `placeholder="${esc(item.placeholder)}"` : ''}>`}
    ${item.unit ? `<small>${esc(item.unit)}</small>` : ''}</span></label>`;
}
