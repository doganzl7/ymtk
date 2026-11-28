/* Site script */
const SCENE_FRAG = `precision highp float;
uniform vec2 uSize;
uniform float uTime;
const float W = 2400.0;
const float H = 1700.0;
const float CX = 1200.0;
const float CY = 800.0;
const float FOCAL = 1997.13;
const vec3 SUN = vec3(0.0, 0.025028, 0.999687);
const float SUN_R = 0.0285;
const mat2 ROT = mat2(0.82534, 0.56464, -0.56464, 0.82534);

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

float fbm(vec2 p, int oct) {
  float total = 0.0;
  float amp = 1.0;
  float norm = 0.0;
  for (int i = 0; i < 6; i++) {
    if (i >= oct) break;
    total += amp * vnoise(p);
    norm += amp;
    p = ROT * p * 2.02;
    amp *= 0.5;
  }
  return total / norm;
}

float sea(vec2 p, float foot) {
  float total = 0.0;
  float amp = 1.0;
  float norm = 0.0;
  float fr = 3.4;
  for (int i = 0; i < 9; i++) {
    float k = fr * foot * 0.55;
    total += amp / (1.0 + k * k) * vnoise(p + vec2(0.0, -uTime * (0.2 + 0.08 * float(i))));
    norm += amp;
    p = ROT * p * 2.02;
    fr *= 2.02;
    amp *= 0.62;
  }
  return total / norm;
}

vec3 seg(vec3 c, vec3 n, float e, float a, float b) {
  return mix(c, n, clamp((e - a) / (b - a), 0.0, 1.0));
}

vec3 cool(float e) {
  vec3 c = vec3(254.0, 236.0, 226.0);
  c = seg(c, vec3(253.0, 232.0, 228.0), e, 0.0, 2.0);
  c = seg(c, vec3(251.0, 232.0, 236.0), e, 2.0, 5.0);
  c = seg(c, vec3(248.0, 234.0, 242.0), e, 5.0, 9.0);
  c = seg(c, vec3(246.0, 236.0, 246.0), e, 9.0, 14.0);
  c = seg(c, vec3(244.0, 238.0, 249.0), e, 14.0, 22.0);
  c = seg(c, vec3(242.0, 238.0, 250.0), e, 22.0, 30.0);
  return c / 255.0;
}

vec3 warm(float e) {
  vec3 c = vec3(255.0, 242.0, 210.0);
  c = seg(c, vec3(255.0, 232.0, 204.0), e, 0.0, 1.5);
  c = seg(c, vec3(255.0, 226.0, 214.0), e, 1.5, 4.0);
  c = seg(c, vec3(252.0, 228.0, 232.0), e, 4.0, 7.5);
  c = seg(c, vec3(249.0, 232.0, 242.0), e, 7.5, 12.0);
  c = seg(c, vec3(246.0, 236.0, 247.0), e, 12.0, 18.0);
  c = seg(c, vec3(244.0, 238.0, 249.0), e, 18.0, 24.0);
  c = seg(c, vec3(242.0, 238.0, 250.0), e, 24.0, 30.0);
  return c / 255.0;
}

vec3 sky(vec3 d, float disc) {
  float e = degrees(asin(clamp(d.y, 0.0, 1.0)));
  float az = atan(d.x, d.z);
  float a1 = az / 0.55;
  float a2 = az / 0.7;
  vec3 col = mix(cool(e), warm(e), exp(-a1 * a1));
  float gam = acos(clamp(dot(d, SUN), -1.0, 1.0));
  vec3 add = exp(-gam / 0.04) * 0.8 * vec3(1.0, 0.96, 0.82) + exp(-gam / 0.17) * 0.62 * vec3(1.0, 0.74, 0.44) + exp(-a2 * a2) * exp(-e / 5.0) * 0.22 * vec3(1.0, 0.76, 0.52);
  col = 1.0 - (1.0 - col) * (1.0 - clamp(add, 0.0, 1.0));
  return mix(col, vec3(1.0), (1.0 - smoothstep(SUN_R * 0.8, SUN_R, gam)) * disc);
}

void main() {
  vec2 px = vec2(gl_FragCoord.x / uSize.x * W, (1.0 - gl_FragCoord.y / uSize.y) * H);
  vec3 d = normalize(vec3((px.x - CX) / FOCAL, (CY - px.y) / FOCAL, 1.0));
  vec3 col;
  if (px.y < CY) {
    col = sky(d, 1.0);
    vec2 P = d.xz * (9.0 / max(d.y, 0.004));
    P.x += uTime * 0.16;
    float cxn = (px.x - CX) / (0.3 * W);
    float cyn = (px.y - 420.0) / 280.0;
    float calm = 1.0 - 0.6 * exp(-cxn * cxn - cyn * cyn);
    float nearSun = exp(-acos(clamp(dot(d, SUN), -1.0, 1.0)) / 0.5);
    float fade = 1.0 - exp(-d.y * 16.0);
    float wx = fbm(P * 0.012, 3) - 0.5;
    vec2 a = vec2(P.x * 0.022 + wx * 0.9 + 7.3, P.y * 0.04 + wx * 0.5 + 2.1);
    float n = fbm(a, 6);
    float n2 = fbm(a + vec2(0.0, 0.16), 6);
    float dens = smoothstep(0.5, 0.74, n) * calm;
    float shade = clamp((n - n2) * 13.0 + 0.4, 0.0, 1.0);
    float thin = 1.0 - smoothstep(0.15, 0.7, dens);
    vec3 lit = mix(vec3(1.0, 0.9, 0.88), vec3(1.0, 0.95, 0.82), nearSun);
    vec3 cloud = mix(vec3(0.92, 0.9, 0.96), lit, clamp(shade * 0.75 + thin * 0.35, 0.0, 1.0));
    col = mix(col, cloud, clamp(dens * fade * 0.95, 0.0, 1.0));
    float nb = fbm(vec2(P.x * 0.006 + 40.0 + wx * 0.6, P.y * 0.02 + 17.0), 5);
    float densb = smoothstep(0.56, 0.86, nb) * (0.35 + 0.65 * calm);
    col = mix(col, mix(vec3(1.0, 0.9, 0.92), vec3(1.0, 0.95, 0.84), nearSun), clamp(densb * fade * 0.6, 0.0, 1.0));
    float prof = fbm(vec2(px.x / 150.0 + 91.0, 3.3), 4);
    float left = (1.0 - smoothstep(0.04 * W, 0.3 * W, px.x)) * smoothstep(0.0, 0.06 * W, px.x);
    float right = smoothstep(0.74 * W, 0.93 * W, px.x);
    float height = max(prof - 0.32, 0.0) * (left * 150.0 + right * 110.0);
    col = mix(col, vec3(0.7, 0.66, 0.84), smoothstep(0.0, 1.5, px.y - (CY - height)) * 0.62);
  } else {
    vec2 P = d.xz / max(-d.y, 0.0001);
    float foot = P.y * P.y / FOCAL * (W / uSize.x);
    float eps = 0.006 * (1.0 + P.y * 0.2);
    vec2 q = vec2(P.x * 1.7, P.y * 3.4);
    float h0 = sea(q, foot);
    float hx = sea(q + vec2(eps * 1.7, 0.0), foot);
    float hz = sea(q + vec2(0.0, eps * 3.4), foot);
    vec3 N = normalize(vec3(-(hx - h0) / eps * 0.2, 1.0, -(hz - h0) / eps * 0.2));
    float dn = dot(d, N);
    vec3 R = d - 2.0 * dn * N;
    R.y = max(R.y, 0.04);
    R = normalize(R);
    float rs = clamp(dot(R, SUN), 0.0, 1.0);
    float fres = clamp(0.02 + 0.98 * pow(1.0 - clamp(-dn, 0.0, 1.0), 5.0), 0.0, 1.0);
    float swell = 0.9 + 0.2 * fbm(vec2(P.x * 0.5, P.y * 0.9 - uTime * 0.06), 3);
    col = (vec3(0.39, 0.47, 0.75) * (1.0 - fres) + sky(R, 0.0) * fres) * swell + (pow(rs, 900.0) * 4.0 + pow(rs, 90.0) * 0.6) * vec3(1.0, 0.92, 0.72);
    col = mix(col, sky(normalize(vec3(d.x, 0.004, d.z)), 0.0), (1.0 - exp(-P.y / 42.0)) * 0.8);
    float wn = d.x / 0.2;
    col = 1.0 - (1.0 - clamp(col, 0.0, 1.0)) * (1.0 - exp(-wn * wn) * exp(d.y / 0.11) * 0.3 * vec3(1.0, 0.8, 0.52));
  }
  float bn = (px.y - CY) / 16.0;
  col = mix(col, vec3(1.0, 0.95, 0.86), exp(-bn * bn) * 0.3);
  col += (hash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) / 128.0;
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

(() => {
  "use strict";

  /* Company info */
  const INFO = {
    name: "여명티켓",
    kakao: "오픈채팅",
    hours: "365일 24시간 연중무휴",
  };

  const LINKS = {
    tel: "https://open.kakao.com/o/stojskvh",
    kakao: "https://open.kakao.com/o/stojskvh",
  };

  const root = document.documentElement;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));

  /* Info binding */
  $$("[data-info]").forEach((node) => {
    const value = INFO[node.dataset.info];
    if (value) node.textContent = value;
  });

  $$("[data-link]").forEach((node) => {
    const href = LINKS[node.dataset.link];
    if (href) node.setAttribute("href", href);
  });

  /* Tel notice */
  const telTip = document.createElement("div");
  const telText = document.createElement("p");
  const telCount = document.createElement("p");
  let telTimer = 0;
  let telTarget = null;

  telTip.className = "tel-tip";
  telTip.setAttribute("role", "status");
  telText.className = "tel-tip__text";
  telText.textContent = "지금은 전화 상담이 어렵습니다.";
  telCount.className = "tel-tip__count";
  telTip.append(telText, telCount);
  document.body.appendChild(telTip);

  const placeTelTip = () => {
    if (!telTarget) return;
    const rect = telTarget.getBoundingClientRect();
    const width = telTip.offsetWidth;
    const center = rect.left + rect.width / 2;
    const left = Math.min(Math.max(12, center - width / 2), window.innerWidth - width - 12);
    telTip.style.left = `${left}px`;
    telTip.style.top = `${Math.max(8, rect.top - telTip.offsetHeight - 14)}px`;
    telTip.style.setProperty("--tail", `${center - left}px`);
  };

  const closeTelTip = () => {
    window.clearInterval(telTimer);
    telTip.classList.remove("is-open");
    telTarget = null;
  };

  const openKakao = () => {
    const opened = window.open(LINKS.kakao, "_blank");
    if (opened) opened.opener = null;
    else window.location.href = LINKS.kakao;
  };

  document.addEventListener("click", (event) => {
    const link = event.target.closest("[data-link='tel']");
    if (!link) return;
    event.preventDefault();
    window.clearInterval(telTimer);
    telTarget = link;
    let left = 3;
    const tick = () => {
      if (left === 0) {
        closeTelTip();
        openKakao();
        return;
      }
      telCount.textContent = `${left}초 뒤 카카오톡 상담으로 연결합니다.`;
      left -= 1;
    };
    tick();
    telTip.classList.add("is-open");
    placeTelTip();
    telTimer = window.setInterval(tick, 1000);
  });

  window.addEventListener("scroll", placeTelTip, { passive: true });
  window.addEventListener("resize", placeTelTip);

  /* Scroll state */
  const header = $("[data-header]");
  const scrollTop = $("[data-scroll-top]");
  let ticking = false;

  const themeMeta = $('meta[name="theme-color"]');
  const rootStyle = window.getComputedStyle(root);
  const THEME = {
    top: rootStyle.getPropertyValue("--sky-top").trim(),
    page: rootStyle.getPropertyValue("--white").trim(),
  };

  const syncTheme = () => {
    const plain = root.classList.contains("is-scrolled") || root.classList.contains("is-menu-open");
    if (themeMeta) themeMeta.setAttribute("content", plain ? THEME.page : THEME.top);
  };

  const updateScroll = () => {
    const y = window.scrollY;
    if (header) header.classList.toggle("is-scrolled", y > 10);
    root.classList.toggle("is-scrolled", y > 10);
    syncTheme();
    if (scrollTop) scrollTop.classList.toggle("is-visible", y > window.innerHeight * 0.5);
    ticking = false;
  };

  window.addEventListener("scroll", () => {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(updateScroll);
  }, { passive: true });

  updateScroll();

  const toTop = () => window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });

  if (scrollTop) scrollTop.addEventListener("click", toTop);

  /* Menu */
  const menuToggle = $("[data-menu-toggle]");
  const menu = $("#menu");

  const setMenu = (open) => {
    if (!menuToggle || !menu) return;
    root.classList.toggle("is-menu-open", open);
    syncTheme();
    menuToggle.setAttribute("aria-expanded", String(open));
    menuToggle.setAttribute("aria-label", open ? "메뉴 닫기" : "메뉴 열기");
    menu.setAttribute("aria-hidden", String(!open));
    document.body.style.overflow = open ? "hidden" : "";
  };

  if (menuToggle) {
    menuToggle.addEventListener("click", () => setMenu(!root.classList.contains("is-menu-open")));
    window.matchMedia("(min-width: 769px)").addEventListener("change", (query) => {
      if (query.matches) setMenu(false);
    });
  }

  /* Same page link */
  document.addEventListener("click", (event) => {
    const link = event.target.closest("a[href]");
    if (!link || link.target === "_blank" || link.hash) return;
    if (link.origin !== window.location.origin || link.pathname !== window.location.pathname) return;
    event.preventDefault();
    setMenu(false);
    toTop();
  });

  /* Title lines */
  const isMobile = window.matchMedia("(max-width: 768px)").matches;

  const splitLines = (title) => {
    const lines = [[]];
    Array.from(title.childNodes).forEach((node) => {
      const hidden = node.nodeName === "BR" && node.classList.contains(isMobile ? "pc" : "mo");
      if (node.nodeName === "BR" && !hidden) {
        lines.push([]);
      } else if (!hidden) {
        lines[lines.length - 1].push(node);
      }
    });

    const filled = lines.filter((nodes) => nodes.some((node) => node.textContent.trim()));
    const base = Number(title.dataset.revealDelay || 0);
    title.textContent = "";

    filled.forEach((nodes, index) => {
      const line = document.createElement("span");
      line.className = "line";
      line.style.setProperty("--reveal-delay", `${base + index * 0.08}s`);
      nodes.forEach((node) => line.appendChild(node));
      title.appendChild(line);
      if (index < filled.length - 1) title.appendChild(document.createElement("br"));
    });
  };

  /* Reveal */
  const settle = (node) => {
    window.setTimeout(() => {
      node.removeAttribute("data-reveal");
      node.style.removeProperty("--reveal-delay");
    }, 3200);
  };

  const show = (node) => {
    node.classList.add("is-in");
    if (node.hasAttribute("data-reveal")) settle(node);
    if (node.hasAttribute("data-reveal-group")) {
      Array.from(node.children).forEach((child) => {
        child.classList.add("is-in");
        settle(child);
      });
    }
  };

  $$("[data-reveal='title']").forEach(splitLines);

  $$("[data-reveal-group]").forEach((group) => {
    Array.from(group.children).forEach((child, index) => {
      if (!child.hasAttribute("data-reveal")) child.setAttribute("data-reveal", group.dataset.revealGroup);
      child.style.setProperty("--reveal-delay", `${Math.min(index, 8) * 0.08}s`);
    });
  });

  $$("[data-reveal-delay]").forEach((node) => {
    if (node.dataset.reveal !== "title") node.style.setProperty("--reveal-delay", `${node.dataset.revealDelay}s`);
  });

  const targets = $$("[data-reveal], [data-reveal-group]").filter((node) => {
    const inGroup = node.parentElement && node.parentElement.hasAttribute("data-reveal-group");
    return !inGroup && !node.closest("[data-intro]");
  });

  if (reduced || !("IntersectionObserver" in window)) {
    targets.forEach(show);
  } else {
    const revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        show(entry.target);
        revealObserver.unobserve(entry.target);
      });
    }, { rootMargin: "0px 0px -12% 0px" });

    targets.forEach((node) => revealObserver.observe(node));
  }

  /* Intro */
  $$("[data-intro]").forEach((scope) => {
    const items = $$("[data-reveal], [data-reveal-group]", scope).filter((node) => {
      return !(node.parentElement && node.parentElement.hasAttribute("data-reveal-group"));
    });

    items.forEach((node, index) => {
      if (node.dataset.reveal !== "title" && !node.hasAttribute("data-reveal-delay")) {
        node.style.setProperty("--reveal-delay", `${index * 0.07}s`);
      }
    });

    window.setTimeout(() => items.forEach(show), 150);
  });

  /* Scene */
  const sceneCanvas = $("[data-scene]");

  if (sceneCanvas && !reduced && window.matchMedia("(min-width: 1025px)").matches) {
    const gl = sceneCanvas.getContext("webgl", { alpha: false, antialias: false });
    const compile = (type, source) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
    };
    const vertex = gl && compile(gl.VERTEX_SHADER, "attribute vec2 p;void main(){gl_Position=vec4(p,0.0,1.0);}");
    const fragment = gl && compile(gl.FRAGMENT_SHADER, SCENE_FRAG);
    const program = vertex && fragment && gl.createProgram();

    if (program) {
      gl.attachShader(program, vertex);
      gl.attachShader(program, fragment);
      gl.linkProgram(program);
    }

    if (program && gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const scene = sceneCanvas.closest(".scene");
      const size = gl.getUniformLocation(program, "uSize");
      const time = gl.getUniformLocation(program, "uTime");
      const PROBE = 24;
      let budget = 720000;
      let visible = true;
      let frames = 0;
      let first = 0;
      let last = 0;
      let slow = 0;
      let raf = 0;

      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

      const fit = () => {
        const width = sceneCanvas.clientWidth;
        const height = sceneCanvas.clientHeight;
        const ratio = Math.min(1, Math.sqrt(budget / (width * height)));
        sceneCanvas.width = Math.max(1, Math.round(width * ratio));
        sceneCanvas.height = Math.max(1, Math.round(height * ratio));
        gl.viewport(0, 0, sceneCanvas.width, sceneCanvas.height);
      };

      const stop = () => {
        window.cancelAnimationFrame(raf);
        sceneCanvas.classList.remove("is-live");
        scene.classList.remove("is-live");
      };

      const draw = (now) => {
        raf = window.requestAnimationFrame(draw);
        if (!visible || document.hidden) {
          last = 0;
          return;
        }
        if (frames >= PROBE && now - last < 30) return;
        if (!first) first = now;
        if (frames > 0 && frames < PROBE && last) slow += now - last;
        last = now;
        gl.uniform2f(size, sceneCanvas.width, sceneCanvas.height);
        gl.uniform1f(time, (now - first) / 1000);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        frames += 1;
        if (frames === 2) {
          sceneCanvas.classList.add("is-live");
          scene.classList.add("is-live");
        }
        if (frames === PROBE && slow / (PROBE - 1) > 40) {
          if (budget > 300000) {
            budget = 280000;
            frames = 2;
            slow = 0;
            fit();
          } else {
            stop();
          }
        }
      };

      fit();
      window.addEventListener("resize", fit);
      sceneCanvas.addEventListener("webglcontextlost", stop);
      if ("IntersectionObserver" in window) {
        new IntersectionObserver(([entry]) => {
          visible = entry.isIntersecting;
        }).observe(scene);
      }
      raf = window.requestAnimationFrame(draw);
    }
  }

  /* Rail */
  const railTargets = $$("main > [data-rail]");

  if (railTargets.length > 2 && "IntersectionObserver" in window) {
    const STEP = 28;
    const rail = document.createElement("nav");
    const track = document.createElement("div");
    const fill = document.createElement("span");
    const sun = document.createElement("span");
    const list = document.createElement("ol");

    rail.className = "rail";
    rail.setAttribute("aria-label", "현재 섹션");
    track.className = "rail__track";
    fill.className = "rail__fill";
    sun.className = "rail__sun";
    list.className = "rail__list";
    track.append(fill, sun);

    const items = railTargets.map((section) => {
      const item = document.createElement("li");
      const button = document.createElement("button");
      const label = document.createElement("span");
      button.type = "button";
      button.className = "rail__item";
      button.setAttribute("aria-label", section.dataset.rail);
      label.className = "rail__label";
      label.textContent = section.dataset.rail;
      button.appendChild(label);
      button.addEventListener("click", () => {
        section.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
      });
      item.appendChild(button);
      list.appendChild(item);
      return button;
    });

    const activate = (position) => {
      items.forEach((button, order) => button.setAttribute("aria-current", order === position ? "true" : "false"));
      rail.style.setProperty("--at", `${(position + 0.5) * STEP}px`);
      rail.classList.toggle("is-dark", railTargets[position].classList.contains("section--night"));
      rail.classList.add("is-on");
    };

    rail.append(track, list);
    document.body.appendChild(rail);

    const lead = $("main > section");
    const railObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        if (entry.target === lead && !lead.hasAttribute("data-rail")) rail.classList.remove("is-on");
        else activate(railTargets.indexOf(entry.target));
      });
    }, { rootMargin: "-50% 0px -50% 0px" });

    railTargets.forEach((section) => railObserver.observe(section));
    if (lead && !lead.hasAttribute("data-rail")) railObserver.observe(lead);
  }

  /* Count up */
  const runCount = (node) => {
    const target = Number(node.dataset.count);
    const decimals = (node.dataset.count.split(".")[1] || "").length;
    const started = performance.now();
    const duration = 1600;

    const frame = (now) => {
      const progress = Math.min(1, (now - started) / duration);
      const eased = 1 - Math.pow(1 - progress, 4);
      node.textContent = (target * eased).toLocaleString("ko-KR", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      });
      if (progress < 1) window.requestAnimationFrame(frame);
    };

    window.requestAnimationFrame(frame);
  };

  if (!reduced && "IntersectionObserver" in window) {
    const countObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        runCount(entry.target);
        countObserver.unobserve(entry.target);
      });
    }, { rootMargin: "0px 0px -12% 0px" });

    $$("[data-count]").forEach((node) => countObserver.observe(node));
  }

  /* Board */
  if (!reduced && "IntersectionObserver" in window) {
    const boardObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-rolled");
        boardObserver.unobserve(entry.target);
      });
    }, { rootMargin: "0px 0px -12% 0px" });

    $$(".board").forEach((board) => {
      $$(".board__cell", board).forEach((cell, index) => {
        const steps = 10 + Number(cell.textContent);
        const roll = document.createElement("span");
        roll.className = "board__roll";
        roll.style.setProperty("--steps", String(steps));
        roll.style.transitionDelay = `${index * 0.06}s`;
        for (let step = 0; step <= steps; step += 1) {
          const face = document.createElement("span");
          face.className = "board__face";
          face.textContent = String(step % 10);
          roll.appendChild(face);
        }
        cell.textContent = "";
        cell.appendChild(roll);
      });
      const value = document.createElement("span");
      value.className = "u-hidden";
      value.textContent = board.getAttribute("aria-label") || "";
      board.appendChild(value);
      board.classList.add("is-built");
      boardObserver.observe(board);
    });
  }

  /* Consult bar */
  $$("[data-consult]").forEach((consult) => {
    const seg = $(".seg", consult);
    const limit = $("[data-consult-limit]", consult);
    if (!seg || !limit) return;

    const buttons = $$(".seg__btn", seg);

    const moveThumb = () => {
      const active = buttons.find((button) => button.getAttribute("aria-checked") === "true");
      if (!active) return;
      seg.style.setProperty("--thumb-x", `${active.offsetLeft}px`);
      seg.style.setProperty("--thumb-w", `${active.offsetWidth}px`);
    };

    seg.addEventListener("click", (event) => {
      const button = event.target.closest(".seg__btn");
      if (!button || button.getAttribute("aria-checked") === "true") return;
      buttons.forEach((other) => other.setAttribute("aria-checked", String(other === button)));
      moveThumb();
      limit.textContent = button.dataset.limit;
      const value = limit.parentElement;
      value.classList.remove("is-swap");
      void value.offsetWidth;
      value.classList.add("is-swap");
    });

    seg.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
      const index = buttons.indexOf(document.activeElement);
      if (index < 0) return;
      const next = buttons[(index + (event.key === "ArrowRight" ? 1 : buttons.length - 1)) % buttons.length];
      next.focus();
      next.click();
    });

    window.addEventListener("resize", moveThumb);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(moveThumb);
    moveThumb();
  });

  /* Marquee */
  $$("[data-marquee]").forEach((track) => {
    const wrap = track.parentElement;
    if (reduced || !track.animate) {
      wrap.classList.add("is-static");
      return;
    }

    const originals = Array.from(track.children);
    originals.forEach((item) => {
      const clone = item.cloneNode(true);
      clone.setAttribute("aria-hidden", "true");
      track.appendChild(clone);
    });

    const shift = track.children[originals.length].offsetLeft - originals[0].offsetLeft;
    track.animate(
      [{ transform: "translateX(0)" }, { transform: `translateX(${-shift}px)` }],
      {
        duration: (shift / 36) * 1000,
        iterations: Infinity,
        direction: track.dataset.marquee === "reverse" ? "reverse" : "normal",
      }
    );

  });

  /* Accordion */
  const setAccItem = (item, open) => {
    item.classList.toggle("is-open", open);
    $(".acc__btn", item).setAttribute("aria-expanded", String(open));
  };

  $$("[data-acc]").forEach((acc) => {
    acc.addEventListener("click", (event) => {
      const button = event.target.closest(".acc__btn");
      if (!button) return;
      const item = button.closest(".acc__item");
      const open = !item.classList.contains("is-open");
      $$(".acc__item.is-open", acc).forEach((other) => setAccItem(other, false));
      setAccItem(item, open);
    });
  });

  /* Review filter */
  const filter = $("[data-filter]");

  if (filter) {
    const items = $$("[data-kind]");
    const count = $("[data-filter-count]");

    filter.addEventListener("click", (event) => {
      const chip = event.target.closest(".chip");
      if (!chip) return;
      const kind = chip.dataset.filterKind;
      let visible = 0;

      $$(".chip", filter).forEach((other) => other.setAttribute("aria-pressed", String(other === chip)));

      items.forEach((item) => {
        const match = kind === "all" || item.dataset.kind === kind;
        item.hidden = !match;
        if (match) visible += 1;
      });

      if (count) count.textContent = String(visible);
    });
  }

  /* Float */
  const floatBox = document.createElement("div");
  const floatIcon = (shape) => `<span class="float__icon" aria-hidden="true"><svg class="icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${shape}"/></svg></span>`;
  const floatItems = [
    ["kakao", "카톡 상담", true, "M12 3.4c-5.25 0-9.5 3.3-9.5 7.37 0 2.6 1.75 4.9 4.4 6.2l-.9 3.3c-.1.36.3.65.62.44l3.95-2.6c.47.05.95.08 1.43.08 5.25 0 9.5-3.3 9.5-7.42S17.25 3.4 12 3.4z"],
    ["tel", "전화 상담", false, "M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z"],
  ];

  floatBox.className = "float";
  floatItems.forEach(([kind, label, talk, shape]) => {
    const link = document.createElement("a");
    link.className = "float__btn";
    if (talk) link.classList.add("float__btn--kakao");
    link.href = LINKS[kind];
    link.dataset.link = kind;
    link.setAttribute("aria-label", label);
    if (kind === "kakao") {
      link.target = "_blank";
      link.rel = "noopener";
    }
    link.innerHTML = `${floatIcon(shape)}<span class="float__label">${label}</span>`;
    floatBox.appendChild(link);
  });
  document.body.appendChild(floatBox);

  const floatAnchor = $("[data-dock-anchor]");

  if (floatAnchor && "IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      floatBox.classList.toggle("is-visible", !entry.isIntersecting);
    }).observe(floatAnchor);
  } else {
    floatBox.classList.add("is-visible");
  }

  /* Dock */
  const dock = $("[data-dock]");
  const dockAnchor = $("[data-dock-anchor]");

  if (dock) {
    if (dockAnchor && "IntersectionObserver" in window) {
      new IntersectionObserver(([entry]) => {
        dock.classList.toggle("is-visible", !entry.isIntersecting);
      }).observe(dockAnchor);
    } else {
      dock.classList.add("is-visible");
    }
  }

  /* Keyboard */
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") setMenu(false);
  });
})();
