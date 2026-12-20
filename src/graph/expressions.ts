import {parse, type MathNode, type OperatorNode, type ConstantNode, type FunctionNode, type SymbolNode, type ParenthesisNode} from 'mathjs';
import type {Bounds, Fn} from './types';

const functions = new Set(['sin','cos','tan','sqrt','abs','exp','log']);
const fail = ():never => { throw new Error('Unsupported or unsafe expression'); };

function constantValue(node:MathNode):number|undefined {
  if(node.type==='ConstantNode') return Number((node as ConstantNode).value);
  if(node.type==='ParenthesisNode') return constantValue((node as ParenthesisNode).content);
  if(node.type==='OperatorNode') {
    const op=node as OperatorNode;
    if(op.args.length===1 && (op.op==='-'||op.op==='+')) {
      const n=constantValue(op.args[0]);
      return n===undefined?undefined:(op.op==='-'?-n:n);
    }
  }
  return undefined;
}

function validate(node:MathNode, depth:number, count:{n:number}, powerExponent=false):void {
  if(depth>16 || ++count.n>96) fail();
  if(node.type==='ParenthesisNode') { validate((node as ParenthesisNode).content,depth+1,count); return; }
  if(node.type==='ConstantNode') {
    const value=Number((node as ConstantNode).value);
    if(!Number.isFinite(value)) fail();
    return;
  }
  if(node.type==='SymbolNode') {
    const name=(node as SymbolNode).name;
    if(name!=='x' && name!=='pi' && name!=='e') fail();
    return;
  }
  if(node.type==='OperatorNode') {
    const op=node as OperatorNode;
    if(op.op==='^') {
      if(op.args.length!==2) fail();
      const exponent=constantValue(op.args[1]);
      if(exponent===undefined || Math.abs(exponent)>12) fail();
      validate(op.args[0],depth+1,count);
      validate(op.args[1],depth+1,count);
      return;
    }
    if(!['+','-','*','/'].includes(op.op) || (op.args.length!==1&&op.args.length!==2)) fail();
    for(const arg of op.args) validate(arg,depth+1,count);
    return;
  }
  if(node.type==='FunctionNode') {
    const fn=node as FunctionNode;
    if(fn.fn.type!=='SymbolNode' || !functions.has((fn.fn as SymbolNode).name) || fn.args.length!==1) fail();
    validate(fn.args[0],depth+1,count);
    return;
  }
  fail();
}

export function compileCurve(s:string):Fn {
  if(typeof s!=='string' || s.length===0 || s.length>256) fail();
  let ast:MathNode;
  try { ast=parse(s); } catch { return fail(); }
  validate(ast,1,{n:0});
  const compiled=ast.compile();
  return (x:number):number|null=>{
    if(!Number.isFinite(x)) return null;
    try {
      const result=compiled.evaluate({x});
      return typeof result==='number' && Number.isFinite(result)?result:null;
    } catch { return null; }
  };
}

export function validateBounds(b:Bounds):Bounds {
  const values=[b?.xMin,b?.xMax,b?.yMin,b?.yMax];
  if(values.some(v=>typeof v!=='number'||!Number.isFinite(v)||Math.abs(v)>1e6)) throw new Error('Bounds must be finite and within ±1,000,000');
  if(b.xMax-b.xMin<1e-6 || b.yMax-b.yMin<1e-6) throw new Error('Bounds must increase by at least 0.000001');
  return {...b};
}
