"use strict";
const Archive = (() => {
  const { entries, missions, judge, grades } = Timing;
  const main = document.getElementById("archivePanel");
  const fmt = (n) => n.toLocaleString("en-US");
  const size = 40;
  const badge = (k) => `<span class="status g${k}">${grades[k]}</span>`;
  const freq = (r) =>
    r.precision ||
    (r.dt === null ? "—" : r.dt >= 1000 ? r.dt / 1000 + " ms" : r.dt + " μs");
  const seconds = (n) =>
    n == null
      ? "—"
      : Number(n.toFixed(3)).toLocaleString("en-US", {
          maximumFractionDigits: 3,
        }) + " s";
  const ks = (n) => (n == null ? "—" : (n / 1000).toFixed(3));
  const countUnique = (rows) => new Set(rows.map((r) => r.m + "-" + r.id)).size;
  const norm = (x) => normalize(x).replaceAll("_", "");
  let rows = [],
    page = 0,
    mission = -1,
    grade = -1,
    sort = "rank",
    order = 1,
    hz = 1000,
    lastHash = "";
  function summary(s) {
    const all = entries.filter((o) => o.sid === s.id),
      obs = all.filter((o) => !o.scan);
    const n = obs.filter((o) => judge(o, 1000)[0] === 0).length;
    return `<a class="obsbox" href="#archive-${s.id}"><b>观测档案 <span>${obs.length} 条非巡扫关联 · ${n} 条优先检视（1 kHz）</span></b><div>${missions.map((v, i) => `<span>${v} <strong>${obs.filter((o) => o.m === i).length}</strong></span>`).join("")}</div>${!obs.length ? "仅有扫描或转向记录，点击查看。" : ""}<i>›</i></a>`;
  }
  function open(hash) {
    lastHash = hash;
    let sid = +hash.split("-")[1] || 0;
    if (!DB.sources.some((d) => d.id === sid)) sid = 0;
    mission = grade = -1;
    page = 0;
    sort = "rank";
    order = 1;
    hz = 1000;
    main.innerHTML = `<div class="archiveTitle row"><div><div class="eyebrow">OBSERVATION ARCHIVE</div><h2>观测档案</h2><div id="overview"></div></div><button id="how">筛选依据 ${icon("external")}</button></div>
   <div class="panel archive">
   <div id="missions"></div>
   <div id="filters">
   <div class="inputs">
   <label class="search">${icon("search")}<input type="search" id="obsQuery" aria-label="搜索观测" placeholder="源名、ObsID、目标或模式…"></label>
   <select id="obsSrc" aria-label="星表源"><option value="0">全部 52 个源</option>${DB.sources.map((d) => `<option value="${d.id}">${String(d.id).padStart(2, "0")} · ${esc(d.name)}</option>`).join("")}</select>
   <label class="hz">搜索上限 <select aria-label="搜索上限" id="obsHz">${[100, 200, 300, 500, 700, 1000, 1500].map((h) => `<option value="${h}" ${h === 1000 ? "selected" : ""}>${h} Hz</option>`).join("")}</select></label>
   <select id="minTime" aria-label="最短曝光"><option value="0">全部曝光</option>${[1, 5, 10, 20, 50].map((t) => `<option value="${t}">≥ ${t} ks</option>`).join("")}</select>
   <button id="obsSave" class="primary">${icon("download")}导出 CSV</button></div>
   <div class="flags"><label><input id="onlyPublic" type="checkbox">仅已公开</label><label><input id="withScan" type="checkbox">包含扫描与转向</label><button id="clearAll">${icon("reset")}重置</button><button id="matrix">${icon("columns")}52 源总览</button></div>
   <div id="ranks"></div></div>
   <div class="scroll" id="obsTable"></div>
   <div id="pager" class="row"></div>
   </div>
   <p class="fine">按指向或同名匹配，同一 ObsID 可关联多个源。分级只评估所选频率范围内的观测条件，不能确认源已检出或正在爆发。点击 ObsID 查看分段、判据和档案入口。</p>`;
    $("obsSrc").value = sid;
    $("withScan").checked =
      !!sid && !entries.some((r) => r.sid === sid && !r.scan);
    $("how").onclick = help;
    $("obsSave").onclick = download;
    $("obsQuery").oninput = () => refresh();
    for (let id of ["minTime", "obsHz", "onlyPublic", "withScan"])
      $(id).onchange = () => refresh();
    $("obsSrc").onchange = () => {
      let id = +$("obsSrc").value;
      lastHash = "archive" + (id ? "-" + id : "");
      history.replaceState(null, "", "#" + lastHash);
      if (id && !entries.some((r) => r.sid === id && !r.scan))
        $("withScan").checked = true;
      refresh();
    };
    $("clearAll").onclick = () => {
      history.replaceState(null, "", "#archive");
      open("archive");
    };
    $("matrix").onclick = matrix;
    $("missions").onclick = (e) => {
      let b = e.target.closest("button");
      if (b) {
        mission = +b.dataset.m;
        refresh();
      }
    };
    $("ranks").onclick = (e) => {
      let b = e.target.closest("button");
      if (b) {
        grade = +b.dataset.r;
        refresh();
      }
    };
    $("obsTable").onclick = (e) => {
      let b = e.target.closest("[data-key]");
      if (b) {
        order = sort === b.dataset.key ? -order : 1;
        sort = b.dataset.key;
        refresh();
        return;
      }
      const tr = e.target.closest("tr[data-row]");
      if (tr && !e.target.closest("a") && !getSelection().toString())
        inspect(rows[+tr.dataset.row]);
    };
    $("pager").onclick = (e) => {
      const b = e.target.closest("[data-page]");
      if (b) {
        page = +b.dataset.page;
        draw();
        $("ranks").scrollIntoView({ block: "start" });
      }
    };
    refresh();
  }
  function refresh() {
    page = 0;
    hz = +$("obsHz").value;
    const sid = +$("obsSrc").value,
      query = norm($("obsQuery").value),
      min = +$("minTime").value * 1000;
    const pub = $("onlyPublic").checked,
      scan = $("withScan").checked;
    const pool = entries.filter(
      (r) =>
        (!sid || r.sid === sid) &&
        (!query || r.search.includes(query)) &&
        (!min || r.t >= min) &&
        (!pub || r.pub) &&
        (scan || !r.scan),
    );
    $("missions").innerHTML = ["全部任务", ...missions]
      .map(
        (m, i) =>
          `<button data-m="${i - 1}" aria-pressed="${mission === i - 1}">${m}<b>${fmt(i ? pool.filter((r) => r.m === i - 1).length : pool.length)}</b></button>`,
      )
      .join("");
    const chosen = pool
      .filter((r) => mission === -1 || mission === r.m)
      .map((r) => {
        let [rank, why] = judge(r, hz);
        return { ...r, rank, why };
      });
    $("ranks").innerHTML = ["全部分级", ...grades]
      .map(
        (g, i) =>
          `<button data-r="${i - 1}" class="g${i - 1}" aria-pressed="${grade === i - 1}">${g} <b>${fmt(i ? chosen.filter((r) => r.rank === i - 1).length : chosen.length)}</b></button>`,
      )
      .join("");
    rows = chosen
      .filter((r) => grade === -1 || r.rank === grade)
      .sort((a, b) => {
        let x = a[sort],
          y = b[sort];
        if (x == null || y == null)
          return Number(x == null) - Number(y == null);
        return (
          order * (typeof x === "string" ? x.localeCompare(y) : x - y) ||
          (b.t || 0) - (a.t || 0) ||
          a.id.localeCompare(b.id)
        );
      });
    $("overview").textContent =
      fmt(rows.length) +
      " 条源与观测关联　/　" +
      fmt(countUnique(rows)) +
      " 个独立观测编号　/　" +
      new Set(rows.map((r) => r.sid)).size +
      " 个源";
    $("obsSave").disabled = !rows.length;
    draw();
  }
  function draw() {
    let off = page * size;
    const heads = {
      sid: "星表源",
      m: "任务",
      id: "ObsID",
      date: "观测日期",
      t: "曝光 (ks)",
      sep: "角距 (′)",
      label: "仪器模式",
      rank: "毫秒搜索",
    };
    $("obsTable").innerHTML = `<table><thead><tr>${Object.entries(heads)
      .map(
        ([k, v]) =>
          `<th ${sort === k ? 'aria-sort="' + (order > 0 ? "ascending" : "descending") + '"' : ""}><button data-key="${k}">${v}${icon(sort === k ? (order > 0 ? "asc" : "desc") : "sort")}</button></th>`,
      )
      .join("")}</tr></thead>
   <tbody>${
     rows
       .slice(off, off + size)
       .map(
         (r, j) => `<tr data-row="${off + j}">
   <td><a href="#source-${r.sid}">${esc(r.s.name)}</a><div class="mobileGrade">${badge(r.rank)}</div><small title="${esc(r.target)}">${esc(r.target)}</small></td>
   <td><span class="mission m${r.m}">${missions[r.m]}</span></td>
   <td><button class="oid">${r.id}</button>${!r.pub ? "<small>公开状态待核</small>" : ""}</td>
   <td>${r.date}</td><td class="mono">${ks(r.t)}</td><td class="mono">${r.sep.toFixed(2)}</td>
   <td>${esc(r.label)}<small>${freq(r)}</small></td><td><span title="${esc(r.why)}">${badge(r.rank)}</span><small title="${esc(r.why)}">${esc(r.rank === 0 ? "满足目录初筛" : r.why.split("；")[0])}</small></td></tr>`,
       )
       .join("") ||
     '<tr><td colspan="8" class="empty">没有符合条件的关联。可放宽筛选，或勾选“包含扫描与转向”。</td></tr>'
   }</tbody></table>`;
    let end = Math.max(1, Math.ceil(rows.length / size));
    $("pager").innerHTML =
      `<span>${fmt(rows.length)} 条　·　第 ${page + 1} / ${end} 页</span><div>${[
        [0, "首页"],
        [page - 1, "上一页"],
        [page + 1, "下一页"],
        [end - 1, "末页"],
      ]
        .map(
          ([k, v]) =>
            `<button data-page="${k}" ${k < 0 || k === page || k >= end ? "disabled" : ""}>${v}</button>`,
        )
        .join("")}</div>`;
  }
  function inspect(r) {
    const detail = [
      "清洗后的 XTI 目录曝光。检查光漏、高背景、探测器数与 GTI。",
      "表中列出首选模式的分段时长之和。Timing 优先于 Burst，分段时长不等于净曝光。核对窗口覆盖、堆积与遥测丢失。",
      "日期和曝光取主观测，若曝光缺失则参考处理段。下列为 XTEPROCESS 实际配置。分段时长可能重叠，不能相加。PCA 不成像，尤其需要排除邻源。",
      "表中取 A/B 较长曝光，不叠加。检查时钟校正、芯片间隙、死时间和有效计数。",
    ][r.m];
    const shared = r.matches
      .filter(([id]) => id !== r.sid)
      .map(([id]) => DB.sources.find((s) => s.id === id).name);
    show(
      missions[r.m] + " · " + r.id,
      `<div class="summary">${badge(r.rank)} <b>${hz} Hz</b> ${esc(r.s.name)}</div><p class="note">${esc(r.why)}</p>
  ${field("原始目标名", r.target, [])}${field("指向 RA / Dec", r.ra + "° / " + r.dec + "°", [])}${field("匹配方式 / 角距", (r.sep > OBS.radii[r.m] ? "仅名称，超出半径" : "坐标匹配") + " · " + r.sep + "′", [])}
  ${shared.length ? field("其他关联源", shared.join("、"), []) : ""}${field("观测日期 / 曝光", r.date + " · " + seconds(r.t), [])}
  ${field("模式 / 时间指标", r.label + " · " + freq(r), [])}
  ${field("目录状态", r.state + " · " + (r.pub ? "已公开" : "公开状态待核") + (r.release && r.release < "2099" ? " · " + r.release : ""), [])}
  <h3>仪器与处理段</h3>${r.parts.map(([key, v, t]) => field(key, v + " · " + seconds(t), [])).join("") || "无分段元数据"}
  <p>${detail}</p><p class="fine">仅用目录进行初筛。实际搜索前需核对源状态、背景、有效时间、钟差、质心校正及双星轨道运动。</p>
  <div class="out">${r.pub ? ext(r.url, "HEASARC 观测目录 ↗") : ""}${ext("https://heasarc.gsfc.nasa.gov/W3Browse/all/" + ["nicermastr", "xmmmaster", "xtemaster", "numaster"][r.m] + ".html", "字段说明 ↗")}${r.m === 1 ? ext("https://nxsa.esac.esa.int/nxsa-web/#obsid=" + r.id, "ESA XSA ↗") : ""}</div>`,
    );
  }
  function matrix() {
    const list = DB.sources
      .map((s) => {
        const group = entries.filter((r) => r.sid === s.id && !r.scan);
        return `<tr data-s="${s.id}"><td><button class="oid">${esc(s.name)}</button></td>${missions.map((m, j) => `<td>${group.filter((r) => r.m === j).length}</td>`).join("")}<td>${group.filter((r) => judge(r, hz)[0] === 0).length}</td></tr>`;
      })
      .join("");
    show(
      "52 源总览",
      `<p>各任务的非巡扫关联数。最后一列按 ${hz} Hz 初筛。这里忽略其他筛选条件，点击源名进入观测表。</p><div class="scroll"><table class="matrix"><thead><tr><th>星表源</th><th>NICER</th><th>XMM</th><th>RXTE</th><th>NuSTAR</th><th>优先</th></tr></thead><tbody>${list}</tbody></table></div>`,
    );
    document.querySelector(".matrix").onclick = (e) => {
      const r = e.target.closest("[data-s]");
      if (!r) return;
      const f = hz;
      modal.close();
      history.replaceState(null, "", "#archive-" + r.dataset.s);
      open("archive-" + r.dataset.s);
      $("obsHz").value = f;
      refresh();
    };
  }
  function help() {
    const links = [
      "https://heasarc.gsfc.nasa.gov/docs/nicer/nicer_tech_desc.html",
      "https://xmm-tools.cosmos.esa.int/external/xmm_user_support/documentation/uhb/epicmode.html",
      "https://heasarc.gsfc.nasa.gov/W3Browse/all/xteprocess.html",
      "https://heasarc.gsfc.nasa.gov/docs/nustar/nustar_tech_desc.html",
    ];
    show(
      "毫秒脉冲搜索的初筛依据",
      `<div class="guide">
  <p>选择需要覆盖的最高频率。当前为 <b>${hz} Hz</b>，用等间隔采样的奈奎斯特条件估计，时间间隔需 ≤ <b>${(500000 / hz).toFixed(1)} μs</b>。事件模式按标称时间指标预筛，不能据此推断灵敏度。</p>
  ${["已公开、时间指标满足、目录曝光至少 1 ks，未触发额外警示。", "时间指标满足，但曝光短、接近采样上限、偏轴、同场混淆或有质量提示。", "处理模式、曝光、公开状态或目标覆盖尚无法确认。", "曝光为零、扫描或转向，或无法覆盖所选频段。降低频率后部分模式可用。"].map((t, k) => `<p>${badge(k)}　${t}</p>`).join("")}
  <h3>坐标匹配与目录口径</h3><p>星表坐标与任务指向做球面角距匹配，保留同场关联。另收录目标名与星表名或别名一致但在半径外的记录，不列为优先。下列半径用于寻找候选观测，并非实际视场边界。1 ks 是本项目的排序偏好。曝光短、同场多源、部分拥挤天区、非成像仪器指向星团等情况会降低优先级。目录同场不能证明光子来自目标。</p>
  ${["4′ 内。超过 2.5′ 待核。XTI 的绝对时间指标低于 0.3 μs。", "15′ 内。ESA 科学曝光中优先取 pn Timing（30 μs），其次看 Burst（7 μs，占空比约 3%）及其他模式。高速模式偏轴超过 1′ 待核。MOS Timing 为 1.75 ms。", "30′ 内，超过 5′ 警示。按主 ObsID 聚合，查实际 PCA 配置。GoodXenon 约 0.954 μs，E、SB、B、CB 读模式名首个时间参数。A/Z 转向子段剔除，单独扫描默认隐藏。", "9′ 内，超过 5′ 警示、超过 6′ 待核。FPM 标称 2 μs，曝光取两台模块较长者。"].map((t, k) => `<p>${ext(links[k], missions[k] + " ↗")}　${t}</p>`).join("")}
  <h3>元数据快照 · ${OBS.snapshot}</h3>${Object.entries(OBS.metadata)
    .map(([k, v]) =>
      field(k.toUpperCase(), v.date + " · " + fmt(v.rows) + " 行原表", [
        [k, "https://heasarc.gsfc.nasa.gov/W3Browse/all/" + k + ".html"],
      ]),
    )
    .join(
      "",
    )}<p>补充目录为 ${ext("https://nxsa.esac.esa.int/tap-server/tap/", "ESA XSA v_exposure")}。源记录随原表覆盖范围而异，未匹配不代表从未观测。NICER 本快照最后一条匹配观测日期为 2025-06-16。</p></div>`,
    );
  }
  function download() {
    const header = [
      "source_id",
      "source",
      "mission",
      "obsid",
      "target",
      "date_utc",
      "ra_deg",
      "dec_deg",
      "offset_arcmin",
      "match_type",
      "exposure_s",
      "mode",
      "time_metric",
      "status",
      "public_date_catalog",
      "public",
      "scan",
      "fmax_Hz",
      "rating",
      "reason",
      "segments_json",
      "archive_url",
    ];
    const quote = (x) => '"' + String(x ?? "").replaceAll('"', '""') + '"';
    const csv = [
      header.join(","),
      ...rows.map((r) =>
        [
          r.sid,
          r.s.name,
          missions[r.m],
          r.id,
          r.target,
          r.date,
          r.ra,
          r.dec,
          r.sep,
          r.sep > OBS.radii[r.m] ? "name_only" : "position",
          r.t,
          r.label,
          freq(r),
          r.state,
          r.release,
          r.pub,
          r.scan,
          hz,
          grades[r.rank],
          r.why,
          JSON.stringify(r.parts),
          r.pub ? r.url : "",
        ]
          .map(quote)
          .join(","),
      ),
    ].join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
    );
    a.download = "UCXB-archive-" + hz + "Hz-" + rows.length + ".csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  return { open, summary, same: (hash) => lastHash === hash };
})();
