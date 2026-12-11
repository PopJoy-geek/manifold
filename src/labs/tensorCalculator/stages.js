export const stages=[
 ['g','度规','Metric','ds^2=g_{ij}dq^idq^j',2],
 ['inverse','逆度规','Inverse metric','g^{ij}=C_{ji}/\\det g',2],
 ['dg','度规导数','Metric derivatives','D_{kij}=\\partial_k g_{ij}',3],
 ['gamma','克氏符号','Christoffel symbols','\\Gamma^i{}_{jk}=\\tfrac12 g^{il}(D_{jlk}+D_{klj}-D_{ljk})',3],
 ['dGamma','联络导数','Connection derivatives','\\partial_a\\Gamma^i{}_{jk}',4],
 ['riemann','黎曼曲率','Riemann tensor','R^i{}_{jkl}=\\partial_k\\Gamma^i{}_{lj}-\\partial_l\\Gamma^i{}_{kj}+\\Gamma^i{}_{km}\\Gamma^m{}_{lj}-\\Gamma^i{}_{lm}\\Gamma^m{}_{kj}',4],
 ['lowered','降指标','Lowered Riemann','R_{ijkl}=g_{im}R^m{}_{jkl}',4],
 ['ricci','里奇张量','Ricci tensor','R_{ij}=\\sum_k R^k{}_{ikj}',2],
 ['scalar','标量曲率','Ricci scalar','R=\\sum_{ij}g^{ij}R_{ij}',0],
 ['half','曲率迹项','Trace term','H_{ij}=\\tfrac12 Rg_{ij}',2],
 ['einstein','爱因斯坦张量','Einstein tensor','G_{ij}=R_{ij}-H_{ij}',2],
 ['stress','场方程','Field equations','T_{ij}^{\\rm eff}=(G_{ij}+\\Lambda g_{ij})/(8\\pi)',2]
];
export const meaning={
 g:['坐标基向量的内积决定局部长度和时间。','Inner products of coordinate basis vectors give local lengths and times.'],
 inverse:['逆度规将下标升为上标。','The inverse raises a covariant index.'],
 dg:['改变一个坐标，观察局部尺和钟如何变化。','Vary one coordinate to measure how local rulers and clocks change.'],
 gamma:['联络描述坐标基的变化；平直时空的球坐标也有非零联络。','The connection tracks basis changes, even in flat spacetime in spherical coordinates.'],
 dGamma:['在相邻点比较同一联络分量。','Compare one connection coefficient at neighboring points.'],
 riemann:['曲率衡量沿闭合小回路平移后向量的改变。','Curvature measures how parallel transport around a small loop changes a vector.'],
 lowered:['使用度规缩并第一个指标。','Contract the leading index with the metric.'],
 ricci:['把黎曼张量的第一和第三个指标缩并，衡量测地线束聚焦。','Contract the first and third indices to measure geodesic focusing.'],
 scalar:['对所有逆度规与里奇分量求和，包括非对角项。','Sum every inverse metric–Ricci product, including cross terms.'],
 half:['从里奇张量中扣除的迹项。','The trace contribution subtracted from Ricci.'],
 einstein:['二维曲面恒有 G=0；四维真空也可有潮汐曲率。','In two dimensions G vanishes identically. Four-dimensional vacuum can still have tidal curvature.'],
 stress:['已知四维度规和 Λ 后推断有效应力能量。给定物质求未知度规需要另解微分方程。','Infer effective stress-energy from the given four-metric and Λ. Finding an unknown metric from matter requires solving differential equations.']
};
export function dependencies(key,I,n){
 const [i,j,k,l]=I,ids=Array.from({length:n},(_,a)=>a),ref=(k,...v)=>({k,v});
 switch(key){
 case 'inverse':return ids.map(a=>ids.map(b=>ref('g',a,b)));
 case 'dg':return [[ref('g',j,k)]];
 case 'gamma':return ids.map(m=>[ref('inverse',i,m),ref('dg',j,m,k),ref('dg',k,m,j),ref('dg',m,j,k)]);
 case 'dGamma':return [[ref('gamma',j,k,l)]];
 case 'riemann':return [[ref('dGamma',k,i,l,j),ref('dGamma',l,i,k,j)],...ids.map(m=>[ref('gamma',i,k,m),ref('gamma',m,l,j),ref('gamma',i,l,m),ref('gamma',m,k,j)])];
 case 'lowered':return ids.map(m=>[ref('g',i,m),ref('riemann',m,j,k,l)]);
 case 'ricci':return ids.map(m=>[ref('riemann',m,i,m,j)]);
 case 'scalar':return ids.flatMap(a=>ids.map(b=>[ref('inverse',a,b),ref('ricci',a,b)]));
 case 'half':return [[ref('scalar'),ref('g',i,j)]];
 case 'einstein':return [[ref('ricci',i,j),ref('half',i,j)]];
 case 'stress':return [[ref('einstein',i,j),ref('g',i,j)]];
 default:return [];
 }
}
