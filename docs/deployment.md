# 本地运行与静态托管准备

在项目根目录安装 lockfile 指定的依赖。建议 Node.js 22.12+ 或 Node 24。开发用 `npm ci`、`npm run dev`，测试用 `npm test`。构建用 `npm run build`，本地检查用 `npm run preview -- --port 4175`。打开 http://127.0.0.1:4175/#/ 。安装和构建准备手部资源时会检查仓库内固定模型的 SHA-256。

托管根目录时发布整个 `dist/`。子路径例如 /manifold/ 需使用 `npm run build -- --base=/manifold/`，并让该目录的 index.html、assets、models、vendor、previews、third-party 一起可读。hash 位于浏览器端，实验深链接不需要服务器按实验名重写。WASM 使用 application/wasm。更新应把 index.html 与相应带哈希的资产作为同一批交付，避免旧页面请求已删除的块。

现代浏览器需支持 ES modules、动态 import、Web Workers 和 dialog。三维场景使用 WebGL 2。摄像头需安全上下文及明确授权。静态站点不需要后端账号或遥测。GWOSC 资料链接由用户点击访问外站。首次加载仍需要成功取得站内资源；项目未配置离线 Service Worker。

## 归属

- Three.js 与 KaTeX 库采用 MIT，两份版权声明随构建提供。KaTeX 字体包内 name table 指明 SIL Open Font License 1.1 和保留字体名，字体声明及授权原文一并提供。
- MediaPipe Tasks Vision 与所用 Hand Landmarker 模型按 Apache-2.0 归档。模型下载来源、校验值和 WASM 生成规则见[模型记录](../public/models/README.md)。[上游模型卡](https://huggingface.co/litert-community/MediaPipe-HandLandmarker-Full)
- 首页预览和验收截图来自本项目实际渲染。天空、盘和粒子使用实验内的程序化源模型。页面使用系统字体后备。通知原文见[第三方目录](../public/third-party/)。
- 仓库未包含项目所有者为整个 MANIFOLD 选择的源码许可证。公开授权条件需要所有者决定。此候选分支只做静态交付准备。

## v2.2 与原 Pages 地址

继续使用同一个仓库子路径 `/manifold/`。生产验收使用 `npm run build -- --base=/manifold/` 和 `npm run preview -- --base=/manifold/ --port 4183`。检查 `/manifold/#/geometry/tensor-calculator` 与 `/manifold/#/hydrodynamics` 的 Worker、字体、首页缩略图和研究数据下载均由同源提供。开发预览的根路径与生产子路径各自独立。发布流程只需静态构建产物，用户放入的研究论文保存在工作区，原始论文页经外部链接打开。
