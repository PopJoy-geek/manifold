import {determinant} from './matrix.js';
import {unwrap} from './lorentzian/results.js';

export const components={metric:2,inverseComponent:2,gaussian:0,kretschmann:0,inverse:2,derivative:3,connection:3,riemann:4,ricci:2,scalar:0,einstein:2,norm:0,acceleration:1,transport:1};
const sum=a=>a.reduce((x,y)=>x+y,0);
const fmt=x=>Number(x.toPrecision(12)).toString();

// Distance from |x| to its adjacent outward binary64 value. At the largest
// finite magnitude use the inward neighbor. This measures representation only.
export function binary64Spacing(value){
  if(!Number.isFinite(value))throw RangeError('Expected a finite number');
  const magnitude=Math.abs(value),view=new DataView(new ArrayBuffer(8));
  view.setFloat64(0,magnitude);
  const bits=view.getBigUint64(0);
  view.setBigUint64(0,magnitude===Number.MAX_VALUE?bits-1n:bits+1n);
  return Math.abs(view.getFloat64(0)-magnitude);
}

export function lorentzField(rt,q,u){
  return {analyticDerivatives:!!rt.chart.metricDerivativeAt,model:rt.id,parameters:rt.parameters,q:[...q],u:u&&[...u],chart:rt.chartId,axes:rt.chart.axes.map(v=>v.id),periods:rt.chart.axes.map(v=>v.period),units:rt.chart.axes.map(v=>v.unit),lengthUnitMeters:rt.lengthUnitMeters,
    metric:p=>unwrap(rt.at(p)),connection:p=>unwrap(rt.connectionAt(p)).gamma,
    derivatives:p=>unwrap(rt.connectionAt(p)).dg};
}
export function surfaceField(rt,q,u,axes){
  return {analyticDerivatives:!!(rt.derivativeAt||rt.definition.metricDerivatives),model:rt.definition.id,parameters:rt.parameters,q:[...q],u:u&&[...u],chart:rt.definition.defaultChartId??'graph',axes,periods:rt.definition.periodicPeriods,
    derivatives:rt.derivativeAt??(rt.definition.metricDerivatives?(p=>rt.definition.metricDerivatives(p,rt.parameters)):undefined),
    metric(p){rt.validateCoordinates?.(p);const d=rt.metric.at(p);return {g:d.components,inverse:d.inverse};},
    connection(p){rt.validateCoordinates?.(p);return rt.christoffel.at(p);}};
}

// One directional derivative, with matching central stencils for Richardson.
// At a boundary estimate the one-sided slope and expose the actual method.
function slopes(q,axis,at,h){
  const x=q[axis],read=offset=>{
    const p=[...q];p[axis]+=offset;if(p[axis]===x)return null;
    try{const y=at(p);return Number.isFinite(y)?[p[axis],y]:null;}catch{return null;}
  };
  const lo=read(-h),hi=read(h);
  const a=lo??[x,at(q)],b=hi??[x,at(q)];
  if(a[0]===b[0])throw RangeError('差分模板越界 / No valid difference stencil');
  return {value:(b[1]-a[1])/(b[0]-a[0]),central:!!lo&&!!hi,
    formula:'('+fmt(b[1])+' − '+fmt(a[1])+') / ('+fmt(b[0])+' − '+fmt(a[0])+')'};
}

export function componentReview(field,kind,index,refine=true,h=1e-4){
  const {q,u}=field,n=q.length,ids=q.map((_,i)=>i);
  if(!Object.hasOwn(components,kind)||index.length!==components[kind]||index.some(i=>!ids.includes(i)))throw RangeError('Invalid component');
  const [a,b,c,d]=index, {g,inverse}=field.metric(q),gamma=field.connection(q);
  const cached=new Map(),notes=[], terms=[];
  function get(type,p){
    const key=type+'/'+p.join(',');
    if(!cached.has(key))cached.set(key,type==='g'?field.metric(p).g:field.connection(p));
    return cached.get(key);
  }
  function diff(axis,element,h,report){
    const getter=p=>element.slice(1).reduce((v,k)=>v[k],get(element[0],p));
    const period=field.periods?.[axis];
    const step=h*(period>0?Math.min(period,Math.max(1,Math.abs(q[axis]))):Math.max(1,Math.abs(q[axis])));
    const coarse=slopes(q,axis,getter,step),fine=slopes(q,axis,getter,step/2);
    const order=coarse.central&&fine.central?2:1;
    const corrected=refine&&order===2?fine.value+(fine.value-coarse.value)/3:fine.value;
    if(report)notes.push('∂'+axis+' '+element.join(' ')+'   h = '+fmt(step)+'\n  D(h) = '+coarse.formula+' = '+fmt(coarse.value)+'\n  D(h/2) = '+fine.formula+' = '+fmt(fine.value)+'\n  '+(order===1?'one-sided':refine?'(4D(h/2) − D(h))/3':'D(h/2)')+' = '+fmt(corrected));
    return corrected;
  }
  function evaluate(h,report){
    function product(key,factors){const value=factors.reduce((x,y)=>x*y,1);if(report)terms.push(key+'   '+factors.map(fmt).join(' × ')+' = '+fmt(value));return value;}
    const R=(i,j,k,l,full)=>{
      if(k===l){if(full&&report)terms.push('R['+[i,j,k,l]+'] = 0  (k = l)');return 0;}
      const plus=diff(k,['Γ',i,l,j],h,report&&full),minus=diff(l,['Γ',i,k,j],h,report&&full);
      const products=ids.map(m=>{const x=gamma[i][k][m]*gamma[m][l][j],y=gamma[i][l][m]*gamma[m][k][j];
        if(report&&full)terms.push('m='+m+'   '+[gamma[i][k][m],gamma[m][l][j]].map(fmt).join(' × ')+' − '+[gamma[i][l][m],gamma[m][k][j]].map(fmt).join(' × ')+' = '+fmt(x-y));
        return x-y;});
      return plus-minus+sum(products);
    };
    const ric=(i,j)=>sum(ids.map(k=>R(k,i,k,j,false)));
    const scalar=()=>sum(ids.flatMap(i=>ids.map(j=>inverse[i][j]===0?0:inverse[i][j]*ric(i,j))));
    if(kind==='metric'){
      if(report)terms.push('g('+q.map(fmt).join(', ')+') = '+g.map(row=>'['+row.map(fmt).join(', ')+']').join(' '),'g['+a+','+b+'] = '+fmt(g[a][b]));
      return g[a][b];
    }
    if(kind==='inverseComponent'){
      const minor=g.filter((_,i)=>i!==b).map(row=>row.filter((_,j)=>j!==a));
      const numerator=(-1)**(a+b)*determinant(minor,0),denominator=determinant(g,0);
      if(report)terms.push('minor = '+minor.map(row=>'['+row.map(fmt).join(', ')+']').join(' '),'C['+[b,a]+'] / det(g) = '+fmt(numerator)+' / '+fmt(denominator));
      return numerator/denominator;
    }
    if(kind==='gaussian'){
      if(n!==2)throw RangeError('Gaussian curvature requires a surface');
      const lowered=sum(ids.map(i=>product('g[0,'+i+'] R['+[i,1,0,1]+']',[g[0][i],R(i,1,0,1,false)])));
      if(report)terms.push('R₀₁₀₁ / det(g) = '+fmt(lowered)+' / '+fmt(determinant(g,0)));
      return lowered/determinant(g,0);
    }
    if(kind==='kretschmann'){
      const indices=ids.flatMap(i=>ids.flatMap(j=>ids.flatMap(k=>ids.map(l=>[i,j,k,l]))));
      const offset=([i,j,k,l])=>((i*n+j)*n+k)*n+l;
      // Lower the first index, then raise each index in sequence. The chart
      // may have off-diagonal components, including a null coordinate basis.
      function transform(values,axis,matrix){
        return indices.map(index=>sum(ids.map(j=>{
          const source=[...index];source[axis]=j;
          return matrix[index[axis]][j]*values[offset(source)];
        })));
      }
      const mixed=indices.map(index=>R(...index,false));
      const lower=transform(mixed,0,g);
      const upper=[0,1,2,3].reduce((values,axis)=>transform(values,axis,inverse),lower);
      return sum(indices.map((index,i)=>product('R['+index+'] × R^['+index+']',[lower[i],upper[i]])));
    }
    if(kind==='inverse')return sum(ids.map(k=>product('k='+k,[g[a][k],inverse[k][b]])));
    if(kind==='derivative')return diff(a,['g',b,c],h,report);
    if(kind==='connection')return sum(ids.map(k=>{
      const val=(i,j,l)=>diff(i,['g',j,l],h,report);
      const x=val(b,k,c),y=val(c,k,b),z=val(k,b,c);
      if(report)terms.push('k='+k+'   ½ × '+fmt(inverse[a][k])+' × ('+fmt(x)+' + '+fmt(y)+' − '+fmt(z)+') = '+fmt(.5*inverse[a][k]*(x+y-z)));
      return .5*inverse[a][k]*(x+y-z);}));
    if(kind==='riemann')return R(a,b,c,d,true);
    if(kind==='ricci')return sum(ids.map(k=>product('R['+[k,a,k,b]+']',[R(k,a,k,b,false)])));
    if(kind==='scalar')return sum(ids.flatMap(i=>ids.map(j=>product('g⁻¹['+[i,j]+'] Ric['+[i,j]+']',[inverse[i][j],ric(i,j)]))));
    if(kind==='einstein')return product('Ric['+[a,b]+']',[ric(a,b)])+product('−½ g R',[-.5,g[a][b],scalar()]);
    if(!u)throw Error('请选择带有切向量的事件 / Select an event with a tangent vector');
    if(kind==='transport'&&!field.vector)throw Error('请先运行平行移动 / Run parallel transport first');
    return sum(ids.flatMap(i=>ids.map(j=>product(i+','+j,kind==='norm'?[g[i][j],u[i],u[j]]:[-gamma[a][i][j],u[i],kind==='transport'?field.vector[j]:u[j]]))));
  }
  const numerical=['derivative','connection','riemann','ricci','scalar','einstein','gaussian','kretschmann'].includes(kind);
  if(!(h>0&&Number.isFinite(h)))throw RangeError('Invalid difference scale');
  const coarse=numerical?evaluate(2*h,false):null,val=evaluate(h,true);
  if(!Number.isFinite(val))throw RangeError('Non-finite calculation');
  const reference=kind==='inverseComponent'?inverse[a][b]:kind==='gaussian'?field.scalarReference/2:kind==='kretschmann'?field.kretschmannReference:kind==='inverse'?Number(a===b):kind==='connection'?gamma[a][b][c]:
    kind==='derivative'?field.derivatives?.(q)?.[a][b][c]:
    kind==='norm'?field.normReference:kind==='scalar'?field.scalarReference:undefined;
  const residual=Math.max(...ids.flatMap(i=>ids.map(j=>Math.abs(sum(ids.map(k=>g[i][k]*inverse[k][j]))-Number(i===j)))));
  const infinityNorm=matrix=>Math.max(...matrix.map(row=>sum(row.map(Math.abs))));
  return {condition:infinityNorm(g)*infinityNorm(inverse),value:val,terms,notes,reference,difference:coarse===null?null:Math.abs(val-coarse),inverseResidual:residual,det:determinant(g,0)};
}
