// The emitting volume is sampled on three constant-colatitude sheets. All
// current timelike experiments have constant central colatitude. Crossing a
// sheet fixes psi, radius and lookback time without a per-pixel marching loop.
export const sourcesGLSL = `
uniform highp sampler2D sources;
uniform int sourceCount;
uniform float reception;
vec4 entry(int k){
  int w=textureSize(sources,0).x;
  return texelFetch(sources,ivec2(k%w,k/w),0);
}
float rstar(float r){return r+2.*log((r-2.)*.5);}
vec2 axialRay(float r,float b){
  float span=1./r-1./distanceM,mid=.5*(1./r+1./distanceM);
  vec2 result=vec2(0.);
  for(int sign=-1;sign<=1;sign+=2){
    float u=mid+float(sign)*span*.288675135;
    float d=sqrt(1.-b*b*u*u*(1.-2.*u));
    result+=vec2(b/d,b*b/(d*(1.+d)));
  }
  return result*(.5*span)+vec2(0.,rstar(distanceM)-rstar(r));
}
float axialArrival(vec4 row,float b){return row.x+axialRay(row.y,b).y;}
vec3 axialSource(vec3 eye,vec3 tangent,float b){
  float nearest=0.;
  vec3 radiance=vec3(0.);
  for(int k=0;k<sourceCount;k++){
    vec4 meta=entry(3*k),color=entry(3*k+1);
    int base=int(meta.x),lo=0,hi=int(meta.y)-1;
    if(reception<axialArrival(entry(base),b) || reception>axialArrival(entry(base+2*hi),b))continue;
    while(hi-lo>1){int mid=(lo+hi)/2;if(axialArrival(entry(base+2*mid),b)<=reception)lo=mid;else hi=mid;}
    vec4 a=entry(base+2*lo),z=entry(base+2*hi);
    float left=0.,right=1.;
    for(int i=0;i<18;i++){
      float mid=.5*(left+right);
      if(axialArrival(mix(a,z,mid),b)<=reception)left=mid;else right=mid;
    }
    float frac=.5*(left+right);
    vec4 row=mix(a,z,frac);
    float r=row.y;
    if(r>=distanceM || r<=nearest)continue;
    float psi=axialRay(r,b).x,c=cos(psi),s=sin(psi);
    vec3 n=c*eye+s*tangent,dir=-s*eye+c*tangent;
    float th=acos(clamp(n.y,-1.,1.)),ph=atan(n.z,n.x),st=sin(th);
    float dp=ph-row.z;
    vec2 offset=vec2(th-meta.z,st*atan(sin(dp),cos(dp)))/.075;
    float d2=dot(offset,offset);
    if(d2>=1.)continue;
    vec4 u=mix(entry(base+2*lo+1),entry(base+2*hi+1),frac);
    float f=1.-2./r,norm=f*u.x*u.x-u.y*u.y/f-r*r*(u.z*u.z+st*st*u.w*u.w);
    if(norm<=0.)continue;
    float kt=dot(dir,vec3(cos(th)*cos(ph),-st,cos(th)*sin(ph)));
    float kp=dot(dir,vec3(-sin(ph),0.,cos(ph)));
    float energy=(u.x-sqrt(1.-b*b*f/(r*r))*u.y/f+b*(kt*u.z+st*kp*u.w))/sqrt(norm);
    if(energy<=0.)continue;
    float g=1./(sqrt(1.-2./distanceM)*energy);
    radiance=2.8*pow(color.yzw,vec3(2.2))*g*g*g*(1.-.6*d2);
    nearest=r;
  }
  return radiance;
}
void sourceHit(vec3 eye,vec3 tangent,float b,ivec2 col,float wt,int last,float terminal,
               out float nearest,out vec3 radiance){
  nearest=terminal; radiance=vec3(0.);
  float amp=length(vec2(eye.y,tangent.y)),phase=atan(tangent.y,eye.y);
  for(int k=0;k<sourceCount;k++){
    vec4 meta=entry(3*k),color=entry(3*k+1),range=entry(3*k+2);
    for(int layer=-1;layer<=1;layer++){
      float theta=meta.z+float(layer)*.075*.65;
      if(theta<=0. || theta>=PI || abs(cos(theta))>amp)continue;
      float delta=acos(clamp(cos(theta)/amp,-1.,1.));
      for(int side=-1;side<=1;side+=2){
        float first=mod(phase+float(side)*delta,TAU);
        for(float psi=first;psi<nearest;psi+=TAU){
          float y=psi/angleLimit*float(last-1);
          vec3 row0=mix(texelFetch(paths,ivec2(col.x,int(y)),0).rgb,texelFetch(paths,ivec2(col.y,int(y)),0).rgb,wt);
          vec3 row1=mix(texelFetch(paths,ivec2(col.x,int(y)+1),0).rgb,texelFetch(paths,ivec2(col.y,int(y)+1),0).rgb,wt);
          vec3 path=mix(row0,row1,fract(y));
          if(path.x<=0. || path.x>=.5)continue;
          float r=1./path.x;
          if(r<meta.w || r>color.x)continue;
          float rs=rstar(r), delay=rstar(distanceM)-rs+path.z;
          if(path.y<0. && b>critical){
            float peri=2.*b/sqrt(3.)*cos(acos(-critical/b)/3.);
            delay+=2.*(rs-rstar(peri));
          }
          float emit=reception-delay;
          if(emit<range.x || emit>range.y)continue;
          int base=int(meta.x), lo=0,hi=int(meta.y)-1;
          while(hi-lo>1){int mid=(lo+hi)/2;if(entry(base+2*mid).x<=emit)lo=mid;else hi=mid;}
          vec4 a=entry(base+2*lo),z=entry(base+2*hi);
          float frac=clamp((emit-a.x)/max(1.e-12,z.x-a.x),0.,1.);
          vec4 emitter=mix(a,z,frac);
          vec3 n=cos(psi)*eye+sin(psi)*tangent;
          float phi=atan(n.z,n.x), dphi=phi-emitter.z;
          vec3 d=vec3((r/emitter.y-1.)/.075,sin(theta)*atan(sin(dphi),cos(dphi))/.075,float(layer)*.65);
          float d2=dot(d,d);
          if(d2>=1.)continue;
          vec4 u=mix(entry(base+2*lo+1),entry(base+2*hi+1),frac);
          u.y*=r/emitter.y;
          float f=1.-2./r,st=sin(theta);
          float norm=f*u.x*u.x-u.y*u.y/f-r*r*(u.z*u.z+st*st*u.w*u.w);
          if(norm<=0.)continue;
          vec3 dir=-sin(psi)*eye+cos(psi)*tangent;
          float kth=dot(dir,vec3(cos(theta)*cos(phi),-st,cos(theta)*sin(phi)));
          float kph=dot(dir,vec3(-sin(phi),0.,cos(phi)));
          float energy=(u.x-b*path.y*u.y/f+b*(kth*u.z+kph*st*u.w))/sqrt(norm);
          if(energy<=0.)continue;
          float g=1./(sqrt(1.-2./distanceM)*energy);
          radiance=2.8*pow(color.yzw,vec3(2.2))*g*g*g*(1.-.6*d2);
          nearest=psi;
        }
      }
    }
  }
}
`;
