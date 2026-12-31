"use strict";
const $ = (id) => document.getElementById(id);
const icons = {
  external: "M6 18 18 6M7 6h11v11",
  reset: "M3 11a9 9 0 1 1 2 7M3 4v7h7",
  pulse: "M1 12h6l3-9 4 18 3-9h6",
  columns: "M3 4h18v16H3zM9 4v16M15 4v16",
  download: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  search: "M17 17l5 5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0",
  calendar: "M4 5h16v16H4zM8 3v5m8-5v5M4 11h16",
  close: "M5 5l14 14M5 19 19 5",
  sort: "M8 9l4-4 4 4M8 15l4 4 4-4",
  asc: "M7 14l5-5 5 5",
  desc: "M7 10l5 5 5-5",
  arrow: "M9 6l6 6-6 6",
};
function icon(k) {
  return (
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="' +
    icons[k] +
    '"/></svg>'
  );
}
document
  .querySelectorAll("[data-icon]")
  .forEach((i) => (i.innerHTML = icon(i.dataset.icon)));
const esc = (x) =>
  String(x ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const normalize = (x) =>
  String(x).toLowerCase().replace(/[−–—]/g, "-").replace(/\s/g, "");
const ext = (url, label) =>
  '<a href="' +
  esc(url) +
  '" target="_blank" rel="noopener noreferrer">' +
  esc(label) +
  "</a>";
const refs = (list) =>
  list.length
    ? '<div class="links">' +
      list.map(([key, url]) => ext(url, key)).join("") +
      "</div>"
    : "";
const types = ["confirmed", "candidate", "short-period LMXB"],
  labels = ["已确认", "候选", "短周期"],
  colors = ["#56e2c1", "#ffc367", "#b59bff"];
const cols = {
  id: "ID",
  name: "源名称",
  status: "分类",
  ra: "赤经 RA",
  dec: "赤纬 Dec",
  period_min: "轨道周期 (min)",
  spin_Hz: "自转频率 (Hz)",
  accretor: "吸积天体",
  activity: "活动类型",
  distance_kpc: "距离 (kpc)",
  flux: "流量 (2–10 keV)",
  bursts: "热核暴发",
  companion: "伴星",
  mag: "星等",
  host: "宿主",
  alias: "别名",
  ra_deg: "RA (°)",
  dec_deg: "Dec (°)",
  l: "银经 (°)",
  b: "银纬 (°)",
};
const initial = Object.keys(cols).slice(0, 9);
let visible = new Set(initial),
  filter = -1,
  amxp = false,
  sort = "id",
  direction = 1,
  result = [],
  view = "catalog",
  opened = false;
const badge = (d) =>
  '<span class="badge b' +
  types.indexOf(d.status) +
  '">' +
  labels[types.indexOf(d.status)] +
  "</span>";
function cell(d, k) {
  const value = d[k];
  if (k === "name")
    return (
      '<a href="#source-' +
      d.id +
      '">' +
      esc(d.name) +
      "</a>" +
      (d.host ? "<small>" + esc(d.host) + "</small>" : "")
    );
  if (!value || value === "—") return '<span class="dim">—</span>';
  if (k === "id") return String(value).padStart(2, "0");
  if (k === "status") return badge(d);
  if (k === "activity")
    return (
      '<span title="' +
      esc(value) +
      '">' +
      (value.includes("quasi")
        ? "准持续源"
        : value.includes("long")
          ? "暂现源 · 长爆发"
          : value.startsWith("persistent")
            ? "持续源"
            : "暂现源") +
      "</span>"
    );
  if (k === "spin_Hz") return '<span class="spin">' + esc(value) + "</span>";
  return esc(value);
}
function sortval(d) {
  if (sort === "ra" || sort === "dec") return d[sort + "_deg"];
  let x = d[sort];
  if ((!x && x !== 0) || x === "—") return null;
  if (["period_min", "spin_Hz", "distance_kpc", "flux"].includes(sort))
    return Number.parseFloat(x.replace(/^[<~>≤≥ ]+/, "")) || null;
  return x;
}
function render() {
  const query = normalize($("query").value),
    acc = $("acc").value,
    activity = $("activity").value;
  const pool = DB.sources.filter(
    (d) =>
      (!query ||
        normalize(
          [d.name, d.alias, d.host, d.ra, d.dec, "#" + d.id].join("|"),
        ).includes(query)) &&
      (!acc || d.accretor.split(" ")[0] === acc) &&
      (!activity || d.activity.startsWith(activity)) &&
      (!amxp || d.spin_Hz),
  );
  $("tabs").innerHTML = ["全部", "已确认", "候选", "短周期"]
    .map(
      (x, i) =>
        '<button data-tab="' +
        (i - 1) +
        '" ' +
        (filter === i - 1 ? 'class="current" aria-current="true"' : "") +
        ">" +
        x +
        " <small>" +
        (i
          ? pool.filter((d) => d.status === types[i - 1]).length
          : pool.length) +
        "</small></button>",
    )
    .join("");
  result = pool
    .filter((d) => filter === -1 || d.status === types[filter])
    .sort((a, b) => {
      const x = sortval(a),
        y = sortval(b);
      return x == null || y == null
        ? Number(x == null) - Number(y == null)
        : direction *
            (typeof x === "number"
              ? x - y
              : x.localeCompare(y, "en", { numeric: true }));
    });
  const keys = Object.keys(cols).filter((k) => visible.has(k));
  $("head").innerHTML =
    "<tr>" +
    keys
      .map(
        (k) =>
          "<th " +
          (k === sort
            ? 'aria-sort="' +
              (direction === 1 ? "ascending" : "descending") +
              '"'
            : "") +
          '><button data-sort="' +
          k +
          '">' +
          cols[k] +
          icon(k === sort ? (direction === 1 ? "asc" : "desc") : "sort") +
          "</button></th>",
      )
      .join("") +
    '<th aria-label="详情"></th></tr>';
  $("rows").innerHTML =
    result
      .map(
        (d) =>
          '<tr data-id="' +
          d.id +
          '">' +
          keys
            .map(
              (k) =>
                '<td class="' +
                k +
                (["ra", "dec", "period_min", "spin_Hz"].includes(k)
                  ? " mono"
                  : "") +
                '">' +
                cell(d, k) +
                "</td>",
            )
            .join("") +
          "<td>" +
          icon("arrow") +
          "</td></tr>",
      )
      .join("") ||
    '<tr><td class="empty" colspan="' +
      (keys.length + 1) +
      '">没有匹配的源，请更改或重置筛选。</td></tr>';
  $("total").textContent =
    "当前显示 " + result.length + " 条，共 " + DB.sources.length + " 个源";
  $("save").disabled = !result.length;
  $("amxp").setAttribute("aria-pressed", amxp);
  $("map").hidden = view !== "sky";
  if (view === "sky") drawSky();
}
function drawSky() {
  let s =
    '<svg viewBox="0 0 1000 342" aria-label="银道坐标等距圆柱投影，银河中心居中，银经向左增大">';
  for (let i = -150; i <= 150; i += 30) {
    let x = 500 - i * 2.55;
    s +=
      '<path d="M' +
      x +
      ' 14v290" stroke="#283d57"/><text text-anchor="middle" fill="#a6b7d1" y="325" x="' +
      x +
      '">' +
      ((i + 360) % 360) +
      "°</text>";
  }
  for (let j = -60; j <= 60; j += 30) {
    let y = 159 - j * 2.36;
    s +=
      '<path d="M41 ' +
      y +
      'h918" stroke="' +
      (j ? "#283d57" : "#5c7695") +
      '"/><text fill="#a6b7d1" x="2" y="' +
      (y + 5) +
      '">' +
      j +
      "°</text>";
  }
  for (let d of result)
    s +=
      '<a href="#source-' +
      d.id +
      '" data-point="' +
      d.id +
      '" aria-label="' +
      esc(d.name) +
      '"><circle cx="' +
      (500 - (((d.l + 180) % 360) - 180) * 2.55) +
      '" cy="' +
      (159 - d.b * 2.36) +
      '" r="5.2" fill="' +
      colors[types.indexOf(d.status)] +
      '"><title>' +
      esc(d.name) +
      "</title></circle></a>";
  $("map").innerHTML =
    s +
    '</svg><div class="legend">' +
    labels
      .map(
        (label, k) =>
          '<span style="color:' + colors[k] + '">● ' + label + "</span>",
      )
      .join("") +
    '<span>银经 l × 银纬 b（°）</span><span id="point">密集区域可在下表查看</span></div>';
}
$("map").onmouseover = $("map").onfocusin = (e) => {
  let n = e.target.closest("a");
  if (n)
    $("point").textContent = DB.sources.find(
      (d) => d.id == n.dataset.point,
    ).name;
};
$("query").oninput = $("acc").onchange = $("activity").onchange = render;
$("tabs").onclick = (e) => {
  const b = e.target.closest("button");
  if (b) {
    filter = +b.dataset.tab;
    render();
  }
};
$("head").onclick = (e) => {
  const b = e.target.closest("button");
  if (b) {
    direction = sort === b.dataset.sort ? -direction : 1;
    sort = b.dataset.sort;
    render();
  }
};
$("amxp").onclick = () => {
  amxp = !amxp;
  render();
};
$("reset").onclick = () => {
  $("query").value = $("acc").value = $("activity").value = "";
  filter = -1;
  amxp = false;
  direction = 1;
  sort = "id";
  render();
};
$("up").onclick = () => window.scrollTo(0, 0);
$("rows").onclick = (e) => {
  const tr = e.target.closest("tr[data-id]");
  if (tr && !e.target.closest("a") && !getSelection().toString())
    location.hash = "source-" + tr.dataset.id;
};
const modal = $("modal");
function show(title, html) {
  $("title").textContent = title;
  $("content").innerHTML = html;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
function dismiss() {
  if (location.hash.startsWith("#source-")) {
    if (opened) history.back();
    else {
      history.replaceState(null, "", "#catalog");
      route();
    }
  } else modal.close();
}
$("close").onclick = dismiss;
modal.oncancel = (e) => {
  e.preventDefault();
  dismiss();
};
modal.onclick = (e) => {
  if (e.target === modal && e.clientX !== 0) {
    const b = modal.getBoundingClientRect();
    if (
      e.clientX < b.left ||
      e.clientX > b.right ||
      e.clientY < b.top ||
      e.clientY > b.bottom
    )
      dismiss();
  }
};
$("cols").onclick = () => {
  show(
    "选择显示列",
    '<div class="choices">' +
      Object.entries(cols)
        .map(
          ([k, v]) =>
            '<label><input type="checkbox" value="' +
            k +
            '" ' +
            (visible.has(k) ? "checked " : "") +
            (k === "name" ? "disabled" : "") +
            ">" +
            v +
            "</label>",
        )
        .join("") +
      '</div><div class="actions"><button id="default">恢复默认</button><button class="primary" id="apply">应用</button></div>',
  );
  $("default").onclick = () => {
    visible = new Set(initial);
    modal.close();
    render();
  };
  $("apply").onclick = () => {
    visible = new Set(
      Array.from(
        document.querySelectorAll(".choices input:checked"),
        (x) => x.value,
      ),
    );
    modal.close();
    render();
  };
};
function save(kind) {
  let text;
  if (kind === "json")
    text = JSON.stringify({ ...DB, sources: result }, null, 2);
  else {
    const keys = [...Object.keys(cols), "url"];
    const quote = (x) => '"' + String(x).replaceAll('"', '""') + '"';
    text =
      "\uFEFF" +
      [
        keys.join(","),
        ...result.map((d) => keys.map((k) => quote(d[k])).join(",")),
      ].join("\r\n");
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([text], {
      type: kind === "json" ? "application/json" : "text/csv;charset=utf-8",
    }),
  );
  a.download = "ucxb-" + result.length + "." + kind;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  modal.close();
}
$("save").onclick = () => {
  show(
    "导出 " + result.length + " 个源",
    '按当前筛选和排序导出。CSV 包含全部概览列、角度坐标与原站链接。JSON 还包含详细测量、中文摘要和完整文献索引。<p>2–10 keV 流量单位为 erg cm⁻² s⁻¹，距离为 kpc。CSV 中的“—”或空值表示未列出。</p><div class="actions"><button id="csv" class="primary">下载 CSV 表格</button><button id="json">下载 JSON 数据</button></div>',
  );
  $("csv").onclick = () => save("csv");
  $("json").onclick = () => save("json");
};
const keysCN = {
  Position: "位置 · ICRS",
  "Galactic coordinates": "银道坐标",
  "Host environment": "宿主环境",
  Discovery: "发现年份",
  Distance: "距离 (kpc)",
  "Gaia distance": "Gaia 距离 (kpc)",
  z: "银面高度 (kpc)",
  Accretor: "吸积天体",
  AMXP: "毫秒脉冲星",
  Porb: "轨道周期 (min)",
  "Period method": "周期测量方法",
  Activity: "活动类型",
  FX: "2–10 keV 流量 (erg cm⁻² s⁻¹)",
  NH: "氢柱密度 (10²² cm⁻²)",
  "E(B−V)": "E(B−V) (mag)",
  "Representative magnitude": "代表星等 (mag)",
  "Proposed companion": "可能的伴星",
  "Short-duration bursts": "短暴发",
  "Intermediate-duration bursts": "中等时长暴发",
  Superbursts: "超级暴发",
  "Optical/NIR": "光学与近红外星等 (mag) · ^q 表示宁静期",
  Optical: "光学光谱",
  UV: "紫外光谱",
  "X-ray": "X 射线光谱",
};
const field = (key, val, ll) =>
  '<div class="field"><span>' +
  esc(key) +
  "</span><div>" +
  esc(val).replaceAll(" | ", "<br>") +
  refs(ll) +
  "</div></div>";
function detail(d) {
  let html =
    '<div class="summary">' +
    badge(d) +
    "<b>#" +
    d.id +
    "</b> " +
    esc(d.alias) +
    " " +
    esc(d.host) +
    "</div>";
  const coords = d.ra_deg + " " + d.dec_deg;
  html +=
    '<div class="out">' +
    ext(d.url, "原始记录 ↗") +
    ext(
      "https://aladin.cds.unistra.fr/AladinLite/?target=" +
        encodeURIComponent(coords) +
        "&fov=0.10&survey=P/DSS2/color",
      "Aladin 天区 ↗",
    ) +
    ext(
      "https://simbad.cds.unistra.fr/simbad/sim-coo?Coord=" +
        encodeURIComponent(coords) +
        "&Radius=1&Radius.unit=arcmin",
      "SIMBAD 周边 ↗",
    ) +
    (d.chart ? ext(d.chart, "查找图 ↗") : "") +
    "</div>";
  html += Archive.summary(d);
  if (d.note)
    html +=
      '<div class="note"><b>观测摘要</b><br>' +
      esc(d.note) +
      refs(d.noteRefs) +
      "</div>";
  const section = (name, keys) => {
    const rows = keys
      .filter((k) => d.fields[k])
      .map((k) => {
        let [v, ll] = d.fields[k];
        if (k === "Porb" && /^\d+(\.\d+)? \d+(\.\d+)?$/.test(v))
          v = v.replace(" ", "　原表附值 ");
        return field(
          keysCN[k],
          v === "--" ? "—" : v === "Reported" ? "有报道" : v,
          ll,
        );
      })
      .join("");
    return rows ? "<h3>" + name + "</h3>" + rows : "";
  };
  html += section("轨道与吸积", [
    "Porb",
    "Period method",
    "Accretor",
    "AMXP",
    "Activity",
    "Proposed companion",
  ]);
  html += section("位置与距离", [
    "Position",
    "Galactic coordinates",
    "Host environment",
    "Discovery",
    "Distance",
    "Gaia distance",
    "z",
  ]);
  if (d.fields.Distance[0] === "—" && d.distance_kpc !== "—")
    html += field("原表采用距离 (kpc)", d.distance_kpc, []);
  html += section("光谱与测光", [
    "FX",
    "NH",
    "E(B−V)",
    "Representative magnitude",
    "Optical/NIR",
    "X-ray",
    "Optical",
    "UV",
  ]);
  html += section("热核 X 射线暴发", [
    "Short-duration bursts",
    "Intermediate-duration bursts",
    "Superbursts",
  ]);
  html +=
    "<h3>分类依据</h3>" +
    d.evidence
      .map(([key, on, ll], j) =>
        field(
          [
            "短轨道周期",
            "低持续 X 射线光度",
            "低光学与 X 射线光度比",
            "贫氢光谱",
          ][j],
          on ? "原表标记" : "—",
          ll,
        ),
      )
      .join("");
  html += d.history
    .map(([s, ll]) => "<p>" + esc(s) + "</p>" + refs(ll))
    .join("");
  if (d.chartRefs.length) html += "<h3>查找图文献</h3>" + refs(d.chartRefs);
  show(
    d.name,
    html +
      '<p class="fine">字段与精度沿用 UltraCompCAT 2.0。精密定时请核对上方原始记录及对应文献。</p>',
  );
}
function bibliography() {
  const q = normalize($("refquery").value),
    list = DB.references.filter((r) => normalize(r.join(" ")).includes(q));
  $("refcount").textContent =
    list.length + " / " + DB.references.length + " 篇";
  $("bibliography").innerHTML =
    list
      .map(
        ([key, s, url]) =>
          '<a href="' +
          esc(url) +
          '" rel="noopener noreferrer" target="_blank"><b>' +
          esc(key) +
          " ↗</b>" +
          esc(s) +
          "</a>",
      )
      .join("") || '<div class="empty">没有找到匹配的文献</div>';
}
$("refquery").oninput = bibliography;
function route(event) {
  const hash = location.hash.slice(1),
    d = DB.sources.find((x) => hash === "source-" + x.id);
  const restored =
    event?.oldURL?.includes("#source-") &&
    view === "archive" &&
    Archive.same(hash);
  if (!d) {
    if (modal.open) modal.close();
    opened = false;
    view = /^archive(?:-\d+)?$/.test(hash)
      ? "archive"
      : ["sky", "about", "refs"].includes(hash)
        ? hash
        : "catalog";
  } else {
    opened = !!event;
    if (!["catalog", "sky", "archive"].includes(view)) view = "catalog";
  }
  document.body.classList.toggle("archivePage", view === "archive");
  $("archivePanel").hidden = view !== "archive";
  $("explore").hidden = !["catalog", "sky"].includes(view);
  $("about").hidden = view !== "about";
  $("refs").hidden = view !== "refs";
  $("viewTitle").textContent = view === "sky" ? "银道分布" : "源目录";
  document
    .querySelectorAll("nav a")
    .forEach((a) => a.classList.toggle("active", a.hash === "#" + view));
  if (view === "archive") {
    if (!d && !restored) Archive.open(hash);
  } else if (view === "refs") bibliography();
  else if (view !== "about") render();
  document.title =
    (d ? d.name : document.querySelector("nav a.active").textContent) +
    " · UCXB Atlas";
  if (d) detail(d);
  else if (
    view === "archive" ? !restored : !event?.oldURL?.includes("#source-")
  )
    window.scrollTo(0, 0);
}
window.addEventListener("hashchange", route);
route();
