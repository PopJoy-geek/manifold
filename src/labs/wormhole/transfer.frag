precision highp float;
uniform float observerL,alpha,columns;
const float PI=3.14159265359, H=1.57079632679;
float B(float u){float c=cos(u);return exp(-alpha*c*c)/c;}
// Integral on an interval with quadratic clustering at both ends. Evaluate
// the difference against the exact turning root to avoid subtraction near it.
float arc(float start,float end,float b,float root,int steps){
  float sum=0.;
  for(int i=0;i<64;i++){
    if(i>=steps)break;
    float z=PI*(float(i)+.5)/float(steps),u=start+(end-start)*pow(sin(.5*z),2.);
    float c=cos(u),E=exp(-2.*alpha*c*c),F=E-b*b*c*c;
    if(root>=0.){
      float delta=sin(abs(u)+root)*sin(abs(u)-root);
      float y=2.*alpha*delta;
      float em=abs(y)<.005?y*(1.+.5*y):exp(y)-1.;
      F=b*b*delta+exp(-2.*alpha*pow(cos(root),2.))*em;
    }
    sum+=sin(z)/sqrt(max(1.e-15,F));
  }
  return .5*abs(end-start)*PI*b*sum/float(steps);
}
void main(){
  float u=atan(observerL),bc=exp(-alpha),ro=B(u);
  float edge=asin(clamp(bc/ro,0.,1.));if(observerL>=0.)edge=PI-edge;
  float x=gl_FragCoord.x/columns*2.-1.;
  float eta=edge+(x<0.?-edge:PI-edge)*x*x;
  float b=ro*sin(eta),dir=cos(eta)>=0.?1.:-1.,side=dir,angle,coarse;
  bool inbound=dir*observerL<0.;
  if(abs(b-bc)<.0000015 && (inbound||abs(observerL)<.00001)){gl_FragColor=vec4(0.);return;}
  if(inbound && b>bc){
    float lo=0.,hi=abs(u);
    for(int j=0;j<24;j++){float mid=(lo+hi)*.5;if(B(mid)<b)lo=mid;else hi=mid;}
    float root=.5*(lo+hi);side=sign(observerL);
    angle=arc(root,abs(u),b,root,64)+arc(root,H,b,root,64);
    coarse=arc(root,abs(u),b,root,32)+arc(root,H,b,root,32);
  }else{
    float split=inbound?0.:u;
    angle=arc(u,split,b,-1.,64)+arc(split,side*H,b,-1.,64);
    coarse=arc(u,split,b,-1.,32)+arc(split,side*H,b,-1.,32);
  }
  float error=abs(angle-coarse);
  gl_FragColor=vec4(angle,side,b,error<.018&&angle<8.*PI?1.:0.);
}
