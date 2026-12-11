const paper='https://arxiv.org/pdf/2608.29229v1';
const states=[
 [[.5,.5,-.5,5],[1,.5,.5,5],[3,-.5,.5,5],[1.5,-.5,-.5,5]],
 [[.1,0,0,.01],[.1,.99,0,1],[.5,0,0,1],[.1,0,.99,1]],
 [[.1,0,0,20],[.00414329639576,.9946418833556542,0,.05],[.01,0,0,.05],[.00414329639576,0,.9946418833556542,.05]]
];
const purposes=[
 ['用平移后的正弦密度检验误差随网格细化的变化。','Measure refinement error against an exactly translated density wave.'],
 ['观察四个不同流体状态在中央相遇后形成的波系。','Inspect the waves formed where four distinct fluid states meet.'],
 ['比较同一激波压缩轻、重气泡时材料界面的变形与旋转。','Compare deformation and vorticity as a shock passes a light or heavy bubble.'],
 ['用密度和纹影定位喷流头部的弓形激波及周围的茧。','Use density and schlieren to locate the jet bow shock and surrounding cocoon.'],
 ['检验数值方法保持跨声速稳态的能力，以及视界两侧的流量。','Test preservation of a transonic steady state and measure the flux across the horizon.'],
 ['沿子午面寻找迎风侧和下游密度锥，比较切除半径与事件视界。','Locate the upstream wind and downstream density cone on a meridional slice. Compare excision with the horizon.'],
 ['在相同时间与颜色范围内，比较四种自旋对赤道风吸积的影响。','Compare equatorial wind accretion at four spins using a common time and color scale.']
];
const cfg=(id,zh,en,section,eq,ref,page,geometryId,domain,mesh,g,oe,times,initialCondition,boundaryConditions,parameters,solverType)=>({
 id,title:{zh,en},purpose:purposes[section-1],paperSection:'6.'+section,equationRefs:eq,figureRefs:ref,geometryId,coordinateSystem:{plane:'x,y',cylinder:'r,z',schwarzschild:'r,θ',kerr:'r,φKS'}[geometryId],
 domain,mesh,eos:g,cfl:.8,polynomialDegree:2,oeStrength:oe,finalTime:times.at(-1),snapshotTimes:times,initialCondition,boundaryConditions,parameters,
 availableFields:['ρ','p','vx','vy','L','η','q(U)'],referenceAssets:(section===3?[39,40]:section===7?[46,47]:[page]).map(p=>paper+'#page='+p),solverType,
 implementationStatus:solverType==='reference'?'initial-only':'educational',provenance:'Fu & Liu, arXiv:2608.29229v1, p. '+page,validationStatus:'see docs/v2.2-validation.md'
});
const unit=[[0,1],[0,1]],fine=[.01,.02,.05],all=[0,...fine],out=['透射流出','Transmissive outflow'];
export const presets=[
 cfg('wave','光滑行波','Smooth traveling wave',1,'148–149','Table 2',36,'plane',unit,[16,16],5/3,all,[.1],['正弦密度扰动','Sinusoidal density at constant pressure and velocity'],['双向周期','Periodic in both directions'],{meshes:[16,32,64,128],p:1,speed:.99},'fv'),
 ...states.map((quadrants,i)=>cfg('riemann'+(i+1),'二维黎曼问题 '+(i+1),'2D Riemann '+(i+1),2,String(150+i),'Fig. 2',38,'plane',unit,[400,400],5/3,[.02],[.4],['四象限：右上、左上、左下、右下','Four quadrants: UR, UL, LL, LR'],out,{quadrants},'fv')),
 ...[.1358,3.1538].map((rho,i)=>cfg(i?'heavy':'light',i?'重气泡':'轻气泡',i?'Heavy bubble':'Light bubble',3,'153–155','Figs. 3–4',39,'plane',[[0,325],[-45,45]],[650,180],5/3,fine,i?[100,200,300,400,500]:[90,180,270,360,450],['左行激波撞击圆形气泡','Left-moving shock striking a circular bubble'],['上下反射，左流出，右给定激波后态','Reflect y, left outflow, prescribed postshock right'],{bubble:[215,0,25],shock:265,ambient:[1,0,0,.05],post:[1.865225080631180,-.196781107378299,0,.15],rho},'fv')),
 cfg('jet','轴对称 C2 喷流','Axisymmetric C2 jet',4,'156–157','Fig. 5',42,'cylinder',[[0,15],[0,45]],[360,1080],5/3,[.02],[60,80,100],['均匀环境，底部窄束注入','Uniform ambient, narrow beam inlet'],['轴对称；底边喷口/环境；外径特征远场；顶部流出','Axis symmetry; inlet/ambient at base; characteristic outer radius; top outflow'],{ambient:[1,0,0,.000170305],beam:[.01,0,.99,.000170305],radius:1},'fv'),
 cfg('michel','Michel 稳态吸积','Michel accretion',5,'158','Table 3',43,'schwarzschild',[[1.5,11.5],[0,Math.PI]],[16,4],4/3,all,[2],['跨声速 Michel 剖面','Transonic Michel branch'],['两径向边界解析解，极轴正则','Analytic radial boundaries; regular polar axes'],{M:1,rc:8,mdot:1,meshes:[16,32,64,128]},'analytic'),
 cfg('m1a','史瓦西风吸积','Schwarzschild M1a wind',6,'159–160','Fig. 6',45,'schwarzschild',[[1.5,10/.26],[0,Math.PI]],[256,128],4/3,[.02],[500],['正 z 风；局部初值为教学重建','Positive z wind; local initialization is an educational reconstruction'],['远场风、内径流出、极轴正则（见原文）','Wind far field, inner outflow and regular axes (see paper)'],{M:1,rho:1e-6,speed:.5,cs:.1,p:7.7319587628866007e-9,Mach:5,racc:1/.26},'fv'),
 ...[0,.5,.9,.99].map((a,i)=>cfg('kerr'+(i+1),'克尔风吸积 χ='+a,'Kerr wind χ='+a,7,'161–164','Figs. 7–8',46,'kerr',[[[1.8,1.8,1.4,1][i],50.9],[0,2*Math.PI]],[200,160],5/3,[.02],[500],['按 Font 等式 (38)–(43) 初始化欧拉观测者测得的风速','Metric-adapted Eulerian wind, Font et al. (38)–(43)'],['方位周期，外径固定初态，内径流出','Periodic azimuth, fixed outer wind, transmissive inner boundary'],{M:1,a,rho:1,speed:.5,cs:.1,Mach:5,p:6/985},'fv'))
];
export const findCase=id=>presets.find(p=>p.id===id);
