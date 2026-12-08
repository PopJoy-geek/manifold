import { renderFormula } from './formulaPanel.js';
import { MATH_HELP_EN } from './mathHelpEnglish.js';

const tex = String.raw;
// Definitions are independent of live numerical values. One catalogue serves
// contextual buttons and the glossary, so explanations cannot drift apart.
export const MATH_HELP = {
  sphere: {
    title: '球面与半径 · S² / R',
    definition: '半径为 R 的二维球面，是三维欧氏空间中到原点距离恰好为 R 的所有点组成的曲面。二维指在表面附近定位一个点只需两个独立坐标。',
    plain: '想象一个只有外壳的篮球：我们研究的是球皮，不是球内部。R 决定球有多大；上标 2 表示维数，不是半径平方。',
    lab: '修改 R 会改变球面的真实大小、曲率和物理速度；滚轮缩放或旋转视角只改变观察方式。',
    formulas: [tex`S_R^2=\{(x,y,z):x^2+y^2+z^2=R^2\},\quad R>0`], related: ['curvature','coordinates'],
  },
  saddle: {
    title: '鞍面与形状参数 · Hyperbolic Paraboloid',
    definition: '双曲抛物面由 X(u,v)=(u,v,(u²−v²)/(2a)) 给出，其中 a>0。它是处处具有负高斯曲率的嵌入曲面，坐标 (u,v) 覆盖整个平面，渲染窗口不是数学边界。',
    plain: '形状像马鞍：一个方向向上弯，另一个方向向下弯。a 控制弯曲尺度；增大 a 会让原点附近的曲面变得更平缓。',
    lab: '修改 a 会同时更新曲面网格、法线、度量、Christoffel 符号、曲率、测地线和平行移动。切向量必须通过嵌入微分映射到三维；u 方向与 v 方向通常不垂直。',
    formulas: [tex`X(u,v)=\begin{pmatrix}u\\v\\(u^2-v^2)/(2a)\end{pmatrix}`,tex`K(u,v)=-\frac{a^2}{(a^2+u^2+v^2)^2}`], related: ['curvature','metric','coordinates','embedding'],
  },
  torus: {
    title: '环面与半径 · T² / R,r',
    definition: '标准环面由 X(u,v)=((R+r cos v)cos u,(R+r cos v)sin u,r sin v) 给出，要求 R>r>0。两个坐标 u 和 v 都按 2π 周期变化，数学域是圆与圆的乘积 S¹×S¹。',
    plain: '像甜甜圈表面：沿大圆周走用 u，沿管子的截面圆走用 v。两套角度都绕一整圈回到同一个物理位置，但连续角度记录走过的圈数。',
    lab: '移动 P 或绘制路径跨过 u 或 v 接缝时，应用保留连续展开坐标，不会强行截回 [0,2π)。闭合路径因此可以记录两个独立的绕数。',
    formulas: [tex`X(u,v)=\begin{pmatrix}(R+r\cos v)\cos u\\(R+r\cos v)\sin u\\r\sin v\end{pmatrix}`,tex`K=\frac{\cos v}{r(R+r\cos v)}`], related: ['curvature','metric','coordinates','embedding'],
  },
  coordinates: {
    title: '坐标图与坐标系 · Coordinates',
    definition: '坐标图把曲面的一块区域与平面中的一块开区域光滑地一一对应，用两个数给这块区域内的点编号。不同坐标图可通过坐标变换描述同一个点。',
    plain: '像给同一个地点使用两套地址：地址变了，地点没有搬家。球面无法由一张处处正则的平面坐标图完整覆盖。',
    lab: 'Coordinate system 选择球坐标或立体投影坐标，改变输入、分量、网格与公式。Visualization 选择显示方式；二维面板始终使用立体投影 u/v。',
    formulas: [tex`P\longleftrightarrow (\theta,\phi)\longleftrightarrow (u,v)`], related: ['spherical','stereographic','chart2d','singularity'],
  },
  spherical: {
    title: '球坐标 · θ / φ',
    definition: 'θ 是从正 z 轴量起的余纬角；φ 是在 xy 平面从正 x 轴朝正 y 轴量起的方位角。固定 R 后，两个角确定球面上的位置。',
    plain: 'θ 告诉你从北极向南走了多少；φ 告诉你绕地轴转了多少。θ 不是通常从赤道起算的纬度：纬度 = 90° − θ。',
    lab: 'θ=90° 是赤道，θ 趋近 0°/180° 时分别接近北极/南极。输入框用度，公式与路径表用弧度。φ 相差 360° 表示同一方向；路径表保留连续绕转的 φ。',
    formulas: [tex`X(\theta,\phi)=R\begin{pmatrix}\sin\theta\cos\phi\\\sin\theta\sin\phi\\\cos\theta\end{pmatrix}`], related: ['embedding','singularity','grid'],
  },
  stereographic: {
    title: '立体投影坐标 · u / v',
    definition: '从北极 N 向球面点 P 作直线，与赤道平面 z=0 的交点记为 (u,v,0)。这张图覆盖除北极外的整个球面。',
    plain: '想象从北极把球面投影到一张平面地图上。靠近北极的地方被拉到地图很远处；地图的伸缩不等于球面本身发生变形。',
    lab: 'u/v 与 R 使用相同长度单位。原点对应南极，距原点 R 的圆对应赤道；圆内是南半球，圆外是北半球。这个投影保角，但不保持长度或面积。',
    formulas: [tex`(u,v)=R\cot\frac\theta2(\cos\phi,\sin\phi)`,tex`\theta=2\operatorname{atan2}(R,\sqrt{u^2+v^2}),\quad\phi=\operatorname{atan2}(v,u)`], related: ['chart2d','metric','singularity','notation'],
  },
  chart2d: {
    title: '读懂 2D 图 · 同一球面的地图',
    definition: '二维面板用立体投影画出同一个 P、切向量分量和测地线样本；它不是把球面替换成欧氏平面。实际距离仍由球面度量决定。',
    plain: '金色点是你的所在地，橙色箭头是出发方向和速度，绿色曲线是接下来沿球面前进的路线。绿色线在地图上弯曲，并不表示它在球面上偏离测地线。',
    lab: '横轴 u、纵轴 v。原点=南极；半径 R 的圆=赤道（定位用的参考圆，当前未绘出）；北极在无穷远。用 Split View 对照两边，Move P 移点，Edit v 改方向；滚轮缩放、Orbit 拖背景平移，Fit chart 找回路径。精确原点仍受当前球坐标求解器的极点限制。',
    formulas: [tex`\rho=\sqrt{u^2+v^2},\quad \rho<R:\text{南半球},\quad \rho>R:\text{北半球}`], related: ['point','vector','geodesic','length','stereographic'],
  },
  point: {
    title: '点与位置 · P / X(P)',
    definition: 'P 是球面上的几何点；(θ,φ) 或 (u,v) 是它的坐标；X(P)=(x,y,z) 是它在三维空间中的位置。三者分别指对象、地址和空间位置。',
    plain: '金色小点就是 P。换地址格式不会移动它；拖动它才是在选择球面上的另一个位置。',
    lab: '右侧 AT P · t=0 的数值描述出发点，不是绿色曲线的终点。Clear 清除出发点，局部数值也会消失。',
    formulas: [tex`\lVert X(P)\rVert_{\mathbb R^3}=R`], related: ['coordinates','embedding','vector'],
  },
  embedding: {
    title: '嵌入与坐标基 · X / ∂ᵢX',
    definition: 'X 把两个局部坐标转换成三维球面位置。偏导数 eᵢ=∂X/∂qⁱ 给出只改变第 i 个坐标时的瞬时移动方向，构成切平面中的坐标基。',
    plain: '地图上的横向一步和纵向一步，在球面上分别对应两支局部方向箭头。它们一般不是单位长度，长度还可能随位置变化。',
    lab: 'q 表示当前的 (θ,φ) 或 (u,v)。切向量的两个分量必须与对应坐标基一起理解，不能直接当作三维 x/y 分量。',
    formulas: [tex`e_i=\frac{\partial X}{\partial q^i},\qquad V=V^1 e_1+V^2 e_2`], related: ['plane','metric','vector','notation'],
  },
  plane: {
    title: '切平面 · TₚS²',
    definition: '球面在 P 处的切向量空间，是所有与位置向量 X(P) 垂直的三维向量；画出的切平面则是把这个向量空间平移到 P 得到的平面。',
    plain: '把一张硬纸片轻轻贴住球面，接触点附近的纸片方向就是切平面方向。它只近似接触点附近的球面，不是整个球面。',
    lab: '青色半透明方片是有限绘制区域，数学切平面无限延伸。橙色箭头位于它上面；二维地图不等于这个切平面。',
    formulas: [tex`T_PS_R^2=\{W:X(P)\cdot W=0\}`,tex`X(P)\cdot(Y-X(P))=0`], related: ['embedding','vector','chart2d'],
  },
  vector: {
    title: '切向量与分量 · V / v',
    definition: '曲线经过 P 时的瞬时速度是切向量。坐标分量 Vⁱ=dqⁱ/dt 表示各坐标每单位参数的变化率，真实三维向量为各分量乘相应坐标基之和。',
    plain: '橙色箭头告诉你从哪里出发、朝哪里走、走得多快。同一支箭头换一套坐标后，两项数值可以不同。',
    lab: '界面小写 v 也用于标记向量；在 (u,v) 里 v 则是第二个坐标。箭头显示乘了 0.6；二维箭头为 0.6×(Vᵘ,Vᵛ)，不是三维箭头末端的投影。移动 P 保留球坐标速度分量，不等于平行移动。',
    formulas: [tex`V=\dot q^i\partial_iX,\qquad V'=JV`], related: ['norm','embedding','jacobian','time'],
  },
  norm: {
    title: '向量模长与速度 · ‖V‖',
    definition: '黎曼度量给出向量的长度。若 V 是对参数 t 的速度向量，则其模长就是每单位 t 走过的球面距离。',
    plain: '坐标分量像地图上的刻度读数，模长才是经过尺子换算后的实际速度。换地图不会改变同一向量的模长。',
    lab: 'Speed 和 Vector norm 表示同一个初始速度大小；一般不能直接用两个分量的平方和开根号。t 不必是秒。',
    formulas: [tex`\lVert V\rVert_g=\sqrt{g_{ij}V^iV^j}=\sqrt{(V')^{\mathsf T}g'V'}`], related: ['metric','time','length'],
  },
  metric: {
    title: '度量张量 · g',
    definition: '黎曼度量是在每个切空间上光滑变化的正定内积。坐标矩阵 gᵢⱼ=eᵢ·eⱼ 把坐标增量换算成局部长度，也决定夹角与面积。',
    plain: '它是地图配套的尺子：地图上同样一格，在球面不同位置可能代表不同距离。换地图后尺子的刻度要跟着变。',
    lab: '球坐标下 g=diag(R²,R²sin²θ)；立体投影下 g′=λ²I，两个方向局部缩放相同，所以保角。等大小二维方格不代表等大小的球面区域。',
    formulas: [tex`ds^2=g_{ij}\,dq^i dq^j,\qquad g_{ij}=\partial_iX\cdot\partial_jX`,tex`\lambda=\frac{2R^2}{R^2+u^2+v^2}`], related: ['inverse','norm','jacobian','notation'],
  },
  inverse: {
    title: '逆度量 · g⁻¹ / gⁱʲ',
    definition: '逆度量的坐标矩阵是度量矩阵的逆，满足 gⁱᵏgₖⱼ=δⁱⱼ。它把协向量分量转换成向量分量，也参与梯度与联络的计算。',
    plain: '度量把方向变成对应的测量规则，逆度量完成反向换算。它不是另一种距离，也不是把矩阵里每个数逐个取倒数。',
    lab: '当前度量是对角矩阵，所以非零对角项恰好互为倒数。极点附近的很大数值反映坐标退化，不代表球面曲率发散。',
    formulas: [tex`g^{ik}g_{kj}=\delta^i{}_j,\qquad V_i=g_{ij}V^j,\qquad V^i=g^{ij}V_j`], related: ['metric','notation','singularity'],
  },
  connection: {
    title: 'Christoffel 符号 · Γ',
    definition: 'Γᵏᵢⱼ 是 Levi-Civita 联络在坐标基中的系数，描述沿第 i 个坐标方向移动时，第 j 个基向量的协变变化如何分解到各基方向。由度量及其一阶导数确定。',
    plain: '在曲面上走动，局部坐标方向也会转动、伸缩。Γ 是计算方向变化时补上的校正项；它非零不一定意味着空间有曲率。',
    lab: '固定上标 k 后，两个下标组成一个矩阵。Γ 依赖坐标，不能套普通张量变换公式。此投影中 Γᵛᵥᵥ=−2v/D。',
    formulas: [tex`\nabla_{\partial_i}\partial_j=\Gamma^k_{ij}\partial_k`,tex`\Gamma^k_{ij}=\frac12 g^{k\ell}(\partial_i g_{j\ell}+\partial_j g_{i\ell}-\partial_\ell g_{ij})`], related: ['geodesic','acceleration','metric','notation'],
  },
  curvature: {
    title: '高斯曲率 · K',
    definition: '高斯曲率在曲面上等于两个主曲率的乘积，并且由曲面的内在度量决定。圆球面处处具有相同的正高斯曲率 1/R²。',
    plain: '它衡量曲面内在几何偏离平面的程度：小球弯得更紧，大球局部看起来更平。换地图或转动视角不会改变它。',
    lab: 'R=1 时 K=1；R=2 时 K=0.25。它的单位是长度的负二次方，不等于图上绿色线的弯曲程度。',
    formulas: [tex`K=\kappa_1\kappa_2=\frac1{R^2}`], related: ['sphere','metric','invariants'],
  },
  geodesic: {
    title: '测地线与方程 · γ',
    definition: '仿射参数化的测地线满足沿自身的协变加速度为零。球面的非静止测地线沿大圆运动，充分短的线段具有局部最短性质。',
    plain: '在球面上保持方向、尽量直着走，就会沿测地线前进。地图上它可以弯；绕球很长一圈也不一定是两点之间的最短路线。',
    lab: '绿色曲线由 P 和初始向量决定；球面和二维图显示同一批 RK4 样本。零向量保持静止；若求解器在极点边界停止，只展示已接受的部分。',
    formulas: [tex`\nabla_{\dot\gamma}\dot\gamma=0,\qquad \ddot q^k+\Gamma^k_{ij}\dot q^i\dot q^j=0`], related: ['time','rk4','length','acceleration'],
  },
  parallelTransport: {
    title: '平行移动 · Christoffel ODE',
    definition: '切向量 V 沿曲线 γ 的平行移动满足 ∇_γ̇ V=0。在局部坐标中，这写成 dVᵏ/dt+Γᵏᵢⱼ γ̇ⁱVʲ=0；离开出发点的向量由这个微分方程决定。',
    plain: '把一支箭头沿曲面上的路线搬动，同时让它尽量不“自己转动”。局部坐标基会改变，所以分量也要按联络规律连续变化。',
    lab: '紫色箭头场由通用 Christoffel ODE 计算，不是把三维箭头绕某个轴旋转。初方向在路径起点的切平面内以相对路径切向的角度指定。可以选择测地线、纬线、赤道、八分之一球面三角形或直接绘制路径；改变角度会重新计算整条场。',
    formulas: [tex`\nabla_{\dot\gamma}V=0,\qquad \frac{dV^k}{dt}+\Gamma^k_{ij}\dot\gamma^iV^j=0`], related: ['connection','vector','holonomy','geodesic'],
  },
  holonomy: {
    title: '路径和乐 · Holonomy',
    definition: '沿闭合路径把切向量平行移动一周后，终点向量与起点向量在同一曲线切平面中的夹角称为和乐角。路径不闭合时，两个向量位于不同切空间，不能直接比较。',
    plain: '绕曲面上的一圈走回原处，手里的箭头可能与出发方向不同。差别不是计算误差，而是曲面弯曲造成的结果。',
    lab: '只有起点与终点在数值容差内重合时界面才显示和乐角。普通测地线通常是开放路径，因此显示“端点不重合”；开放路径或部分积分不会伪造角度。赤道圈、纬线环与球面八分之一三角形使用有符号球面三角剖分计算面积；反向三角形会翻转面积与和乐符号。',
    formulas: [tex`\Omega=\operatorname{angle}_{T_{\gamma(0)}M}(V(0),V(T)),\qquad \gamma(0)=\gamma(T)`], related: ['parallelTransport','curvature','length'],
  },
  charts: {
    title: '重叠坐标图 · Chart atlas',
    definition: '一个坐标图不能无奇异地点覆盖整个球面。两张从相对极点投影的立体投影图在赤道附近重叠，并把向量通过 Jacobian 从一个图传到另一个图。',
    plain: '像用两张地图覆盖整个地球：每张图都在边缘有缺点，但把两张地图叠起来，就能连续描述整条路线。',
    lab: 'v1.2 的球面平行移动按半球自动选择北或南立体投影图，并在 z=0 的重叠带切换。坐标数值在极点附近保持有限；只显示北立体投影的二维图会在北极奇点处切断折线，不连接奇点两侧的无关点。球坐标 RK4 求解器本身仍保持 v1.1 的极点边界限制。',
    formulas: [tex`q_{\rm other}=\frac{R^2}{\lVert q\rVert^2}q,\qquad V_{\rm other}=\frac{\partial q_{\rm other}}{\partial q}V`], related: ['coordinates','parallelTransport','singularity'],
  },
  acceleration: {
    title: '坐标加速度 · q̈',
    definition: '坐标加速度是坐标对 t 的二阶导数。测地线上，它与联络项相互抵消，使协变加速度为零；它本身并不是一个按普通向量规则变换的量。',
    plain: '地图刻度会伸缩，所以即使在曲面上保持方向和速度，坐标数字的变化率也可能加快或减慢。',
    lab: '右侧显示的是 t=0 时的坐标加速度。它不等于三维空间加速度；球面测地线在三维中仍会朝球心弯曲。',
    formulas: [tex`\ddot q^k=-\Gamma^k_{ij}\dot q^i\dot q^j`], related: ['connection','geodesic','time'],
  },
  time: {
    title: '仿射参数与时长 · t',
    definition: '仿射参数让测地线方程保持协变加速度为零的形式。对非静止黎曼测地线，弧长随 t 线性变化；t 的线性缩放和平移仍是仿射参数。',
    plain: '把 t 看作沿路线前进的进度钟：每一刻走相同的实际距离，但它不必是秒，也不必每刻走一单位长度。',
    lab: 'Affine duration 是想计算到的 t；实际接受的终止时间可能更早。时长为 0 时只有初始点。速度不为 1 时，时长与路径长度不同。',
    formulas: [tex`\dot q^i=\frac{dq^i}{dt},\quad \ddot q^i=\frac{d^2q^i}{dt^2},\quad s(t)=\lVert V_0\rVert_g t`], related: ['norm','length','rk4'],
  },
  rk4: {
    title: '数值积分 · RK4 / drift',
    definition: '经典四阶 Runge–Kutta 法用每一步内四次导数估计来推进常微分方程。对足够光滑的解，在适当条件下全局误差随步长的四次方减小。',
    plain: '电脑把连续路线拆成许多小步，每一步多看几次方向，估计下一点。画出的路径是数值近似，不是无限精度的解析曲线。',
    lab: '本项目步长 0.01，沿球坐标积分再变换到 u/v。steps 是接受的步数；speed² drift 是速度平方偏离初值的诊断，不能当作位置误差。completed 表示走完指定时间；Stopped 表示仅完成部分路线。',
    formulas: [tex`h=0.01,\qquad \Delta(\lVert V\rVert_g^2)=\lVert V(t)\rVert_g^2-\lVert V(0)\rVert_g^2`], related: ['geodesic','checks','singularity'],
  },
  length: {
    title: '测地线长度 · L',
    definition: '曲线的黎曼长度是沿参数对度量速度的积分。换坐标后速度分量和度量矩阵同时变化，积分得到的几何长度不变。',
    plain: '这是拿一根软尺贴着球面上的绿色路线测出来的长度，不是屏幕像素长度，也不是二维地图中曲线的欧氏长度。',
    lab: '两边分别用各自度量计算速度，再在相同的已接受时间区间作梯形积分；若提前停止，长度只包含已经算出的部分。',
    formulas: [tex`L=\int_0^{t_{\rm end}}\sqrt{g_{ij}\dot q^i\dot q^j}\,dt`], related: ['metric','norm','time','invariants'],
  },
  jacobian: {
    title: 'Jacobian 与逆变换 · J / B',
    definition: 'Jacobian 是新坐标对旧坐标的一阶偏导矩阵，描述局部坐标增量的线性关系。在两张正则坐标图的重叠区域，B=J⁻¹ 是逆变换的 Jacobian。',
    plain: '它是两张地图之间的局部换算表。方向分量用正向换算；长度的尺子要用反向换算，才能得到同一个实际长度。',
    lab: '行是目标坐标，列是来源坐标。J 的行序 u/v、列序 θ/φ，B 刚好相反。坐标切换时 P、物理向量和路线保持不变。',
    formulas: [tex`J=\frac{\partial(u,v)}{\partial(\theta,\phi)},\quad B=\frac{\partial(\theta,\phi)}{\partial(u,v)}=J^{-1}`,tex`V'=JV,\qquad g'=B^{\mathsf T}gB`], related: ['coordinates','vector','metric','singularity'],
  },
  invariants: {
    title: '分量与几何不变量',
    definition: '坐标分量是几何对象在一组坐标基下的表示；几何不变量不依赖这种表示。此处比较同一个点、嵌入向量、曲线及其模长、曲率和长度。',
    plain: '换地图可以让地址和方向数字变样，但地点、实际速度和实际路程不应该变。',
    lab: '表中的 components 行通常会改变；invariant 行应该一致到数值容差范围内。调半径、移动 P 或修改向量是改变实验，不是在做同一对象的坐标变换。',
    formulas: [tex`V^{\mathsf T}gV=(V')^{\mathsf T}g'V',\qquad K'=K,\quad L'=L`], related: ['checks','jacobian','norm','length'],
  },
  checks: {
    title: '数值差异与容差 · Δ / τ',
    definition: 'Δ 表示两种表示计算结果的差异，τ 是允许的数值阈值；Δ≤τ 时显示 Within tolerance。向量和位置使用欧氏差的模，标量使用绝对差。',
    plain: '电脑的小数只有有限精度，两种算法得到的末尾几位可能不同。这里检查差异是否足够小，而不是要求所有位都完全相等。',
    lab: '默认 τ=10⁻⁸×max(1,对应量级)。path 检查所有已接受样本的最大空间误差；metric 使用相对分量误差。通过检查只说明两种表示一致，不等于 RK4 轨迹没有积分误差；界面舍入不参与检查。',
    formulas: [tex`\Delta\le\tau,\qquad \tau=10^{-8}\max(1,\text{对应量级})`], related: ['invariants','rk4','notation'],
  },
  grid: {
    title: '坐标网格 · Grid',
    definition: '坐标网格由固定一个坐标、改变另一个坐标得到的坐标线构成。网格依赖坐标图，球面本身不依赖网格。',
    plain: '像地球仪上的经纬线：它们是定位的标记，不是球面上真实存在的接缝。换地图就可能换一套标记。',
    lab: '球坐标网格是经线和纬线；立体投影网格是固定 u 或 v 后映回球面的曲线。二维网格为等间隔 u/v 方格，不能直接代表等球面距离。',
    formulas: [tex`q^1=c\quad\text{或}\quad q^2=c`], related: ['spherical','stereographic','metric'],
  },
  axes: {
    title: '坐标轴 · x/y/z 与 u/v',
    definition: 'x/y/z 是包围球面的三维欧氏空间坐标轴，约定 z 向上；u/v 是立体投影平面的坐标轴。它们与球面上的局部坐标基是不同对象。',
    plain: '三维轴标记球在空间中的方位，二维轴标记地图上的地址方向。转动观察相机不会改变点的数学坐标。',
    lab: '北极在 (0,0,R)，南极在 (0,0,−R)。二维原点对应南极，不是三维球心；二维平面只是球面的坐标表示。',
    formulas: [tex`N=(0,0,R),\quad S=(0,0,-R)`], related: ['chart2d','embedding','sphere'],
  },
  singularity: {
    title: '坐标奇点、极点与接缝',
    definition: '坐标奇点是坐标描述失去正则性或不再适用的位置。球坐标的两极处，改变 φ 不改变位置；本立体投影的北极无有限坐标。球面本身处处光滑。',
    plain: '在北极说“沿哪条经度”会失去唯一性，这是地址系统的问题，不是球上破了一个洞。经度 0° 和 360° 的接缝同样是人为约定。',
    lab: '立体投影南极 (0,0) 在数学上正常，但当前中央状态和积分器仍用球坐标，排除两极 10⁻⁶ 弧度邻域。切换 UI 坐标不会让积分器自动跨极点。',
    formulas: [tex`\theta\to0\Rightarrow\rho\to\infty,\qquad \theta\to\pi\Rightarrow\rho\to0`], related: ['coordinates','stereographic','rk4'],
  },
  notation: {
    title: '读公式 · 符号与上下标',
    definition: 'qⁱ 表示第 i 个坐标；i/j/k 等指标在两个坐标方向中取值。同一项中上下重复指标按约定求和。∂ᵢ 是对第 i 个坐标求偏导；点号是一阶或二阶 t 导数。',
    plain: '上下标常在标记“哪个方向”，不一定是乘方。撇号表示换坐标后的表示；这里的转置 T 是把矩阵的行和列互换。',
    lab: 'I 是单位矩阵，δⁱⱼ 在 i=j 时为 1，否则为 0。D=R²+u²+v² 只是缩写；λ 是局部长度缩放因子。atan2 根据两个分量确定正确象限。≈ 表示近似；‖·‖ 表示长度；下标 0 表示初始时刻。',
    formulas: [tex`g_{ij}V^iV^j=\sum_{i=1}^2\sum_{j=1}^2g_{ij}V^iV^j`,tex`D=R^2+u^2+v^2,\quad I=\begin{pmatrix}1&0\\0&1\end{pmatrix}`], related: ['embedding','metric','connection','jacobian'],
  },
};

const LANGUAGE_KEY = 'manifold.helpLanguage';
const COPY = {
  zh: { brand:'MANIFOLD · 数学说明', close:'关闭', closeLabel:'关闭数学说明', topic:'浏览概念', definition:'数学定义', plain:'通俗理解', lab:'在本实验中', related:'继续理解', relatedLabel:'相关概念', formula:'定义公式' },
  en: { brand:'MANIFOLD · Math guide', close:'Close', closeLabel:'Close math guide', topic:'Browse concepts', definition:'Mathematical definition', plain:'In plain language', lab:'In this laboratory', related:'Explore related concepts', relatedLabel:'Related concepts', formula:'Definition formula' },
};
const EN_LABELS = {
  '定义与解释':'Definition & explanation', '解释':'Explain', '球面与半径说明':'Sphere & radius', '鞍面与形状参数说明':'Saddle & shape parameter', '环面与半径说明':'Torus & radii',
  '球坐标说明':'Spherical coordinates', '立体投影说明':'Stereographic coordinates',
  '坐标系与显示方式有什么区别？':'Coordinates vs. visualization', '点 P 与位置说明':'Point P & position',
  '切向量说明':'Tangent vector', '速度与模长':'Speed & norm', '测地线说明':'Geodesics',
  '仿射时长':'Affine duration', 'RK4 与误差':'RK4 & error', '解释此图层':'Explain this layer',
  '数学说明':'Math guide', '读懂 2D 图':'Read the 2D chart', '坐标说明':'Coordinates',
  'X(P) 是什么？':'What is X(P)?', '速度分量':'Velocity components', '模长是什么？':'What is a norm?',
  '加速度是什么？':'What is acceleration?', '什么随坐标改变，什么保持不变？':'What changes and what stays invariant?',
  '变换与 Jacobian 的定义':'Transformations & Jacobians', '如何理解同一条路径？':'The same path in two charts',
  '误差与容差的定义':'Differences & tolerances', '平行向量初方向':'Initial parallel direction',
  '平行移动状态':'Parallel transport status', '和乐角':'Holonomy angle',
  '有符号球面面积':'Signed spherical area', '面积除以 R²':'Area divided by R²',
  '和乐角与曲率面积之差':'Holonomy minus curvature area',
  '平行移动是什么？':'What is parallel transport?', '和乐角是什么？':'What is holonomy?',
  '为什么需要重叠坐标图？':'Why overlapping charts?',
};
const escapeAttribute = value => value.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
export function helpContent(key, language = 'zh') {
  const base = MATH_HELP[key];
  return base && language === 'en' ? { ...base, ...MATH_HELP_EN[key] } : base;
}
export function helpButton(key, label = '定义与解释') {
  const en = EN_LABELS[label] ?? (label === MATH_HELP[key].title ? MATH_HELP_EN[key].title : label);
  return `<button type="button" class="math-help-button" data-explain="${key}" data-help-label-zh="${escapeAttribute(label)}" data-help-label-en="${escapeAttribute(en)}" aria-haspopup="dialog" aria-label="${MATH_HELP[key].title}：${label}">${label}</button>`;
}

export function mathHelpMarkup() {
  return `<dialog class="math-help-dialog" data-math-dialog aria-labelledby="math-help-title" lang="zh-CN">
    <div class="math-help-top"><span data-help-copy="brand">MANIFOLD · 数学说明</span><button type="button" class="quiet-button" data-help-close aria-label="关闭数学说明">关闭</button></div>
    <div class="help-language" role="group" aria-label="说明语言 / Explanation language">
      <button type="button" data-help-language="zh" lang="zh-CN" aria-pressed="true">中文</button>
      <button type="button" data-help-language="en" lang="en" aria-pressed="false">English</button>
    </div>
    <label class="number-label"><span data-help-copy="topic">浏览概念</span><select data-help-topic>${Object.entries(MATH_HELP).map(([key, item]) => `<option value="${key}">${item.title}</option>`).join('')}</select></label>
    <p class="math-help-context" data-help-context></p><h2 id="math-help-title" tabindex="-1"></h2>
    <section><h3 data-help-copy="definition">数学定义</h3><p data-help-definition></p><div data-help-formulas></div></section>
    <section><h3 data-help-copy="plain">通俗理解</h3><p data-help-plain></p></section>
    <section><h3 data-help-copy="lab">在本实验中</h3><p data-help-lab></p></section>
    <nav data-help-navigation aria-label="相关概念"><h3 data-help-copy="related">继续理解</h3><div class="math-help-related" data-help-related></div></nav>
  </dialog>`;
}

export function bindMathHelp(root, store, preference) {
  const dialog = root.querySelector('[data-math-dialog]');
  const abort = new AbortController(), options = { signal: abort.signal };
  const field = name => dialog.querySelector(`[data-help-${name}]`);
  let language = 'zh';
  try { if (localStorage.getItem(LANGUAGE_KEY) === 'en') language = 'en'; } catch { /* Storage may be disabled. */ }
  if (preference) language = preference.get();
  let opener = null, currentKey = 'notation';

  function translateButtons() {
    root.querySelectorAll('[data-explain]').forEach(button => {
      const item = helpContent(button.dataset.explain, language);
      const label = button.dataset[language === 'en' ? 'helpLabelEn' : 'helpLabelZh'];
      // The radius legend contains a live readout: preserve its child nodes.
      if (label) button.textContent = label;
      button.lang = language === 'zh' ? 'zh-CN' : 'en';
      button.setAttribute('aria-label', `${item.title}: ${label ?? (language === 'en' ? 'Explain' : '解释')}`);
    });
  }
  function translateChrome() {
    const copy = COPY[language];
    dialog.lang = language === 'zh' ? 'zh-CN' : 'en';
    dialog.querySelectorAll('[data-help-copy]').forEach(el => { el.textContent = copy[el.dataset.helpCopy]; });
    field('close').textContent = copy.close;
    field('close').setAttribute('aria-label', copy.closeLabel);
    field('navigation').setAttribute('aria-label', copy.relatedLabel);
    for (const option of field('topic').options) option.textContent = helpContent(option.value, language).title;
    dialog.querySelectorAll('[data-help-language]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.helpLanguage === language)));
    translateButtons();
  }
  function show(key, focus = true, origin = null) {
    const item = helpContent(key, language);
    if (!item) return;
    currentKey = key;
    field('topic').value = key;
    const state = store.getState();
    const surface = {
      plane: ['欧氏平面 (x, y)', 'Euclidean plane (x, y)'],
      cylinder: ['圆柱面 (θ, z)', 'Cylinder (θ, z)'],
      saddle: ['鞍面 (u, v)', 'Saddle (u, v)'],
      torus: ['环面 (u, v)', 'Torus (u, v)'],
    }[state.manifoldId];
    field('context').textContent = surface
      ? (language === 'zh' ? `当前坐标：${surface[0]} · 三维视图` : `Coordinates: ${surface[1]} · 3D view`)
      : language === 'zh'
      ? `当前坐标：${state.coordinates.chart === 'spherical' ? '球坐标 θ/φ' : '立体投影 u/v'} · 当前视图：${{sphere:'3D 球面',chart:'2D 坐标图',split:'分屏'}[state.coordinates.view]}`
      : `Coordinates: ${state.coordinates.chart === 'spherical' ? 'Spherical θ/φ' : 'Stereographic u/v'} · View: ${{sphere:'3D Sphere',chart:'2D Coordinate Chart',split:'Split View'}[state.coordinates.view]}`;
    dialog.querySelector('#math-help-title').textContent = item.title;
    for (const name of ['definition','plain','lab']) field(name).textContent = item[name];
    field('formulas').replaceChildren();
    for (const expression of item.formulas) {
      const row = document.createElement('div');
      row.className = 'formula-row'; row.tabIndex = 0;
      row.setAttribute('role', 'region'); row.setAttribute('aria-label', `${item.title} · ${COPY[language].formula}`);
      field('formulas').append(row); renderFormula(row, expression);
    }
    field('related').innerHTML = item.related.map(id => helpButton(id, MATH_HELP[id].title)).join('');
    translateButtons();
    if (!dialog.open) {
      opener = origin ?? document.activeElement;
      store.dispatch({ type:'hand/frame', pointers:[], action:{phase:'end'}, gesture:'Reading explanation', detectedHands:0 });
      dialog.showModal();
    }
    dialog.scrollTop = 0;
    if (focus) dialog.querySelector('#math-help-title').focus();
  }
  root.addEventListener('click', event => {
    const button = event.target.closest('[data-explain]');
    if (button && root.contains(button)) show(button.dataset.explain, true, button);
  }, options);
  dialog.querySelectorAll('[data-help-language]').forEach(button => button.addEventListener('click', () => {
    language = button.dataset.helpLanguage;
    preference?.set(language);
    try { localStorage.setItem(LANGUAGE_KEY, language); } catch { /* In-memory switching still works. */ }
    translateChrome();
    if(dialog.open)show(currentKey, false);
  }, options));
  field('topic').addEventListener('change', event => show(event.target.value, false), options);
  field('close').addEventListener('click', () => dialog.close(), options);
  dialog.addEventListener('close', () => { if (opener?.isConnected) opener.focus(); }, options);
  translateChrome();
  return () => { abort.abort(); if (dialog.open) dialog.close(); };
}
