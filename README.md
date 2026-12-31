# UCXB Atlas · 超致密 X 射线双星星表

[UltraCompCAT 2.0](https://research.iac.es/proyecto/compactos/UltraCompCAT/) 的非官方中文研究镜像。原站标注更新于 2026-07-17。快照含 52 个源和 395 条文献。20 个已确认 UCXB、28 个候选 UCXB 和 4 个短周期 LMXB 组成完整样本，其中 12 个带 AMXP 标记。

## 本地使用

解压后直接用浏览器打开 `index.html`，无需安装依赖或运行服务器。搜索、银道图、详情、文献检索和导出均在浏览器本地完成。原站、论文、SIMBAD、Aladin 和查找图链接需要联网。

## 发布到 GitHub Pages

1. 登录 GitHub，进入[创建仓库](https://github.com/new)，仓库名填写 `ucxb-atlas`，选择 **Public**。本目录已含 README 和许可，建仓时无需另外生成。
2. 打开仓库的 **uploading an existing file** 或 **Add file → Upload files**。解压后选中本目录内的全部文件上传，提交至 `main`。仓库首页应直接看到 `index.html`。仅上传压缩包或把所有文件放在下一层目录都会导致首页打不开。
3. 在仓库的 **Settings → Pages → Build and deployment** 选择 **Deploy from a branch**，分支选择 **main**，文件夹选择 **/(root)**，点击 **Save**。
4. 等待 Pages 部署完成后，在该页点击 **Visit site**。默认网址为 `https://你的用户名.github.io/ucxb-atlas/`。仓库改名后，网址中的项目名也随之变化。示例详情页路径为 `#source-17`，对应 Swift J1756.9-2508。

[GitHub Pages 发布来源设置](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## 观测档案

首页点击「观测档案」，或访问项目网址后加 `#archive`。例如 `#archive-17` 直接列出 Swift J1756.9-2508 的记录。也可以在任一源详情中点击观测档案。52 源总览中每个数字表示对应任务的非巡扫关联数，含待核与零曝光记录。扫描和转向默认隐藏，单独进入仅有扫描的源时自动展开。

- [观测目录、匹配半径和时间分辨率判据](ARCHIVE.md)
- 仅载入小型索引，不包含任何观测事件文件。CSV 导出所有筛选结果，不限当前页。导入电子表格时将 obsid 列设为文本，保留前导零。
- 新版发布请上传全部前端文件，包括 `archive.css`、`archive.js`、`timing.js` 和 `observations.js`。网页运行不需要 Python。
- 数据维护者可在网站根目录运行 `python tools/build_archive.py ../ucxb-metadata-cache`，需要 Python 3.10+ 和网络。使用新的空目录获取新快照，旧缓存会重用。该脚本只查询 HEASARC 五份目录和 ESA 曝光元数据，写入 observations.js。发布前复核模式、日期、链接与统计，并同步更新文档。数据文件不适用前端的 MIT 授权。

## 数据与更新

- 文件 `data.js` 以 `const DB =` 开头，后面是 JSON 对象。包含原站网址、版本、更新时间、源记录和文献。可以在网页中点击“重置筛选 → 导出数据 → 下载 JSON 数据”获取不含 JS 声明的完整数据。
- CSV 提供全部概览列，按当前筛选与排序导出。赤经、赤纬同时给出 ICRS 时角／角度字符串和十进制度。银经银纬单位为度，轨道周期为 min，AMXP 自转频率为 Hz，距离为 kpc，流量为 2–10 keV 波段的 erg cm⁻² s⁻¹。建议在表格软件中将坐标字符串列作为文本导入，避免自动转换为时间。
- JSON 的 `fields` 中每项为数值文本和参考文献对列表，`evidence` 保存四项分类依据，`history` 保存分类信息，`note` 是本站的中文观测摘要。空白或横线表示未列出。原表未标明符号的轨道周期附值按原顺序保存。AMXP 频率精度不足以直接用于长时间相干折叠。
- 数据来自[源列表及逐源详情](https://research.iac.es/proyecto/compactos/UltraCompCAT/sources.html)与[原站文献表](https://research.iac.es/proyecto/compactos/UltraCompCAT/references.html)。原站的交互天区和查找图使用外部链接。本站未收录卫星观测事件文件。
- 快照不会自动同步。维护时按名称与坐标核对记录，保留现有 ID 以维持链接。更新 `data.js` 后同步调整首页数量、日期及说明，测试搜索、分类和导出，再提交到发布分支。

## 学术引用与权利

使用星表发表研究时，请依[原作者的引用说明](https://research.iac.es/proyecto/compactos/UltraCompCAT/about.html)引用 [Armas Padilla et al. 2023, A&A, 677, A186](https://arxiv.org/abs/2305.07691)。研究用测量值和不确定度以各字段链接的原始论文为准。

原星表 © 2022–2026 Montserrat Armas Padilla。本项目与原作者及 IAC 无隶属关系。本站原创前端代码采用 MIT 许可。原星表数据、文献元数据与第三方内容不包含在该许可内。原站致谢页未列出整库再分发的开放许可，公开发布整库前请向原作者确认再分发条件。
