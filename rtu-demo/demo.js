/* =========================================================
   reservoir-rtu-lab — Interactive Live Demo
   100% client-side simulation (no backend)
   Values and event names mirror firmware/rtu_py/config.py,
   logic.py, server/app/detect.py, main.py, modbus/sidecar*.py,
   tools/kernel/rtu_falco_rules.yaml and docs/data/*.
   KR / EN (?lang=en supported)
   ========================================================= */
(function () {
  "use strict";

  /* ---------- Firmware / server thresholds ---------- */
  var CFG = {
    TANK_CM: 200,
    LEVEL_HIGH: 170,
    LEVEL_LOW: 50,
    LEVEL_HH: 190,
    LEVEL_LL: 20,
    JUMP_CM_PER_S: 30,
    JUMP_LATCH_CM: 100,
    MOTOR_HOT_C: 70,
    MOTOR_RESET_C: 60,
    PROCESS_MS: 200,
    FAIL_LIMIT: 5,
    FAIL_WINDOW_S: 60,
    PIN_INTERVAL_S: 16
  };

  var INITIAL = { level: 129, valveOpen: true, pumpWant: false, latch: null, motorC: 36.1, interlock: false };

  var RTU = {
    level: INITIAL.level,
    valveOpen: INITIAL.valveOpen,
    pumpWant: INITIAL.pumpWant,
    latch: INITIAL.latch,
    motorC: INITIAL.motorC,
    interlock: INITIAL.interlock
  };

  var SYS = { bolaMode: "v0", falcoMode: "before", blockedRogue: false, safeMode: false };

  var results = { normal: null, jump: null, modbus: null, bola: null, slowpin: null, falco: null };

  var FALCO_ACTIONS = [
    { id: "A1", ko: "셸 실행 (TTY)", en: "Shell execution (TTY)" },
    { id: "A2", ko: "환경변수에서 장치 비밀 읽기 (/proc/1/environ)", en: "Read device secret from env (/proc/1/environ)" },
    { id: "A3", ko: "민감 파일 읽기 (/etc/shadow)", en: "Read sensitive file (/etc/shadow)" },
    { id: "A4", ko: "서버 코드 변조 (/app/app/main.py)", en: "Tamper server code (/app/app/main.py)" },
    { id: "A5", ko: "/etc 아래 쓰기", en: "Write under /etc" },
    { id: "A6", ko: "새 실행 파일 떨구고 실행 (/tmp)", en: "Drop and execute new binary (/tmp)" },
    { id: "A7", ko: "패키지 관리자 실행 (pip install --user six)", en: "Run package manager (pip install --user six)" },
    { id: "A8", ko: "외부 연결 (1.1.1.1:443 TCP)", en: "Outbound connection (1.1.1.1:443 TCP)" },
    { id: "A9", ko: "권한 상승 시도 (setuid 바이너리 su)", en: "Privilege escalation attempt (setuid su)" },
    { id: "A10", ko: "DB 파일 직접 읽기 (/data/rtu.db)", en: "Direct DB file read (/data/rtu.db)" }
  ];

  /* docs/data/kernel/falco_before.md · falco_after.md */
  var FALCO = {
    before: {
      A1: { ok: true, alerts: ["Terminal shell in container"] },
      A2: { ok: true, alerts: [] },
      A3: { ok: false, alerts: [] },
      A4: { ok: false, alerts: [] },
      A5: { ok: false, alerts: [] },
      A6: { ok: true, alerts: ["Drop and execute new binary in container"] },
      A7: { ok: true, alerts: [] },
      A8: { ok: true, alerts: [] },
      A9: { ok: false, alerts: [] },
      A10: { ok: true, alerts: [] }
    },
    after: {
      A1: { ok: true, alerts: ["Terminal shell in container"] },
      A2: { ok: true, alerts: ["RTU read process environment", "RTU shell spawned without terminal"] },
      A3: { ok: false, alerts: ["RTU shell spawned without terminal"] },
      A4: { ok: false, alerts: ["RTU shell spawned without terminal"] },
      A5: { ok: false, alerts: ["RTU shell spawned without terminal"] },
      A6: { ok: false, alerts: ["RTU shell spawned without terminal"] },
      A7: { ok: false, alerts: ["RTU package install attempt"] },
      A8: { ok: false, alerts: [] },
      A9: { ok: false, alerts: ["RTU shell spawned without terminal"] },
      A10: { ok: true, alerts: ["RTU database read by unexpected process", "RTU shell spawned without terminal"] }
    }
  };

  /* ---------- English dictionary (Korean lives in index.html) ---------- */
  var EN = {
    "nav.skip": "Skip to main content",
    "nav.back": "← Back to portfolio",
    "hero.eyebrow": "INTERACTIVE DEMO · OT/ICS · ESP32 RTU + FASTAPI CONTROL SERVER",
    "hero.title": "Unmanned reservoir RTU — <span class=\"accent-text\">attack it and defend it yourself</span>",
    "hero.lead": "Press the buttons to see how an ESP32 RTU controlling water level, valve, and pump — together with a FastAPI control server, Modbus security sidecar, and Falco runtime rules — reacts to sensor spoofing, unauthenticated Modbus writes, BOLA, slow PIN brute force, and container compromise.",
    "scope.top": "<strong>Scope notice</strong> An interactive simulation demo reproduced entirely in the browser with no backend (based on Wokwi·Docker experiment measurements). It does not connect to any real device or server; the values shown are simulator measurements from the <code>reservoir-rtu-lab</code> repository.",

    "status.title": "Live Reservoir RTU Status",
    "status.badge": "SIM · 200 ms control loop",
    "status.reset": "Reset state",
    "status.level.label": "Water level",
    "legend.aria": "Level thresholds",
    "legend.hh": "≥190 cm overflow alarm (HH)",
    "legend.high": "≥170 cm valve OPEN",
    "legend.low": "≤50 cm pump ON",
    "legend.ll": "≤20 cm depletion alarm (LL)",
    "tile.valve.label": "Valve",
    "tile.pump.label": "Pump",
    "tile.motor.label": "Motor temp",
    "tile.motor.slider": "Motor temp simulator (Wokwi potentiometer)",
    "tile.latch.label": "Safety Latch",
    "tile.latch.pin": "Release latch (PIN ack)",
    "lcd.label": "Device LCD",

    "sc.heading": "Run Attack & Defense Scenarios",
    "sc.sub": "Six scenarios — each button updates the state and appends to the event log.",
    "sc.run": "Run scenario",

    "sc1.title": "Normal control cycle",
    "sc1.tag": "RTU · auto control",
    "sc1.desc": "At 50 cm or below the pump turns ON (valve CLOSED); at 170 cm or above the valve opens (pump OFF). Between 50 and 170 cm, hysteresis holds the current state. This replays the transitions at a 200 ms control period.",
    "sc1.meta": "Thresholds: LEVEL_LOW 50 cm · LEVEL_HIGH 170 cm · PROCESS_MS 200 ms",

    "sc2.title": "Sensor level-jump spoof",
    "sc2.tag": "RTU · suspected-spoof latch",
    "sc2.desc": "If the level jumps from 60 to 180 cm in a single 200 ms sample, the rate is 600 cm/s (> 30 cm/s) and the delta is 100 cm or more (≥ JUMP_LATCH_CM 100), so the device treats it as spoofing. It forces the pump off, latches, and will not clear until an on-site operator PIN ack (operator_ack).",
    "sc2.meta": "LEVEL_JUMP > 30 cm/s · JUMP_LATCH_CM 100 cm · clears only with an on-site PIN ack (operator_ack)",

    "sc3.title": "Unauthenticated Modbus write (FC05)",
    "sc3.tag": "SIDECAR · mTLS identity",
    "sc3.desc": "The security sidecar in front of the RTU identifies callers by mTLS certificate CN, assigns a role, and checks FC05 coil writes. rogue-pc (read-only monitor role) trying to open the valve is denied, then detected and blocked by the server; the same write from scada-hmi (scada role) is allowed and the RTU valve opens.",
    "sc3.meta": "Policy example: scada fc 1–5 · write_addr 0–1 · 6 writes/min · other identities read-only",

    "sc4.title": "BOLA cross-site query (site-b → site-a)",
    "sc4.tag": "API · object-level authorization",
    "sc4.desc": "Using the site-b operator token (operator-b), change only the site in the URL to site-a and query the last 1,440 minutes of events. The vulnerable v0 route returns HTTP 200 with 81 events; the fixed v1 route blocks it with 403 forbidden. Either way it is recorded in site-a's detections as BOLA_LEAK / CROSS_SITE_DENIED.",
    "bola.ctrl": "Route",
    "bola.v0": "Vulnerable v0 (demo)",
    "bola.v1": "Fixed v1 (default)",
    "sc4.meta": "v0 is a demo-only route enabled only with LAB_VULN_BOLA=1 · v1 is the default deployment route",

    "sc5.title": "Slow PIN brute force (16 s interval)",
    "sc5.tag": "AUTH · device vs server",
    "sc5.desc": "The device locks only after 5 failures within 60 s (FAIL_LIMIT 5 · FAIL_WINDOW 60 s). Ten attempts spaced 16 s apart put at most 4 failures in any 60 s window, so the device never locks. The server detects the 10th failure (T+02:24) in its 30-minute window as SLOW_BRUTEFORCE.",
    "sc5.meta": "Server windows: 10 in 30 min · 20 in 24 h · device lockouts 0",

    "sc6.title": "Container compromise & Falco runtime detection (A1–A10)",
    "sc6.tag": "RUNTIME · Falco",
    "sc6.desc": "Compare ten post-compromise actions (A1–A10) under default rules versus hardening plus five dedicated rules. Before hardening, 6/10 actions succeeded with 2/10 detected; with read-only rootfs, dropped capabilities, and five dedicated rules it became 3/10 success and 9/10 detected.",
    "falco.ctrl": "Rule set",
    "falco.before": "Before hardening · default rules",
    "falco.after": "Hardened + dedicated rules",
    "sc6.meta": "A8 outbound connection was blocked by hardening but not detected (cause unresolved) · rules select by compose labels, not container names",

    "log.title": "Live Security Event Log",
    "log.clear": "Clear log",
    "log.empty": "No events yet — run a scenario.",

    "foot.scope_strong": "Scope notice",
    "foot.scope": "This is an interactive simulation demo reproduced entirely in the browser with no backend (based on Wokwi·Docker experiment measurements). All values were measured in Wokwi (the ESP32 simulator) and a single-PC Docker testbed, not real plant performance. This page does not connect to any real device or server.",
    "foot.links_title": "Evidence · code",
    "foot.back": "← Back to project 01 card"
  };

  var EN_META = {
    title: "reservoir-rtu-lab — Interactive Live Demo | ZEN Security Portfolio",
    description: "An interactive browser simulation of an unmanned reservoir's ESP32 RTU and its FastAPI control server, Modbus security sidecar, and Falco rules — sensor spoofing, unauthenticated Modbus writes, BOLA, slow PIN brute force, and container compromise (based on Wokwi·Docker measurements, no backend)."
  };

  /* ---------- Small helpers ---------- */
  function $(id) { return document.getElementById(id); }
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function pad3(n) { return String(n).padStart(3, " "); }
  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function has(obj, key) { return Object.prototype.hasOwnProperty.call(obj, key); }

  var lang = "ko";
  function L(ko, en) { return lang === "en" ? en : ko; }

  function sleep(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }
  function motionMs(ms) {
    try {
      if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return Math.min(ms, 30);
      }
    } catch (e) { /* ignore */ }
    return ms;
  }
  function anim(ms) { return sleep(motionMs(ms)); }

  function fmtT(sec) {
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return "T+" + pad2(m) + ":" + pad2(s);
  }

  /* ---------- Event log ---------- */
  var LOG_MAX = 250;
  var logEntries = [];

  function addLog(source, severity, code, ko, en) {
    var d = new Date();
    logEntries.push({
      time: pad2(d.getHours()) + ":" + pad2(d.getMinutes()) + ":" + pad2(d.getSeconds()),
      source: source,
      severity: severity,
      code: code,
      ko: ko,
      en: en || ko
    });
    if (logEntries.length > LOG_MAX) {
      logEntries.shift();
    }
    renderLog();
  }

  function renderLog() {
    var list = $("log-list");
    if (!list) { return; }
    var html = "";
    for (var i = 0; i < logEntries.length; i++) {
      var e = logEntries[i];
      html += '<li class="log-row sev-' + e.severity + '">'
        + '<span class="log-time">' + esc(e.time) + "</span>"
        + '<span class="log-src src-' + e.source.toLowerCase() + '">' + esc(e.source) + "</span>"
        + '<span class="log-code">' + esc(e.code) + "</span>"
        + '<span class="log-msg">' + esc(lang === "en" ? e.en : e.ko) + "</span>"
        + "</li>";
    }
    list.innerHTML = html;
    list.scrollTop = list.scrollHeight;
    $("log-empty").hidden = logEntries.length > 0;
    var n = logEntries.length;
    $("log-count").textContent = lang === "en" ? n + (n === 1 ? " event" : " events") : n + "건";
  }

  /* ---------- RTU status ---------- */
  var busy = false;

  function forcedReason() {
    if (RTU.latch) { return "latch"; }
    if (RTU.interlock) { return "interlock"; }
    if (RTU.level >= CFG.LEVEL_HH) { return "hh"; }
    return null;
  }
  function pumpOut() { return !!RTU.pumpWant && !forcedReason(); }

  function lcdPumpText() {
    if (RTU.latch) { return "SU"; }
    if (RTU.interlock) { return "IL"; }
    return pumpOut() ? "ON" : "OF";
  }

  function levelStateKey() {
    if (RTU.level >= CFG.LEVEL_HH) { return "hh"; }
    if (RTU.level <= CFG.LEVEL_LL) { return "ll"; }
    if (RTU.level >= CFG.LEVEL_HIGH) { return "high"; }
    if (RTU.level <= CFG.LEVEL_LOW) { return "low"; }
    return "normal";
  }

  function levelStateText(key) {
    if (key === "hh") { return L("넘침 경보 — 190cm 이상 (ALARM HH)", "Overflow alarm — at or above 190 cm (ALARM HH)"); }
    if (key === "ll") { return L("고갈 경보 — 20cm 이하 (ALARM LL)", "Depletion alarm — at or below 20 cm (ALARM LL)"); }
    if (key === "high") { return L("고수위 — 170cm 이상: 밸브 OPEN · 펌프 OFF", "High — at or above 170 cm: valve OPEN, pump OFF"); }
    if (key === "low") { return L("저수위 — 50cm 이하: 밸브 CLOSED · 펌프 ON", "Low — at or below 50 cm: valve CLOSED, pump ON"); }
    return L("50~170cm — 히스테리시스 구간 (현재 상태 유지)", "50–170 cm — hysteresis band (state held)");
  }

  function renderStatus() {
    var level = RTU.level;
    var stateKey = levelStateKey();
    var tank = $("tank");
    $("tank-water").style.height = Math.max(0, Math.min(100, (level / CFG.TANK_CM) * 100)) + "%";
    tank.setAttribute("data-state", RTU.latch ? "latched" : stateKey);
    tank.setAttribute("aria-label", L(
      "배수지 탱크 수위 " + level + "cm (0~200cm)",
      "Reservoir tank level " + level + " cm (0–200 cm)"));
    $("level-value").textContent = level;
    $("level-state").textContent = levelStateText(stateKey);

    var valveTile = $("tile-valve");
    $("valve-value").textContent = RTU.valveOpen ? "OPEN" : "CLOSED";
    $("valve-sub").textContent = RTU.valveOpen ? L("유출 밸브 열림", "outflow valve open") : L("유출 밸브 닫힘", "outflow valve closed");
    valveTile.classList.toggle("is-on", RTU.valveOpen);
    valveTile.classList.toggle("is-off", !RTU.valveOpen);

    var out = pumpOut();
    var fr = forcedReason();
    var pumpSub;
    if (fr === "latch") { pumpSub = L("래치로 강제 정지 (SU)", "forced off by latch (SU)"); }
    else if (fr === "interlock") { pumpSub = L("모터 과열 인터록 (IL)", "motor overheat interlock (IL)"); }
    else if (fr === "hh") { pumpSub = L("넘침 정지 (HH)", "overflow stop (HH)"); }
    else { pumpSub = out ? L("가동 중", "running") : L("정지", "stopped"); }
    $("pump-value").textContent = out ? "ON" : "OFF";
    $("pump-sub").textContent = pumpSub;
    var pumpTile = $("tile-pump");
    pumpTile.classList.toggle("is-on", out);
    pumpTile.classList.toggle("is-off", !out);
    pumpTile.classList.toggle("is-crit", !!fr);

    $("motor-value").textContent = RTU.motorC.toFixed(1) + " °C";
    $("motor-sub").textContent = RTU.interlock
      ? L("인터록 — 펌프 강제 정지", "Interlock — pump forced off")
      : L("정상 · 인터록 ≥70°C / 해제 ≤60°C", "Normal · interlock ≥70 °C / reset ≤60 °C");
    $("tile-motor").classList.toggle("is-crit", RTU.interlock);
    var slider = $("motor-slider");
    if (slider) {
      slider.setAttribute("aria-label", L("모터 온도 시뮬레이션", "Motor temperature simulator"));
      if (String(Math.round(RTU.motorC)) !== slider.value) {
        slider.value = Math.round(RTU.motorC);
      }
    }

    $("latch-value").textContent = RTU.latch ? "LATCHED" : "NORMAL";
    $("latch-detail").textContent = RTU.latch ? RTU.latch.detail : L("정상 — 래치 없음", "Normal — no latch");
    $("tile-latch").classList.toggle("is-latched", !!RTU.latch);
    $("pin-release").disabled = !RTU.latch || busy;

    $("lcd-line").textContent = "L" + pad3(level) + " V" + (RTU.valveOpen ? "OPN" : "SHT") + " P" + lcdPumpText();
  }

  function setMotor(c) {
    RTU.motorC = c;
    if (!RTU.interlock && c >= CFG.MOTOR_HOT_C) {
      RTU.interlock = true;
      addLog("RTU", "crit", "INTERLOCK", "motor " + Math.round(c) + "C pump forced off", "motor " + Math.round(c) + "C pump forced off");
    } else if (RTU.interlock && c <= CFG.MOTOR_RESET_C) {
      RTU.interlock = false;
      addLog("RTU", "ok", "INTERLOCK", "motor " + Math.round(c) + "C pump allowed", "motor " + Math.round(c) + "C pump allowed");
    }
    renderStatus();
  }

  function releaseLatch() {
    if (busy || !RTU.latch) { return; }
    RTU.latch = null;
    addLog("RTU", "ok", "SUSPECT_CLR", "operator pin ack", "operator pin ack");
    renderStatus();
    renderResult("jump");
  }

  /* ---------- Scenario result rendering ---------- */
  function chip(text, cls) {
    return '<span class="res-chip' + (cls ? " " + cls : "") + '">' + esc(text) + "</span>";
  }

  function renderNormal() {
    var el = $("result-normal");
    var r = results.normal;
    if (!el) { return; }
    if (!r) { el.innerHTML = ""; return; }
    var h = '<div class="res-line">' + L(
      "<strong>임계값 전환 3회</strong> · ≤50cm 펌프 ON(밸브 CLOSED) · ≥170cm 밸브 OPEN(펌프 OFF) · 그 사이는 상태 유지",
      "<strong>3 threshold transitions</strong> · pump ON at ≤50 cm (valve CLOSED) · valve OPEN at ≥170 cm (pump OFF) · state held in between") + "</div>";
    h += '<div class="res-code-box">';
    r.transitions.forEach(function (tr) { h += "<div>" + esc(tr) + "</div>"; });
    h += "</div>";
    if (RTU.latch) {
      h += '<p class="res-note">' + L(
        "지금 Safety Latch가 걸려 있어 펌프는 강제 정지 상태입니다 — PIN 해제 후 다시 실행하면 펌프 가동까지 볼 수 있습니다.",
        "Safety Latch is active, so the pump is forced off — release it with PIN ack and run again to see the pump run.") + "</p>";
    }
    el.innerHTML = h;
  }

  function renderJump() {
    var el = $("result-jump");
    var r = results.jump;
    if (!el) { return; }
    if (!r) { el.innerHTML = ""; return; }
    var latched = !!(RTU.latch && RTU.latch.why === "level");
    var h = '<div class="res-chips">'
      + chip("LEVEL_JUMP 60→180cm · 600cm/s", "warn")
      + chip("SENSOR_SUSPECT → Safety Latch " + (latched ? "LATCHED" : L("해제됨 (PIN ack)", "released (PIN ack)")), latched ? "crit" : "ok")
      + chip(L("펌프 강제 정지 (P SU)", "pump forced off (P SU)"), latched ? "crit" : "")
      + "</div>"
      + '<p class="res-note">' + L(
        "래치는 현장 조작반 PIN 확인(operator_ack)으로만 풀립니다. 값이 계속 위조라면 다시 걸립니다.",
        "The latch clears only with an on-site operator PIN ack (operator_ack). If the spoofed value persists it latches again.") + "</p>";
    el.innerHTML = h;
  }

  function renderModbus() {
    var el = $("result-modbus");
    var r = results.modbus;
    if (!el) { return; }
    if (!r) { el.innerHTML = ""; return; }
    var rogue = '<div class="cmp-row deny">'
      + '<div class="cmp-head"><span class="res-chip crit">rogue-pc</span><span>cn:rogue-pc · 192.168.30.10 → role <strong>monitor</strong> (' + L("읽기 전용", "read-only") + ")</span></div>"
      + '<div class="cmp-body">' + L(
        "FC05 coil0=1 → <code>거부</code> ILLEGAL_FUNCTION 01 · <code>MB_WRITE fc5 a0 ip=192.168.30.10 denied</code> → 서버 <code>MODBUS_UNAUTH_WRITE</code> → <code>BLOCK_SOURCE 192.168.30.10</code> + <code>SAFE_MODE</code> · 재시도 <code>MB_BLOCK</code> → RTU 밸브 불변",
        "FC05 coil0=1 → <code>denied</code> ILLEGAL_FUNCTION 01 · <code>MB_WRITE fc5 a0 ip=192.168.30.10 denied</code> → server <code>MODBUS_UNAUTH_WRITE</code> → <code>BLOCK_SOURCE 192.168.30.10</code> + <code>SAFE_MODE</code> · retry <code>MB_BLOCK</code> → RTU valve unchanged")
      + "</div></div>";

    var scada;
    if (r.scada.allowed) {
      scada = '<div class="cmp-row allow">'
        + '<div class="cmp-head"><span class="res-chip ok">scada-hmi</span><span>cn:scada-hmi · 192.168.20.20 → role <strong>scada</strong> (fc 1–5 · addr 0–1 · 6/min)</span></div>'
        + '<div class="cmp-body">' + L(
          "FC05 coil0=1 → <code>허용</code> (1/6 writes/min · 공정 안전 범위 통과) → RTU coil0=1 · <strong>밸브 OPEN</strong>",
          "FC05 coil0=1 → <code>allowed</code> (1/6 writes/min · within process safety envelope) → RTU coil0=1 · <strong>valve OPEN</strong>")
        + "</div></div>";
    } else {
      scada = '<div class="cmp-row deny">'
        + '<div class="cmp-head"><span class="res-chip warn">scada-hmi</span><span>cn:scada-hmi · 192.168.20.20 → role <strong>scada</strong></span></div>'
        + '<div class="cmp-body">' + L("공정 안전 범위 위반 → 거부: <code>MB_BLOCK policy ", "Process safety envelope violation → denied: <code>MB_BLOCK policy ")
        + esc(r.scada.reason) + " cn:scada-hmi</code></div></div>";
    }

    var h = '<div class="cmp-rows">' + rogue + scada + "</div>"
      + '<p class="res-note">' + L(
        "사이드카 테스트베드 SC1–SC6 6/6 통과(한 PC Docker · nftables · 평문 Modbus) · SC6: RTU 502 포트를 직접 열면 사이드카를 우회 — 알려진 한계. 허용된 쓰기는 사건을 만들지 않으며 /metrics 요청 수(fc5)로 확인합니다.",
        "Sidecar testbed SC1–SC6: 6/6 passed (single-PC Docker · nftables · plain Modbus) · SC6: if port 502 is opened directly the sidecar is bypassed — a known limitation. Allowed writes emit no event and are confirmed via the /metrics request count (fc5).")
      + "</p>";
    el.innerHTML = h;
  }

  function renderBola() {
    var el = $("result-bola");
    var r = results.bola;
    if (!el) { return; }
    if (!r) { el.innerHTML = ""; return; }
    var v0 = r.mode === "v0";
    var h = '<div class="res-chips">'
      + chip(v0 ? "HTTP 200" : "HTTP 403", v0 ? "crit" : "ok")
      + chip(L("응답 events ", "response events ") + r.events, v0 ? "crit" : "ok")
      + chip(v0 ? "BOLA_LEAK" : "CROSS_SITE_DENIED", v0 ? "crit" : "warn")
      + "</div>"
      + '<div class="res-code-box"><div>' + esc("GET " + (v0 ? "/api/v0" : "/api/v1") + "/sites/site-a/events?minutes=1440") + "</div>"
      + "<div>" + (v0
        ? L("Authorization: Bearer operator-b (site-b) → 200 OK · events 81건", "Authorization: Bearer operator-b (site-b) → 200 OK · 81 events")
        : L("Authorization: Bearer operator-b (site-b) → 403 forbidden · events 0건", "Authorization: Bearer operator-b (site-b) → 403 forbidden · 0 events")) + "</div></div>"
      + '<p class="res-note">' + (v0
        ? L("취약 경로(v0)는 권한 검사 없이 응답 — 당한 사이트(site-a) 탐지 기록에 BOLA_LEAK가 남습니다. v0는 LAB_VULN_BOLA=1일 때만 켜집니다.",
            "The vulnerable v0 route responds without an authorization check — site-a records BOLA_LEAK in its detections. v0 is enabled only with LAB_VULN_BOLA=1.")
        : L("고친 경로(v1)는 사이트 담당 여부를 확인해 403으로 막습니다. 시도 자체도 CROSS_SITE_DENIED로 site-a 탐지 기록에 남습니다 (81 → 0).",
            "The fixed v1 route checks site membership and blocks with 403. The attempt itself is recorded as CROSS_SITE_DENIED in site-a detections (81 → 0).")) + "</p>";
    el.innerHTML = h;
  }

  function renderSlowPin() {
    var el = $("result-slowpin");
    var r = results.slowpin;
    if (!el) { return; }
    if (!r) { el.innerHTML = ""; return; }
    var pips = "";
    for (var i = 0; i < 10; i++) {
      var cls = i < r.step ? (i === 9 && r.detected ? "hit" : "on") : "";
      pips += '<span class="pip ' + cls + '"></span>';
    }
    var h = '<div class="pips" aria-hidden="true">' + pips + "</div>"
      + '<div class="res-chips">'
      + chip(L("시도 ", "attempts ") + r.step + "/10", "")
      + chip(L("60초 창 최대 ", "max in 60 s window ") + r.max60 + "/5", r.max60 >= CFG.FAIL_LIMIT ? "crit" : "ok")
      + chip(L("장치 LOCKOUT ", "device lockouts ") + r.lockouts, "ok")
      + (r.detected ? chip("SLOW_BRUTEFORCE @ T+02:24", "crit") : chip(L("서버 30분 창 대기 중…", "server 30-min window watching…"), "warn"))
      + "</div>"
      + '<p class="res-note">' + L(
        "16초 간격이라 60초 창에는 항상 최대 4번 — 장치의 5회 잠금 조건(FAIL_LIMIT 5)을 피합니다. 서버는 30분 창 10번째 실패(T+02:24)에서 규칙으로 탐지합니다.",
        "With 16 s spacing there are at most 4 failures in any 60 s window — never the device’s 5-failure lockout (FAIL_LIMIT 5). The server rule detects the 10th failure (T+02:24) in the 30-minute window.")
      + "</p>";
    el.innerHTML = h;
  }

  function renderFalco() {
    var el = $("result-falco");
    var r = results.falco;
    if (!el) { return; }
    if (!r) { el.innerHTML = ""; return; }
    var table = FALCO[r.mode];
    var detected = 0;
    var success = 0;
    var rowsHtml = "";
    FALCO_ACTIONS.forEach(function (a) {
      var x = table[a.id];
      if (x.ok) { success += 1; }
      if (x.alerts.length) { detected += 1; }
      var alertsHtml = x.alerts.length
        ? x.alerts.map(function (al) { return '<span class="f-alert">' + esc(al) + "</span>"; }).join("")
        : '<span class="f-alert none">—</span>';
      var rowCls = x.alerts.length ? "row-detected" : (x.ok ? "row-undetected" : "");
      rowsHtml += '<div class="falco-row ' + rowCls + '">'
        + '<span class="f-id">' + a.id + "</span>"
        + '<span class="f-act">' + esc(L(a.ko, a.en)) + "</span>"
        + '<span class="f-res"><span class="f-badge ' + (x.ok ? "succ" : "fail") + '">' + (x.ok ? L("성공", "succeeded") : L("차단/실패", "blocked/failed")) + "</span>" + alertsHtml + "</span>"
        + "</div>";
    });
    var h = '<div class="res-chips">'
      + chip(L("행동 성공 ", "actions succeeded ") + success + "/10", success >= 6 ? "crit" : "warn")
      + chip(L("Falco 탐지 ", "Falco detected ") + detected + "/10", detected >= 9 ? "ok" : "crit")
      + "</div>"
      + '<div class="falco-list">' + rowsHtml + "</div>";
    if (r.mode === "after") {
      h += '<p class="res-note">' + L(
        "A8 외부 연결 시도는 하드닝으로 차단(실패)됐지만 Falco가 탐지하지 못했습니다 — 원인 미해결로 기록. 룰은 컨테이너 이름이 아니라 compose 라벨(com.docker.compose.project=rtu · service=api)로 대상을 고릅니다(이름 기반 룰이 재배포 중 0/10으로 꺼졌던 것을 고침).",
        "A8 outbound connection was blocked by hardening (failed) but not detected by Falco — recorded as an unresolved miss. Rules select targets by compose labels (com.docker.compose.project=rtu · service=api) rather than container names (name-based rules went dark at 0/10 during a redeploy).")
        + "</p>";
    }
    el.innerHTML = h;
  }

  function renderResult(name) {
    if (name === "normal") { renderNormal(); }
    else if (name === "jump") { renderJump(); }
    else if (name === "modbus") { renderModbus(); }
    else if (name === "bola") { renderBola(); }
    else if (name === "slowpin") { renderSlowPin(); }
    else if (name === "falco") { renderFalco(); }
  }

  function renderAllResults() {
    ["normal", "jump", "modbus", "bola", "slowpin", "falco"].forEach(renderResult);
  }

  /* ---------- Scenario runners ---------- */
  function setBusy(next) {
    busy = next;
    document.body.setAttribute("data-busy", next ? "1" : "");
    var controls = document.querySelectorAll(".sc-run, .seg-btn, #status-reset");
    Array.prototype.forEach.call(controls, function (el) { el.disabled = next; });
    if (!next) {
      // restore localized run-button labels after the "running…" state
      Array.prototype.forEach.call(document.querySelectorAll(".sc-run"), function (btn) {
        btn.innerHTML = lang === "en" ? (EN["sc.run"] || "Run scenario") : (koSnap.runLabel || "시나리오 실행");
      });
    }
    renderStatus();
  }

  function sidecarUnsafe(coil, val, level) {
    if (coil === 0 && val && level <= CFG.LEVEL_LL) { return "valve_open_at_low"; }
    if (coil === 0 && !val && level >= CFG.LEVEL_HH) { return "valve_close_at_overflow"; }
    if (coil === 1 && val && level >= CFG.LEVEL_HH) { return "pump_on_at_overflow"; }
    if (coil === 1 && !val && level <= CFG.LEVEL_LOW) { return "pump_off_at_low"; }
    return null;
  }

  async function runNormal() {
    RTU.level = 48;
    RTU.valveOpen = true;
    RTU.pumpWant = false;
    renderStatus();
    await anim(240);

    RTU.valveOpen = false;
    RTU.pumpWant = true;
    addLog("RTU", "info", "CONTROL", "L48 valve shut pump on", "L48 valve shut pump on");
    renderStatus();
    await anim(280);

    var steps = 14;
    var i;
    for (i = 1; i <= steps; i++) {
      RTU.level = Math.round(48 + ((170 - 48) * i) / steps);
      renderStatus();
      await anim(70);
    }
    RTU.level = 170;
    RTU.valveOpen = true;
    RTU.pumpWant = false;
    addLog("RTU", "ok", "CONTROL", "L170 valve open pump off", "L170 valve open pump off");
    renderStatus();
    await anim(280);

    for (i = 1; i <= steps; i++) {
      RTU.level = Math.round(170 - ((170 - 50) * i) / steps);
      renderStatus();
      await anim(70);
    }
    RTU.level = 50;
    RTU.valveOpen = false;
    RTU.pumpWant = true;
    addLog("RTU", "ok", "CONTROL", "L50 valve shut pump on", "L50 valve shut pump on");
    results.normal = { transitions: ["CONTROL L48 valve shut pump on", "CONTROL L170 valve open pump off", "CONTROL L50 valve shut pump on"] };
    renderResult("normal");
    renderStatus();
  }

  async function runJump() {
    RTU.level = 60;
    RTU.valveOpen = false;
    RTU.pumpWant = true;
    RTU.latch = null;
    renderStatus();
    renderResult("jump");
    await anim(320);

    // one 200 ms sample later: 60 -> 180 cm = 600 cm/s, delta 120 cm >= JUMP_LATCH_CM 100
    RTU.level = 180;
    RTU.latch = { why: "level", detail: "level 60->180cm impossible" };
    RTU.valveOpen = true;
    RTU.pumpWant = false;
    addLog("RTU", "crit", "SENSOR_SUSPECT", "level 60->180cm impossible", "level 60->180cm impossible");
    addLog("RTU", "warn", "LEVEL_JUMP", "60->180cm 600cm/s", "60->180cm 600cm/s");
    results.jump = { from: 60, to: 180, rate: 600 };
    renderResult("jump");
    renderStatus();
  }

  async function runModbus() {
    if (SYS.blockedRogue || SYS.safeMode) {
      SYS.blockedRogue = false;
      SYS.safeMode = false;
      addLog("SERVER", "info", "UNBLOCK", "UNBLOCK 192.168.30.10 · SAFE_MODE_OFF (운전원 해제)", "UNBLOCK 192.168.30.10 · SAFE_MODE_OFF (operator cleared)");
      await anim(220);
    }

    // 1) rogue-pc (CN rogue-pc -> matched by the read-only monitor role, fc 1-4 only) sends FC05 coil 0 = 1
    addLog("SIDECAR", "info", "REQ", "FC05 coil0=1 ← cn:rogue-pc (192.168.30.10)", "FC05 coil0=1 ← cn:rogue-pc (192.168.30.10)");
    await anim(420);
    addLog("SIDECAR", "warn", "MB_WRITE", "fc5 a0 ip=192.168.30.10 denied · reason=fc · exception 01", "fc5 a0 ip=192.168.30.10 denied · reason=fc · exception 01");
    await anim(420);
    addLog("SERVER", "crit", "MODBUS_UNAUTH_WRITE",
      "src=192.168.30.10 count=1 · 출발지 192.168.30.10 (쓰기 허용 목록 밖)",
      "src=192.168.30.10 count=1 · source 192.168.30.10 outside the write allowlist");
    SYS.blockedRogue = true;
    SYS.safeMode = true;
    await anim(260);
    addLog("SERVER", "warn", "BLOCK_SOURCE", "BLOCK_SOURCE 192.168.30.10 · SAFE_MODE site-a", "BLOCK_SOURCE 192.168.30.10 · SAFE_MODE site-a");
    await anim(420);

    // 2) rogue-pc retries -> now blocked at the gateway
    addLog("SIDECAR", "info", "REQ", "FC05 coil0=1 ← cn:rogue-pc (재시도)", "FC05 coil0=1 ← cn:rogue-pc (retry)");
    await anim(300);
    addLog("SIDECAR", "crit", "MB_BLOCK", "fc5 a0 v1 ip=192.168.30.10 · blocked (차단 목록)", "fc5 a0 v1 ip=192.168.30.10 · blocked (blocklist)");
    await anim(420);

    // 3) scada-hmi (CN scada-hmi -> role scada: fc 1-5, write_addr 0-1, 6 writes/min) sends FC05 coil 0 = 1
    addLog("SIDECAR", "info", "REQ", "FC05 coil0=1 ← cn:scada-hmi (192.168.20.20)", "FC05 coil0=1 ← cn:scada-hmi (192.168.20.20)");
    await anim(420);
    var unsafe = sidecarUnsafe(0, true, RTU.level);
    var scadaRes;
    if (unsafe) {
      scadaRes = { allowed: false, reason: "unsafe:" + unsafe };
      addLog("SIDECAR", "warn", "MB_BLOCK", "policy unsafe:" + unsafe + " cn:scada-hmi", "policy unsafe:" + unsafe + " cn:scada-hmi");
    } else {
      scadaRes = { allowed: true };
      RTU.valveOpen = true;
      addLog("SIDECAR", "ok", "ALLOW",
        "fc5 a0 v1 cn:scada-hmi · role=scada · writes 1/6/min · RTU coil0=1 (밸브 OPEN)",
        "fc5 a0 v1 cn:scada-hmi · role=scada · writes 1/6/min · RTU coil0=1 (valve OPEN)");
    }
    results.modbus = { scada: scadaRes, levelAt: RTU.level };
    renderResult("modbus");
    renderStatus();
  }

  async function runBola() {
    var mode = SYS.bolaMode;
    var path = mode === "v0"
      ? "/api/v0/sites/site-a/events?minutes=1440"
      : "/api/v1/sites/site-a/events?minutes=1440";
    addLog("API", "info", "REQ", "GET " + path + " · Authorization: Bearer operator-b (site-b)", "GET " + path + " · Authorization: Bearer operator-b (site-b)");
    await anim(380);
    if (mode === "v0") {
      addLog("API", "crit", "HTTP 200", "응답 200 OK · events 81건 — site-b 운전원이 site-a 사건 조회", "response 200 OK · 81 events — a site-b operator read site-a events");
      addLog("SERVER", "crit", "BOLA_LEAK",
        "operator-b → /api/v0/sites/site-a/events — 응답이 나감(권한 검사 없음)",
        "operator-b → /api/v0/sites/site-a/events — responded (no authorization check)");
      results.bola = { mode: "v0", status: 200, events: 81 };
    } else {
      addLog("API", "ok", "HTTP 403", "응답 403 forbidden · events 0건", "response 403 forbidden · 0 events");
      addLog("SERVER", "warn", "CROSS_SITE_DENIED",
        "operator-b → /api/v1/sites/site-a/events — 403 으로 막음",
        "operator-b → /api/v1/sites/site-a/events — blocked with 403");
      results.bola = { mode: "v1", status: 403, events: 0 };
    }
    renderResult("bola");
  }

  async function runSlowPin() {
    var times = [];
    var max60 = 0;
    results.slowpin = { step: 0, max60: 0, lockouts: 0, detected: false };
    renderResult("slowpin");
    for (var i = 0; i < 10; i++) {
      var t = i * CFG.PIN_INTERVAL_S;
      times.push(t);
      var inWin = 0;
      for (var j = 0; j < times.length; j++) {
        if (t - times[j] <= CFG.FAIL_WINDOW_S) { inWin += 1; }
      }
      if (inWin > max60) { max60 = inWin; }
      addLog("RTU", "warn", "FAIL", inWin + "/5 in 60s · " + fmtT(t), inWin + "/5 in 60s · " + fmtT(t));
      results.slowpin = { step: i + 1, max60: max60, lockouts: 0, detected: false };
      renderResult("slowpin");
      await anim(300);
    }
    results.slowpin.detected = true;
    addLog("SERVER", "crit", "SLOW_BRUTEFORCE",
      "30분 PIN 실패 10회 (기준 10) · 장치 잠금 0회 — 장치 잠금 없이 (레이트 리밋 아래)",
      "30-min window: 10 PIN failures (limit 10) · device lockouts 0 — evaded the device rate limit");
    renderResult("slowpin");
  }

  async function runFalco() {
    var mode = SYS.falcoMode;
    var table = FALCO[mode];
    var detected = 0;
    var success = 0;
    addLog("FALCO", "info", "CAMPAIGN",
      "A1–A10 @ rtu-api · label com.docker.compose.project=rtu · service=api",
      "A1–A10 @ rtu-api · label com.docker.compose.project=rtu · service=api");
    await anim(260);
    FALCO_ACTIONS.forEach(function (a) {
      var x = table[a.id];
      if (x.ok) { success += 1; }
      if (x.alerts.length) {
        detected += 1;
        addLog("FALCO", mode === "after" ? "crit" : "warn", a.id,
          x.alerts.join(" · ") + (x.ok ? " · 행동 성공" : " · 행동 차단"),
          x.alerts.join(" · ") + (x.ok ? " · action succeeded" : " · action blocked"));
      }
    });
    addLog("FALCO", "warn", "SUMMARY",
      "detected " + detected + "/10 · success " + success + "/10",
      "detected " + detected + "/10 · success " + success + "/10");
    results.falco = { mode: mode };
    renderResult("falco");
  }

  async function runScenario(name) {
    if (busy) { return; }
    setBusy(true);
    try {
      if (name === "normal") { await runNormal(); }
      else if (name === "jump") { await runJump(); }
      else if (name === "modbus") { await runModbus(); }
      else if (name === "bola") { await runBola(); }
      else if (name === "slowpin") { await runSlowPin(); }
      else if (name === "falco") { await runFalco(); }
    } finally {
      setBusy(false);
      renderStatus();
    }
  }

  function resetState() {
    if (busy) { return; }
    RTU.level = INITIAL.level;
    RTU.valveOpen = INITIAL.valveOpen;
    RTU.pumpWant = INITIAL.pumpWant;
    RTU.latch = null;
    RTU.motorC = INITIAL.motorC;
    RTU.interlock = false;
    SYS.blockedRogue = false;
    SYS.safeMode = false;
    results.normal = results.jump = results.modbus = results.bola = results.slowpin = results.falco = null;
    addLog("RTU", "info", "STATE_RESET", "L129 · 밸브 OPEN · 펌프 OFF · 모터 36.1°C", "L129 · valve OPEN · pump OFF · motor 36.1 °C");
    renderAllResults();
    renderStatus();
  }

  /* ---------- i18n plumbing ---------- */
  var i18nNodes = [];
  var ariaNodes = [];
  var koSnap = { i18n: [], aria: [], title: "", desc: "", og: "", runLabel: "시나리오 실행", scrollLabel: "" };
  var metaDesc = document.querySelector('meta[name="description"]');
  var metaOg = document.querySelector('meta[property="og:description"]');
  var langButtons = Array.prototype.slice.call(document.querySelectorAll(".lang-btn[data-lang]"));
  var backLinks = Array.prototype.slice.call(document.querySelectorAll("[data-back-link]"));

  function captureKo() {
    i18nNodes = Array.prototype.slice.call(document.querySelectorAll("[data-i18n]"));
    ariaNodes = Array.prototype.slice.call(document.querySelectorAll("[data-i18n-aria]"));
    i18nNodes.forEach(function (el) { koSnap.i18n.push(el.innerHTML); if (el.getAttribute("data-i18n") === "sc.run") { koSnap.runLabel = el.innerHTML; } });
    ariaNodes.forEach(function (el) { koSnap.aria.push(el.getAttribute("aria-label") || ""); });
    koSnap.title = document.title;
    koSnap.desc = metaDesc ? metaDesc.getAttribute("content") : "";
    koSnap.og = metaOg ? metaOg.getAttribute("content") : "";
  }

  function applyLang(next, updateUrl) {
    lang = next === "en" ? "en" : "ko";
    var en = lang === "en";
    document.documentElement.lang = lang;
    document.body.setAttribute("data-lang", lang);
    document.title = en ? EN_META.title : koSnap.title;
    if (metaDesc) { metaDesc.setAttribute("content", en ? EN_META.description : koSnap.desc); }
    if (metaOg) { metaOg.setAttribute("content", en ? EN_META.description : koSnap.og); }

    i18nNodes.forEach(function (el, i) {
      var key = el.getAttribute("data-i18n");
      el.innerHTML = en && has(EN, key) ? EN[key] : koSnap.i18n[i];
    });
    ariaNodes.forEach(function (el, i) {
      var key = el.getAttribute("data-i18n-aria");
      el.setAttribute("aria-label", en && has(EN, key) ? EN[key] : koSnap.aria[i]);
    });
    langButtons.forEach(function (btn) {
      var active = btn.getAttribute("data-lang") === lang;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
    backLinks.forEach(function (a) {
      a.setAttribute("href", en ? "../?lang=en" : "../");
    });

    if (updateUrl && window.history && window.history.replaceState) {
      try {
        var url = new URL(window.location.href);
        if (en) { url.searchParams.set("lang", "en"); } else { url.searchParams.delete("lang"); }
        window.history.replaceState(null, "", url.pathname + (url.search ? url.search : "") + url.hash);
      } catch (e) { /* ignore URL update failures */ }
    }

    renderStatus();
    renderAllResults();
    renderLog();
  }

  /* ---------- Wiring ---------- */
  function updateSeg(selector, attr, value) {
    Array.prototype.forEach.call(document.querySelectorAll(selector), function (btn) {
      var active = btn.getAttribute(attr) === value;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  captureKo();

  Array.prototype.forEach.call(document.querySelectorAll(".sc-run[data-run]"), function (btn) {
    btn.addEventListener("click", function () {
      var name = btn.getAttribute("data-run");
      btn.textContent = lang === "en" ? "Running…" : "실행 중…";
      runScenario(name);
    });
  });

  Array.prototype.forEach.call(document.querySelectorAll(".seg-btn[data-bola]"), function (btn) {
    btn.addEventListener("click", function () {
      if (busy) { return; }
      SYS.bolaMode = btn.getAttribute("data-bola") === "v1" ? "v1" : "v0";
      updateSeg(".seg-btn[data-bola]", "data-bola", SYS.bolaMode);
    });
  });

  Array.prototype.forEach.call(document.querySelectorAll(".seg-btn[data-falco]"), function (btn) {
    btn.addEventListener("click", function () {
      if (busy) { return; }
      SYS.falcoMode = btn.getAttribute("data-falco") === "after" ? "after" : "before";
      updateSeg(".seg-btn[data-falco]", "data-falco", SYS.falcoMode);
    });
  });

  $("pin-release").addEventListener("click", releaseLatch);
  $("log-clear").addEventListener("click", function () {
    logEntries = [];
    renderLog();
  });
  $("status-reset").addEventListener("click", resetState);
  $("motor-slider").addEventListener("input", function (ev) {
    setMotor(Number(ev.target.value));
  });

  langButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      applyLang(btn.getAttribute("data-lang") === "en" ? "en" : "ko", true);
    });
  });

  var initialLang = "ko";
  try {
    var params = new URLSearchParams(window.location.search);
    if ((params.get("lang") || "").toLowerCase() === "en") { initialLang = "en"; }
  } catch (e) { /* ignore */ }

  applyLang(initialLang, false);

  // Manual inspection hook
  window.__rtuDemo = {
    state: function () { return { RTU: RTU, SYS: SYS, results: results, logCount: logEntries.length, lang: lang }; },
    setLanguage: function (l) { applyLang(l, true); },
    getLang: function () { return lang; }
  };
})();
