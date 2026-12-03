// The one script of the site. It runs inline, at the end of the body, on every page. Without it the
// page is complete: the drift, the breathing, the pulse and the spinning discs are CSS.
//
// The top bar: --sp is how far the page is read, is-scrolled shows the knob of that line, is-hidden
// takes the bar away on the way down and brings it back on the way up.
// The discs: their spin never stops; scrolling, and quick pointer moves, push its rate up like a
// hand on a record, and it eases back to 1.
// The hood: the pointer (or, with none, the scroll position) writes a target --px/--py and an
// influence --k, and the bars rise by --b1 to --b3. Letting go writes --k 0, and CSS eases back.
(function () {
  var d = document;
  var w = window;
  var root = d.documentElement;
  var bar = d.querySelector(".topbar");
  var bg = d.querySelector(".hoodbg");
  var still = w.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = w.matchMedia("(pointer: fine)").matches && w.innerWidth > 720;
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
  function turn() {
    if (!anims) {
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

  w.addEventListener(
    "scroll",
    function () {
      var y = w.scrollY;
      var moved = y - last;
      if (bar) {
        set(bar, "sp", Math.min(100, (y / Math.max(1, root.scrollHeight - root.clientHeight)) * 100) + "%");
        bar.classList.toggle("is-scrolled", y > 8);
        // Counted from where the bar last answered, so many small steps add up like one big one.
        if (Math.abs(y - turned) > 6 || y < 97) {
          bar.classList.toggle("is-hidden", y > turned && y > 96);
          turned = y;
        }
      }
      last = y;
      if (!bg || still) return;
      push(Math.abs(moved) * 0.1);
      if (fine) return;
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

  if (!bg || still || !fine) return;
  var hero = bg.parentNode;
  hero.addEventListener(
    "pointermove",
    function (e) {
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
  hero.addEventListener("pointerleave", rest);
})();
