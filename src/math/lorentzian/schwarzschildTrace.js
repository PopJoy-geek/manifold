import {determinant} from '../matrix.js';
import {genericGeodesicPhaseDerivative} from '../geodesicEngine.js';
import {parallelTransportDerivative} from '../parallelTransport.js';
import {unwrap} from './results.js';
import {curvatureAt,contractRiemann} from './curvature.js';
import {differentiate} from './differentiation.js';

export const traceRanks = {metric:2,inverse:2,derivative:3,christoffel:3,riemann:4,ricci:2,scalar:0,einstein:2,kretschmann:0,geodesic:1,transport:1,gaussian:0};
const axes=[0,1,2,3];
export function calculationTrace(rt,q,kind,indices=[],u=[1,0,0,0],vector=u) {
  if (!(kind in traceRanks) || indices.length!==traceRanks[kind] || indices.some(i=>!axes.includes(i))) throw RangeError('Invalid tensor component');
  const {g,inverse}=unwrap(rt.at(q)), chart=rt.chart, m=rt.parameters.m, r=q[1];
  const dg=chart.metricDerivativeAt(q,rt.parameters), gamma=unwrap(rt.connectionAt(q)).gamma;
  const [a,b,c,d]=indices,terms=[];let definition, reference=null, engine, unitPower=0;
  const p=i=>i<2?1:0;
  const add=(label,value)=>terms.push({label,value});
  const f=(r-2*m)/r;
  if(kind==='metric'||kind==='inverse'||kind==='derivative'){
    const analytic=kind==='derivative'?dg[a][b][c]:kind==='inverse'?inverse[a][b]:g[a][b];
    definition={metric:'ds² = gᵢⱼ dxⁱ dxʲ',inverse:'gⁱᵏ gₖⱼ = δⁱⱼ',derivative:'Dₐᵦ𝒸 = ∂ₐgᵦ𝒸'}[kind];
    const labels=rt.chartId==='static'?['−f','1/f','r²','r² sin²θ']:['−f','0','r²','r² sin²θ'];
    const metricFormula=(i,j)=>i===j?labels[i]:rt.chartId!=='static'&&i+j===1?'1':'0';
    if(kind==='derivative'){
      add('∂'+a+' ('+metricFormula(b,c)+')',analytic);
      reference=differentiate(q,x=>unwrap(rt.at(x)).g).values[a][b][c];
      unitPower=2-p(a)-p(b)-p(c);
    }else if(kind==='metric'){add(metricFormula(a,b),analytic);unitPower=2-p(a)-p(b);}
    else {
      const minor=g.filter((_,i)=>i!==b).map(row=>row.filter((_,j)=>j!==a));
      const det=determinant(g,0),cofactor=(-1)**(a+b)*determinant(minor,0);
      add('C['+[b,a]+'] / det g = '+cofactor+' / '+det,cofactor/det);reference=analytic;unitPower=p(a)+p(b)-2;
    }
    engine=analytic;
  }else if(kind==='christoffel'){
    definition='Γᵃᵦ𝒸 = ½ Σₖ gᵃᵏ (∂ᵦgₖ𝒸 + ∂𝒸gₖᵦ − ∂ₖgᵦ𝒸)';
    for(const k of axes) add('k='+k+'   ½ × '+inverse[a][k]+' × ('+[dg[b][k][c],dg[c][k][b]].join(' + ')+' − '+dg[k][b][c]+')',.5*inverse[a][k]*(dg[b][k][c]+dg[c][k][b]-dg[k][b][c]));
    engine=gamma[a][b][c];unitPower=p(a)-p(b)-p(c);
    if(a===1&&b===0&&c===0)reference=m*f/r**2;
  }else if(kind==='geodesic'||kind==='transport'){
    definition=kind==='geodesic'?'duᵃ/dτ = −Σᵢⱼ Γᵃᵢⱼ uⁱuʲ':'dVᵃ/dτ = −Σᵢⱼ Γᵃᵢⱼ uⁱVʲ';
    const v=kind==='geodesic'?u:vector;
    for(const i of axes)for(const j of axes)add(i+','+j+'   −('+gamma[a][i][j]+') × '+u[i]+' × '+v[j],-gamma[a][i][j]*u[i]*v[j]);
    engine=kind==='geodesic'?genericGeodesicPhaseDerivative(gamma,[...q,...u])[4+a]:parallelTransportDerivative(gamma,u,vector)[a];
    unitPower=p(a)-2;
  }else if(kind==='gaussian'){
    definition='K₂ = Rθφθφ / det(h), h = r² diag(1,sin²θ) · round symmetry sphere';
    const det=g[2][2]*g[3][3],lower=r*r*Math.sin(q[2])**2;
    add(lower+' / '+det,lower/det);reference=1/r**2;unitPower=-2;
  }else{
    const data=unwrap(curvatureAt(rt,rt.event(q)));
    if(kind==='riemann'){
      definition='Rᵃᵦ𝒸𝒹 = ∂𝒸Γᵃ𝒹ᵦ − ∂𝒹Γᵃ𝒸ᵦ + Σₖ(Γᵃ𝒸ₖΓᵏ𝒹ᵦ − Γᵃ𝒹ₖΓᵏ𝒸ᵦ)';
      const D=differentiate(q,x=>unwrap(rt.connectionAt(x)).gamma,{relativeStep:5e-5});
      function derivativeTerm(axis,j,sign){
        const method=D.methods[axis],h=D.steps[axis],left=[...q],right=[...q];
        if(method!=='forward')left[axis]-=h;
        if(method!=='backward')right[axis]+=h;
        const read=x=>unwrap(rt.connectionAt(x)).gamma[a][j][b];
        const label=(sign<0?'−':'')+'∂'+axis+' Γ['+[a,j,b]+']  ('+read(right)+' − '+read(left)+') / '+(right[axis]-left[axis]);
        add(label,sign*D.values[axis][a][j][b]);
      }
      derivativeTerm(c,d,1);derivativeTerm(d,c,-1);
      for(const k of axes)add('k='+k+'   '+gamma[a][c][k]+' × '+gamma[k][d][b]+' − '+gamma[a][d][k]+' × '+gamma[k][c][b],gamma[a][c][k]*gamma[k][d][b]-gamma[a][d][k]*gamma[k][c][b]);
      if(a===1&&b===0&&c===1&&d===0)reference=-2*m*f/r**3;
      engine=data.riemann[a][b][c][d];unitPower=p(a)-p(b)-p(c)-p(d);
    }else if(kind==='ricci'){
      definition='Rᵦ𝒹 = Σₖ Rᵏᵦₖ𝒹';
      for(const k of axes)add('R['+[k,a,k,b]+']',data.riemann[k][a][k][b]);
      engine=data.ricci[a][b];reference=0;unitPower=-p(a)-p(b);
    }else if(kind==='scalar'){
      definition='R = Σᵢⱼ gⁱʲ Rᵢⱼ';
      for(const i of axes)for(const j of axes)add(i+','+j+'   '+inverse[i][j]+' × '+data.ricci[i][j],inverse[i][j]*data.ricci[i][j]);
      engine=data.scalar;reference=0;unitPower=-2;
    }else if(kind==='einstein'){
      definition='Gᵢⱼ = Rᵢⱼ − ½ gᵢⱼ R';add('Ricci',data.ricci[a][b]);add('−½ × '+g[a][b]+' × '+data.scalar,-.5*g[a][b]*data.scalar);
      engine=data.einstein[a][b];reference=0;unitPower=-p(a)-p(b);
    }else{
      definition='K = Σ Rᵢⱼₖₗ gⁱᵃgʲᵇgᵏᶜgˡᵈ Rₐᵦ𝒸𝒹 (nonzero products)';
      for(const i of axes)for(const j of axes)for(const k of axes)for(const l of axes){
        const left=data.lowered[i][j][k][l];if(!left)continue;
        for(const x of axes)for(const y of axes)for(const z of axes)for(const w of axes){
          const factors=[left,inverse[i][x],inverse[j][y],inverse[k][z],inverse[l][w],data.lowered[x][y][z][w]];
          const v=factors.reduce((s,n)=>s*n,1);if(v)add([i,j,k,l]+' / '+[x,y,z,w]+'   '+factors.join(' × '),v);
        }
      }
      engine=contractRiemann(data.lowered,inverse);reference=48*m*m/r**6;unitPower=-4;
    }
  }
  const value=terms.reduce((s,t)=>s+t.value,0);
  return {definition,q,m,f,g,inverse,indices,terms,value,engine:engine??null,reference,unitPower,chart:rt.chartId};
}
