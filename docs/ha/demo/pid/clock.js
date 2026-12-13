// The demo's clock: Date starts at the recorded moment and ticks on from there. demo.html sets DEMO_OFFSET (ms) before
// loading the panel; the panel's iframe takes its parent's, so both windows show the same time.
(function () {
  let off = window.DEMO_OFFSET;
  try { if (off == null && window.parent !== window) off = window.parent.DEMO_OFFSET; } catch (_) {}
  if (!off) return;
  const Real = Date;
  class DemoDate extends Real {
    constructor(...a) { if (a.length === 0) super(Real.now() + off); else super(...a); }
    static now() { return Real.now() + off; }
  }
  window.Date = DemoDate;
})();
