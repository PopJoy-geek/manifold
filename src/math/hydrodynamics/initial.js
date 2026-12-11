import {geometry} from './geometry.js';
export function wave(x,y,t=0,speed=.99){const v=speed/Math.SQRT2;return [1+.2*Math.sin(2*Math.PI*(x+y-2*v*t)),v,v,1];}
function root(f,l,r){
 const sign=Math.sign(f(l));if(!sign)return l;if(sign===Math.sign(f(r)))throw RangeError('Unbracketed physical root');
 for(let i=0;i<80;i++){const m=(l+r)/2;if(Math.sign(f(m))===sign)l=m;else r=m;}
 return (l+r)/2;
}
export function michel(r,{M=1,rc=8,mdot=1}={},g=4/3){
 const uc=Math.sqrt(M/(2*rc)),cc=uc*uc/(1-3*uc*uc),hc=1/(1-cc/(g-1)),rhoC=mdot/(4*Math.PI*rc*rc*uc);
 const entropyK=(hc-1)*(g-1)/(g*rhoC**(g-1)),B=hc*Math.sqrt(1-2*M/rc+uc*uc),f=1-2*M/r;
 const rhoAt=u=>mdot/(4*Math.PI*r*r*u),hAt=u=>1+g/(g-1)*entropyK*rhoAt(u)**(g-1);
 const eq=u=>hAt(u)**2*(f+u*u)-B*B;
 let u=uc;
 if(r!==rc){
   let turn=1e-12;
   if(f>0)turn=root(x=>x*x-(g-1)*(1-1/hAt(x))*(f+x*x),1e-12,4);
   u=r<rc?root(eq,turn,Math.max(4,2*Math.sqrt(2*M/r))):root(eq,1e-12,turn);
 }
 const rho=rhoAt(u),p=entropyK*rho**g,H=2*M/r,K=1+H,ut=(1+K*u*u)/(Math.sqrt(f+u*u)+H*u);
 const v=H-K*u/ut;
 return {P:[rho,v,0,p],ur:-u,ut,flux:4*Math.PI*r*r*rho*u,bernoulli:hAt(u)*Math.sqrt(f+u*u),referenceB:B};
}
export function initialState(c,x,y,t=0){
 const p=c.parameters;
 if(c.id==='wave')return wave(x,y,t,p.speed);
 if(p.quadrants)return p.quadrants[y>=.5?(x>=.5?0:1):(x>=.5?3:2)];
 if(p.bubble)return x>=p.shock?p.post:Math.hypot(x-p.bubble[0],y)<=p.bubble[2]?[p.rho,0,0,p.ambient[3]]:p.ambient;
 if(c.id==='jet')return p.ambient;
 if(c.id==='michel')return michel(x,p,c.eos).P;
 if(c.id==='m1a')return [p.rho,p.speed*Math.cos(y),-p.speed*Math.sin(y),p.p];
 const {gamma:[[A,B],[,C]],theta}=geometry('kerr',x,y,p.M,p.a);
 const F1=1/Math.sqrt(A),F4=-2*B/(Math.sqrt(A)*C),norm=A*F1**2+C*F4**2+2*B*F1*F4;
 const F3=(F1*A+F4*B)/Math.sqrt((A*C-B*B)*norm),F2=F3*(F4*C+F1*B)/(F1*A+F4*B);
 const vr=p.speed*(F1*Math.cos(y)+F2*Math.sin(y)),vp=p.speed*(-F3*Math.sin(y)+F4*Math.cos(y));
 const vx=vr/theta[0][0],vy=(vp-theta[0][1]*vx)/theta[1][1];
 return [p.rho,vx,vy,p.p];
}
