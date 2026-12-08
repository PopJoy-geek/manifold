import {sourcesGLSL} from './sourceShader.js';
// All intermediate colours are linear radiance. A bounded encoding allows
// multisample postprocessing on WebGL2 without floating-point render targets.
export const vertex = `
out vec2 vUv;
void main() { vUv=uv; gl_Position=vec4(position.xy,0.,1.); }
`;
const common = `
in vec2 vUv;
out vec4 outputColor;
vec3 packLight(vec3 c) { return c/(1.+c); }
vec3 unpackLight(vec3 c) { return c/max(1.-c,vec3(.002)); }
`;
export const trace = common + `
uniform highp sampler2D paths;
uniform sampler2D gas, sky;
uniform vec2 resolution, annulus;
uniform float distanceM, critical, inclination, azimuth, field, clockM, angleLimit;
uniform int mode;
const float PI=3.14159265359, TAU=6.28318530718;

float rowValue(ivec2 column,float weight,int row) {
  return mix(texelFetch(paths,ivec2(column.x,row),0).r,
             texelFetch(paths,ivec2(column.y,row),0).r,weight);
}
${sourcesGLSL}
vec3 starlight(vec3 direction,float lod) {
  vec2 uv=vec2(atan(direction.z,direction.x)/TAU+.5,acos(clamp(direction.y,-1.,1.))/PI);
  vec3 color=textureLod(sky,uv,lod).rgb;
  return 1.8*color*color;
}
vec3 ray(vec2 pixel) {
  float lens=tan(field*.5);
  vec2 h=(pixel*2.-resolution)*lens/resolution.y;
  float b=distanceM*length(h)/sqrt((1.+dot(h,h))*(1.-2./distanceM));
  float si=sin(inclination),ci=cos(inclination),sa=sin(azimuth),ca=cos(azimuth);
  vec3 eye=vec3(si*ca,ci,si*sa);
  vec3 tangent=length(h)==0.?vec3(-sa,0.,ca):(h.x*vec3(-sa,0.,ca)+h.y*vec3(-ci*ca,si,-ci*sa))/length(h);
  if(b<=.1)return mode==0?axialSource(eye,tangent,b):vec3(0.);
  ivec2 dims=textureSize(paths,0);
  float halfSize=float(dims.x/2), upper=distanceM/sqrt(1.-2./distanceM);
  float x=b<critical ? clamp(halfSize-.5-halfSize*sqrt(1.-b/critical),0.,halfSize-1.) :
    clamp(halfSize-.5+halfSize*sqrt((b-critical)/(upper-critical)),halfSize,float(dims.x-1));
  ivec2 col=ivec2(int(floor(x)),int(ceil(x)));
  float wt=fract(x);
  int endRow=dims.y-1;
  float terminal=rowValue(col,wt,endRow);
  float endAngle=abs(terminal);
  float nearest=endAngle;
  vec3 emitted=vec3(0.);
  if(sourceCount>0 && mode==0) sourceHit(eye,tangent,b,col,wt,endRow,endAngle,nearest,emitted);
  float trans=1.;
  vec3 light=vec3(0.);
  if(mode!=1) {
    float node=atan(-ci,tangent.y);
    if(node<0.) node+=PI;
    float amplitude=length(vec2(ci,tangent.y));
    float thickness=asin(min(.95,.027/amplitude));
    // Increasing azimuth points toward +z at azimuth zero (axis -y).
    // Reverse the past-directed ray to obtain the emitted photon's L/E.
    float lambda=b*cross(eye,tangent).y;
    for(int order=0;order<5;order++) {
      float center=node+float(order)*PI;
      if(center-thickness>nearest || trans<.015) break;
      for(int layer=-1;layer<=1;layer++) {
        float psi=center+float(layer)*thickness*.78;
        if(psi<=0. || psi>=nearest) continue;
        float y=psi/angleLimit*float(endRow-1);
        float u=mix(rowValue(col,wt,int(y)),rowValue(col,wt,int(y)+1),fract(y));
        if(u<=1./annulus.y || u>=1./annulus.x) continue;
        float r=1./u, width=annulus.y-annulus.x, radial=(r-annulus.x)/width;
        vec3 hit=cos(psi)*eye+sin(psi)*tangent;
        float omega=pow(r,-1.5);
        vec2 polar=vec2(atan(hit.z,hit.x)/TAU-clockM*omega/TAU,radial);
        vec3 grain=textureLod(gas,polar,order==0 ? .4 : 2.).rgb;
        float edge=smoothstep(0.,.035,radial)*smoothstep(0.,.18,1.-radial);
        float pattern=.055+3.9*pow(.52*grain.r+.33*grain.g+.15*grain.b,2.8);
        float emiss=pow(annulus.x/r,3.)*(1.-sqrt(annulus.x/r))/.057;
        float shift=sqrt(1.-3./r)/(sqrt(1.-2./distanceM)*(1.-lambda*omega));
        float temp=clamp(pow(emiss,.40)*shift*(.76+.35*grain.r),0.,1.5);
        vec3 spectrum=mix(vec3(1.,.085,.016),vec3(1.,.34,.085),smoothstep(.24,.94,temp));
        spectrum=mix(spectrum,vec3(1.,.84,.65),smoothstep(.88,1.48,temp));
        float mu=amplitude*b*sqrt(1.-2./r)/r;
        float alpha=1.-exp(-.19*edge*(.6+.7*grain.r)/max(.075,mu));
        vec3 emission=4.6*pattern*emiss*pow(shift,3.)*spectrum;
        if(mode==2) emission=order==0 ? vec3(.21,.38,.46) : order==1 ? vec3(1.8,.42,.05) : vec3(.55,1.65,1.3);
        light+=trans*alpha*emission;
        trans*=1.-alpha;
      }
    }
  }
  if(nearest<endAngle)light+=trans*emitted;
  else if(terminal>0. && endAngle<angleLimit-.0001 && mode!=2) {
    // Angular compression around the separatrix can map many star texels
    // into one pixel. Filter along that unresolved angular footprint.
    float skyFootprint=upper*2.*lens/resolution.y / max(b-critical,.001)*min(1.,4./b);
    float lod=clamp(log2(max(1.,skyFootprint*float(textureSize(sky,0).y)/PI)),0.,6.);
    light+=trans*starlight(cos(endAngle)*eye+sin(endAngle)*tangent,lod);
  }
  return light;
}
void main() {
  vec2 p=vUv*resolution;
  vec3 color=ray(p);
  // Subpixel integration near the critical curve resolves thin secondary arcs.
  vec2 h=(2.*p-resolution)*tan(.5*field)/resolution.y;
  float upper=distanceM/sqrt(1.-2./distanceM);
  float b=upper*length(h)/sqrt(1.+dot(h,h));
  if(abs(b-critical)<max(.25,6.*upper*tan(.5*field)/resolution.y)){
    color=(ray(p+vec2(-.32,-.16))+ray(p+vec2(.16,-.32))+ray(p+vec2(.32,.16))+ray(p+vec2(-.16,.32)))*.25;
  }
  outputColor=vec4(packLight(color),1.);
}
`;
export const glow = common + `
uniform sampler2D source;
uniform vec2 delta;
uniform bool extract;
vec3 sampleLight(vec2 uv) {
  vec3 c=unpackLight(texture(source,uv).rgb);
  return extract ? c*smoothstep(.55,2.4,max(c.r,max(c.g,c.b))) : c;
}
void main(){
  vec3 c=.22703*sampleLight(vUv);
  c+=.31622*(sampleLight(vUv+delta*1.3846)+sampleLight(vUv-delta*1.3846));
  c+=.07027*(sampleLight(vUv+delta*3.2308)+sampleLight(vUv-delta*3.2308));
  outputColor=vec4(packLight(c),1.);
}
`;
export const composite = common + `
uniform sampler2D source,bloom;
void main(){
  vec3 c=unpackLight(texture(source,vUv).rgb)+.125*unpackLight(texture(bloom,vUv).rgb);
  c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);
  outputColor=vec4(pow(clamp(c,0.,1.),vec3(.45455)),1.);
}
`;
