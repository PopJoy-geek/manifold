# MANIFOLD

**An Interactive Riemannian Geometry Laboratory.**

> Don't just observe geometry. Interact with it.

当前实现：**MANIFOLD v1.4.0 Stage 5 — Torus Interactive Scene**。Sphere、Euclidean Plane、Cylinder、Saddle 和 Torus 现在通过同一个注册表、数学内核、场景、Raycaster、手势与 Inspector 工作。Torus 保留两个周期坐标的连续展开与 winding 历史，使用解析环面嵌入和可编辑 R/r 参数。此前 v1.3.x 的数值稳定化、Saddle 场景、Metric、Christoffel、测地线、曲率、平行移动、绘制路径与统一手势完整保留。项目位于独立 `manifold/` 目录。

## 安装与运行

需要 Node.js **22.12+**（推荐 Node.js 24 LTS）与 npm。

```bash
cd manifold
npm install
npm run dev
```

如果终端已经位于 `manifold/`，不需要再次 `cd`。打开 Vite 输出的本地地址，默认是 `http://127.0.0.1:5173/`；端口被占用时以实际输出为准。

```bash
npm run build
npm run preview
```

数学引擎不依赖浏览器，可直接运行：

```bash
npm test
npm run math:demo
```

`test` 使用 Node 内置测试运行器；`math:demo` 输出实际计算的度量、逆度量、Christoffel 符号、曲率，以及一条 RK4 测地线的首末采样和守恒量漂移。

`build` 将静态站点生成到 `dist/`。`preview` 仅用于本地检查构建产物。应用无后端；仅点击 Start camera 后申请摄像头权限。字体、模型与 WASM 随项目本地提供，运行不依赖外部 CDN。`predev` / `prebuild` 自动检查模型并准备 WASM。运行需要支持 WebGL 2 的浏览器；WebGL 不可用时会显示错误提示。

## 当前功能

- 初始半径 `R = 1` 的真实三维球面，可通过输入框在 [0.5, 2.5] 内调整；双手手势只缩放相机。
- 15° 间隔经纬网：11 条纬线（含突出显示的赤道）与 24 条从北极到南极的经线。
- 带 x/y/z 标签的笛卡尔坐标轴；使用 z 轴向上约定。
- OrbitControls：鼠标拖动旋转，滚轮缩放；触摸拖动旋转、双指缩放。禁止平移以保持球面居中。
- Perspective / Front / Top 视角按钮，可通过键盘 Tab 与 Enter 操作。
- 球面、网格、坐标轴、切平面、切向量和测地线显示开关；Reset view 恢复初始视角与全部显示层，同时保留数学实验。
- 点击球面选中 P，拖动金色点移动 P；也可输入余纬 θ、方位角 φ 后按 Apply point。
- 切平面通过 P、垂直于球面法向；橙色切向量手柄可拖动，也可输入坐标速度分量。
- 测地线随 P、初始速度和积分时长更新；显示实际完成步数、速度平方漂移或部分积分停止原因。
- Orbit / Move P / Edit v 模式，Clear 清除选择，Zero vector 生成静止状态，Reset lab 清空实验并恢复默认值。
- 左侧 Explorer、中央 viewport、右侧 Mathematics Inspector、底部交互状态栏。
- ResizeObserver 自适应画布，桌面工作区适配窗口高度、两侧面板独立滚动，平板/手机布局回流；高 DPI 像素比上限为 2。
- 按需渲染与阻尼动画，提供 HMR 清理、资源释放和 WebGL context 恢复处理。
- 独立球面参数化、坐标切基、度量与逆度量、Christoffel 符号和 Gaussian 曲率 API。
- 球坐标 RK4 测地线求解，明确的极点/步数/数值失败状态及守恒量诊断。
- 球面顶点与经纬网均从同一数学参数化函数取值。

右侧 **Mathematics Inspector** 使用 KaTeX 展示坐标、度量矩阵、逆度量、Christoffel 符号、Gaussian 曲率和测地线方程。首次加载不自动选择点：通用公式与真实全局曲率可以阅读，局部数值在选择 P 后出现。底栏显示手部跟踪、当前手势、选中对象和场景相机状态；右下角 Camera 指 Three.js 相机，摄像头状态见左侧 Hand Interaction。

## Stage 2 操作

1. 点击球面，或使用默认的 θ = 60°、φ = 305° 并按 **Apply point**。金色 P、青色切平面、橙色向量和浅绿色测地线同时出现。
2. 在 **Orbit** 模式下拖动背景或球面空白处旋转，滚轮缩放；直接拖金色 P 或橙色末端仍可编辑对象。**Move P** 模式允许从球面任意位置开始拖动 P。
3. 拖动橙色末端改变向量；**Edit v** 模式允许在切平面投影上直接拖动，适用于零向量末端与 P 重合的情况。切平面侧向相机或被球面遮挡时，使用输入框或先调整视角。
4. 左侧 θ、φ 输入单位为度；向量分量为坐标基下的 `thetaDot, phiDot`，单位 rad/t，各在 [-2, 2] 内。修改分量后离开输入框即可应用。初始默认分量为 (0.35, 0.65)。
5. **Affine duration** 范围为 [0, 20]，固定步长 0.01；修改后离开输入框重新积分。零向量显示静止状态；时长 0 只保留初始点。靠近坐标极点时显示 `Stopped · chart-boundary`，只绘制已接受的轨迹段。
6. **Reset view** 只复位视角和显示层；**Clear** 清除 P，保留分量和时长；**Reset lab** 清空 P 并恢复所有默认参数。桌面左右侧栏可以分别滚动。

移动 P 时保留两个**坐标分量**，坐标基随 P 改变，向量的物理方向和速率因此可能变化；这不是平行移动。箭头长度为实际速度的 0.6 倍，仅用于显示。输入越界会保留最近有效状态并在画布下方提示原因，不会偷偷裁剪数学参数。

## Stage 3 实时数学面板

- 每个分区先展示通用表达式，再以青色卡片显示当前数值；桌面右侧可独立滚动，窄屏改为纵向单列。
- **Coordinates** 显示 θ、φ（弧度）及三维 X(P)。左侧输入框仍使用度。**Metric / Inverse Metric** 的行列顺序均为 (θ, φ)。
- **Christoffel Symbols** 显示三个可能非零的分量，其中两个由下标对称性相等，其余分量为零。**Curvature** 始终从当前半径计算；修改 R 时同步更新。
- **Geodesic Equation** 显示通用方程、球面上的两个分量方程，以及 t=0 的坐标速度、度量速率与坐标加速度。这里不是轨迹终点，也不是三维环境加速度或协变加速度。
- 数值保留至多五位有效数字，使用近似等号；很小/很大的非零量用科学记数法，避免极点附近出现错误的零。计算仍保留 JavaScript 双精度。
- **Clear / Reset lab** 移除局部数值；**Reset view** 保留当前数值。相机旋转和图层开关不重新积分，也不重新生成相同的 KaTeX 公式。
- 超长公式可在自身区域横向滚动；Tab 可聚焦公式区域。输出含 MathML。所有字体随构建产物打包，运行不依赖 CDN。

## Stage 4 手势操作

1. 将左侧栏滚动到 **Hand Interaction**。点击 **Start camera**，等待本地模型加载后，在浏览器中允许摄像头。需要 HTTPS 或 localhost，以及可用的摄像头；默认不申请权限，不采集音频，不录制或上传视频。
2. 预览为镜像，显示最多两只手的 21 个关键点。伸出食指，青色圆环对应视口光标；先分开拇指和食指，再捏合，圆环变橙色。将光标对准球面即可选中/拖动 P；对准橙色手柄，或先选择 **Edit v**，即可编辑切向量。
3. 显示两只手后进行相机 zoom：双手距离增加时相机靠近，减少时相机远离。该手势不修改 R、Metric、P 或任何流形参数。松开任意一只手会结束 zoom；下一次双手出现建立新基线。
4. 半径也可直接输入。修改 R 保留 θ、φ 和两个坐标速度分量；物理速率按 R 改变，度量按 R² 改变，曲率按 1/R² 改变，路径、平面与手柄从同一数学模型更新。
5. **旋转球体视角**：选择 **Orbit**，画面中只保留一只手。掌心朝镜头，四指伸直、拇指分开，保持约 0.2 秒；圆环变绿、底栏显示 **Open palm · rotating** 后，左右移动手掌做水平旋转，上下移动做俯仰。收起中指、无名指和小指，仅留食指伸出（拇指仍分开），或把手移出画面即可停止。旋转按掌心位移控制，不必对准球面；再次张掌会重新记录起点，防止跳转。只在 Orbit 模式、仅检测到一只手时启用；捏合和双手 camera zoom 优先。
6. 鼠标/触摸操作优先；摄像头手势期间可继续使用鼠标旋转/缩放。**Stop、Reset lab、切换到后台、离开页面**都会关闭摄像头并释放模型；相机断开或推理失败显示明确提示，可重新启动。**Reset view** 保留 R/P/v，但释放当前抓取。

当前捏合距离按掌宽归一化，进入阈值 0.28、释放阈值 0.45，需持续 70 ms；光标采用 60 ms 时间常数的指数平滑。身份按腕部邻近匹配，手交叉时保守释放。CPU 推理同步运行在主线程，低性能设备可能卡顿；这不是已经完成的帧率或识别准确率保证。

可在开发服务器打开 `/examples/hand-model.html`，检查本地模型能否加载和推理；该检查只处理空白画布，不访问摄像头。模型来源与校验信息见 [public/models/README.md](public/models/README.md)。

## 文件结构

```text
manifold/
  AGENTS.md                 长期开发规范与数学约定
  README.md                 安装、操作、架构与路线图
  package.json              npm 脚本与依赖
  package-lock.json         固定依赖解析结果
  .gitignore                忽略依赖和构建产物
  index.html                页面入口
  public/favicon.svg        球面线框图标
  public/models/             本地手部模型及来源、校验值
  scripts/prepare-hand-assets.mjs  检查模型并复制 SDK WASM
  examples/
    sphere-geodesic.js       可运行的数学 API 示例
    hand-model.html          不开启摄像头的真实模型推理检查
    hand-orbit.html          合成掌心命令驱动真实场景的旋转检查
  test/
    math.test.js             数学恒等式、收敛、守恒与边界测试
    metric-kernel.test.js    任意维矩阵、度量和 Minkowski 联络测试
    parallel-transport.test.js  通用 Christoffel ODE 与 Rodrigues 独立校验
    sphere-transport.test.js 重叠坐标图、跨极点与和乐测试
    spherical-area.test.js   有符号球面面积与分段测地线测试
    parallel-ui.test.js      v1.2 状态、共享模型与场渲染测试
    v1.2-acceptance.test.js  v1.2 发布验收
    scene-geometry.test.js   曲面法向、三角形朝向与网格半径检查
    interaction.test.js      选择、投影、状态一致性、切平面和轨迹渲染检查
    inspector.test.js        KaTeX 严格解析、已知数值、更新依赖与极点格式化
    hand.test.js             手势状态机、缩放、异步取消与资源释放
    hand-raycaster.test.js   手势命令到真实射线/切平面的联动
  src/
    main.js                 初始化、模块协调与 HMR 清理
    app/
      state.js              初始中央状态；球面参数和手部跟踪状态
      store.js              命令分发与状态订阅
      model.js              场景和 UI 共用的缓存数学快照
      coordinateModel.js    基于物理模型身份的坐标对照缓存
    math/
      sphere.js             参数化、逆映射、坐标切基、速度与切向投影
      metric.js             度量和逆度量
      christoffel.js        Christoffel 符号
      curvature.js          Gaussian 曲率
      tensor.js             度量内积与联络收缩
      geodesic.js           一阶测地线系统、RK4 与轨迹诊断
      matrix.js             任意维矩阵、逆、行列式与签名
      metricKernel.js       非退化 Riemannian / Lorentzian 度量边界
      christoffelEngine.js  任意维度 Christoffel 计算
      parallelTransport.js  Christoffel ODE 平行移动生产求解器
      rodrigues.js          仅供球面验证的独立 Rodrigues 实现
      sphereCharts.js       南北立体投影重叠坐标图
      sphereTransport.js    球面路径、图切换、长度与和乐
      sphericalArea.js      有符号立体角三角剖分与模 2π 差
      coordinates.js        球坐标与立体投影双向映射
      stereographic.js      立体投影嵌入、度量和曲率
      coordinateComparison.js 同路径跨坐标数值对照
      model.js              统一派生数学快照
      validation.js         有限数值、半径和坐标图检查
    scene/
      createScene.js        场景、灯光、相机、OrbitControls 与渲染生命周期
      sphereView.js         球面网格与材质
      coordinateGrid.js     真实球面经纬线与赤道
      coordinateAxes.js     坐标轴、箭头与文字标签
      tangentView.js        P、切平面、切向量与拖动手柄
      geodesicView.js       将 RK4 样本绘制为有屏幕线宽的路径
      parallelView.js       Christoffel 平行移动向量场与路径
      drawnPathView.js      用户捕获球面路径
      stereographicGrid.js  球面上的常数 u/v 网格
      raycaster.js          精确球面拾取、对象拖动与相机交互协调
      handOrbit.js          手掌位移驱动相机绕球旋转，保持缩放距离
    hand/
      handTracker.js        本地模型加载、视频推理、摄像头生命周期
      gestureRecognizer.js  关键点识别、身份匹配、捏合滞回与光标平滑
      gestureController.js  拖动、相机 zoom 与手势优先级
    ui/
      layout.js             三栏界面、状态栏与明确的未实现状态
      toolbar.js            UI 命令与中央状态同步
      cameraPanel.js        摄像头按钮、镜像预览、关键点和状态
      formulaPanel.js       通用公式、数值格式化与 KaTeX 渲染
      inspector.js          共享模型订阅、逐公式缓存与帧合并更新
      chartView.js          二维图、逆向编辑和平行移动场
      transformationPanel.js 坐标变换与不变量对照
      mathHelp.js           中英双语数学说明与键盘焦点
      mathHelpEnglish.js    English mathematical explanations
    styles/
      main.css              深色实验室风格与响应式布局
```

生产依赖为 **Three.js、KaTeX 0.19.1 和 @mediapipe/tasks-vision 1.2.3**，开发依赖为 **Vite**。OrbitControls 和 Line2 使用 Three.js 自带模块。MediaPipe SDK 在启动摄像头时动态加载。

## 架构与数学边界

数据方向为 `UI / pointer / hand → command → store → shared model → scene/UI`。中央状态保存球面参数、P、初始坐标速度和积分时长；显示层与相机状态也通过 store 协调。`app/model.js` 统一调用数学引擎，缓存派生结果；相机、提示文字和显示开关不会重复执行 RK4。连续拖动每帧最多更新一次数学模型。场景相机的连续轨道姿态由 OrbitControls 管理，属于显示状态，不参与数学计算。

球面与经纬网采用：

```text
X(theta, phi) = R (sin(theta) cos(phi), sin(theta) sin(phi), cos(theta))
```

`theta` 是从 +z 测量的余纬，`phi` 是从 +x 朝 +y 测量的方位角。数学模块和状态中的角度均为弧度，UI 的点坐标使用度。网格半径的 0.2%、测地线路径的 0.4% 绘制偏移仅防止深度闪烁，不改变模型半径或积分样本。切平面通过真实 P；向量显示位移为 `0.6 V`。`scene` 将数学引擎输出转换为 Three.js 绘制对象，不自行维护参数化公式。

`src/math/` 不导入 Three.js，不依赖 DOM 或中央 store。`evaluateSpherePoint` 根据传入的半径、坐标生成派生快照；应用层将中央状态中的选中点、速度传入引擎，不创建第二份可变模型状态。鼠标拾取使用精确球面交点；向量拖动使用真实切平面交点，并投影回坐标分量。Stage 4 新增 `src/hand/`；手势识别只产生交互命令，不直接修改 Three.js 对象。不为未来功能预建空文件。

## 数学 API

```js
import { evaluateSpherePoint } from './src/math/model.js';
import { solveGeodesic } from './src/math/geodesic.js';
import { createChristoffelEngine } from './src/math/christoffelEngine.js';
import { solveParallelTransport } from './src/math/parallelTransport.js';

const radius = 2;
const initial = [1.05, 0.2, 0.25, 0.9];
const model = evaluateSpherePoint({ radius, theta: initial[0], phi: initial[1] });
const trajectory = solveGeodesic({
  radius,
  initial,       // [theta, phi, thetaDot, phiDot]
  duration: 5,   // affine parameter interval [0, 5]
  stepSize: 0.01,
  maxSteps: 20000,
});
console.log(model.metric, model.inverseMetric, model.gaussianCurvature);
console.log(trajectory.status, trajectory.diagnostics, trajectory.samples.at(-1));

const christoffel = createChristoffelEngine(([theta]) => [
  [radius ** 2, 0],
  [0, radius ** 2 * Math.sin(theta) ** 2],
]);
const transported = solveParallelTransport({
  christoffel,
  curve: (t) => ({ coordinates: [1.05, 0.2 + t / radius], velocity: [0, 1 / radius] }),
  initialVector: [0.3, -0.2],
  duration: 2,
  stepSize: 0.01,
});
console.log(transported.status, transported.samples.at(-1).vector);
```

将示例保存为项目根目录中的 `.js` 文件再用 Node 执行，或直接运行已有的 `npm run math:demo`。API 不会自动修改当前页面。

| 导出函数 | 返回内容 |
| --- | --- |
| `spherePosition(R, theta, phi)` | 三维数组 `[x, y, z]`，允许极点 |
| `tangentBasis(R, theta, phi)` | `[∂X/∂theta, ∂X/∂phi]`，是坐标基而非单位正交基 |
| `tangentVelocity(R, theta, phi, thetaDot, phiDot)` | 坐标速度对应的三维切速度 |
| `sphericalCoordinates(position)` | 从三维位置得到 `{radius, theta, phi}`，拒绝原点及坐标极点 |
| `tangentComponents(R, theta, phi, velocity)` | 三维速度的切向投影在坐标基下的两个分量，丢弃法向分量 |
| `wrapPhi(phi)` | 仅供显示的 `[0, 2π)` 方位角 |
| `metricTensor(R, theta)` | `[[R², 0], [0, R² sin²(theta)]]` |
| `inverseMetric(R, theta)` | 度量的逆矩阵 |
| `christoffelSymbols(theta)` | `Gamma[k][i][j]`，`theta=0, phi=1`；半径恒定时 R 消去 |
| `gaussianCurvature(R)` | `1/R²` |
| `innerProduct(g, u, v)` | `u^i g_ij v^j` |
| `contractConnection(Gamma, velocity)` | `Gamma^k_ij v^i v^j`，未加测地线方程中的负号 |
| `evaluateSpherePoint({radius, theta, phi})` | 坐标、位置、切基、度量、逆度量、Christoffel 符号、曲率快照 |
| `geodesicDerivative(state)` | `[thetaDot, phiDot, thetaDDot, phiDDot]` |
| `rk4Step(state, stepSize)` | 一步经典 RK4；中间/最终状态均检查坐标图 |
| `solveGeodesic(options)` | `{status, message, samples, diagnostics}` |
| `inverseMatrix(matrix)` / `classifyMetric(matrix)` | 任意维矩阵逆、对称特征值与 Riemannian / Lorentzian 签名 |
| `createMetricKernel(metric)` | 坐标相关度量的逆、行列式、特征值和签名校验 |
| `createChristoffelEngine(metric)` | 任意维、非退化 Riemannian / Lorentzian 度量的 `Γ` |
| `solveParallelTransport(options)` | 沿任意坐标曲线求解 `dV^k/dt + Γ^k_ij γ̇^i V^j = 0` |
| `parallelTransportSpherePath(options)` | 球面重叠图、跨极点向量场、路径长度与闭合和乐 |
| `rodriguesRotate(vector, axis, angle)` | 仅用于球面独立验证的 Rodrigues 旋转 |

`samples` 包含初始点和每个接受步的 `time, theta, phi, thetaDot, phiDot, position, velocity, speedSquared, angularMomentum`。`angularMomentum` 特指绕 z 轴的守恒量 `R² sin²(theta) phiDot`。`diagnostics` 记录实际步数、请求/实际积分时长、速度平方绝对/相对最大漂移及该角动量的绝对最大漂移。最终不足一步时会缩短该步以恰好到达请求终点。

时间参数是仿射参数，只有初始度量速度为 1 时才是弧长。引擎不会自动归一化速度。积分中的 `phi` 保持连续且不取模，避免穿越 `2π` 时产生跳变。固定步长 RK4 不估计局部误差；`completed` 只表示走完时间区间，不保证任意步长都精确。应结合减半步长对照和守恒量漂移判断结果质量。

| `status` | 含义与处理 |
| --- | --- |
| `completed` | 完成请求区间 |
| `chart-boundary` | 步可能触及极点禁区，或 RK4 中间状态离开坐标图；返回最后有效点，可减小步长或使用未来的换图方案 |
| `step-limit` | 已达到 `maxSteps`，返回部分轨迹；不能当作全程结果 |
| `numerical-failure` | 计算产生不可表示的数值或时间无法推进，返回最后有效点及原因 |

参数不合法时直接抛出 `RangeError` / `TypeError`。半径必须正且其平方/逆平方可表示；所有输入必须是有限数值。求解器默认 `R=1`、`duration=1`、`stepSize=0.01`、`maxSteps=20000`，步数上限允许范围为 1–100000。`duration=0` 只返回初始样本，零速度轨迹保持静止。

球坐标计算仅支持 `1e-6 < theta < π - 1e-6`；极点只是坐标奇异，并非球面不连续。每一步还用当前角速度乘步长与至极点的余纬距离比较，保守拒绝可能跨越极点的步，即使它的终点重新落入有效区间。此检查可能提前停止并不真正穿过极点的轨迹。求解器不实现自动换图、跨极点积分或自适应步长；`rk4Step` 是底层单步函数，完整的步长/极点跳跃保护由 `solveGeodesic` 提供。

v1.2 的平行移动求解器与上述测地线求解器分离。平行移动沿已经给出的球面坐标曲线运行，在 z=0 的南北立体投影图重叠带切换坐标，因此球面平移向量场可跨两根极点；“测地线本身跨极点”仍受原有球坐标 RK4 限制。生产平行移动不使用 Rodrigues，也不把向量单位化。

## 路线图

| 阶段 | 工作内容 | 当前状态 |
| --- | --- | --- |
| Stage 0 | Vite / Three.js、球面、经纬网、坐标轴、OrbitControls、基础 UI | 已通过验收，记录见下 |
| Stage 1 | 独立球面数学模型、度量与逆度量、Christoffel 符号、Gaussian 曲率、RK4 测地线求解 | 已实现并通过 22 项测试 |
| Stage 2 | 点选择、切平面、切向量、测地线渲染与对象操作 | 已实现；累计 31 项测试通过 |
| Stage 3 | 安装 KaTeX、实时公式与矩阵展示 | 已实现；累计 36 项测试通过 |
| Stage 4 | 安装 MediaPipe、手部关键点、手势、捏合拖动、双手缩放与 Raycaster | 已实现；累计 54 项测试通过，真人摄像头验收待完成 |
| Stage 5 | 数学验证、数值稳定性、手势平滑、UI 与性能优化 | 尚未实现 |
| v1.1 | 球坐标 / 立体投影、二维图、不变量对照、3D / 2D / 分屏 | 已完成，v1.1.2 回归保留 |
| v1.2.0 | 任意维 Metric / Christoffel、Christoffel ODE 平行移动、重叠球面图与和乐 | 已实现；自动验收通过，真人摄像头仍需单独复核 |

未来扩展：一般流形和其他 Lorentzian Geometry 可视化；通用内核已支持非退化 Riemannian / Lorentzian 度量。Saddle 与 Torus 已分别在 Stage 3 和 Stage 5 交付；每次开发仅执行用户授权的阶段。

## 验收方法

Stage 0 执行记录（2026-12-02）：

- `npm install` 成功：Three.js 0.187.0、Vite 8.4.0；npm 报告 0 个已知漏洞。
- `npm run build` 成功。包含 Three.js 的压缩 JS 约 581 kB，Vite 提示超过默认 500 kB 建议阈值；属于体积提示，不是构建失败。
- `npm run dev` 成功启动；对开发页面的 HTTP 请求返回 200。
- Node 实际检查：6305 个球面顶点的最大半径误差约 `3.87e-8`；35 条经纬线的顶点满足预期绘制半径；显示层、视角命令和重置状态检查通过。这些不是 Stage 1 的数学引擎测试。
- **浏览器验收已完成**：首次尝试因连接服务不可用而受阻；后续成功通过原生 Chrome 完成实际操作与截图检查。已确认真实球面、经纬网和坐标轴显示，拖动旋转、滚轮缩放、Front / Top 视角、键盘视角切换、三种显示层开关和 Reset view 均工作正常。
- 浏览器检查发现桌面侧栏撑高工作区，现已修复为桌面固定窗口高度、两侧独立滚动。复核后，球体、视角按钮和底部状态栏均保持在可见工作区内，没有明显重叠。
- 已检查桌面三栏布局，以及 Chrome 设备模拟下 400 px、375 px 窄屏的画布缩放与纵向页面回流；窄屏可滚动访问工具栏、数学面板和底部状态栏。这是浏览器模拟检查，不是真机触摸测试。
- Chrome 无痕窗口控制台显示 0 条默认级别消息，无错误或警告徽标；切换视角后仍未出现运行错误。普通窗口曾显示浏览器扩展脚本告警，在无扩展环境中未复现。

Stage 0 的九项验收条件均已满足。以下保留各阶段的实际检查记录；尚未进行真机触摸或长时间性能测试。

手动验收步骤：

1. `npm run dev` 启动后，确认球面、网格与坐标轴正常显示。
2. 拖动和滚轮分别验证旋转、缩放；确认坐标标签与网格共同旋转。
3. 分别切换三种显示层、三个视角，使用 Reset view 恢复默认。
4. 调整窗口尺寸，检查画布比例、三栏布局和窄屏回流。
5. 检查浏览器控制台是否存在运行错误。
6. 执行 `npm run build`，确认成功生成 `dist/`。

Stage 1 执行记录（2026-12-02）：

- `npm test`：22 项通过，0 失败；无新增依赖。
- 度量由嵌入切基的 Gram 矩阵独立验证，Christoffel 符号由度量的中心差分公式验证，曲率由 Riemann 张量分量验证。
- RK4 与独立三维大圆解析解对照：步长 `0.08 / 0.04 / 0.02` 的终点位置误差约 `3.28e-7 / 2.08e-8 / 1.31e-9`，误差比约 `15.78 / 15.88`，符合四阶收敛。
- 一条仿射时长 20、步长 0.01 的轨迹中，速度平方最大相对漂移约 `8.27e-11`，绕 z 轴角动量最大绝对漂移约 `2.03e-10`。这些数值只对应测试工况，不是所有输入的精度承诺。
- 覆盖赤道、经线、方位角多圈、静止解、半径缩放、极点接近、过大步长、步数上限和非法输入；测试期间修复了浮点时间累加导致多耗一步的问题。
- 场景几何测试确认数学驱动顶点的半径、法向及三角形朝向正确，网格仍仅包含已说明的绘制偏移。
- `npm run math:demo` 成功输出真实模型和完成状态；`npm run build` 成功（约 582 kB 的 Three.js 包体积提示仍存在）。
- Chrome 实际回归验证球面/网格显示、旋转、缩放、复位和阶段标识；无痕窗口控制台为 0 条默认级别消息，无错误/警告徽标。

Stage 2 执行记录（2026-12-04）：

- `npm test`：累计 31 项通过，0 失败。新增 9 项检查覆盖球面拾取逆映射、切向投影、共享模型缓存、无选择状态、非法参数拒绝、重入命令一致性、两种重置、切平面相切、手柄缩放、真实轨迹样本和替换几何时的资源释放。
- `npm run build` 成功；压缩 JS 约 623 kB，gzip 约 158 kB。Three.js 包超过 Vite 默认 500 kB 阈值的体积提示仍存在，不影响构建通过。
- Chrome 实际操作已验证 Apply point、点击球面选点、拖动金色 P、拖动橙色向量手柄；坐标/速度读数和实际路径跟随更新，对象拖动没有同时旋转相机。
- 加粗测地线后，在无痕窗口确认 P、切平面、向量、路径正常呈现；默认初值显示完成 600 步，速度约 0.6629，速度平方最大相对漂移约 `1.1e-10`。
- Safari 实际回归通过：零向量显示 `Stationary` 且不画路径；`thetaDot=-1, phiDot=0` 从 θ=60° 出发在 t=1.040 显示坐标图边界停止；三个新增图层可分别关闭并由 Reset view 恢复，P/速度保持不变；Reset lab 清空 P 和恢复参数。
- Safari 确认时长 0 只显示初始点，向量分量 3 被拒绝并恢复 0.35，同时显示范围提示。窄窗口约 574 CSS px 下，画布、模式按钮和单列参数表可纵向访问；检查后增加模式按钮与说明文字的间距。
- 本阶段最终版尚未完成控制台复核：Chrome 原生窗口在检查中被用户切换，Safari 未开启开发菜单。Stage 0/1 的零控制台消息记录不能替代本阶段检查；当前只确认实际操作中没有出现渲染失败提示。375 px 手机宽度本阶段未重新复核。

Stage 3 执行记录（2026-12-04）：

- 安装 KaTeX 0.19.1，npm 报告 0 个已知漏洞；更新锁文件。渲染采用严格模式、`trust: false` 和 HTML + MathML。实现方式参考 [KaTeX API](https://katex.org/docs/api) 与 [渲染选项](https://katex.org/docs/options)。
- `npm test`：累计 36 项通过，0 失败。新增测试对全部通用公式和赤道/一般点/近极点数值进行严格 KaTeX 渲染，验证 MathML 输出、θ=π/3 时的已知矩阵和联络分量、初始加速度、清除选点、零向量和数值格式化。
- `npm run build` 成功；压缩 JS 约 888 kB（gzip 237 kB），CSS 约 45 kB（gzip 12 kB），字体包含在 dist 中。Vite 的 500 kB 包体积建议提示仍存在，未做本阶段以外的分包优化。
- Chrome 实际验证未选点时的通用公式、选点后实时数值、桌面排版；在 θ=60° 时，g 的第二对角元为 0.75，逆度量为 1.3333，两个独立 Christoffel 值为 -0.43301 和 0.57735。
- Safari 实际拖动 P 后，坐标、度量、逆度量、联络和初始加速度同步变化；Zero vector 后速度/加速度为零；Clear 后局部数值与选择状态一起清除。
- Safari θ=0.001° 时，度量第二对角元显示约 `3.0462×10^-10`，逆度量显示约 `3.2828×10^9`。约 574 CSS px 的窄窗口中公式及矩阵可读，参数与数学区域纵向回流。
- 后续已补齐 Chrome 无痕窗口控制台复核：选点、零向量、重载和手机模拟操作后，默认级别控制台无消息，Issues 显示 0 page errors、0 breaking changes、0 possible improvements。检查发现的数值输入框缺少 name 属性已修复，显示开关也补齐命名。
- Chrome 375×637 CSS px 设备模拟复核通过：球面、切平面、向量、操作模式正常显示，参数区纵向排列，度量/逆度量和 Christoffel 公式可读且未撑宽页面。此项为浏览器模拟，未做真机触摸、读屏器实测或长时间性能测试。

Stage 4 执行记录（2026-12-04）：

- 新增 MediaPipe 1.2.3、本地 Hand Landmarker 模型及 WASM 资源准备脚本。模型 SHA-256 见 `public/models/README.md`；开发和构建前均校验。SDK 延迟加载，最多每秒推理 20 次，视频帧不上传。
- `npm test`：累计 51 项通过，0 失败。新增 15 项覆盖捏合开放前置条件、滞回、持续时间、光标平滑、结果重排、手部丢失/重获、双手缩放及范围、取消异步加载/权限等待、摄像头断开与推理异常释放资源、半径模型同步和真实 Three.js 射线/切平面命令联动。这些测试使用合成关键点或注入服务，没有开启摄像头。
- `npm run build` 成功：主 JS 约 901 kB（gzip 242 kB），延迟加载的 MediaPipe SDK 约 154 kB（gzip 45 kB），模型及 WASM 已复制至 dist。主包超过 Vite 500 kB 建议阈值的提示仍存在。
- Chrome 实际加载本地 WASM 和真实模型，通过 `examples/hand-model.html` 对空白画布完成推理，返回 0 只手并释放模型。该页面没有调用摄像头。SDK 在服务端转发的浏览器日志中输出 XNNPACK 初始化信息，以及 feedback tensors / NORM_RECT / OpenGL 检查警告；本次推理返回成功，但不能据此确认真人关键点投影精度。
- Chrome 验证 R=2、θ=60° 时 g=diag(4,3)、逆度量=diag(0.25,0.33333)、K=0.25、速度约 1.3257；球面、切平面、向量和路径同步更新。R=3 被拒绝并恢复有效值；Reset lab 恢复默认参数且保持摄像头关闭。
- Chrome 检查摄像头面板默认关闭、Start/Stop 状态、说明与桌面侧栏滚动；应用主页（未启用摄像头）的控制台显示 0 条消息，与上述模型检查页的 SDK 日志分开记录。扩大半径时发现自动相机距离偏近，已增加退让距离；最终视觉复核被浏览器用户切换及连接超时打断，尚未重新截图确认该修正。
- 尚未验证真实摄像头权限界面、真人识别准确率、实际双手跟踪、不同光照/遮挡和长时间运行；合成测试及空白帧推理不代表这些检查已通过。Stage 4 未重新完成手机宽度与 Safari 兼容检查。

历史路线图原定下一阶段为 Stage 5 — Testing and Polish；用户随后授权优先开发以下 v1.1 坐标变换实验室。

手势旋转增补（v0.5.1，2026-12-04）：新增张掌 200 ms 确认、掌心平滑追踪和单手 Orbit 命令；场景相机绕球转动，球面、坐标轴、P、向量和路径一同改变观察方向，数学坐标及共享模型保持不变。限制单帧旋转增量并避开相机俯仰极点。新增 3 项自动测试，累计 54 项通过，构建通过；真人摄像头下的姿势识别与操控体验仍待实测。

Safari 浏览器已通过 `/examples/hand-orbit.html` 验证：连续 30 帧合成掌心命令使真实场景旋转，Release 后显示 Ready / None，Reset view 恢复原始视角；每步共享数学模型身份保持不变。主页已确认 v0.5.1 和张掌旋转说明。此检查没有请求摄像头，不是人体姿势识别准确率测试。本次复用了用户已运行的 Vite 服务，未停止该服务。

## v1.1 坐标变换实验室

### 操作

1. **Apply point** 选择默认 P，然后在 **Coordinate system** 切换 Spherical / Stereographic。球面、P、物理切向量和完整已接受的测地线保持不变；网格、坐标分量和公式随之改变。θ/φ 输入为度，公式和路径表中的角度为弧度。
2. 选择 **Split View**：左边仍为原来的 Three.js 球面，右边为立体投影平面。**2D Coordinate Chart** 单独显示该平面；它始终使用 u/v，即使左侧选择了球坐标。
3. 二维图中点击选 P，拖动金色点移动 P；**Move P** 可从任意位置开始拖动，**Edit v** 编辑二维坐标基下的向量。橙色箭头表示 `0.6 × (Vᵘ,Vᵛ)`，不是把三维箭头末端作非线性投影。滚轮缩放，Orbit 模式拖背景平移；**Fit chart** 将已接受路径纳入视窗。
4. 右侧展开 **Coordinate transformation**：Mappings & Jacobians 展示双向变换、J、B、变换度量与其逆；Components vs. invariants 并排比较真实数值；Geodesic coordinate paths 显示至多 9 个匹配时间的实际样本；Numerical invariance checks 显示实际误差和容差。宽表格/公式可横向滚动。
5. 手势姿势沿用 MVP。先伸开手再捏合；**3D / 分屏** 中食指光标和捏合作用于球面，张掌在 Orbit 模式旋转球面视角；**2D** 中作用于平面，张掌平移视窗。双手在 3D / 分屏调整相机距离，在纯 2D 视图缩放坐标图。切换坐标、视图或模式会释放当前抓取，重新张手再开始；分屏右侧也可用鼠标编辑同一个 P/V。
6. **Reset view** 恢复 3D 相机、二维视窗和显示层，保留 R/P/V/积分时长及坐标/视图选择；**Reset lab** 还会清空实验、停止摄像头并恢复球坐标和 3D 默认视图。

### 公式与数值约定

投影中心为北极，目标平面为 z=0。令 `ρ=hypot(u,v)`、`D=R²+u²+v²`：

```text
u = R cot(θ/2) cosφ,   v = R cot(θ/2) sinφ
θ = 2 atan2(R,ρ),      φ = atan2(v,u) mod 2π
X = (2R²u/D, 2R²v/D, R(u²+v²−R²)/D)
J = ∂(u,v)/∂(θ,φ),    B = ∂(θ,φ)/∂(u,v)
V′ = J V,              g′ = Bᵀ g B = (4R⁴/D²) I
(g′)⁻¹ = (D²/4R⁴) I
Γᵘ = (2/D) [[−u,−v], [−v,u]]
Γᵛ = (2/D) [[v,−u], [−u,−v]]
K = −Δ(log λ)/λ² = 1/R²,    λ = 2R²/D
```

前向 Jacobian 的两列为 `−R/(2 sin²(θ/2)) (cosφ,sinφ)` 与 `(-v,u)`。逆向 Jacobian 的两行为 `−sinθ/ρ (cosφ,sinφ)` 与 `(-sinφ/ρ, cosφ/ρ)`。嵌入、度量和曲率计算使用尺度归一化，减少平方溢出与近极点消减；超出浮点范围时明确拒绝。

**原需求中的 `Γᵛ_vv=+2v/D` 为符号笔误；正确值为 `−2v/D`。** 本实现用度量导数的通用联络公式独立校验，不把 Christoffel 当作张量作普通变换。联络非张量的背景可参见 [UCLA Differential Geometry notes](https://www.math.ucla.edu/~sucharit/120A-notes.html)。

切换坐标仅派生新表示：三维 P、V 和 RK4 样本来自原有共享模型。两套长度分别对 `sqrt(g_ij V^i V^j)` 和 `sqrt(g′_ab V′^a V′^b)` 作梯形积分。对点、向量、模长、曲率、全路径和长度使用 `10⁻⁸ × max(1,对应量级)` 的绝对容差；度量采用相对分量误差。界面显示五位有效数字，误差使用未舍入数据。

### 文件变更

新增：

- `src/math/coordinates.js`：双向坐标及双向 Jacobian。
- `src/math/stereographic.js`：稳定嵌入、切基、度量/逆度量、联络及曲率。
- `src/math/coordinateComparison.js`：同一物理模型、全路径与长度的数值对照。
- `src/app/coordinateModel.js`：基于物理模型身份的派生缓存。
- `src/scene/stereographicGrid.js`：映回球面的常 u / 常 v 网格。
- `src/ui/chartView.js`、`src/ui/transformationPanel.js`：二维视图、逆向编辑与折叠对照面板。
- `test/coordinates.test.js`、`test/chart-interaction.test.js`：数学与二维事件回归。

修改：`src/math/tensor.js`、`christoffel.js`；`src/app/state.js`、`store.js`；`src/scene/createScene.js`、`raycaster.js`；`src/ui/layout.js`、`toolbar.js`、`formulaPanel.js`、`inspector.js`、`cameraPanel.js`；`src/main.js`、`src/styles/main.css`、`test/hand-raycaster.test.js`、`package.json`/锁文件、本 README 和 AGENTS.md。没有新增依赖、替换 Three.js 场景或重写手势识别器。

### 限制与手动回归

- 北极没有有限 u/v；球坐标在两极退化，φ 有周期接缝。这些都是坐标问题，球面没有物理奇点。立体投影在南极 `(0,0)` 正则，但当前保留的球坐标中央状态与 RK4 仍排除两极 `10⁻⁶` 弧度邻域；选择精确南极会显示拒绝原因。v1.1 不包含多坐标图自适应积分。
- 二维网格、3D 网格和轨迹为有限采样绘制；接近北极时坐标会很大，Fit chart 后其他区域可能显得很小。曲线长度不是二维画布上的欧氏长度。
- 移动 P 保留球坐标速度分量，沿用 MVP；这不是平行移动。u/v 向量输入经逆变换后仍受原有球坐标速度 ±2 rad/t 约束。
- 用户报告 MVP 已通过真人手势验收。本轮自动化使用合成关键点/命令和模拟浏览器边界，没有开启摄像头；真人 v1.1 联动、移动设备、低光/遮挡和长时间性能需另行实测。
- 手动建议：默认点下切换两种坐标并确认物理对象不跳动；展开误差检查查看 Within tolerance；在分屏/二维分别移动 P 和编辑 V；将 R 改为 2，确认两侧 K 都为 0.25；测试零向量、时长 0、Clear、两种 Reset 和近极点停止；最后在两种坐标下各测试食指、单手捏合、双手缩放、张掌，确认松手和切换视图均释放抓取。

### v1.1 验证记录（2026-12-04）

- 最终 `npm test`：**79 项通过，0 失败**。保留全部原有 54 项，新增 18 项坐标/公式/网格检查、5 项二维交互检查、2 项跨坐标 3D/分屏手势命令回归。
- 数学覆盖 R=0.25/1/2.5/7、多点和接近南北极的坐标往返、Jacobian 差分及逆关系、嵌入/切向量不变性、度量拉回与切基 Gram 矩阵、模长、度量差分得到的 Christoffel、联络差分得到的曲率、全路径及长度、经度跨缝、零时长与部分积分。原有 RK4 四阶收敛及守恒量测试继续通过。
- 合成命令覆盖两种坐标下的 2D/3D 点和向量拖动、双手缩放、张掌视角/二维平移、切换时释放抓取、隐藏 3D 视图不消费二维命令、鼠标优先、逐帧合并及极点拒绝。未开启摄像头。
- 最终 `npm run build` 成功，版本 1.1.0；主 JS 约 926.20 kB（gzip 250.02 kB），MediaPipe 分包约 153.67 kB，CSS 48.17 kB。本地模型/WASM 预构建校验通过；Vite 500 kB 主包体积提示仍存在。
- Safari 实际操作验证两种坐标、3D/二维/分屏切换、二维 Move P 与 Edit v 拖动、默认点公式、不变量检查、实际路径样本表。最终复核确认二维底部说明与图例不再重叠，2D 隐藏 3D 视角按钮，视图标签正确更新。
- 默认点/速度下，界面显示路径 completed、t=6、Within tolerance；点位置差约 `1.11e-16`，嵌入向量差约 `1.24e-16`，曲率差为 0。R=2 时两侧 K=0.25，u/v 随半径加倍，仍显示 Within tolerance。这些是测试工况，不是所有输入的精度保证。
- 本轮没有重新执行真人摄像头验收、手机实机/窄屏浏览器复核或浏览器开发者控制台检查，不能以先前版本记录代替。复用用户已运行的 Vite 服务，未启动或停止额外服务。

## v1.1.1 中文数学说明

- 每个数学面板、参数组、图层和对照表条目加入就地解释入口；图例中的 Grid/P/向量/路径/R 也可点击。场景顶部的 **数学说明** 可以浏览全部概念，二维面板左上方提供 **读懂 2D 图**。
- 统一收录 26 个概念，按“数学定义 / 通俗理解 / 在本实验中”组织，附 32 条 KaTeX 公式与相关概念导航。包括两种坐标、投影图的南北半球位置、坐标奇点、嵌入与坐标基、点、切平面、向量、模长、度量及逆度量、Christoffel、曲率、测地线、坐标加速度、仿射参数、RK4、长度、Jacobian、不变量、误差容差、网格、轴和公式符号。
- 说明窗使用原生 dialog，可用 Escape 或“关闭”退出，焦点返回触发按钮；长公式在窗内横向滚动。打开说明时释放手势抓取，阅读期间暂停手势数学编辑；摄像头生命周期与原数学状态保持原有规则。
- 新增 `src/ui/mathHelp.js`；更新 layout、transformationPanel、cameraPanel、main、样式与版本号。数学引擎与求解器未修改。关于联络非张量与测地线定义，核对了 [UCLA 微分几何讲义](https://www.math.ucla.edu/~sucharit/120A-notes.html)。
- 验证：26 个概念的相关链接及页面入口均解析成功；32 条公式严格 KaTeX 渲染通过；原有 79 项测试全部通过，生产构建成功。原有主包体积提示仍存在。Safari 实际验证中文坐标说明、关联的二维图说明、公式排版和 Escape 关闭。未开启摄像头进行真人回归。
- 最终 Safari 复核：二维图内的“读懂 2D 图”入口、当前坐标/视图提示、度量定义与通俗解释均正常；Escape 和“关闭”按钮均能关闭说明，并把焦点恢复到实际触发按钮。焦点修正后再次构建成功。未进行本轮窄屏和读屏器实测。

## v1.1.2 中英文说明切换

打开任意“定义与解释”或场景顶部“数学说明”，在说明窗顶部选择 **中文 / English**。切换保留当前概念，并同步翻译定义、通俗解释、实验提示、标题、概念列表、相关链接、公式内文字与页面说明入口。26 个概念均有完整英文内容。

语言偏好保存在当前站点的浏览器 localStorage（`manifold.helpLanguage`），刷新后沿用；存储不可用时仍可在本次页面内切换。首次默认中文。此切换针对数学说明系统，原有实验控件名称和运行状态沿用原界面语言。切换语言不改变坐标系、视图或数学状态。

新增 `src/ui/mathHelpEnglish.js`，更新 `mathHelp.js`、样式、版本及文档。核查两种语言均覆盖全部 26 个概念，英文内容没有残留中文；共 65 次严格 KaTeX 公式渲染检查通过（英文二维说明将一条长公式拆为两行）。`npm test` 79 项通过，`npm run build` 成功；主包体积提示仍存在。

Safari 实际验证：立体投影说明切换英文后正文、公式与入口同步更新；刷新后仍为英文；打开度量解释后切回中文保留同一概念；Escape 关闭后焦点返回原入口。未开启摄像头；本轮未新增窄屏或读屏器实测。

## v1.2.0 Universal Christoffel Parallel Transport

### 操作

1. 用现有方式选择 P 和测地线切向量。左侧 **Parallel Transport** 可选择 Current geodesic、Equator Loop、Latitude Circle、Spherical Octant Triangle、Reversed Octant Triangle 或 Drawn Path。
2. **Initial vector angle** 以度指定平行向量初方向，`0°` 沿路径切向，`90°` 指向切平面中的左手法向。紫色向量场在路径每个已接受样本处显示 `0.6 × V`，初值与终点用同一数学模型。
3. Equator Loop、Latitude Circle 与 Octant Triangle 是闭合预设。界面显示有符号面积、和乐角、`A/R²`、面积对应的立体角以及二者相差模 `2π` 的结果；反向八分之一三角形会翻转面积和和乐符号。
4. 选择 **Draw Path**，用鼠标或触摸在球面上拖动，或用同一单次捏合手势拖动。每个点都保存为实际三维球面位置，而不是屏幕坐标。释放后按 **Finish path** 保留开放路径，或按 **Close path** 自动回到起点。
5. Draw Path 捕获点之间用大圆弧连接，并使用弧长作为时间参数。**Finish path / Close path** 自动选用 Drawn Path，再由现有生产 Christoffel ODE 求解。
6. 选择 **Transport** 模式，在三维切平面或二维图中拖动，可以改变初始平行方向。该编辑只改变紫色向量场，不移动 P、不改变橙色路径切向量，也不移动绿色测地线。
7. 鼠标、触摸与手势走同一 `parallel/set`、`parallel/path`、`path/*` 命令路径。切换路径、坐标、视图或模式会结束活动捕获并释放抓取。**Parallel field** 与 **Drawn path** 图层可独立关闭，Reset view 只复位显示，Reset lab 恢复默认。

### 数学实现

通用度量边界接受任意有限维度 `n` 的对称、非退化矩阵，要求签名全正（Riemannian）或恰有一个负方向（Lorentzian）。矩阵逆、行列式和惯量由独立矩阵工具计算；退化、非对称和不支持签名在度量边界明确拒绝。行列式、求逆、Jacobi 特征值和签名阈值均先按矩阵最大分量归一化；`g`、`10⁻¹⁰g`、`10¹⁰g` 必须保持相同惯量，常数正缩放不改变 Levi-Civita Christoffel 符号。

Christoffel 引擎使用

```text
Γ^k_ij = 1/2 g^kℓ (∂_i g_jℓ + ∂_j g_iℓ - ∂_ℓ g_ij)
```

并支持中心差分或解析度量导数。生产平行移动求解满足

```text
∇_γ̇V = 0,
dV^k/dt + Γ^k_ij γ̇^i V^j = 0
```

的固定步长 RK4，返回 `completed`、`step-limit` 或 `numerical-failure`，不自动单位化向量。球面结果分别记录传输 ODE 状态与源几何路径状态；即使传输成功覆盖了全部已提供样本，只要源测地线是 `chart-boundary`、`step-limit` 或 `numerical-failure`，总状态仍不报完成。

界面显示初始 / 最终度量模与模平方、最大绝对模平方漂移、相对漂移、切向残差、接受样本数、实际路径长度与源路径状态。这些诊断直接来自未舍入、未归一化的传输样本。

球面使用从北极和南极投影的两张立体投影图。二者在 `z=0` 附近重叠，并按以下同一径向变换切换：

```text
q_other = R² q / ‖q‖²,
V_other = (∂q_other/∂q) V,
J = R²/‖q‖² I - 2R² qqᵀ/‖q‖⁴
```

路径按半球选择坐标图并插入赤道切换样本。球面测地线 RK4 本身未重构；v1.2 仅在平移层把已接受路径映射到重叠图，因此平移向量数值可跨极点，而测地线积分仍保留 v1.1 的极点限制。只显示北立体投影的二维图若遇到北极奇点，会把折线切成独立段；跳过样本两侧不会再被一条错误直线连接。

闭合路径的和乐角是同一初始切平面内 `V(0)` 与 `V(T)` 的有向夹角。经纬环 `θ=θ₀` 的绝对值应等于帽面积除以 R²，即 `2π(1−cosθ₀)`；端点在数值容差外时返回 `null`，界面明确显示开放路径。

球面多边形面积使用有向立体角和：

```text
Ω△(a,b,c)=2 atan2(a·(b×c), 1+a·b+b·c+c·a)
A=R² Σ Ω△,   Δ₂π=wrap[-π,π)(holonomy−A/R²)
```

三角剖分参考方向取归一化顶点质心；赤道环质心为零时取有向面积法线。单位球面八分之一三角形的正、反向结果分别为 `+π/2` 和 `−π/2`，这些值由输入几何计算，不是生产代码中的硬编码特例。

### 文件与测试

新增内核模块 `matrix.js`、`metricKernel.js`、`christoffelEngine.js`、`parallelTransport.js`、`rodrigues.js`；新增球面实验模块 `sphereCharts.js`、`sphereTransport.js`、`sphericalArea.js`；新增渲染 `parallelView.js`、`drawnPathView.js`。状态、共享模型、三维 / 二维交互、手势、公式面板和双语说明均增量扩展，未替换 Three.js 场景、MediaPipe 生命周期或测地线求解器。

新增测试覆盖任意维矩阵、三维 Euclid 度量、四维 Minkowski 度量、非对角坐标相关 Lorentzian 度量、`g / 10⁻¹⁰g / 10¹⁰g` 缩放不变性、Christoffel ODE、RK4 模长漂移、Rodrigues 独立大圆校验、南北图切换、跨两根极点、部分源路径状态、用户绘制路径、闭合大圆零和乐、纬线非零和乐、八分之一三角形正反向面积、二维奇点折线分割、共享模型缓存、二维 / 三维 Draw Path 与 Transport 手势路由和双语说明完整性。浏览器模拟测试已移除 Node 23+ 才提供的 `t.mock` API，并显式恢复全局对象。

### v1.2.0 验证记录

- 最终 `npm test`：**127 项通过，0 失败**。v1.2 发布验收 8 项覆盖任意维 / Lorentzian 度量、Christoffel 与 Rodrigues 独立对照、跨极点图册、非零和乐、v1.1 物理路径身份保持、正缩放度量不变性、八分之一三角形正反向面积和用户绘制路径；路径预设同步复位 bug 也有独立回归。
- 使用临时 `node@22.16.0` 二进制再次执行完整测试：**127 项通过，0 失败**；并用同一 Node 22.16.0 运行模型预构建检查和 Vite 生产构建，确认保留声明的 Node `>=22.12.0` 兼容性。
- `npm run math:demo` 成功；原 v1.1 示例完成 500 步，速度平方最大相对漂移约 `8.26e-11`。
- `npm run build` 成功，版本 `1.2.0`，62 个模块完成转换；主 JS 约 `1,017.05 kB`（gzip `281.37 kB`），MediaPipe 分包约 `153.67 kB`，CSS 约 `50.80 kB`。Vite 500 kB 主包体积提示仍存在。
- 本地生产预览在 headless Chrome 中完成 DOM 挂载并渲染 WebGL 球面；默认控制台检查未发现 JavaScript 异常。首次浏览器复核发现新增公式帮助入口缺少 `parallel` → `parallelTransport` 映射，导致页面未挂载；该错误已修复并重新构建、复测。
- 二维 / 三维 Transport 编辑、Draw Path 捕获、共享角度命令、路径切换、二维奇点分割和手势路由均由合成命令测试。未开启真实摄像头，未在移动实机、低光/遮挡或长时间运行条件下验收。

### 已知限制

- v1.2 只交付球面实验；通用度量与联络内核可处理其他非退化 Riemannian / Lorentzian 度量的数学计算，但没有新增环面、鞍面或 GR 场景。
- 纬线环是用于观察和乐的坐标曲线，不是测地线；两者在界面中以不同颜色和状态说明区分。
- 用户绘制路径的相邻捕获点以大圆弧近似连接，界面显示的是这一分段测地线近似，不是逐像素精确重建。捕获点数上限为 4096。
- 球面面积要求简单闭合路径；有向面积法线与顶点质心同时退化的自交或极端多边形会明确拒绝，不会返回猜测值。
- 生产平行移动使用固定步长 RK4，不提供自适应局部误差控制。
- 球坐标测地线 RK4 仍不能跨极点；跨极点能力仅属于 v1.2 的球面平移图册。
- 二维图仍固定显示北立体投影；接近北极的路径会被切断和明确标注，不会切换画布坐标以伪装成连续单一图。
- 真实摄像头下的 v1.2 Transport 手势、移动设备、低光/遮挡和长时间性能仍需另行实测；合成手势与数学测试不代表真人验收。

### v1.2 手动验收建议

1. 运行 `npm run dev`，选择 P，依次切换 Equator Loop、Latitude Circle、Spherical Octant Triangle 和 Reversed Octant Triangle。确认闭合状态显示面积、和乐与模 `2π` 差，反向八分之一三角形的面积和和乐符号同时翻转。
2. 选择 Draw Path，鼠标拖出折线并分别使用 Finish path 与 Close path。确认捕获点保存的是球面位置、路径在三维和二维显示，且 Close path 能产生闭合状态。
3. 将 P 和速度设到 θ=0.2、`thetaDot=-1`，积分时长设为 1。确认 Geodesic 与控制栏都显示源路径 `chart-boundary`，平行场状态不得写成整条请求路径完成。
4. 切换 2D Coordinate Chart，沿跨北极为路线的测试路径观察折线是否在奇点两侧断开，说明文字应出现 singular split 提示。
5. 在 Orbit / Draw Path / Transport 模式分别验证鼠标、触摸与单次捏合手势；切换模式、隐藏页面或按 Reset lab 时活动路径捕获必须结束并释放抓取。
6. 打开浏览器控制台，确认无未处理异常；最后运行 `npm test` 与 `npm run build`。

## v1.4.0 Stage 3 — Saddle Interactive Scene

### 已实现

- Saddle 作为第四个 Manifold 加入 Selector，默认形状参数 `a=1`，可编辑范围 `0.1–10`。
- 解析双曲抛物面表面、实际嵌入法线、u/v 双色坐标网格和负曲率 Inspector。
- 解析二次隐式射线交点，不依赖有限网格；点拾取、移动、Draw Path、向量编辑和 Transport 均复用通用场景。
- Tangent plane 使用实际嵌入基；非正交 `g_uv` 始终可见，向量经 `dX(V)=V^u X_u+V^v X_v` 映射到三维。
- Geodesic、Parallel Transport、Holonomy 和参数更新继续使用共享数学引擎。
- 切换 Sphere/Plane/Cylinder/Saddle 时只保留一个 WebGL canvas，旧场景资源完整释放。

### 验证

- Node.js 24：**236 项通过，0 失败**。
- Node.js 22.16：**236 项通过，0 失败**。
- `npm run build` 成功，77 个模块；主 JS 约 `1,075 kB`。

### 限制

- Saddle 交互代码与自动测试已完成；未执行真实摄像头或移动实机手势验收。
- 曲率诊断仍使用通用数值微分，大坐标处会显示有限精度警告。
- Torus 已由 v1.4.0 Stage 5 交付为可见交互流形，见下文。

## v1.4.0 Stage 5 — Torus Interactive Scene

### 已实现

- Torus 作为第五个 Manifold 加入 Selector，默认 `R=2`、`r=0.75`，跨参数约束 `R>r>0`。
- 使用解析嵌入与解析向外法线生成完整闭合环面网格，u/v 两族坐标曲线区分显示。
- P 选择、Move P、Draw Path、向量编辑、Geodesic、Parallel Transport 和 Holonomy 复用通用场景。
- u/v 两个周期接缝均保留连续展开坐标，不强行截回 `[0,2π)`；闭合路径保留两个独立 winding。
- R/r 参数更新同步重建网格、法线、切平面、测地线、Transport 和 Inspector。
- 场景切换、reset、手势释放和资源销毁沿用五流形统一生命周期。

### 验证

- Node.js 24：**261 项通过，0 失败**。
- Node.js 22.16：**261 项通过，0 失败**。
- `npm run build` 成功，79 个模块；主 JS 约 `1,084 kB`。

### 限制

- Torus 交互代码与自动测试已完成；未执行真实摄像头或移动实机手势验收。
- 曲率诊断仍使用通用数值微分。
- 极高绕数坐标仍受 JavaScript 双精度浮点表示限制。

## v1.3.0 Multi-Manifold Geometry Explorer — Milestone A

### 已实现

- 新增统一 Manifold Definition / Registry。当前注册：
  - Sphere `S²`
  - Euclidean Plane `E²`
  - Cylinder `S¹ × ℝ`
  - Saddle `z=(u²−v²)/(2a)`
- Sphere 通过适配器注册，继续使用经过验收的原球面场景与球坐标求解器，不重写 Sphere。
- Plane 与 Cylinder 使用同一个 Metric Kernel、Christoffel Engine、Generic Geodesic Solver 和 Parallel Transport Solver。
- 新增通用 Riemann 张量引擎，采用：

```text
R^ρ_{σμν} = ∂_μΓ^ρ_{νσ} − ∂_νΓ^ρ_{μσ}
          + Γ^ρ_{μλ}Γ^λ_{νσ}
          − Γ^ρ_{νλ}Γ^λ_{μσ}
```

二维 Riemannian 曲率由 `K=R₁₂₁₂/det(g)` 计算。

- Plane：无限数学域、有限显示窗口、笛卡尔网格、点击/坐标选点、切向量、测地线、绘制路径与平行移动。
- Cylinder：可调半径与显示高度、圆柱网格、角坐标周期性与连续展开、测地线、绘制路径与平行移动。
- 切换流形会释放抓取，并清除不兼容的 P、向量、轨迹、绘制路径与平行移动状态。
- UI 增加 Manifold Selector，并动态更新坐标表单、参数、场景标题、Math Inspector 和路径选项。
- 复用现有单一 MediaPipe tracking 实例；Plane/Cylinder 使用各自表面 Raycaster，不套用球面拾取器。

### 文件

新增：

- `src/math/manifolds/registry.js`
- `src/math/manifolds/sphereManifold.js`
- `src/math/manifolds/planeManifold.js`
- `src/math/manifolds/cylinderManifold.js`
- `src/math/manifolds/index.js`
- `src/math/geodesicEngine.js`
- `src/math/curvatureEngine.js`
- `src/scene/genericSurfaceScene.js`
- `src/scene/createExplorerScene.js`
- `test/manifold-registry.test.js`
- `test/manifold-app.test.js`

修改中央状态、Store、共享模型、Main、Toolbar、Layout、Inspector、Formula Panel、Camera Panel 和 Sphere Raycaster。原 Three.js / Vite / MediaPipe 技术栈未改变。

### 数学验证

- Plane：`g=I`、全部 `Γ=0`、`K=0`；数值测地线为直线；平行移动保持 Cartesian 分量。
- Cylinder：`g=diag(R²,1)`、`Γ=0`、内在 `K=0`；展开坐标测地线为直线，角坐标跨 `2π` 后物理位置连续。
- Sphere：共享曲率引擎恢复 `K=1`；v1.2 的 RK4 收敛、守恒量、坐标图、平行移动、Holonomy、Octant Area 和绘制路径测试全部继续通过。
- 周期圆柱路径跨接缝不 mod 截断内部坐标；显示和逆嵌入才使用周期等价语义。

### 验证记录（2026-12-04）

- Node.js 24：**135 项通过，0 失败**。
- Node.js 22.16：**135 项通过，0 失败**。
- `npm run build` 成功，版本 `1.3.0`，71 个模块转换；主 JS 约 `1,049.21 kB`（gzip `289.04 kB`），CSS 约 `50.80 kB`。Vite 500 kB 主包提示仍存在。
- Headless Chrome 实际选择 Plane/Cylinder：选择器、动态场景、坐标表单、Inspector 与画布切换成功；开发页控制台无未处理异常。

### v1.3.0 审计稳定化（2026-12-05）

- 新增流形无关 `vector/zero` 命令；Sphere、Plane、Cylinder 的 Zero vector 都更新同一数学模型、Inspector 和渲染场。
- 修复 Cylinder 首次双手缩放：缩放基线从 `geometry.radius ?? geometry.parameters.radius` 读取；Plane 没有半径时明确返回 `Two-hand radius unavailable`，不再发送 NaN。
- Plane/Cylinder Transport 模式现已支持鼠标、触摸和现有捏合手势拖动，使用嵌入切平面与有向正交方向计算角度；模式切换会取消活动抓取。
- Registry 现在拒绝重复 ID、缺失函数、无效维度、重复/越界参数和未知参数。
- `genericGeodesicPhaseDerivative` 明确接受原始 `[n][n][n]` Christoffel 数组或提供 `at(coordinates)` 的对象；数组不会再被误当作 `Array.prototype.at` provider。
- Generic Geodesic API 新增 `maxStepSize`，超限配置明确拒绝；RK4 所有中间阶段检查有限值和域。非凸域仍只做阶段采样，不声称具备通用连续碰撞保证。
- 当前 Node 22.16 与 Node 24 均为 **177 项通过，0 失败**。
- 最终生产构建成功，72 个模块；主 JS 约 `1,056.54 kB`（gzip `290.81 kB`），MediaPipe 分包约 `153.67 kB`，CSS 约 `50.80 kB`。

### 限制

- v1.3.0 里程碑只实现 Sphere、Euclidean Plane、Cylinder；Saddle 与 Torus 已分别由 v1.4.0 Stage 3 和 Stage 5 交付，Hyperbolic Plane 和 Comparison Lab 按路线图留到后续版本。
- Plane 的有限网格不是数学边界；Cylinder 的显示高度也不是轴向数学边界。
- 通用曲率使用 Christoffel 数值导数；尚未提供自适应曲率误差控制。
- 未执行真人摄像头、移动实机、低光/遮挡或长时间性能验收。Plane/Cylinder 手势只完成合成命令和代码路径验证。

### 手动验收建议

1. 启动 `npm run dev`，在 Manifold 中选择 Euclidean Plane，点击 Apply coordinates，确认 P、绿色测地线、橙色切向量和紫色平行场。
2. 选择 Draw Path，绘制开放和闭合平面路径，验证 Finish path / Close path。
3. 切换到 Cylinder，调整 Radius 和 Display height；确认圆柱、网格与相机更新。
4. 输入跨 `2π` 的初始 θ 与角速度，确认内部 θ 连续展开且 3D 位置跨接缝连续。
5. 在 Sphere、Plane、Cylinder 之间反复切换，确认 P、路径和模式被清理且不存在旧 Canvas。
6. 最后运行 `npm test`、Node 22 测试和 `npm run build`。

## v1.3.1 Unified Gesture Interaction

### 统一手势

Sphere、Euclidean Plane 与 Cylinder 共享同一套手势优先级：

1. 双手：相机 zoom
2. 单手捏合：移动 P
3. 单手张掌：相机 Orbit

双手在三维和分屏视图调整相机到目标的距离，在纯二维视图调整坐标图的显示范围。三种视图均保留当前数学模型和选点。

### 相机控制

- Camera dolly 由 `src/scene/cameraGestures.js` 统一实现。
- 双手首次出现建立相机距离和手势距离基线，不会在第一帧跳变。
- 双手分开时相机靠近，双手靠近时相机远离。
- 使用 3.5% 距离死区、平滑过渡和 OrbitControls min/max distance clamp。
- 任一只手丢失会结束 zoom、清除基线；下一次双手出现必须建立新基线。
- 相机 FOV 不变，camera target 不变。
- 双手出现时立即释放单手 P 或 Orbit 抓取。

### Plane / Cylinder Move P

- Plane 使用解析射线与 z=0 平面交点，选点不受有限渲染网格限制。
- Cylinder 使用解析射线与无限圆柱交点；显示高度不是轴向数学边界。
- Cylinder 的 inverse embedding 得到 `(θ,z)`；θ 相对当前点连续展开，跨 `2π` 不产生坐标跳变。
- P 始终由 Embedding 重新放回圆柱表面。
- 松开捏合或切换模式/流形会结束移动。

### Orbit

- 继续复用 `handOrbit.js` 与 OrbitControls。
- Plane 和 Cylinder 共用已有掌心位移方向、单帧旋转上限和俯仰限制。
- Orbit 只改变相机位置，不修改数学状态；Cylinder 可从两端和曲面侧观察。

### 初版验证记录（2026-12-05）

- Node.js 24：**183 项通过，0 失败**。
- Node.js 22.16：**183 项通过，0 失败**。
- 新增测试覆盖 Camera zoom 基线、死区、clamp、重新基线、无几何变化、Plane 无限平面拾取、Cylinder 无限圆柱拾取、跨接缝展开、Plane/Cylinder Orbit target/距离保持及手势冲突。
- `npm run build` 成功，Version `1.3.1`，73 个模块；主 JS 约 `1,058.64 kB`（gzip `291.64 kB`），MediaPipe 分包约 `153.67 kB`，CSS 约 `50.80 kB`。
- 所有验证均为自动化或合成手势；未进行真实摄像头验收。

### 审计修复后的验证

- Node.js 22.16.0 和 24.14.0 各通过 195 项测试，生产构建成功。
- 浏览器中使用合成手部输入验证了二维 Transport 缩放和圆柱跨缝拖点，并检查了高圆柱的相机距离、静止后滚轮重绘及切换流形后的画布清理。真实摄像头下的遮挡恢复仍需现场验收。

### 限制

- 双手 zoom 使用手部二维屏幕距离，而不是三维深度；真实手部遮挡或尺度误判仍需人工测试。
- Plane/Cylinder 手部选点通过解析射线完成，但手势识别本身仍受 MediaPipe 置信度、光照和遮挡影响。
- 纯二维球面坐标图中，单手张掌平移图表，双手分开或靠近缩放图表；切回 3D 时保留原相机视角。

### 手动摄像头验收

1. 三个流形分别测试单手捏合移动 P，确认 P 跟随、松开停止。
2. Cylinder 将 P 拖过 `θ=0/2π` 接缝，确认无跳变且 P 仍在圆柱表面。
3. 双手出现后缓慢分开/靠近，确认相机 zoom；Cylinder Radius 和 Metric 数值保持不变。
4. 任一手中断，确认 zoom 停止；下次双手出现无跳变。
5. 三个流形选择 Orbit，单手张掌后移动，确认相机绕 target 旋转且数学面板不变。
6. 停止张掌、切换模式、切换流形、Reset view 和 Reset lab，确认抓取立即释放。
