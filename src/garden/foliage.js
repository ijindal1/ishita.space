const {sin, cos, exp, min, max, PI} = Math;

// All distances are in flower-head units. The throat of the stem passes
// through the petal hinge, with the receptacle just inside the cup.
export function foliage(surface, seed, length, lean) {
  const hero = seed === 7;
  const phase = seed * 2.399963;
  const bow = hero ? .030 : .103 * sin(phase);
  const thickness = hero ? .027 : .028 + .003 * cos(phase);
  const centreX = t => -lean * length * t + bow * sin(PI * t);
  const centreZ = t => .038 * cos(phase * 2) * sin(PI * t);
  const radius = t => thickness * (1 + .23 * t);
  surface(20, 36, 1, 0, 0, (u, v) => {
    // Sample more rings at the neck so the swelling stays round on long stems.
    const y = .03 - (length + .03) * (1 - v) ** 1.6;
    const t = max(0, -y / length);
    const r = radius(t) + .037 * exp(-(((y - .018) / .042) ** 2));
    return [centreX(t) + r * sin(2 * PI * u), y, centreZ(t) + r * cos(2 * PI * u)];
  });

  // Two alternate sheaths. One blade faces the light; the far one rises
  // at a shallower angle and rolls onto its edge behind the stem.
  for (let id = 0; id < 2; id++) {
    const a = phase + id * 2.83;
    const azimuth = (hero ? -1.32 : .9 * sin(phase)) + id * 2.83;
    const base = id ? .975 : .86 + .038 * sin(a);
    const tip = hero ? (id ? .581 : .258) : (id ? .54 : .379) + .087 * cos(a);
    const rise = length * (base - tip);
    const reach = min(1.24, rise) * (id ? .42 : hero ? .32 : .235 + .046 * sin(a));
    const width = hero ? (id ? .094 : .083) : .078 + .018 * sin(a);
    const twist = hero ? (id ? -.92 : .32) : .87 * cos(phase + id);
    surface(16, 32, 2, id, azimuth, (u, v) => {
      const s = 2 * u - 1;
      const t = base - (base - tip) * v;
      const r = radius(t) * 1.04;
      const angle = azimuth + twist * v;
      const spread = 1 - (1 - v) ** 4;
      const arc = 1.68 * s;
      const span = width * (.002 + sin(PI * v) ** .99) * (1.23 - .47 * v);
      // A circular sheath unfurls to a distinct off-centre keel. The two
      // sides have different widths and return toward the stem at the tip.
      const cross = span * (s + .16 * s * s);
      const fold = span * (.50 * (Math.hypot(s, .115) - .115) + .26 * s * s);
      const side = r * sin(arc) * (1 - spread) + cross * spread
        - .42 * width * sin(PI*v) * v;
      const curve = hero && id===0 ? .69*v*v + .31*v**6 : v*v*(2.48-1.48*v);
      const out = r * (1 + (cos(arc) - 1) * (1 - spread)) + reach * curve - fold * spread;
      const y = -length * t - rise * (id ? .123 : hero ? .101 : .028) * v ** 5;
      return [centreX(t) + out * sin(angle) + side * cos(angle),
        y, centreZ(t) + out * cos(angle) - side * sin(angle)];
    });
  }
}
