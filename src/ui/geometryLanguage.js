// Localize persistent controls in the original geometry workbench without replacing inputs or formula DOM.
const vocabulary = {
  'Surface curvature colors':'曲面曲率着色',Off:'关闭',
  'RIEMANNIAN GEOMETRY LABORATORY':'黎曼几何实验室',EXPLORER:'探索器',Manifold:'流形',ACTIVE:'当前',
  'Select manifold':'选择流形',Sphere:'球面',Cylinder:'圆柱面','Euclidean Plane':'欧氏平面',Saddle:'鞍面',Torus:'环面',
  Radius:'半径',unit:'单位','Shape parameter':'形状参数','Major radius':'主半径','Display height':'显示高度',
  'Coordinate system':'坐标系','Spherical Coordinates':'球坐标','Stereographic Coordinates':'立体投影坐标',
  Visualization:'视图','3D Sphere':'三维球面','2D Coordinate Chart':'二维坐标图','Split View':'双视图',
  Point:'点','NOT SELECTED':'未选择','Apply point':'应用点坐标',Clear:'清除','Apply chart point':'应用图中坐标','Apply coordinates':'应用坐标',
  'Tangent Vector':'切向量','AT P':'在 P 点','Zero vector':'向量归零',Geodesic:'测地线','Affine duration':'仿射时长',
  'Parallel Transport':'平行移动',Path:'路径','Current geodesic':'当前测地线','Equator Loop':'赤道环','Latitude Circle':'纬线圈',
  'Spherical Octant Triangle':'球面八分体三角形','Reversed Octant Triangle':'反向八分体三角形','Drawn Path':'手绘路径',
  'Finish path':'完成路径','Close path':'闭合路径','Clear path':'清除路径','Initial vector angle · degrees':'初始向量角（度）',
  Display:'显示',LAYERS:'图层',Surface:'曲面','Coordinate grid':'坐标网格','Coordinate axes':'坐标轴',
  'Tangent plane':'切平面','Tangent vector':'切向量','Parallel field':'平移向量场','Drawn path':'手绘路径','Geodesic path':'测地线轨迹',
  'Hand Interaction':'手势交互',LOCAL:'本机','Start camera':'开启摄像头',Stop:'停止','Camera is off.':'摄像头已关闭。',
  'Camera frames stay in this browser. No audio, recording or upload.':'视频帧在浏览器内处理；不采集音频、不录制、不上传。',
  'Reset lab':'重置实验','Reset view':'重置视图',Orbit:'旋转','Move P':'移动 P','Edit v':'编辑 v',Transport:'平移','Draw Path':'画路径',
  'Fit chart':'适应坐标图','3D rendering unavailable':'三维渲染不可用',VIEW:'视角',Perspective:'透视',Front:'正视',Top:'俯视',
  MATHEMATICS:'数学',INSPECTOR:'检查器','Behind the surface':'曲面背后的数学','Geometry and its mathematics, side by side.':'对照曲面与数学读数。',
  'Select P to evaluate here.':'请先选择点 P。',Coordinates:'坐标','Metric Tensor':'度规张量','Inverse Metric':'逆度规',
  'Christoffel Symbols':'克里斯托费尔符号',Curvature:'曲率','Geodesic Equation':'测地线方程','Path Holonomy':'闭路和乐',
  'Colatitude θ, azimuth φ. Angles below are radians.':'θ 为余纬，φ 为方位角。下列角度以弧度计。',
  'Row and column order: θ, φ. Coordinate basis.':'行列顺序为 θ、φ，采用坐标基。',
  'Large entries near a pole reflect a coordinate singularity.':'极点附近的较大分量源于坐标奇点。',
  'All other components vanish in this chart.':'此图中其余分量均为零。',
  'Gaussian curvature is constant over the sphere.':'球面的高斯曲率处处相同。',
  'Initial velocity and coordinate acceleration at t = 0. Affine time is not necessarily arc length.':'显示 t=0 的初速度和坐标加速度。仿射参数只在特定归一化下等于弧长。',
  'The production field is integrated through chart changes using Christoffel symbols. Rodrigues rotation is used only as an independent sphere validation oracle.':'使用联络方程跨坐标图积分向量场。球面另用 Rodrigues 旋转独立核对结果。',
  'Holonomy is reported only for a closed path within numerical closure tolerance. Open and partial paths show no fabricated angle.':'路径在数值容差内闭合时可读取和乐角；开放或未完成的路径没有此读数。',
  'Fixed step 0.01. Recomputed when geometry, P or v changes.':'固定步长为 0.01。几何、P 或 v 变化后重新计算。',
  'Spherical coordinates have pole singularities and a periodic longitude seam; the sphere is smooth.':'球坐标在两极退化，经度周期拼接，球面本身光滑。',
  'Coordinate components, not unit-basis components. Arrow length = 0.6 × speed.':'分量取坐标基；箭头的显示长度是度规速率的 0.6 倍。',
  'Select P and a nonzero tangent to transport.':'选择 P 和非零切向量以进行平行移动。',
  'Choose Draw Path, then drag on the sphere. Captured points are actual sphere positions.':'选择“画路径”，再在球面上拖动。记录的各点位于实际球面上。',
  'Measured in the tangent plane from the current path tangent. Positive angles follow the oriented tangent basis.':'角度从当前路径切线起算，在切平面内沿正向切基为正。',
  'Edit a to change the Saddle curvature and geometry. Camera zoom never changes a.':'调整 a 可改变鞍面的几何和曲率。相机缩放保持 a 不变。',
  'Edit R and r with the ring-torus constraint R > r > 0. Camera zoom never changes them.':'环面的两个半径必须满足 R > r > 0。相机缩放保持半径不变。',
  'Torus Coordinates':'环面坐标','Graph Coordinates':'图面坐标','Cartesian Coordinates':'笛卡尔坐标','Cylindrical Coordinates':'圆柱坐标',
  'Both u and v are 2π-periodic. Continuous unwrapped coordinates preserve winding history.':'u、v 都以 2π 为周期。连续展开可保留绕行圈数。',
  'The coordinate basis is orthogonal; the metric remains nonconstant along the v direction.':'两条坐标基正交，度规分量沿 v 改变。',
  'The inverse is computed by the shared matrix kernel and verified against this analytic formula.':'矩阵求逆后与此解析式核对。',
  'All other components vanish; lower-index symmetry is preserved by the shared engine.':'其余分量为零，两个下指标对称。',
  'The outer equator is positive, the top and bottom have zero curvature, and the inner equator is negative.':'外赤道处曲率为正，顶部和底部为零，内赤道为负。',
  'The production solver is the shared generic Christoffel RK4 engine.':'将联络代入测地线方程，用通用 RK4 求解。',
  'Vectors are mapped through the embedding differential and measured with the full torus metric.':'用嵌入微分映射向量，用完整环面度规计算长度。',
  'A physically closed torus path may carry two independent winding numbers (m,n).':'环面闭路有两个独立的绕数 (m,n)。',
  'The graph chart covers the whole plane. The finite rendering window is not a mathematical boundary.':'图面坐标覆盖整个参数平面，画面边缘仅表示显示范围。',
  'The coordinate basis is generally non-orthogonal because the off-diagonal component is nonzero.':'非对角度规分量一般非零，此时坐标基不正交。',
  'All mixed lower-index components vanish; each matrix fixes the upper index.':'混合下指标分量为零，每个矩阵对应固定的上指标。',
  'Gaussian curvature is strictly negative and approaches zero at infinity.':'高斯曲率处处为负，在无穷远处趋于零。',
  'The production solver is the shared generic Christoffel RK4 engine; no Saddle-specific solver exists.':'鞍面同样通过联络方程与通用 RK4 积分。',
  'Vectors are mapped to 3D through the embedding differential and the full non-diagonal metric.':'嵌入微分给出三维向量，完整非对角度规给出内积。',
  'Holonomy is reported only for a physically closed path. Open or partial paths show no fabricated angle.':'只有实际闭合的完整路径给出和乐角。',
  'The shared transport solver measures vectors in the surface coordinate basis.':'输运求解器在曲面坐标基中测量向量。',
  'A completed closed path on the Euclidean plane or flat cylinder preserves the vector orientation.':'在平面和标准圆柱面上，完整闭路平移保持向量方向。',
  'The finite displayed grid is not a mathematical boundary.':'屏幕网格仅显示数学定义域的一部分。',
  'The angular coordinate is periodic; z remains continuous and unwrapped.':'角坐标周期拼接，高度 z 连续且无周期。',
  'Values below are computed from the selected manifold metric.':'下列数值由所选流形的度规计算。',
  'The inverse is computed by the shared matrix kernel.':'用矩阵求逆得到逆度规。',
  'All components are evaluated by the shared Christoffel engine.':'联络引擎计算所有分量。',
  'Plane and cylinder are intrinsically flat, even though the cylinder is extrinsically curved in 3D.':'平面和圆柱面的内禀曲率均为零。圆柱面沿周向具有外禀弯曲。',
  'The production solver is dimension-independent and uses the shared Christoffel engine.':'用各维通用的联络与测地线求解器积分。',
  'D = R² + u² + v². North pole excluded; south pole maps to (0,0).':'D = R² + u² + v²。此图排除北极，南极映到 (0,0)。',
  'Row and column order: u, v. Coordinate-dependent components.':'行列顺序为 u、v，分量依赖坐标。',
  'Large inverse entries near the north pole reflect chart distortion.':'北极附近较大的逆度规分量反映坐标畸变。',
  'Each matrix fixes the upper index; lower-index order u,v. Christoffel symbols are not a tensor.':'每个矩阵固定上指标，下指标顺序为 u、v。联络系数的变换律含坐标变换的二阶项。',
  'Same RK4 curve expressed in u,v; no second integration. Values at t=0.':'用 u、v 表示同一条已积分曲线，显示 t=0 的数值。',
  'SURFACE VIEW':'曲面视图','3D VIEW':'三维视图','2D CHART':'二维坐标图','SPLIT VIEW':'双视图',SELECTED:'已选择',
  'Round sphere · S²':'标准球面 · S²','Euclidean plane · E²':'欧氏平面 · E²','Flat cylinder · S¹ × ℝ':'平坦圆柱 · S¹ × ℝ','Hyperbolic paraboloid · K < 0':'双曲抛物面 · K < 0','Ring torus · T²':'环面 · T²',
  'Select a point. Follow its direction.':'选取一点，沿给定方向追踪轨迹。','Select a point from the surface or coordinate form.':'点击曲面或输入坐标选点。',
  'Hand tracking':'手部追踪',Gesture:'手势',Selected:'选中',Camera:'摄像头',off:'关闭',None:'无',
  'Select P to define a vector.':'选择 P 后可定义切向量。','Select P to trace a geodesic.':'选取 P 以计算测地线。',
  'Click the surface to select. Drag the gold point to move it.':'点击曲面选点，拖动金色点可移动它。',
  'Edit R with the input. Two-hand gestures zoom the camera; they do not change geometry.':'输入 R 调整物理半径；双掌缩放只改变视野。',
  'Point with your index finger. Open your hand, then pinch to grab a point or the vector handle. Use Edit v for easier vector editing.':'食指指向目标，先张手再捏合即可抓住点或向量端点。可选择“编辑 v”单独调整向量。',
  'Rotate: select Orbit, show one open palm with fingers extended for a moment, then move your hand. A green ring means rotation is active. Curl your middle, ring and little fingers to stop.':'选择“旋转”，张开五指稍作停留，出现绿环后移动手掌。弯曲中指、无名指和小指结束旋转。',
  'Show two hands and spread them to zoom in, or bring them together to zoom out. In 2D this zooms the coordinate chart. Move either hand out of view to finish.':'张开双掌，拉开双手放大，靠拢缩小；二维视图中缩放坐标图。移开一只手结束。',
  'Draw Path mode uses the same single pinch stream: pinch and drag on the surface, release, then use Finish path or Close path. No second MediaPipe instance is created.':'选择“画路径”，在曲面上捏合拖动，松开后可完成或闭合路径。'
};
export function geometryText(value,language){
  return language?.get()==='zh'&&Object.hasOwn(vocabulary,value)?vocabulary[value]:value;
}
export function bindGeometryLanguage(root,language){
  const pairs=[];
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  for(let node=walker.nextNode();node;node=walker.nextNode()){
    const en=node.data.trim();
    if(!Object.hasOwn(vocabulary,en)||node.parentElement.closest('dialog,[data-explain],.katex'))continue;
    if(node.parentElement.tagName==='OPTION'&&!node.parentElement.hasAttribute('value'))node.parentElement.value=en;
    pairs.push([node,node.data,node.data.replace(en,vocabulary[en])]);
  }
  const sync=()=>{for(const [node,en,zh] of pairs)if(node.isConnected&&(node.data===en||node.data===zh))node.data=language.get()==='en'?en:zh;};
  sync();window.addEventListener('manifold-language',sync);
  return ()=>window.removeEventListener('manifold-language',sync);
}
