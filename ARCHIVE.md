# Observation Archive · 观测档案

快照生成于 2026-12-27 UTC。仅使用天文目录和仪器配置元数据。没有读取光子事件、观测产品、卫星轨道或实际光变，也没有进行脉冲搜索。

## 覆盖与口径

| 任务 | 非巡扫独立主 ObsID | 源与观测关联 | 覆盖源数 | 1 kHz 优先检视 | 观测日期范围 |
|---|---:|---:|---:|---:|---|
| NICER | 1853 | 1853 | 36 | 640 | 2017-06-19 至 2025-06-16 |
| XMM-Newton | 164 | 166 | 39 | 41 | 2000-06-25 至 2026-09-15 |
| RXTE | 4401 | 4483 | 44 | 1901 | 1996-02-10 至 2011-12-29 |
| NuSTAR | 84 | 85 | 26 | 51 | 2013-07-08 至 2026-10-03 |
| 合计 | 6502 | 6587 | 51 | 2633 | |

包含扫描、转向时共有 8825 个独立任务主观测编号，8912 条源关联。AX J1538.3-5541 只有 5 条 RXTE 扫描关联，余下 51 个源至少有一条非巡扫匹配。任务主记录以任务名和主 ObsID 去重。多源同场保留每个源的关联。非巡扫记录仍可能存在无曝光、尚未公开、指向不符或时间分辨率不足等问题。

以源的 ICRS 坐标计算与目录指向的球面角距。NICER、XMM、RXTE、NuSTAR 检索半径依次为 4′、15′、30′、9′，用于召回候选。半径不等于实际覆盖，特别是窗口、准直器和视场边缘。另以去除空格、下划线并归一化减号的目标名匹配源名和别名，NuSTAR 兼容 m/p/d 记法。半径外的 35 条仅名称匹配含 16 条非巡扫记录，均未列为优先。位置匹配也可能只是同场，需对照档案目标名和邻源。没有匹配不代表历史上从未观测。

## 目录来源

- NASA HEASARC [NICERMASTR](https://heasarc.gsfc.nasa.gov/W3Browse/all/nicermastr.html)，目录更新时间 2026-12-04。XTI 取清洗后曝光。本次匹配的最后观测日期为 2025-06-16，区别于目录更新时间。
- [XMMMASTER](https://heasarc.gsfc.nasa.gov/W3Browse/all/xmmmaster.html)，2026-11-13。补充查询 [ESA XSA TAP](https://nxsa.esac.esa.int/tap-server/tap/) 的 xsa.v_exposure，取 EPIC 的科学曝光段、模式、时长和滤光片。缺明细时保留主表供复核。
- [XTEMASTER](https://heasarc.gsfc.nasa.gov/W3Browse/all/xtemaster.html)，2024-10-08。用 [XTEPROCESS](https://heasarc.gsfc.nasa.gov/W3Browse/all/xteprocess.html)（2020-09-30）的 short_obsid 关联实际 PCA 配置。排除只排期的记录以及 A/Z 前后转向子段。仅 S 的主观测归入扫描。主编号保留 14 位，段编号和各段模式见详情。多个处理段不重复累加曝光。
- [NUMASTER](https://heasarc.gsfc.nasa.gov/W3Browse/all/numaster.html)，2026-12-23。FPM 曝光取 A/B 较大值，原值分别保留。SLEW 归入转向。
- 目录下载地址、行数和压缩文件 SHA-256 保存在 observations.js 的 metadata 中。公开状态来自快照中的目录标志与公开日期，RXTE 按 archived 判定。外链按归档规则生成，未逐条验证远端可用性。

## 毫秒自转脉冲初筛

默认希望覆盖到 1000 Hz，可切换到 100、200、300、500、700 或 1500 Hz。对于均匀采样，以 Δt ≤ 1/(2 fmax) 初筛，接近上限时灵敏度会下降。光子事件列表不直接受均匀分箱的奈奎斯特定理约束，页面仅用标称时间指标做保守的工程筛选。搜索高次谐波时还应相应提高所需频率上限。

- **优先检视**要求已公开、目录时长或曝光至少 1 ks、时间指标满足且未触发警示。1 ks 是排序偏好。没有计算实际背景、净计数、脉冲比例或脉冲检出概率。
- **条件适用**包括曝光较短、偏轴、交叉匹配多个源、拥挤场、分段、模式或质量警示。非成像仪器的星团源需特别小心。预设易混淆源 ID 为 6、7、18、26、44、51、52。该名单并不穷尽混淆风险。
- **待核查**包括仅名称匹配、模式缺失、公开状态不明、有效探测器信息异常、无法确认窗口或实际覆盖等。
- **不适合**包括扫描、转向、目录曝光为零或时间指标不能覆盖所选上限。该结论仅针对当前设置。

[ NICER XTI ](https://heasarc.gsfc.nasa.gov/docs/nicer/nicer_tech_desc.html) 的绝对时间指标 <0.3 μs，超过 2.5′ 待核。[XMM EPIC](https://xmm-tools.cosmos.esa.int/external/xmm_user_support/documentation/uhb/epicmode.html) 优先选 pn Timing（30 μs），其次考虑 Burst（7 μs，约 3% 占空比）及其他模式。主表仅显示首选相机和模式的科学段时长之和，高速模式超过 1′ 待核。MOS Timing（1.75 ms）在较低频段仍可考虑。时长不等于清洗后的有效曝光。

[RXTE PCA](https://heasarc.gsfc.nasa.gov/docs/xte/learning_center/pca.html) 超过 5′ 警示。[GoodXenon](https://heasarc.gsfc.nasa.gov/docs/xte/abc/pca_configs_gx.html) 的时间刻度约 0.954 μs。E、SB、B、CB 解析模式名首个时间参数，取最快的标称模式，分箱数据需确认能道与 TIMEDEL。未将 Standard、D、TLA 或 HEXTE 代替高速 PCA 科学数据。[NuSTAR](https://heasarc.gsfc.nasa.gov/docs/nustar/nustar_tech_desc.html) 标称 2 μs，偏轴超过 5′ 警示、超过 6′ 待核。

## 复现与使用

在项目根目录使用 Python 3.10+ 运行 `python tools/build_archive.py ../ucxb-metadata-cache`。首次运行获取公开目录，后续运行复用缓存。如需新数据请换用空的外部目录。网页中的 timing.js 负责分级。CSV 按当前条件导出所有页，segments_json 保存 [段或相机、模式描述、秒数] 列表。obsid 和各段编号应以文本导入。实际分析前仍需检查瞬变源活动期、GTI、背景和混淆、仪器时钟、太阳系质心与双星轨道校正。

使用档案成果时请遵守各任务的引用和致谢要求。原星表仍应引用 Armas Padilla et al. (2023)。
