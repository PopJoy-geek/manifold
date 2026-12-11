# 运行与复核

在项目根目录运行。Node 22.12+ 或 24 可执行测试与构建。离线求解器不需要 Chrome、GPU 或外部数据。

```sh
npm ci
npm test
node scripts/verify-hydrodynamics-evolution.mjs 12
node scripts/verify-hydrodynamics-evolution.mjs 24
node --max-old-space-size=4096 scripts/verify-hydrodynamics-benchmarks.mjs 16,32,64,128 0
node --max-old-space-size=4096 scripts/verify-hydrodynamics-benchmarks.mjs 16,32,64,128 0.01
node --max-old-space-size=4096 scripts/verify-hydrodynamics-benchmarks.mjs 16,32,64,128 0.02
node --max-old-space-size=4096 scripts/verify-hydrodynamics-benchmarks.mjs 16,32,64,128 0.05
npm run build -- --base=/manifold/
npm run preview -- --base=/manifold/ --port 4183
```

前两个独立演化命令对全部 13 个教学算例逐步积分至各自的终止时间，断言有穷状态、正压力和密度、亚光速及正锥裕量。基准脚本每次运行一组 OE 强度，每行输出一个网格的 JSON。运行耗时随机器及并发负载变化。第一个网格的收敛阶为 null，下一网格起由相邻误差比计算。可重定向标准输出以保留原始运行记录。

在浏览器打开 `http://127.0.0.1:4183/manifold/#/hydrodynamics`。在「论文参考」查看原论文相应页，在「科研 DGSEM」的行波条目下载独立计算数据。在教学模式运行或选择目标时刻，再点击「导出数据」。导出包含当前帧原始量、网格、时间、计算方法、实际步长和参数。数组以第一个空间坐标为快指标。

浏览器自动验收需要本机 Chrome 和独立安装的 playwright-core。分别设置 `CHROME_PATH`、`PLAYWRIGHT_MODULE`、`MANIFOLD_PREVIEW_URL`。后者须包含结尾斜杠，例如 `http://127.0.0.1:4183/manifold/`。运行 `node scripts/verify-hydrodynamics-browser.mjs` 及 `node scripts/verify-release-browser.mjs`。专项截图默认写入 `docs/v2.2-screenshots/`。

Fu 与 Liu 的 v1 论文是配置、图表与印刷误差数据的来源。原始逐点结果可向作者申请。网页的论文图入口直接打开原版 PDF 的对应页。其余热图、剖面与参考数据导出均标明生成方法。[论文](https://arxiv.org/abs/2608.29229v1)
