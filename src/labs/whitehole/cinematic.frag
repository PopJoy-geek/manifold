precision highp float;
uniform vec2 viewport;
uniform mat3 cameraBasis;
uniform vec3 eye;
uniform float tanFov, activeRadius, previousRadius, flow, hasTrack;
uniform sampler2D sky;
uniform float skyReady;
const float PI=3.14159265;

float hash(vec3 p){
  p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);
}
float noise3(vec3 p){
  vec3 i=floor(p), f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),
                 mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),
                 mix(hash(i+vec3(0,1,1)),hash(i+1.),f.x),f.y),f.z);
}
float clouds(vec3 p){return .57*noise3(p)+.29*noise3(p*2.07+3.)+.14*noise3(p*4.15);}
vec3 skyColor(vec3 d){
  vec2 uv=vec2(.5+atan(d.y,d.x)/(2.*PI),acos(clamp(d.z,-1.,1.))/PI);
  float band=dot(d,normalize(vec3(.5,.34,.8)));
  float dust=clouds(d*5.);
  float haze=exp(-7.*abs(band+.25*dust-.14))*smoothstep(.25,.82,dust);
  vec3 stars=texture2D(sky,uv).rgb;
  return vec3(.005,.009,.018)+vec3(.10,.135,.19)*haze
         +skyReady*pow(stars,vec3(1.55))*(1.20+.5*dust);
}
void main(){
  vec2 ndc=2.*gl_FragCoord.xy/viewport-1.;
  vec3 ray=normalize(cameraBasis*vec3(ndc*vec2(viewport.x/viewport.y,1.)*tanFov,-1.));
  float along=-dot(eye,ray);
  vec3 closest=eye+along*ray;
  float b=length(closest);
  // Softened lens warp for orientation only. No arrival-time or flux prediction.
  vec3 skyRay=normalize(ray-.19*closest/(.11+b*b));
  vec3 col=skyColor(skyRay);
  float arc=atan(closest.z,closest.x+.0001);
  float veil=clouds(normalize(closest+vec3(.001))*3.3);
  col+=vec3(.16,.083,.043)*exp(-1.85*b*b)*(.5+veil);
  // Transparent, folded emitting layers. Their phase and envelope follow the
  // current accepted radius; stationary selections have no independent clock.
  float phase=activeRadius;
  float envelope=clamp(.38+.24*sqrt(max(phase,0.)),.4,1.2);
  vec3 warm=mix(vec3(.96,.38,.19),vec3(1.,.74,.40),smoothstep(-.01,.01,flow));
  vec3 light=vec3(0.);
  for(int i=0;i<6;i++){
    float layer=float(i)/5.;
    float shell=envelope*(.22+.78*layer);
    float disc=shell*shell-b*b;
    if(disc>0.){
      vec3 n=(closest-ray*sqrt(disc))/shell;
      float warp=clouds(n*2.8+vec3(.2*phase,1.3,-.4*layer));
      float fold=n.z+.43*n.x+.30*sin(3.2*n.y+4.*warp)+.21*n.x*n.y;
      float contour=fold+.20*sin(8.*warp+2.5*layer)-.09*layer;
      float ridge=exp(-27.*abs(contour));
      float filigree=.5+.5*sin(48.*contour+17.*warp+6.*layer);
      float threads=pow(filigree,6.)*exp(-6.*abs(contour));
      float limb=1./(.31+sqrt(disc)/shell);
      light+=(warm*ridge*.82+vec3(.6,.8,1.)*threads*.19)*limb*(.4+.7*warp);
    }
  }
  float outside=max(0.,b-envelope*.4);
  float jet=pow(.5+.5*cos(2.*(arc-.48)+3.*veil),11.);
  float ripple=sin(5.*b+3.*arc-1.6*phase);
  float striae=pow(.5+.5*sin(92.*arc+11.*veil+.85*ripple-3.*phase),6.);
  light+=hasTrack*warm*jet*(.09+.52*striae)*exp(-2.5*outside)*smoothstep(.12,.5,b);
  // A faint eccentric ridge makes the *change* in selected areal radius
  // legible even before the marker reaches the horizon.
  float pulse=exp(-18.*abs(b-clamp(phase,.08,3.)))*(.2+.8*jet);
  light+=pulse*warm*hasTrack*(.12+min(.3,abs(activeRadius-previousRadius)*2.));
  col+=light*(.34+.66*hasTrack);
  col=1.-exp(-col*1.45);
  gl_FragColor=vec4(pow(col,vec3(.86)),1.);
}
