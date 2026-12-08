#version 300 es
precision highp float;
uniform vec2 resolution;
uniform float spin, inclination, azimuth, field, innerEdge, outerEdge, emissivity, sense;
uniform int mode;
uniform bool disk;
uniform sampler2D stars, material;
out vec4 color;
const float pi=3.14159265359;
const float eye=35.;
float E,L,Q,B,a2e2,horizon,innerHorizon;

// u=1/r regularizes infinity. n is a unit direction on the auxiliary sphere,
// before the additional azimuthal frame-dragging rotation. It is regular at poles.
struct Phase { vec3 radial; vec3 n; vec3 w; };
Phase slope(Phase p){
  float u=p.radial.x, u2=u*u, z=p.n.z;
  float denom=(1.-horizon*u)*(1.-innerHorizon*u);
  // The exterior step is limited before evaluating the divergent BL azimuth.
  float drag=spin*(2.*E*u-spin*L*u2)/denom;
  return Phase(vec3(p.radial.y,u*((a2e2-L*L-Q)+3.*B*u-2.*spin*spin*Q*u2),drag),
    p.w,-(Q+L*L+2.*a2e2*z*z)*p.n+vec3(0.,0.,a2e2*z));
}
Phase advance(Phase p,Phase v,float h){
  return Phase(p.radial+h*v.radial,p.n+h*v.n,p.w+h*v.w);
}
bool exteriorStep(Phase p,float h,out Phase next){
  float limit=1./horizon;
  Phase k=slope(p), trial=advance(p,k,.5*h);
  if(!(trial.radial.x<limit))return false;
  Phase j=slope(trial);trial=advance(p,j,.5*h);
  if(!(trial.radial.x<limit))return false;
  Phase l=slope(trial);trial=advance(p,l,h);
  if(!(trial.radial.x<limit))return false;
  Phase f=slope(trial);
  next=Phase(p.radial+h/6.*(k.radial+2.*j.radial+2.*l.radial+f.radial),
    p.n+h/6.*(k.n+2.*j.n+2.*l.n+f.n),p.w+h/6.*(k.w+2.*j.w+2.*l.w+f.w));
  return next.radial.x<limit;
}
void main(){
  float a=spin, c=cos(inclination),s=sin(inclination),delta=eye*eye-2.*eye+a*a,sigma=eye*eye+a*a*c*c;
  float A=pow(eye*eye+a*a,2.)-a*a*delta*s*s;
  vec2 screen=(2.*gl_FragCoord.xy-resolution)/resolution.y*tan(field*.5);
  vec3 dir=normalize(vec3(-1.,-screen.y,screen.x));
  L=s*sqrt(A/sigma)*dir.z;
  E=-sqrt(sigma*delta/A)+2.*eye*a/A*L;
  Q=sigma*dir.y*dir.y+c*c*(-a*a*E*E+(L/s)*(L/s));B=Q+(L-a*E)*(L-a*E);a2e2=a*a*E*E;
  Phase p=Phase(vec3(1./eye,-sqrt(sigma*delta)*dir.x/(eye*eye),azimuth),
    vec3(s,0.,c),vec3(c,0.,-s)*sqrt(sigma)*dir.y+vec3(0.,L/s,0.));
  horizon=1.+sqrt((1.-a)*(1.+a));innerHorizon=a*a/horizon;
  float boundary=1./(horizon+.0005);
  float h=.09/sqrt(1.+abs(Q)+L*L), throughput=1., firstShift=0.;
  vec3 light=vec3(0.); int crossings=0, first=-1, end=0;
  for(int i=0;i<760;i++){
    // The capture diagnostic is the exterior safety surface. Approach the true
    // horizon from outside without ever evaluating an interior stage.
    float safe=.32*(1./horizon-p.radial.x)/(abs(p.radial.y)+.0001);
    float dt=min(safe,h);
    Phase next;
    bool accepted=false;
    for(int retry=0;retry<6;retry++){
      if(exteriorStep(p,dt,next)){accepted=true;break;}
      dt*=.5;
    }
    if(!accepted)break;
    bool escaped=next.radial.x<=1./400. && next.radial.y<0.;
    bool captured=next.radial.x>=boundary;
    if(escaped || captured){
      // Locate the terminal surface within this step, including the sky
      // direction and any disk intersections up to the stopping event.
      float target=escaped?1./400.:boundary;
      float sub=dt*(p.radial.x-target)/(p.radial.x-next.radial.x);
      if(!exteriorStep(p,sub,next))break;
    }
    if(p.n.z*next.n.z<0.){
      float f=p.n.z/(p.n.z-next.n.z), r=1./mix(p.radial.x,next.radial.x,f);
      vec3 n=mix(p.n,next.n,f);
      float phi=atan(n.y,n.x)+mix(p.radial.z,next.radial.z,f);
      if(disk && r>=innerEdge && r<=outerEdge){

        float om=sense/(pow(r,1.5)+sense*a);
        float invUt=sqrt(max(0.,1.-2./r+4.*a*om/r-om*om*(r*r+a*a+2.*a*a/r)));
        float shift=invUt/abs(E-om*L);
        if(first<0){first=crossings;firstShift=shift;}
        vec3 tex=textureLod(material,vec2(fract(phi/(2.*pi)),(r-innerEdge)/(outerEdge-innerEdge)),crossings==0?.4:1.7).rgb;
        float heat=pow(innerEdge/r,emissivity)*sqrt(max(0.,1.-sqrt(innerEdge/r)));
        float edge=smoothstep(0.,.075,(outerEdge-r)/(outerEdge-innerEdge));
        float pattern=.15+3.7*pow(dot(tex,vec3(.48,.36,.16)),2.6);
        float flux=15.*heat*edge*pow(shift,4.)*pattern;
        vec3 tint=mix(vec3(1.,.29,.055),vec3(1.,.86,.65),smoothstep(.21,.85,shift*pow(heat,.25)));
        light+=throughput*flux*tint;throughput*=.22;
      }
      crossings++;
    }
    p=next;
    if(captured){end=1;break;}
    if(escaped){end=2;break;}
  }
  if(mode==3){color=vec4(vec3(firstShift/(1.+firstShift)),1.);return;}
  if(mode==2){color=vec4(end==1?vec3(1,0,0):end==2?vec3(0,1,0):vec3(0,0,1),1);return;}
  if(mode==1){color=vec4(first<0?vec3(.012):first==0?vec3(.31,.51,.62):first==1?vec3(1.,.51,.18):vec3(.36,1.,.71),1);return;}
  if(end==2){
    float longitude=atan(p.n.y,p.n.x)+p.radial.z;
    vec2 skyUV=vec2(fract(longitude/(2.*pi)),acos(clamp(p.n.z,-1.,1.))/pi);
    if(mode==4){color=vec4(skyUV,1.,1.);return;}
    light+=throughput*textureLod(stars,skyUV,.4).rgb*.78;
  }
  if(mode==4){color=vec4(0.,0.,0.,1.);return;}
  if(end==0){color=vec4(.31,.04,.36,1);return;}
  color=vec4(pow(1.-exp(-light),vec3(.78)),1.);
}
