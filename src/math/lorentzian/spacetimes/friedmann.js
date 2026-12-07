// Fixed units, independent of the edited H0: one time unit is 1/H70,
// one length unit is c/H70. t=eta=0 at a=1.
export const timeGyr=3.085677581491367e19/70/(365.25*86400*1e9);
export const lengthGpc=299792.458/70/1000;
export const presets={
  radiation:{r:1,m:0,k:0,L:0},matter:{r:0,m:1,k:0,L:0},
  deSitter:{r:0,m:0,k:0,L:1},milne:{r:0,m:0,k:1,L:0},lcdm:{r:0,m:.3,k:0,L:.7}
};
export function valid(p){
  return ['h0','r','m','k','L'].every(k=>Number.isFinite(p[k]))&&p.h0>0&&p.r>=0&&p.m>=0&&
    Math.abs(p.r+p.m+p.k+p.L-1)<1e-10;
}
const nodes=[.1834346424956498,.525532409916329,.7966664774136267,.9602898564975363];
const weights=[.362683783378362,.3137066458778873,.2223810344533745,.1012285362903763];
function gauss(f,a,b){
  const half=(b-a)/2,mid=a+half;let sum=0;
  for(let i=0;i<4;i++)sum+=weights[i]*(f(mid-half*nodes[i])+f(mid+half*nodes[i]));
  return sum*half;
}
function integral(f,a,b,depth=0){
  const mid=(a+b)/2,coarse=gauss(f,a,b),left=gauss(f,a,mid),right=gauss(f,mid,b),fine=left+right;
  if(!Number.isFinite(fine))throw RangeError('Nonfinite Friedmann integral');
  if(Math.abs(fine-coarse)<=2e-11*(1+Math.abs(fine)))return fine;
  if(depth>=20)throw RangeError('Friedmann quadrature did not converge');
  return integral(f,a,mid,depth+1)+integral(f,mid,b,depth+1);
}
function root(f,lo,hi){
  const sign=f(lo)>0;
  for(let i=0;i<90;i++){const x=(lo+hi)/2;if((f(x)>0)===sign)lo=x;else hi=x;}
  return (lo+hi)/2;
}
// On a>0, F = (aH/H0)^2 is decreasing for Lambda<=0;
// for positive Lambda its unique possible minimum solves 2L a^4-ma-2r=0.
function branch(p,F){
  let low=0,high=Infinity;
  if(p.L<0){
    let upper=2;while(F(upper)>0&&upper<1e100)upper*=2;
    high=root(F,1,upper);
  }else if(p.L>0&&p.k<0){
    const derivative=a=>2*p.L*a**4-p.m*a-2*p.r;
    let hi=1;while(derivative(hi)<0)hi*=2;
    const min=p.r||p.m?root(derivative,0,hi):0;
    const bottom=min?F(min):p.k;
    if(bottom<=1e-13*Math.max(1,Math.abs(p.k))){
      const limit=Math.abs(bottom)<1e-13?min:min<1?root(F,min||Number.MIN_VALUE,1):root(F,1,min);
      if(min<1)low=limit;else high=limit;
    }
  }else if(!p.L&&p.k<0){
    high=(-p.m-Math.sqrt(p.m*p.m-4*p.k*p.r))/(2*p.k);
  }
  return {low,high};
}
const finite=value=>({status:'finite',value});
const infinite=()=>({status:'divergent',value:Infinity});
const unknown=()=>({status:'undetermined',value:null});
function measured(fn){try{return finite(fn());}catch{return {status:'numerical-failure',value:null};}}
export function evolution(p,resolution=2100){
  if(!valid(p))throw RangeError('H₀ > 0, Ωr,m ≥ 0, ΣΩ = 1');
  p={...p};const h=p.h0/70,K=-p.k*h*h;
  const F=a=>(p.r?p.r/a**2:0)+(p.m?p.m/a:0)+p.k+p.L*a*a;
  const polynomial=a=>p.r+a*(p.m+a*(p.k+p.L*a*a));
  const {low,high}=branch(p,F);
  const min=Math.max(.000001,low+(low?Math.max(1e-8,(1-low)*.0001):0));
  const max=Math.min(128,high===Infinity?Infinity:high-(high-1)*.0001);
  if(!(min<1&&max>1))throw RangeError('Unresolved expansion interval');
  const slopes=x=>{const a=Math.exp(x),eta=1/(h*Math.sqrt(F(a)));return [a*eta,eta];};
  function states(a){
    const H=h*Math.sqrt(F(a))/a,acc=h*h*(p.L-p.m/(2*a**3)-p.r/a**4)*a;
    const density=3*h*h/(8*Math.PI);
    return {a,H,adot:a*H,acc,q:-acc/(a*H**2),rhoR:density*p.r/a**4,rhoM:density*p.m/a**3,
      rhoL:density*p.L,spatialR:6*K/a**2};
  }
  const xs=[],ts=[],etas=[],st=[],se=[];
  const n=Math.max(50,Math.ceil(resolution/2));
  function append(x,depth=0){
    const [dt,de]=slopes(x),last=xs.length-1;
    if(last>=0&&Math.max(Math.abs(Math.log(dt/st[last])),Math.abs(Math.log(de/se[last])))>.08&&depth<22){
      append((xs[last]+x)/2,depth+1);append(x,depth+1);return;
    }
    xs.push(x);st.push(dt);se.push(de);
  }
  for(let i=-n;i<=n;i++)append(i<0?-i/n*Math.log(min):i/n*Math.log(max));
  const anchor=xs.indexOf(0);ts[anchor]=etas[anchor]=0;
  for(const sign of [-1,1])for(let j=1;j<=(sign<0?anchor:xs.length-1-anchor);j++){
    const i=anchor+sign*j,k=i-sign;
    ts[i]=ts[k]+gauss(x=>slopes(x)[0],xs[k],xs[i]);
    etas[i]=etas[k]+gauss(x=>slopes(x)[1],xs[k],xs[i]);
  }
  function interval(array,x){
    let lo=0,hi=array.length-1;
    while(hi-lo>1){const mid=(lo+hi)>>1;if(array[mid]<=x)lo=mid;else hi=mid;}
    return lo;
  }
  function cubic(i,x,v,d){
    const dx=xs[i+1]-xs[i],u=(x-xs[i])/dx,w=1-u;
    return w*w*((1+2*u)*v[i]+u*dx*d[i])+u*u*((3-2*u)*v[i+1]-w*dx*d[i+1]);
  }
  // Independent integration of a short log-a cell for metric evaluations.
  // This avoids accumulated unit/null-norm drift from differentiating interpolation.
  function inverseTime(t){
    if(!Number.isFinite(t)||t<ts[0]||t>ts.at(-1))return null;
    const i=interval(ts,t),x0=xs[i],x1=xs[i+1];
    let x=x0+(x1-x0)*(t-ts[i])/(ts[i+1]-ts[i]);
    for(let j=0;j<4;j++){
      const half=(x-x0)/2,mid=x0+half,dx=half/Math.sqrt(3);
      const estimate=ts[i]+half*(slopes(mid-dx)[0]+slopes(mid+dx)[0]);
      const step=(estimate-t)/slopes(x)[0];
      x=Math.max(x0,Math.min(x1,x-step));if(Math.abs(step)<2e-14)break;
    }
    return Math.exp(x);
  }
  function toTurningPoint(boundary,from,to,time){
    const sign=boundary<1?1:-1;
    // a=b±u² removes the simple-root endpoint singularity. Factor P(a)-P(b)
    // to avoid subtracting nearly equal Friedmann terms close to b.
    return integral(u=>{
      const a=boundary+sign*u*u;
      const quotient=p.m+(a+boundary)*(p.k+p.L*(a*a+boundary*boundary));
      return sign*2*(time?a:1)/(h*Math.sqrt(sign*quotient));
    },Math.sqrt(Math.abs(from-boundary)),Math.sqrt(Math.abs(to-boundary)));
  }
  function endpointEta(boundary){
    if(!boundary||!Number.isFinite(boundary))return null;
    if(Math.abs(p.m+2*p.k*boundary+4*p.L*boundary**3)<1e-11)return null;
    return toTurningPoint(boundary,1,boundary,false);
  }
  const etaLow=endpointEta(low),etaHigh=endpointEta(high);
  function at(a){
    if(!(a>low&&a<high&&Number.isFinite(a)))throw RangeError('Outside expanding branch');
    if(a<min||a>max){
      const i=a<min?0:xs.length-1,x=Math.log(a);
      const b=a<min?low:high;
      if(b&&Number.isFinite(b))return {...states(a),t:ts[i]+toTurningPoint(b,Math.exp(xs[i]),a,true),eta:etas[i]+toTurningPoint(b,Math.exp(xs[i]),a,false)};
      return {...states(a),t:ts[i]+integral(y=>slopes(y)[0],xs[i],x),eta:etas[i]+integral(y=>slopes(y)[1],xs[i],x)};
    }
    const x=Math.log(a),i=interval(xs,x);
    return {...states(a),t:cubic(i,x,ts,st),eta:cubic(i,x,etas,se)};
  }
  function invert(y,v,d){
    if(!Number.isFinite(y)||y<v[0]||y>v.at(-1))return null;
    const i=interval(v,y);let lo=xs[i],hi=xs[i+1];
    for(let j=0;j<36;j++){const x=(lo+hi)/2;if(cubic(i,x,v,d)<y)lo=x;else hi=x;}
    return Math.exp((lo+hi)/2);
  }
  const past=low?unknown():p.r||p.m?measured(()=>integral(x=>2*x/(h*Math.sqrt(polynomial(x*x))),0,1)):infinite();
  const age0=low?unknown():p.r||p.m||p.k>0?measured(()=>integral(x=>2*x**3/(h*Math.sqrt(polynomial(x*x))),0,1)):infinite();
  const future=Number.isFinite(high)?unknown():p.L>0?measured(()=>integral(x=>1/(h*Math.sqrt(p.r*x**4+p.m*x**3+p.k*x*x+p.L)),0,1)):infinite();
  function scaleAtEta(eta){
    const cached=invert(eta,etas,se);if(cached!==null)return cached;
    if(!Number.isFinite(eta)||(past.status==='finite'&&eta<=-past.value)||(future.status==='finite'&&eta>=future.value))return null;
    if((etaLow!==null&&eta<=etaLow)||(etaHigh!==null&&eta>=etaHigh))return null;
    const forward=eta>etas.at(-1);
    let edge=forward?max:min;
    // Extend only when a retarded event falls outside the interactive table.
    for(let i=0;i<110;i++){
      const next=forward?Math.min(2*edge,edge+(high-edge)/2):Math.max(edge/2,(edge+low)/2*(low?1:0));
      if(next===edge)break;
      const value=at(next).eta;
      if(forward?value>=eta:value<=eta)return Math.exp(root(x=>at(Math.exp(x)).eta-eta,Math.log(Math.min(next,edge)),Math.log(Math.max(next,edge))));
      edge=next;
    }
    return null;
  }
  const offset=(base,delta)=>base.status==='finite'?finite(Math.max(0,base.value+delta)):base;
  function horizons(a){
    const {eta,t,H}=at(a);
    const particle=offset(past,eta),event=offset(future,-eta),cap=K>0?Math.PI/Math.sqrt(K):Infinity;
    return {particle,event,age:offset(age0,t),hubble:1/H,cap,
      pastCoversSlice:K>0&&particle.value!==null&&particle.value>=cap,
      futureCoversSlice:K>0&&event.value!==null&&event.value>=cap};
  }
  return {p,h,K,low,high,min,max,at,states,horizons,atTime:inverseTime,atEta:scaleAtEta,
    timeRange:[ts[0],ts.at(-1)],etaRange:[etas[0],etas.at(-1)]};
}
