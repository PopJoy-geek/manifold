precision highp float;
uniform sampler2D transferMap;
uniform float columns,observerL,alpha,aspect,field,yaw,pitch;
uniform vec2 viewport;
uniform mat4 frame;
uniform mat3 spherical;
uniform vec3 beacon;
uniform float beaconGain;
const float PI=3.14159265359;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float haze(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float clouds(vec2 p){return .54*haze(p)+.27*haze(p*2.09+8.)+.13*haze(p*4.2+5.)+.06*haze(p*8.5);}
vec3 stars(vec2 uv,float n,float seed){
  vec2 p=uv*vec2(n,n*.5),cell=floor(p),f=fract(p);
  vec2 key=vec2(mod(cell.x,n),cell.y)+seed;
  float mag=hash(key),width=.025+.095*pow(mag,11.);
  vec2 d=f-(.16+.68*vec2(hash(key+3.7),hash(key-5.2)));
  float aa=clamp(max(fwidth(p.x),fwidth(p.y)),.018,.45);
  float variance=width*width+.12*aa*aa;
  float peak=exp(-dot(d,d)/(2.*variance))*width*width/variance;
  return mix(vec3(.66,.81,1.),vec3(1.,.82,.56),hash(key+17.))*peak*(.15+3.8*pow(mag,8.));
}
vec3 sky(vec3 d,float side){
  bool a=side>0.;
  if(!a)d=mat3(.8,0.,.6,0.,1.,0.,-.6,0.,.8)*d;
  vec2 uv=vec2(atan(d.y,d.x)/(2.*PI)+.5,acos(clamp(d.z,-1.,1.))/PI);
  vec2 cloudUV=vec2(d.y+.38*d.x,d.z-.25*d.x);
  float seed=a?7.:43.;
  float dust=clouds(6.*cloudUV+seed),fine=clouds(23.*cloudUV-seed);
  vec3 pole=a?normalize(vec3(.20,.68,.72)):normalize(vec3(.10,-.35,.93));
  float band=dot(d,pole)+.22*(dust-.5);
  float mist=exp(-4.*abs(band))*smoothstep(.19,.78,dust);
  float vein=exp(-13.*abs(band+.11*sin(6.*d.y)))*smoothstep(.24,.78,fine);
  vec3 neb=a?vec3(.19,.50,.67):vec3(.92,.43,.20);
  vec3 col=(a?vec3(.009,.021,.045):vec3(.032,.011,.025))+neb*(mist*.60+vein*.76);
  col*=1.-.68*exp(-38.*abs(band-.04))*dust;
  col+=stars(uv,360.,seed)+stars(uv,920.,seed+31.)*.65;
  return col;
}
void main(){
  vec2 xy=(gl_FragCoord.xy/viewport*2.-1.)*tan(field*.5);
  float cy=cos(yaw),sy=sin(yaw),cp=cos(pitch),sp=sin(pitch);
  vec3 look=normalize(vec3(-cp*cy,-sp,cp*sy)+xy.x*aspect*vec3(-sy,0.,-cy)+xy.y*vec3(sp*cy,-cp,-sp*sy));
  vec4 k=frame*vec4(-1.,look);vec3 n=normalize(k.yzw);
  float eta=atan(length(n.yz),n.x);
  float c=inversesqrt(1.+observerL*observerL);
  float edge=asin(clamp(c*exp(alpha*(c*c-1.)),0.,1.));if(observerL>=0.)edge=PI-edge;
  float delta=eta-edge,x=sign(delta)*sqrt(abs(delta)/(delta<0.?edge:PI-edge));
  float idx=clamp((1.+x)*.5*columns-.5,0.,columns-1.);
  vec4 left=texture2D(transferMap,vec2((floor(idx)+.5)/columns,.5)),right=texture2D(transferMap,vec2((ceil(idx)+.5)/columns,.5));
  if(left.w<.5||right.w<.5||left.y!=right.y||abs(left.x-right.x)>.16){gl_FragColor=vec4(.31,.17,.43,1.);return;}
  // Both radial endpoints have exactly zero swept angle. The nearest
  // table texel is half a cell inside that endpoint.
  float edgeCell=(2.-1./columns)/columns;
  float radialWeight=min(1.,min(eta/(edge*edgeCell),(PI-eta)/((PI-edge)*edgeCell)));
  float psi=mix(left.x,right.x,fract(idx))*max(radialWeight,0.);
  vec2 tangent=n.yz/max(length(n.yz),1.e-12);
  vec3 d=spherical*vec3(cos(psi),sin(psi)*tangent);
  float g=1./(-k.x*exp(alpha*c*c));
  vec3 col=sky(normalize(d),left.y)*clamp(pow(g,3.),.16,4.);
  float spot=length(look-beacon);
  col+=vec3(1.,.88,.48)*beaconGain*exp(-spot*spot/.000035);
  gl_FragColor=vec4(pow(1.-exp(-col),vec3(.79)),1.);
}
