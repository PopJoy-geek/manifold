import {initial} from './models.js';
import {calculate} from './derivation.js';
export const lessons=[
 {title:['平直时空的两套坐标','Two charts on flat spacetime'],ids:['cartesian','polar'],note:['球坐标的基随位置改变，联络可以非零。曲率张量检验局部是否平直。','The spherical coordinate basis varies with position. Compare the connection with the curvature tensor to test flatness.']},
 {title:['球面与圆柱','Sphere and cylinder'],ids:['sphere','cylinder'],note:['同一半径下比较内禀曲率。二维恒等式 Ric = Rg/2 使两者的 G 均为零。','Compare intrinsic curvature at equal radius. The two-dimensional identity Ric = Rg/2 makes G vanish on both surfaces.']},
 {title:['史瓦西真空','Schwarzschild vacuum'],ids:['static','ks'],note:['同一面积半径上的潮汐曲率可用 48M²/r⁶ 校验。','At the same areal radius, compare the tidal invariant with 48M²/r⁶.']},
 {title:['克尔自旋与真空','Kerr spin and vacuum'],ids:['kerr','kerr','static'],note:['比较自旋 0.7、零自旋和史瓦西。gₜφ 反映旋转坐标耦合，−gₜφ/gφφ 给出零角动量观测者的角速度。','Compare spin 0.7, zero spin and Schwarzschild. The cross term gives the angular velocity −gₜφ/gφφ of a zero-angular-momentum observer.']},
 {title:['膨胀时空中的物质','Matter in an expanding universe'],ids:['flrw'],note:['宇宙时给出 G₀₀ = 3(H² + k/a²)。将它与流体能量密度联系起来。','In cosmic time G₀₀ = 3(H² + k/a²). Compare it with the fluid energy density.']},
 {title:['Ellis 虫洞喉部','Ellis wormhole throat'],ids:['ellis','ellis'],note:['在零红移 Ellis 模型中，比较喉部与一个喉半径以外的径向零向量收缩。','For zero redshift, compare the radial null contraction at the Ellis throat and one throat radius away.']}
];
export function compare(index){
 const l=lessons[index],max=v=>Math.max(...v.flat(3).map(Math.abs));
 return l.ids.map((id,i)=>{const c=initial(id);if(index===1)c.params.radius=1;if(index===3&&i===1)c.params.chi=0;if(index===5&&i)c.q[1]=c.params.a;
  const v=calculate(c);return {id,config:c,values:{'max |Γ|':max(v.gamma),'max |Rⁱⱼₖₗ|':max(v.riemann),'max |Ric|':max(v.ricci),'R':v.scalar,'max |G|':max(v.einstein),...(index===3?{'gₜφ':v.g[0][3],'ω':-v.g[0][3]/v.g[3][3]}:{})},refs:v.refs};});
}
