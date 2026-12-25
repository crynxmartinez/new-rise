// Keep the original controls and handlers across rotations, including their
// unlock state, quest counters, and live merchant and worker information.
export function phoneControls(refresh) {
  const byId = (id) => document.getElementById(id);
  const layout = matchMedia(
    "(max-width: 770px), (max-height: 540px) and (max-width: 1100px)",
  );
  const drawer = byId("farmDrawer"),
    top = byId("phoneTop"),
    quick = byId("phoneQuick");
  const homes = new Map();
  const move = (parent, ids) => {
    for (const id of ids) {
      const button = byId(id);
      const home = document.createComment(id);
      button.before(home);
      homes.set(button, home);
      parent.append(button);
    }
  };
  const close = () => {
    if (drawer.hidePopover) {
      if (drawer.matches(":popover-open")) drawer.hidePopover();
    } else drawer.hidden = true;
  };
  if (!drawer.showPopover) {
    drawer.dataset.fallback = "";
    drawer.hidden = true;
    byId("farmMenu").onclick = () => {
      drawer.hidden = false;
    };
  }
  drawer.addEventListener("click", (e) => {
    if (e.target === drawer || e.target.closest("button")) close();
  });
  // The menu button is a native popover trigger. Escape must not cancel a
  // selected tool underneath an open menu.
  window.addEventListener(
    "keydown",
    (e) => {
      if (
        drawer.showPopover ? drawer.matches(":popover-open") : !drawer.hidden
      ) {
        if (e.key === "Escape") close();
        e.stopImmediatePropagation();
      }
    },
    true,
  );
  function arrange() {
    const small = layout.matches;
    top.hidden = quick.hidden = byId("phoneLevel").hidden = !small;
    if (small) {
      move(top, ["home", "resources", "journal", "quests", "mail"]);
      move(quick, ["animals", "crew"]);
      move(byId("farmLinks"), [
        "manager",
        "utilities",
        "farmGuide",
        "place",
        "demolish",
        "map",
        "social",
        "trader",
        "saveFarm",
        "settings",
      ]);
    } else {
      close();
      for (const [button, home] of homes) home.replaceWith(button);
      homes.clear();
    }
  }
  const layoutChanged = () => {
    arrange();
    refresh();
  };
  if (layout.addEventListener) layout.addEventListener("change", layoutChanged);
  else layout.addListener(layoutChanged);
  arrange();
}

// Capture the second finger before the normal tool drag can use it. Keep
// both fingers captured until release to avoid an accidental tap or stroke.
export function touchCamera(canvas, finish, move) {
  const fingers = new Map();
  let pinch = false;
  function measure() {
    const [a, b] = fingers.values();
    return {
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      d: Math.max(8, Math.hypot(a.x - b.x, a.y - b.y)),
    };
  }
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (e.pointerType !== "touch") return;
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (fingers.size < 2 && !pinch) return;
      if (window.PointerEvent) canvas.setPointerCapture?.(e.pointerId);
      if (!pinch) finish();
      pinch = true;
      e.stopImmediatePropagation();
    },
    true,
  );
  canvas.addEventListener(
    "pointermove",
    (e) => {
      if (!fingers.has(e.pointerId)) return;
      const before = fingers.size === 2 && measure();
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (!pinch) return;
      if (before) {
        const after = measure();
        move(before, after, after.d / before.d);
      }
      e.stopImmediatePropagation();
    },
    true,
  );
  function release(e) {
    if (!fingers.delete(e.pointerId) || !pinch) return;
    e.stopImmediatePropagation();
    if (!fingers.size) pinch = false;
  }
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
    canvas.addEventListener(type, release, true);
}
