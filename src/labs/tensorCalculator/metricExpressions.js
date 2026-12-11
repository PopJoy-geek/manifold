// Display expressions use the same coordinate order as each registered field.
const flat=['-1','1','1','1'];
const angular=['r^2','r^2\\sin^2\\theta'];
const spherical=['-1','1',...angular];
const kerr=['H-1','\\Sigma/\\Delta','\\Sigma','(r^2+a^2+Ha^2\\sin^2\\theta)\\sin^2\\theta'];
const diagonal={
 plane:['1','1'],sphere:['a^2','a^2\\sin^2\\theta'],cylinder:['a^2','1'],
 stereo:Array(2).fill('\\left[2a^2/(a^2+u^2+v^2)\\right]^2'),
 saddle:['1+u^2/a^2','1+v^2/a^2'],torus:['(R+r\\cos v)^2','r^2'],
 cartesian:flat,boosted:flat,polar:spherical,static:['-f','1/f',...angular],
 'ingoing-ef':['-f','0',...angular],ks:['H-1','1+H',...angular],
 'schwarzschild-extension':['-C','C',...angular],kerr,kerrKS:[kerr[0],'1+H',...kerr.slice(2)],
 flrw:['-1','a(t)^2','a(t)^2 S_k(\\chi)^2','a(t)^2 S_k(\\chi)^2\\sin^2\\theta'],
 ellis:['-\\exp(2\\Phi)','1','a^2+\\ell^2','(a^2+\\ell^2)\\sin^2\\theta']
};
const cross={saddle:{'01':'-uv/a^2'},'ingoing-ef':{'01':'1'},ks:{'01':'H'},
 kerr:{'03':'-Ha\\sin^2\\theta'},kerrKS:{'01':'H','03':'-Ha\\sin^2\\theta','13':'-(1+H)a\\sin^2\\theta'}};
const definitions={static:'f=1-2M/r','ingoing-ef':'f=1-2M/r',ks:'H=2M/r',
 'schwarzschild-extension':'C=32M^3 e^{-r/(2M)}/r,\\quad (r/(2M)-1)e^{r/(2M)}=X^2-T^2',
 kerr:'a=M\\chi,\\quad\\Sigma=r^2+a^2\\cos^2\\theta,\\quad\\Delta=r^2-2Mr+a^2,\\quad H=2Mr/\\Sigma',
 ellis:'\\Phi=\\alpha a^2/(a^2+\\ell^2)'};
export function metricExpression(id,i,j){
 const formula=i===j?diagonal[id]?.[i]:cross[id]?.[[i,j].sort().join('')];
 return {formula:formula??'0',definitions:definitions[id==='kerrKS'?'kerr':id]};
}
