// Turns the plain list of pages in index.html into a page-turning book.
// Page turns come from page-flip (vendor/); this file adds the layout,
// the time strip and the fold-out pages.
(() => {
  const $ = (id) => document.getElementById(id);
  const root = document.documentElement;
  const book = $("book"), table = $("table"), stage = $("stage"), flap = $("flap");
  const pages = [...book.querySelectorAll(".page")];
  const RATIO = 900 / 1273;
  const FOLD_MS = 750;
  const still = matchMedia("(prefers-reduced-motion: reduce)");

  if (!window.St?.PageFlip) return; // library missing: leave the plain page as it is

  // Take the words before the book starts moving things around.
  pages.forEach((page) => {
    const li = document.createElement("li");
    const a = document.createElement("a");
    const p = document.createElement("p");
    a.href = "#" + page.dataset.slug;
    a.textContent = page.dataset.title;
    p.textContent = [...page.querySelectorAll("img")].map((i) => i.alt).join(" ");
    li.append(a, p);
    $("text-list").append(li);
  });
  const foldouts = pages.map((page) => {
    const img = page.querySelector(".foldout");
    img?.remove();
    return img;
  });

  root.classList.add("reader");
  for (const id of ["links", "again", "status", "controls"]) $(id).hidden = false;

  const buttons = pages.map((page, i) => {
    const b = document.createElement("button");
    const thumb = document.createElement("span");
    const src = page.querySelector("img")?.getAttribute("src");
    b.type = "button";
    b.setAttribute("aria-label", page.dataset.title);
    thumb.className = "thumb";
    if (src) thumb.style.backgroundImage = `url("${src.replace(".webp", "-thumb.webp")}")`;
    b.append(thumb, page.dataset.label);
    b.onclick = () => go(i);
    $("strip").append(b);
    return b;
  });

  // ---- Layout: one page on tall screens, two side by side on wide ones ----
  let spread = false, pageW = 0, pageH = 0;

  function measure() {
    const css = getComputedStyle(stage);
    const w = stage.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
    const h = stage.clientHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom);
    spread = w > h * 1.1;
    pageH = Math.floor(Math.min(h, w / (spread ? 2 : 1) / RATIO));
    pageW = Math.floor(pageH * RATIO);
    book.style.width = pageW * (spread ? 2 : 1) + "px";
    book.style.height = pageH + "px";
  }

  const fromHash = () => pages.findIndex((p) => "#" + p.dataset.slug === location.hash);
  let current = Math.max(0, fromHash());
  let turned = false;
  let unfolded = false;

  measure();
  const flip = new St.PageFlip(book, {
    width: 900, height: 1273, size: "stretch",
    minWidth: 1, maxWidth: 4000, minHeight: 1, maxHeight: 6000,
    autoSize: false, showCover: true, startPage: current,
    flippingTime: 700, maxShadowOpacity: 0.35, mobileScrollSupport: true,
  });
  const setMode = () => { flip.getSettings().minWidth = spread ? 1 : 100000; };
  setMode();
  flip.loadFromHTML(pages);
  book.style.minWidth = book.style.minHeight = "0";

  // Pages in view, left to right. Cover and back cover sit alone.
  function visible() {
    if (!spread || current === 0 || current === pages.length - 1) return [current];
    const left = current % 2 ? current : current - 1;
    return [left, left + 1];
  }

  function show() {
    const seen = visible();
    const last = seen[seen.length - 1];
    buttons.forEach((b, i) =>
      seen.includes(i) ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
    const strip = $("strip"), b = buttons[seen[0]];
    strip.scrollTo({
      left: b.offsetLeft - strip.offsetLeft - strip.clientWidth / 2 + b.offsetWidth * seen.length / 2,
      behavior: still.matches ? "auto" : "smooth",
    });

    $("prev").disabled = seen[0] === 0;
    $("next").disabled = last === pages.length - 1;
    if (turned) $("status").textContent = seen.map((i) => pages[i].dataset.title).join(" / ");

    const f = seen.find((i) => foldouts[i]);
    $("unfold").hidden = f === undefined;
    if (f !== undefined) {
      const img = foldouts[f];
      const x = seen.indexOf(f) * pageW;
      flap.style.left = x + "px";
      flap.style.width = pageW + "px";
      flap.style.height = pageW * img.height / img.width + "px";
      if (flap.firstChild !== img) flap.replaceChildren(img);
      $("unfold").style.left = x + pageW / 2 + "px";
    }
    place();
  }

  // Centre the cover on wide screens; shrink to fit when a page is unfolded.
  function place() {
    let x = 0, scale = 1;
    if (spread && current === 0) x = -pageW / 2;
    if (spread && current === pages.length - 1) x = pageW / 2;
    if (unfolded) {
      const room = stage.clientHeight - 60; // leaves space for "Fold back up"
      const full = pageH + flap.offsetHeight;
      scale = Math.min(1, room / full);
      table.style.transform =
        `translateY(${stage.getBoundingClientRect().top + 6 - baseTop()}px) scale(${scale})`;
    } else {
      table.style.transform = x ? `translateX(${x}px)` : "";
    }
    $("unfold").style.scale = 1 / scale;
  }
  // Where the table's top edge sits with no transform applied.
  const baseTop = () => stage.getBoundingClientRect().top + table.offsetTop - stage.offsetTop;

  // ---- Fold-outs ----
  let foldTimer;
  function fold(open) {
    if (open === unfolded) return;
    unfolded = open;
    clearTimeout(foldTimer);
    flap.hidden = false;
    flap.getBoundingClientRect(); // so the transition starts from the folded state
    root.classList.toggle("unfolded", open);
    $("unfold").textContent = open ? "Fold back up" : "Unfold";
    $("unfold").style.top = open ? pageH + flap.offsetHeight + "px" : "";
    place();
    if (!open) foldTimer = setTimeout(() => { flap.hidden = true; }, still.matches ? 0 : FOLD_MS);
  }
  $("unfold").onclick = () => fold(!unfolded);
  flap.onclick = () => fold(false);

  // ---- Turning pages ----
  let waiting;
  function go(target) {
    clearTimeout(waiting);
    target = Math.max(0, Math.min(pages.length - 1, target));
    if (visible().includes(target)) return;
    if (unfolded) {
      fold(false);
      waiting = setTimeout(() => go(target), still.matches ? 0 : FOLD_MS);
      return;
    }
    if (still.matches) flip.turnToPage(target);
    else flip.flip(target);
  }
  const next = () => go(visible().at(-1) + 1);
  const prev = () => go(visible()[0] - 1);

  flip.on("flip", ({ data }) => {
    if (data !== current) turned = true;
    current = data;
    show();
    const slug = pages[current].dataset.slug;
    try { history.replaceState(null, "", current ? "#" + slug : location.pathname + location.search); } catch {}
  });
  flip.on("changeState", ({ data }) => {
    // Hide the Unfold button while a page is moving underneath it.
    $("unfold").style.visibility = data === "read" || data === "fold_corner" ? "" : "hidden";
  });

  $("next").onclick = next;
  $("prev").onclick = prev;
  $("again").onclick = () => go(0);
  addEventListener("hashchange", () => { const i = fromHash(); if (i >= 0) go(i); });
  addEventListener("keydown", (e) => {
    if (document.querySelector("dialog[open]") || e.altKey || e.ctrlKey || e.metaKey) return;
    const onButton = e.target.closest?.("button, a");
    if (e.key === "ArrowRight" || e.key === "PageDown") next();
    else if (e.key === "ArrowLeft" || e.key === "PageUp") prev();
    else if (e.key === " " && !onButton) e.shiftKey ? prev() : next();
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(pages.length - 1);
    else if (e.key === "Escape" && unfolded) fold(false);
    else return;
    e.preventDefault();
  });

  // Two fingers mean zoom, not a page turn; and once zoomed in, one finger pans.
  book.addEventListener("touchstart", (e) => {
    if (e.touches.length > 1 || (window.visualViewport?.scale ?? 1) > 1.05) {
      flip.getUI().touchPoint = null;
      flip.isUserTouch = false;
      e.stopPropagation();
    }
  }, { capture: true, passive: true });

  // ---- Text version and original photos ----
  for (const id of ["text", "sources"]) {
    const dialog = $(id);
    $("open-" + id).onclick = () => dialog.showModal();
    $("close-" + id).onclick = () => dialog.close();
    // A click on the backdrop, or on a link to a page, closes it.
    dialog.onclick = (e) => { if (e.target === dialog || e.target.closest("a")) dialog.close(); };
  }

  // ---- Resizing and rotating ----
  let lastSize = "";
  new ResizeObserver(() => {
    const size = stage.clientWidth + "x" + stage.clientHeight;
    if (size === lastSize) return;
    lastSize = size;
    if (unfolded) { fold(false); flap.hidden = true; }
    measure();
    setMode();
    flip.update();
    show();
  }).observe(stage);

  if (!matchMedia("(pointer: coarse)").matches) $("status").textContent = "Drag a corner, click, or use the arrow keys to turn the page";
  show();
})();
