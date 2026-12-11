// Scalar expressions compile to closures over a fixed variable dictionary.
const functions = {sin:Math.sin, cos:Math.cos, tan:Math.tan, exp:Math.exp, log:Math.log, sqrt:Math.sqrt, abs:Math.abs, sinh:Math.sinh, cosh:Math.cosh};
export function expression(source, variables) {
  const text=String(source).trim();
  if (!text || text.length>256) throw RangeError('表达式长度 / Expression length');
  const tokens=text.match(/(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?|[A-Za-z_]\w*|[^\s]/g);
  let i=0;
  function atom() {
    const s=tokens[i++];
    if (s==='-' || s==='+') { const v=parse(3); return x=>s==='-'?-v(x):v(x); }
    if (s==='(') {const v=parse(0); close(); return v;}
    if (Object.hasOwn(functions,s)) {
      if(tokens[i++]!=='(')throw Error('Expected (');
      const v=parse(0); close(); return x=>functions[s](v(x));
    }
    if (s==='pi')return ()=>Math.PI;
    if (variables.includes(s))return x=>x[s];
    if(s!==undefined && Number.isFinite(Number(s)))return ()=>Number(s);
    throw Error('未知变量或符号 / Unknown symbol: '+String(s));
  }
  function close(){if(tokens[i++]!==')')throw Error('Expected )');}
  function parse(min){
    let left=atom();
    while(i<tokens.length){
      const op=tokens[i], prec={'+':1,'-':1,'*':2,'/':2,'^':3}[op];
      if(!Number.isInteger(prec)||prec<min)break;
      i++;const a=left,b=parse(prec+(op==='^'?0:1));
      left=x=>{const l=a(x),r=b(x);switch(op){case '+':return l+r;case '-':return l-r;case '*':return l*r;case '/':return l/r;default:return l**r;}};
    }return left;
  }
  const result=parse(0);
  if(i!==tokens.length)throw Error('表达式不完整 / Unconsumed input');
  return x=>{const v=result(x);if(!Number.isFinite(v))throw RangeError('表达式定义域 / Expression domain');return v;};
}
