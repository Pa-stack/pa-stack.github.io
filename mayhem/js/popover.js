/**
 * Popover system for MayhemTool.
 *
 * Reads tooltip data from window.__TOOLTIPS (set by the template)
 * and shows a rich popover on hover for any element with a
 * `data-tooltip` attribute whose value matches a key in the map.
 *
 * For champion cards (matchups / counters) the popover is built
 * from `data-champ-*` attributes instead.
 */
(function () {
  "use strict";

  const TOOLTIPS = window.__TOOLTIPS || {};
  const OFFSET = 12;            // px gap between cursor and popover
  const SHOW_DELAY = 180;       // ms before showing
  const HIDE_DELAY = 120;       // ms before hiding

  /* ── Create the popover element ────────────────────────────── */
  const popover = document.createElement("div");
  popover.id = "tt-popover";
  popover.setAttribute("aria-hidden", "true");
  document.body.appendChild(popover);

  let showTimer = null;
  let hideTimer = null;
  let currentTarget = null;

  /* ── Positioning ───────────────────────────────────────────── */
  function positionPopover(e) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rect = popover.getBoundingClientRect();

    let x = e.clientX + OFFSET;
    let y = e.clientY + OFFSET;

    // Flip left if overflowing right
    if (x + rect.width > vw - 8) x = e.clientX - rect.width - OFFSET;
    // Flip up if overflowing bottom
    if (y + rect.height > vh - 8) y = e.clientY - rect.height - OFFSET;

    // Clamp
    x = Math.max(4, Math.min(x, vw - rect.width - 4));
    y = Math.max(4, Math.min(y, vh - rect.height - 4));

    popover.style.left = x + "px";
    popover.style.top = y + "px";
  }

  /* ── Build content ─────────────────────────────────────────── */

  /** Fix lazy-loaded images: swap data-src → src, drop base64 placeholders. */
  function fixLazyImages(html) {
    return html
      .replace(/\ssrc="data:image[^"]*"/g, "")
      .replace(/\sdata-src="/g, ' src="');
  }

  function buildContent(el) {
    // 1) data-tooltip → window.__TOOLTIPS
    const tid = el.getAttribute("data-tooltip");
    if (tid && TOOLTIPS[tid]) {
      const t = TOOLTIPS[tid];
      if (t.html) return fixLazyImages(t.html);
    }

    // 2) Champion card (matchup / counter / champion grid)
    const champName = el.getAttribute("data-champ-name");
    if (champName) {
      const img = el.getAttribute("data-champ-image") || "";
      const title = el.getAttribute("data-champ-title") || "";
      const winDiff = el.getAttribute("data-champ-windiff") || "";
      let html = `<div class="tt-champ">`;
      if (img) html += `<img src="${img}" alt="${champName}" class="tt-champ-img">`;
      html += `<div class="tt-champ-info"><strong>${champName}</strong>`;
      if (title) html += `<span class="tt-champ-title">${title}</span>`;
      if (winDiff) {
        const cls = winDiff.startsWith("-") ? "negative" : "positive";
        html += `<span class="tt-stat ${cls}">Win diff: ${winDiff}</span>`;
      }
      html += `</div></div>`;
      return html;
    }

    // 3) Fallback: title / alt text
    const fallback = el.getAttribute("title") || el.querySelector("img")?.alt;
    if (fallback) return `<div class="tt-simple">${fallback}</div>`;

    return null;
  }

  /* ── Show / hide ───────────────────────────────────────────── */
  function show(el, e) {
    clearTimeout(hideTimer);
    if (currentTarget === el && popover.classList.contains("visible")) {
      positionPopover(e);
      return;
    }
    clearTimeout(showTimer);
    showTimer = setTimeout(() => {
      const html = buildContent(el);
      if (!html) return;
      popover.innerHTML = html;
      popover.classList.add("visible");
      popover.setAttribute("aria-hidden", "false");
      currentTarget = el;
      positionPopover(e);
    }, SHOW_DELAY);
  }

  function hide() {
    clearTimeout(showTimer);
    hideTimer = setTimeout(() => {
      popover.classList.remove("visible");
      popover.setAttribute("aria-hidden", "true");
      currentTarget = null;
    }, HIDE_DELAY);
  }

  /* ── Delegation ────────────────────────────────────────────── */
  function findHoverable(target) {
    // Walk up from target to find the nearest hoverable element
    let el = target;
    while (el && el !== document.body) {
      if (
        el.hasAttribute("data-tooltip") ||
        el.hasAttribute("data-champ-name")
      ) {
        return el;
      }
      el = el.parentElement;
    }
    return null;
  }

  document.addEventListener("mouseover", (e) => {
    const el = findHoverable(e.target);
    if (el) show(el, e);
  });

  document.addEventListener("mousemove", (e) => {
    if (!currentTarget) return;
    const el = findHoverable(e.target);
    if (el === currentTarget) positionPopover(e);
    else if (!el) hide();
  });

  document.addEventListener("mouseout", (e) => {
    const el = findHoverable(e.relatedTarget);
    if (!el || el !== currentTarget) hide();
  });

  // Hide on scroll / resize to prevent stale position
  window.addEventListener("scroll", hide, { passive: true });
  window.addEventListener("resize", hide, { passive: true });
})();
