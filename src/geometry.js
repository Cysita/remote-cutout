// All editing coordinates are millimetres relative to the top-left of the face.
// Openings use their centre. Only the calibration frame uses normalized [0, 1] points.
const Geometry = (() => {
  const papers = { A4: [210, 297], Letter: [215.9, 279.4] };
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const round = v => Math.round(v * 10) / 10;
  const edge = 2;
  const maxHoles = 48;

  function constrain(hole, w, h) {
    const a = round(clamp(hole.w, 3, w - 2 * edge));
    const b = round(clamp(hole.h, 3, h - 2 * edge));
    const x = clamp(Math.round(hole.x*20)/20, a / 2 + edge, w - a / 2 - edge);
    const y = clamp(Math.round(hole.y*20)/20, b / 2 + edge, h - b / 2 - edge);
    return { ...hole, w: a, h: b, x: +x.toFixed(2), y: +y.toFixed(2) };
  }

  function resize(model, w, h) {
    const sx = w / model.w, sy = h / model.h;
    const holes = model.holes.map(o => constrain({
      ...o, x: o.x * sx, y: o.y * sy, w: o.w * sx, h: o.h * sy
    }, w, h));
    return { ...model, w, h, holes };
  }

  function near(a, b, gap) {
    return Math.abs(a.x - b.x) < (a.w + b.w) / 2 + gap - 1e-6 &&
           Math.abs(a.y - b.y) < (a.h + b.h) / 2 + gap - 1e-6;
  }

  // Reserve whole bounding boxes, even for elliptical cuts. This leaves a paper bridge.
  function issue({ w, h, holes, paper }) {
    const limit = round(papers[paper][1] - 30);
    if (h > limit) return { reason: 'paper', limit, excess: round(h - limit) };
    if (!holes.length) return { reason: 'empty' };
    for (const [i, o] of holes.entries()) {
      if (![o.x, o.y, o.w, o.h].every(Number.isFinite) ||
          o.w < 3 || o.h < 3 || o.x - o.w / 2 < edge - 1e-6 ||
          o.y - o.h / 2 < edge - 1e-6 || o.x + o.w / 2 > w - edge + 1e-6 ||
          o.y + o.h / 2 > h - edge + 1e-6) return { reason: 'edge', i };
      for (let j = 0; j < i; j++) {
        if (near(o, holes[j], 1)) return { reason: 'close', i: j, j: i };
      }
    }
    return null;
  }

  // Find nearby space for a label. Never shrink type to force a fit.
  function captions({ w, h, holes }, measure) {
    const placed = [], missed = [];
    holes.forEach((o, index) => {
      if (!o.label) return;
      const box = { label: o.label, index, w: measure(o.label) + 1, h: 5.6 };
      const dx = (o.w + box.w) / 2 + 2, dy = (o.h + box.h) / 2 + 1.6;
      const side = o.x < w / 2 ? 1 : -1;
      const positions = [
        [o.x, o.y - dy], [o.x, o.y + dy], [o.x + side * dx, o.y], [o.x - side * dx, o.y]
      ];
      for (const [x, y] of positions) {
        const x0 = box.w / 2 + 2;
        const p = { ...box, x: clamp(x, x0, w - x0), y };
        if (x0 > w / 2 || Math.abs(p.x - x) > 4 || y < 5 || y > h - 5) continue;
        if (holes.some(a => near(a, p, 1.1)) || placed.some(a => near(a, p, 1))) continue;
        placed.push(p);
        return;
      }
      missed.push(index);
    });
    return { placed, missed };
  }

  // Corners are TL, TR, BR, BL in screen (y-down) order. Reject folded,
  // nearly collinear or vanishingly small quadrilaterals before inversion.
  function frameOK(points) {
    return points.length === 4 && points.every(([x, y], i) => {
      const [u, v] = points[(i + 1) % 4], [s, t] = points[(i + 2) % 4];
      return x >= 0 && y >= 0 && x <= 1 && y <= 1 &&
        (u - x) * (t - v) - (v - y) * (s - u) > 0.003;
    });
  }

  // Unit square -> photographed quadrilateral. Inverse sampling avoids pixel gaps.
  function homography(points) {
    if (!frameOK(points)) throw new RangeError('Invalid calibration frame');
    const [[a,b],[c,d],[e,f],[g,h]] = points;
    const x1 = c-e, x2 = g-e, x3 = a-c+e-g;
    const y1 = d-f, y2 = h-f, y3 = b-d+f-h;
    const det = x1*y2 - x2*y1;
    const p = (x3*y2 - x2*y3) / det, q = (x1*y3 - x3*y1) / det;
    return [c-a+p*c, g-a+q*g, a, d-b+p*d, h-b+q*h, b, p, q];
  }

  function rectify(src, dest, points) {
    const [a,b,c,d,e,f,g,h] = homography(points);
    const { width: sw, height: sh, data: px } = src;
    const { width: dw, height: dh, data: out } = dest;
    let cursor = 0;
    for (let y = 0; y < dh; y++) {
      const v = (y + 0.5) / dh;
      for (let x = 0; x < dw; x++) {
        const u = (x + 0.5) / dw, k = 1 + g*u + h*v;
        const X = clamp((a*u + b*v + c) * sw / k - 0.5, 0, sw - 1);
        const Y = clamp((d*u + e*v + f) * sh / k - 0.5, 0, sh - 1);
        const ix = Math.floor(X), iy = Math.floor(Y), fx = X - ix, fy = Y - iy;
        let tl = (iy * sw + ix) * 4, tr = tl + (ix === sw-1 ? 0 : 4);
        let bl = tl + (iy === sh-1 ? 0 : 4*sw), br = bl + tr - tl;
        for (let ch = 0; ch < 4; ch++) {
          out[cursor++] = (px[tl++] * (1-fx) + px[tr++] * fx) * (1-fy) +
            (px[bl++] * (1-fx) + px[br++] * fx) * fy;
        }
      }
    }
  }

  return { papers, maxHoles, clamp, round, constrain, resize, near, issue, captions, frameOK, homography, rectify };
})();
if (typeof module !== 'undefined') module.exports = Geometry;
