# Paper Coverage Matrix

Fu & Liu, *Entropy-Stable and Physical-Constraint-Preserving DGSEM for Symmetry-Reduced General-Relativistic Hydrodynamics on Stationary Spacetimes*, arXiv:2608.29229v1。页码为 v1 PDF 页码。表中的状态只针对同一行列明的实现范围。[原文](https://arxiv.org/pdf/2608.29229v1)

| 原文 | 网站模块或离线模块 | 状态 | 已检查的范围及限制 |
|---|---|---|---|
| §2，§2.1–2.3 | 理论基础、模型几何、流场检查器 | Implemented and verified | EOS、P↔U、ADM、Θ、四种度规、四速度归一化、抑制方向体积因子 |
| §3，平面周期 | 离线行波 DGSEM，数值方法 | Implemented and verified | GLL、SBP、分裂体通量、LLF、表 2 误差与守恒 |
| §3，曲背景 | DGSEM 匹配离散几何源项 | Not implemented | 教学 FV 使用独立局部源项，尚不能验证原文曲背景半离散定理 |
| §4 | 方法页、平面 DGSEM | Implemented and verified | 密度、锥、相对裕量三阶段守恒缩放，可编辑的锥截面与加权平均验证 |
| §4.2–4.3，源项逃逸率 | 原论文 | Reference only | 目前的名义步长来自因果速度与 CFL，未实现普适的先验步长证明 |
| §5 | 方法页、平面行波研究模式 | Implemented and verified | Q2 跳跃、全局与交叉线归一化、加权投影、模态阻尼、PCP、SSPRK 和整步重试；表 2 四种 sOE |
| §6 | 论文算例、交互演化、基准比较 | Implemented and verified | 13 套配置及有限体积终点验证，科研复现等级见下表 |
| Fig. 1，p.32 | 数值方法 | Implemented and verified | 同一节点场对比不加 OE、全局和交叉线归一化的结果 |
| Fig. 2，p.38 | 黎曼 1、2、3 | Reference only | 原始等高线见论文。网页演化与四象限编辑使用独立 FV |
| Fig. 3，p.39 | 轻、重气泡 | Reference only | 原始时间帧见论文。独立演化可选目标时刻和同步对照 |
| Fig. 4，p.40 | 气泡的论文参考 | Reference only | 三种阻尼强度的高分辨率气泡解仅见原文 |
| Fig. 5，p.42 | C2 喷流 | Reference only | 原图见论文。独立教学结果支持半平面、镜像和式 (157) 纹影 |
| Fig. 6，p.45 | M1a | Reference only | 原图见论文。独立教学场可观察子午面、外视界和切除边界 |
| Figs. 7、8，pp.46–47 | 四个克尔风算例 | Reference only | 原图见论文。网站显示独立流场的 KS 与 BL 投影，四自旋可同刻对照 |
| Table 1，p.35 | 实验设置 | Implemented and verified | 7 类的网格、终止时间、Γ、CFL 与阻尼配置 |
| Table 2，p.36 | 行波科研与基准模式 | Implemented and verified | 16 行参考误差及观测阶，另外 16 次独立 Q2 运行记录 |
| Table 3，p.43 | Michel 基准比较 | Reference only | 16 行参考数据，解析跨声速支和 FV 误差另算；曲背景 Q2 尚未复现 |
| Appendix A | 模型几何、教学 FV | Implemented but not fully validated | 等价物理源项由度规、标架导数及能量关系计算；未逐分量复现附录全部 DG 残量 |
| Appendix B | 数值方法、离线行波 | Implemented and verified | 时间态及两个空间通量的双点熵恒等式、相同状态一致性 |
| Appendix C | 几何系数 | Implemented but not fully validated | 可检查 A、C、χ，尚缺曲背景 DG 乘积导数的完整配对实现 |
| Appendix D | 因果界与 LLF | Implemented but not fully validated | 采用因果面速度并测试 LLF 熵耗散；未对任意边界端口实施整套证明 |
| Appendix E | 极轴修复演示 | Implemented and verified | E.2 正则迹与 E.3 线平均守恒；曲轴单元的完整 DG 稳定化尚未实现 |

## 13 个算例

| 算例 | 原文 | 浏览器独立数据 | 论文级复现状态 |
|---|---|---|---|
| 光滑行波 | §6.1，(148–149) | 解析、FV、误差场 | Implemented and verified，表 2 全部配置 |
| 黎曼 1 | §6.2，(150) | 四象限 FV | Reference only，400² Q2 |
| 黎曼 2 | §6.2，(151) | 四象限 FV | Reference only，400² Q2 |
| 黎曼 3 | §6.2，(152) | 四象限 FV | Reference only，400² Q2 |
| 轻气泡 | §6.3，(153–155) | FV，ρb=0.1358 | Reference only，650×180 Q2 |
| 重气泡 | §6.3，(153–155) | FV，ρb=3.1538 | Reference only，650×180 Q2 |
| C2 喷流 | §6.4，(156–157) | 带 r 权重的 FV | Reference only，360×1080 Q2 |
| Michel 稳态吸积 | §6.5，(158) | 跨声速解析解与 FV | Reference only，表 3 的曲背景 Q2 |
| 史瓦西 M1a | §6.6，(159–160) | 教学初态与 FV | Reference only，256×128 Q2 |
| 克尔 χ=0 | §6.7，(161–164) | 度规适配风与 FV，rmin=1.8 | Reference only，200×160 Q2 |
| 克尔 χ=0.5 | §6.7，(161–164) | 度规适配风与 FV，rmin=1.8 | Reference only，200×160 Q2 |
| 克尔 χ=0.9 | §6.7，(161–164) | 度规适配风与 FV，rmin=1.4 | Reference only，200×160 Q2 |
| 克尔 χ=0.99 | §6.7，(161–164) | 度规适配风与 FV，rmin=1.0 | Reference only，200×160 Q2 |

图像入口链接原文页，论文原始网格场未随项目分发。网页用共享色标比较实际算出的单元。点选、速度矢量与数据导出使用独立求解器产生的原始量。
