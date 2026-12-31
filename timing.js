"use strict";
// All durations are in seconds. dt is a nominal time scale in microseconds.
const Timing = (() => {
  const missions = ["NICER", "XMM-Newton", "RXTE", "NuSTAR"];
  const grades = ["优先检视", "条件适用", "待核查", "不适合"];
  const byId = new Map(DB.sources.map((s) => [s.id, s]));
  const root = "https://heasarc.gsfc.nasa.gov/FTP/";
  function parse([m, id, target, date, ra, dec, state, release, matches, x]) {
    const reasons = [],
      checks = [],
      parts = [];
    let label = "",
      t = null,
      dt = null,
      scan = false,
      slow = false,
      url = "",
      instrument = "",
      precision = "";
    const pub =
      m === 2
        ? state === "archived"
        : !!release &&
          release <= OBS.snapshot &&
          (m === 0 ? state === "VALIDATED" : state === "archived");
    if (!pub) checks.push("快照未确认公开");
    if (m === 0) {
      instrument = "XTI";
      label = "XTI 事件";
      dt = 0.3;
      precision = "<0.3 μs（绝对时间指标）";
      t = x[0];
      if (x[1] === "0" && t > 0) checks.push("有效探测器数量为 0，核对筛选");
      parts.push(["XTI", x[2] + " · 筛选后 FPM 数 " + x[1], t]);
      url =
        root +
        "nicer/data/obs/" +
        date.slice(0, 7).replace("-", "_") +
        "/" +
        id +
        "/";
    }
    if (m === 1) {
      url = root + "xmm/data/rev0/" + id + "/";
      const [segments, master] = x;
      const options = [];
      for (const [cam, mode, dur, seg, filter] of segments) {
        const pn = cam === "EPN",
          c = pn ? "pn" : cam.slice(1);
        const rate = (
          pn
            ? {
                Timing: 30,
                Burst: 7,
                "Small Window": 5700,
                "Large Window": 47700,
                "Full Frame": 73400,
                "Extended Full Frame": 199100,
              }
            : {
                Timing: 1750,
                "Full Frame": 2600000,
                "Small Window": 300000,
                "Large Window": 900000,
              }
        )[mode];
        parts.push([c + " " + seg, mode + " · " + filter, dur]);
        if (rate && dur > 0) options.push([rate, c, mode, dur]);
      }
      if (!segments.length) {
        for (const [i, [mode, dur]] of master.entries())
          if (mode) parts.push([["pn", "MOS1", "MOS2"][i], mode, dur]);
        label = parts.length
          ? parts[0][0] + " " + parts[0][1]
          : "EPIC 未列模式";
        checks.push("缺少 ESA 科学曝光明细");
        t = parts[0]?.[2] ?? null;
      } else if (options.length) {
        // Prefer continuous pn Timing over the faster 3% duty-cycle Burst.
        options.sort(
          (a, b) =>
            (a[0] === 30 ? 0 : a[0]) - (b[0] === 30 ? 0 : b[0]) || b[3] - a[3],
        );
        let mode;
        [dt, instrument, mode] = options[0];
        label = instrument + " " + mode;
        t = options
          .filter(([us, c]) => c === instrument && us === dt)
          .reduce((v, w) => v + w[3], 0);
        if (mode === "Burst") reasons.push("Burst 占空比约 3%");
        if (mode === "Timing" && instrument !== "pn")
          reasons.push("MOS Timing 仅覆盖较低频段");
      } else checks.push("没有可解析的正时长 EPIC 科学段");
      if (!label) label = "EPIC 待核";
      if (!instrument) instrument = "EPIC";
    }
    if (m === 2) {
      instrument = "PCA";
      const [cycle, exp, segs] = x;
      let best = null,
        bestMode = "",
        gx = false;
      scan = segs.length > 0 && segs.every((s) => s[0] === "S");
      for (const [flag, dur, modes] of segs) {
        parts.push([id + flag, modes || "未列模式", dur]);
        if (flag === "S" || dur === 0) continue;
        let set = modes.split(" ");
        for (const mode of set) {
          const good = /^GoodXenon[12]_/i.test(mode);
          const match = /^(E|SB|B|CB)_(\d+(?:\.\d+)?)(us|ms|s)_/i.exec(mode);
          if (!good && !match) continue;
          const us = good
            ? 1e6 / 1048576
            : +match[2] * { us: 1, ms: 1000, s: 1e6 }[match[3].toLowerCase()];
          if (
            best === null ||
            us < best ||
            (best === us && mode.startsWith("E_"))
          ) {
            best = us;
            bestMode = mode;
            gx =
              good &&
              (!modes.includes("GoodXenon1_") ||
                !modes.includes("GoodXenon2_"));
          }
        }
      }
      const primary =
        segs.find((s) => s[0] === "") ||
        segs.find((s) => s[0] !== "S" && s[1] > 0) ||
        segs[0];
      url =
        root +
        "xte/data/archive/AO" +
        cycle +
        "/P" +
        id.slice(0, 5) +
        "/" +
        id +
        (primary?.[0] || "") +
        "/";
      t = exp ?? primary?.[1] ?? null;
      if (segs.length > 1) reasons.push("含多个处理段，逐段核实模式和曝光");
      if (gx) reasons.push("核对 GoodXenon 两路数据");
      if (bestMode && /^(SB|B|CB)_/.test(bestMode))
        reasons.push("高速分箱模式，核对能道范围");
      if (scan) label = "PCA 栅格扫描";
      else if (best !== null) {
        dt = best;
        label = bestMode.startsWith("GoodXenon") ? "GoodXenon" : bestMode;
        if (bestMode.startsWith("GoodXenon")) precision = "0.954 μs";
      } else if (
        segs.length &&
        segs.every(
          (s) =>
            s[2] &&
            /^Standard[12]/.test(s[2]) &&
            s[2].split(" ").every((a) => /^Standard[12]/.test(a)),
        )
      ) {
        label = "仅 Standard";
        slow = true;
      } else {
        label = "PCA 模式待核";
        checks.push("未确认 PCA 高速模式");
      }
    }
    if (m === 3) {
      const [a, b, obs, mode, issue, comments, att] = x;
      scan = obs === "SLEW";
      label = scan ? "SLEW" : "FPMA / FPMB";
      instrument = "FPM";
      dt = scan ? null : 2;
      t = a == null && b == null ? null : Math.max(a || 0, b || 0);
      parts.push(
        ["FPMA", obs + " · " + mode + " · " + att, a],
        ["FPMB", obs + " · " + mode + " · " + att, b],
      );
      if (issue === "1")
        reasons.push("目录有质量提示" + (comments ? " · " + comments : ""));
      if (att !== "INERTIAL") reasons.push("核对姿态和指向稳定性");
      url =
        root +
        "nustar/data/obs/" +
        id.slice(1, 3) +
        "/" +
        id[0] +
        "/" +
        id +
        "/";
    }
    if (t === null) checks.push("缺少可用曝光记录");
    if (t > 0 && t < 1000) reasons.push("曝光不足 1 ks");
    return matches.map(([sid, sep]) => {
      const s = byId.get(sid),
        flags = [...reasons],
        verify = [...checks];
      if (sep > OBS.radii[m]) verify.push("仅名称匹配，坐标超出检索半径");
      if (/SCAN_SOURCE/i.test(target)) verify.push("目标名提示扫描，需查姿态");
      if (sep > [2.5, 1, 5, 5][m]) flags.push("偏轴较大，核对覆盖");
      if (
        (m === 0 && sep > 2.5) ||
        (m === 3 && sep > 6) ||
        (m === 1 && dt !== null && dt <= 1750 && sep > 1)
      )
        verify.push("可能在有效视场或高速窗口外");
      if (m === 2 && sep > 5) flags.push("PCA 无成像能力，核对实际目标");
      if (matches.length > 1) flags.push("同场关联多个星表源");
      if ([6, 7, 18, 26, 44, 51, 52].includes(sid)) flags.push("邻源混淆风险");
      if (s.host && (m === 0 || m === 2))
        flags.push("非成像仪器，核对宿主内其他源");
      return {
        m,
        id,
        target,
        date,
        ra,
        dec,
        state,
        release,
        sid,
        sep,
        s,
        pub,
        scan,
        slow,
        dt,
        precision,
        t,
        label,
        instrument,
        url,
        parts,
        flags,
        verify,
        matches,
        search: [
          id,
          target,
          s.name,
          s.host,
          s.alias,
          label,
          parts.map((p) => p[0] + " " + p[1]).join(" "),
        ]
          .join("|")
          .toLowerCase()
          .replace(/[−–—]/g, "-")
          .replace(/[\s_]/g, ""),
      };
    });
  }
  function judge(row, hz) {
    const { scan, slow, t, dt, flags, verify, m } = row;
    if (scan)
      return [3, m === 2 ? "栅格扫描，不按稳定指向处理" : "转向段，非科学指向"];
    if (t === 0) return [3, "目录曝光为零"];
    if (slow || (dt != null && dt * hz > 500000))
      return [3, "时间采样不足以覆盖 " + hz + " Hz"];
    if (verify.length || !dt)
      return [2, [...verify, ...flags].join("；") || "时间分辨率待确认"];
    let details = [...flags];
    if (dt * hz >= 400000)
      details.unshift("接近采样上限，核对 TIMEDEL 与信号衰减");
    return details.length
      ? [1, details.join("；")]
      : [0, "时间指标满足，目录曝光 ≥1 ks，指向接近"];
  }
  const entries = OBS.records.flatMap(parse);
  return { entries, judge, grades, missions };
})();
