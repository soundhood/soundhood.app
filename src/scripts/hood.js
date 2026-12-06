// The one script of the site. It runs inline, at the end of the body, on every page. Without it the
// page is complete: the drift, the breathing, the pulse and the spinning discs are CSS.
//
// The top bar: is-hidden takes it away on the way down and brings it back on the way up.
// The discs: their spin never stops; scrolling, and quick pointer moves, push its rate up like a
// hand on a record, and it eases back to 1.
// The hood: the pointer (or, with none, the scroll position) writes a target --px/--py and an
// influence --k, and the bars rise by --b1 to --b3. Letting go writes --k 0, and CSS eases back.
// Which of the two drives it is asked again at every event, not once when the page loads: a window
// can be widened past phone width, or narrowed, and less motion asked for, with the page open.
(function () {
  var d = document;
  var w = window;
  var bar = d.querySelector(".topbar");
  var bg = d.querySelector(".hoodbg");
  var still = w.matchMedia("(prefers-reduced-motion: reduce)");
  var fine = w.matchMedia("(pointer: fine)");
  // The phone layout's own query (site.css), so the hood follows the pointer wherever the page does not.
  var narrow = w.matchMedia("(max-width: 720px)");
  var mode = now();
  var last = w.scrollY;
  var turned = last;
  var rate = 1;
  var easing = 0;
  var anims, idle, lx, ly;

  function set(el, name, value) {
    el.style.setProperty("--" + name, value);
  }
  // All three are worked out before any is written, so the browser measures the page once.
  function bars(f) {
    [0, 1, 2].map(f).forEach(function (v, i) {
      set(bg, "b" + (i + 1), v.toFixed(3));
    });
  }
  // The discs' animations are looked up again when there are none or they have ended: hiding the
  // hood (less motion, forced colours, paper) ends them, and showing it again makes new ones.
  function turn() {
    if (!anims || !anims.length || anims[0].playState == "idle") {
      anims = [];
      bg.querySelectorAll(".disc,.disc-spin").forEach(function (disc) {
        anims = anims.concat(disc.getAnimations());
      });
    }
    anims.forEach(function (a) {
      a.playbackRate = rate;
    });
  }
  function ease() {
    rate = 1 + (rate - 1) * 0.94;
    easing = rate > 1.02;
    if (easing) w.requestAnimationFrame(ease);
    else rate = 1;
    turn();
  }
  function push(amount) {
    rate = Math.min(16, Math.max(rate, 1 + amount));
    turn();
    if (!easing) easing = w.requestAnimationFrame(ease);
  }
  function rest() {
    set(bg, "k", 0);
    bars(function () {
      return 1;
    });
  }
  // Moves the spot to x, y inside the background.
  function aim(x, y) {
    set(bg, "px", x + "px");
    set(bg, "py", y + "px");
    set(bg, "k", 1);
  }
  function box(selector) {
    return bg.querySelector(selector).getBoundingClientRect();
  }
  // What drives the hood: 0 nothing (less motion), 1 the scroll position, 2 the pointer.
  function now() {
    return still.matches ? 0 : fine.matches && !narrow.matches ? 2 : 1;
  }
  // The mode now. When it has changed the hood is let go, a letting go the scroll had planned is
  // dropped (it would take the spot from the pointer), and the last pointer position is forgotten (the
  // first move would otherwise push the discs by the whole way since).
  function drive() {
    var m = now();
    if (m !== mode) {
      mode = m;
      lx = undefined;
      clearTimeout(idle);
      rest();
    }
    return m;
  }

  w.addEventListener(
    "scroll",
    function () {
      var y = w.scrollY;
      var moved = y - last;
      if (bar) {
        // Counted from where the bar last answered, so many small steps add up like one big one.
        if (Math.abs(y - turned) > 6 || y < 97) {
          bar.classList.toggle("is-hidden", y > turned && y > 96);
          turned = y;
        }
      }
      last = y;
      if (!bg || !drive()) return;
      push(Math.abs(moved) * 0.1);
      if (mode > 1) return;
      var r = bg.getBoundingClientRect();
      var h = box(".hood-base");
      var t = Math.max(0, Math.min(1, y / 720));
      var angle = Math.PI * (1 - t);
      var radius = h.width * 0.3125;
      aim(h.left + h.width / 2 - r.left + radius * Math.cos(angle), h.top + h.height / 2 - r.top - radius * Math.sin(angle) * 0.9);
      bars(function (i) {
        return 1 + 0.45 * Math.max(0, Math.sin(t * 9.4 + i * 2.1));
      });
      clearTimeout(idle);
      idle = setTimeout(rest, 900);
    },
    { passive: true },
  );

  if (!bg) return;
  var hero = bg.parentNode;
  // A change of the window, the pointer or less motion counts at once, not at the next event, which
  // may be far off (less motion is turned on in the system's settings). onchange, as a browser
  // without these events (Safari before 14) just keeps the property.
  still.onchange = fine.onchange = narrow.onchange = drive;
  hero.addEventListener(
    "pointermove",
    function (e) {
      if (drive() < 2) return;
      var r = bg.getBoundingClientRect();
      var x = e.clientX - r.left;
      var y = e.clientY - r.top;
      if (lx !== undefined) push((Math.abs(x - lx) + Math.abs(y - ly)) * 0.02);
      lx = x;
      ly = y;
      var reach = Math.max(160, r.width * 0.14);
      bars(function (i) {
        var b = box(".hood-base .bar-" + (i + 1));
        var far = (x - (b.left + b.width / 2 - r.left)) / reach;
        return 1 + 0.55 * Math.max(0, 1 - far * far) * (y < b.bottom - r.top ? 1 : 0.4);
      });
      aim(x, y);
    },
    { passive: true },
  );
  hero.addEventListener("pointerleave", function () {
    if (drive() > 1) rest();
  });
})();
