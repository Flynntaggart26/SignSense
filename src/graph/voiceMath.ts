import type { Bounds } from './types';

export function spokenMath(text: string, language: 'en' | 'tr'): string {
  let s = text.trim().toLocaleLowerCase(language).replace(/[.?!]$/,'').replace(/^(?:y|ye|f\(x\)|g\(x\))\s*(?:equals|eşittir|=)\s*/,'');
  const words: Record<string, string> = language === 'tr' ? {
    'iks': 'x', 'ıks': 'x', 'artı': '+', 'eksi': '-', 'çarpı': '*', 'bölü': '/', 'kare': '^2', 'küp': '^3', 'üssü': '^', 'sinüs': 'sin', 'kosinüs': 'cos', 'tanjant': 'tan', 'kök': 'sqrt', ' eşittir ': '='
  } : { 'plus': '+', 'minus': '-', 'times': '*', 'multiplied by': '*', 'divided by': '/', 'squared': '^2', 'cubed': '^3', 'to the power of': '^', 'sine': 'sin', 'cosine': 'cos', 'tangent': 'tan', 'square root of': 'sqrt', 'x squared': 'x^2', 'x cubed': 'x^3', ' equals ': '=' };
  for (const [word, symbol] of Object.entries(words).sort((a,b)=>b[0].length-a[0].length)) s = s.replaceAll(word, symbol);
  s = s.replace(/\b(x|sin|cos|tan|sqrt|log|abs)\s*\(/g, '$1(').replace(/\s+/g, ' ').replace(/\bx\s+\^/g,'x^').replace(/\b(\d+)\s*x\b/g, '$1*x');
  const numbers: Record<string,string> = {zero:'0',one:'1',two:'2',three:'3',four:'4',five:'5',six:'6',seven:'7',eight:'8',nine:'9',ten:'10',sıfır:'0',bir:'1',iki:'2',üç:'3',dört:'4',beş:'5',altı:'6',yedi:'7',sekiz:'8',dokuz:'9',on:'10'};
  for (const [word, digit] of Object.entries(numbers)) s=s.replace(new RegExp('(?<![\\p{L}])'+word+'(?![\\p{L}])','gu'),digit);
  s=s.replace(/(sin|cos|tan|sqrt)\s+(x|\d+)(?![\d.])/g,'$1($2)').replace(/(\d+)\s*x/g,'$1*x');
  if (!/^[\d.x+*/^()\s,-]+$/.test(s) && !/^(sin|cos|tan|sqrt|log|abs)/.test(s)) throw new Error('Could not interpret that equation. Try typing it, for example x squared minus 4.');
  return s;
}

function fromLatex(latex:string) {
  const expression=latex.trim().replace(/\\left|\\right/g,'').replace(/^(?:[fg]\s*\(x\)|y)\s*=\s*/,'')
    .replace(/\\(?:cdot|times)/g,'*').replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g,'($1)/($2)')
    .replace(/\\sqrt\{([^{}]+)\}/g,'sqrt($1)').replace(/\\(pi|sin|cos|tan|log)/g,'$1')
    .replace(/\\ /g,' ').replace(/\^\{(\d+)\}/g,'^$1').replace(/\{/g,'(').replace(/\}/g,')')
    .replace(/(\d)\s*(?=x|\()/g,'$1*');
  if(!expression||/[\\=]/.test(expression))throw Error('Use an explicit function of x, such as y=x^2-4.');
  return expression;
}

export function parseDesmosData(input:string):{f:string;g?:string;bounds?:Bounds}{
  const text=input.trim();
  if(!text||text.length>1000000)throw Error('Paste one or two functions or a small graph export.');
  if(!/^[{[]/.test(text)){
    const expressions=text.split(/\r?\n/).filter(line=>line.trim()).map(fromLatex);
    if(expressions.length>2)throw Error('Import up to two curves.');
    return {f:expressions[0],g:expressions[1]};
  }
  const data=JSON.parse(text);
  const list=Array.isArray(data)?data:data.expressions?.list??data.expressions;
  if(!Array.isArray(list))throw Error('Expected a Desmos expression list.');
  const expressions=list.filter(e=>e&&(!e.type||e.type==='expression')&&typeof e.latex==='string'&&!e.hidden&&e.latex.trim());
  if(!expressions.length||expressions.length>2)throw Error('Choose one or two visible functions of x.');
  const b=data.graphpaperBounds?.mathCoordinates,v=data.graph?.viewport;
  const bounds=b?{xMin:b.left,xMax:b.right,yMin:b.bottom,yMax:b.top}:v?{xMin:v.xmin,xMax:v.xmax,yMin:v.ymin,yMax:v.ymax}:undefined;
  if(bounds&&(!Object.values(bounds).every(Number.isFinite)||bounds.xMin>=bounds.xMax||bounds.yMin>=bounds.yMax))throw Error('Invalid graph bounds.');
  return {f:fromLatex(expressions[0].latex),g:expressions[1]?fromLatex(expressions[1].latex):undefined,bounds};
}

// Strip display notation only at the input boundary. The evaluator rejects assignments.
export function equationBody(value: string): string {
  if (value.length > 256) return value;
  return value.trim().replace(/^(?:y|[fg]\s*\(x\))\s*=\s*/i, '').replace(/\u00b2/g, '^2').replace(/\u00b3/g, '^3');
}
