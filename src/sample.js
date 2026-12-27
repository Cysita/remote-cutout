// Original, fictional 56 x 180 mm handset. The drawing and hit targets use the
// same physical measurements. There is no button recognition on imported photos.
const Sample = (() => {
  const w = 56, h = 180, keys = [];
  const image = document.createElement('canvas');
  image.width = 672;
  image.height = 2160;
  const c = image.getContext('2d');
  c.scale(12, 12);
  c.lineJoin = c.lineCap = 'round';
  const gradient = (x0, y0, x1, y1, ...colors) => {
    const fill = c.createLinearGradient(x0, y0, x1, y1);
    colors.forEach((col, i) => fill.addColorStop(i / (colors.length - 1), col));
    return fill;
  };
  function box(x, y, width, height, r, fill) {
    c.beginPath();
    c.roundRect(x, y, width, height, r);
    c.fillStyle = fill;
    c.fill();
  }
  function disc(x, y, r, fill) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = fill;
    c.fill();
  }
  function mark(x, y, label, size, color = '#fdfdfc', weight = 600) {
    c.fillStyle = color;
    c.textAlign = 'center';
    c.font = weight + ' ' + (size * 10) + 'px Arial, sans-serif';
    c.save();
    c.scale(.1, .1);
    c.fillText(label, x * 10, (y + size * .35) * 10);
    c.restore();
  }
  function line(points, color, stroke = .5) {
    c.beginPath();
    points.forEach(([x, y]) => c.lineTo(x, y));
    c.lineWidth = stroke;
    c.strokeStyle = color;
    c.stroke();
  }
  function target(x, y, width, height, oval = false, label = '') {
    const o = { x, y, w: width, h: height, oval, label };
    keys.push(o);
    return o;
  }
  function key(x, y, width, height, title, options = {}) {
    const { oval = false, size = 3.5, label = '', fill, ink } = options;
    const r = oval ? width / 2 : Math.min(height * .43, 2.25);
    const left = x - width / 2, top = y - height / 2;
    box(left - .35, top - .3, width + .7, height + 1.1, r + .4, '#0a0c0e');
    box(left, top + .7, width, height, r, '#161719');
    box(left, top, width, height, r, gradient(left, top, left + .6, top + height,
      ...(fill || ['#66696d','#4a4e53','#42454a','#393c41'])));
    c.strokeStyle = '#ffffff33';
    c.lineWidth = .19;
    c.stroke();
    if (title) mark(x, y, title, size, ink);
    return target(x, y, Geometry.round(width + 2.2), Geometry.round(height + 2.2), oval, label);
  }

  box(0, 0, w, h, 6, '#15171b');
  box(.1, .1, w-.2, h-1, 5.9, gradient(0,0,w,0,'#333639','#585a5e','#292b30','#131417'));
  box(.55, .45, w-1.1, h-2, 5.6, gradient(4,2,52,h,'#43464a','#2c2f33','#242629','#1f2125'));
  box(1.3, 1.2, w-2.6, h-3.5, 5, gradient(0,0,w,0,'#292b2f','#303336','#292c2f','#25272a'));
  box(25, 3.7, 6, 1.1, .55, '#15171a');
  const power = key(11, 12, 9.7, 9.7, '', { oval: true, fill: ['#ff8a76','#f4584b','#d43930'], label: 'Power' });
  c.beginPath();
  c.arc(11,12.25,2.25,-Math.PI*.28,Math.PI*1.28);
  c.lineWidth = .72;
  c.strokeStyle = 'white';
  c.stroke();
  line([[11,9.35],[11,12]], 'white', .72);
  key(29, 12.5, 10, 6.8, 'TV', { size: 2.9 });
  key(45, 12.5, 10, 6.8, 'IN', { size: 2.9 });
  const digits = ['1','2','3','4','5','6','7','8','9','−','0','...'];
  digits.forEach((n, i) => key(11 + 17 * (i % 3), 27 + Math.floor(i / 3) * 11, 11.6, 7.4, n, { size: 4.3 }));
  const basics = [power];
  for (const x of [12, 44]) {
    const volume = x === 12;
    mark(x, 69.5, volume ? 'VOL' : 'CH', 2.8, '#d6dadc');
    for (const y of [79, 96]) {
      const label = y === 79 ? (volume ? 'Volume' : 'Channel') : '';
      basics.push(key(x, y, 11.5, 11, '', { label, fill: ['#777b7f','#565a5d','#43464b'] }));
      if (volume) {
        line([[x-2.5,y],[x+2.5,y]],'white', .95);
        if (y === 79) line([[x,y-2.5],[x,y+2.5]],'white', .95);
      } else {
        const s = y === 79 ? 1 : -1;
        line([[x-2.4,y+1.05*s],[x,y-1.25*s],[x+2.4,y+1.05*s]],'white', .89);
      }
    }
  }
  key(28, 79, 9, 9, '', { oval: true });
  line([[25.5,79],[28,76.8],[30.5,79]],'white');
  line([[26.3,79.3],[26.3,81],[29.7,81],[29.7,79.3]],'white');
  key(28, 96, 9, 9, 'i', { oval: true, size: 4 });
  disc(28, 124.5, 17.9, '#111316');
  disc(28, 124, 17.25, gradient(28,106,28,142,'#6c6f74','#44484b','#383b40'));
  disc(28, 124, 9.15, '#1b1e20');
  key(28, 124, 15.8, 15.8, 'OK', { oval: true, size: 4.2 });
  for (let i = 0; i < 4; i++) {
    const angle = Math.PI * i / 2;
    c.save();
    c.translate(28,124);
    c.rotate(angle);
    line([[-1.7,-12.4],[0,-14],[1.7,-12.4]],'#e5e7e8',.65);
    c.restore();
    target(28 + Math.sin(angle)*13.2, 124 - Math.cos(angle)*13.2, 6, 6, true);
  }
  key(10, 151, 9.4, 6.6, 'EXIT', { size: 2.55 });
  key(46, 151, 9.4, 6.6, 'CC', { size: 2.8 });
  basics.push(key(28, 151, 10.3, 10.3, '', { oval: true, label: 'Mute' }));
  line([[28,148.9],[26.45,150.1],[25,150.1],[25,151.9],[26.45,151.9],[28,153.1],[28,148.9]],'white');
  line([[29.4,150],[31.35,152]],'white');
  line([[31.35,150],[29.4,152]],'white');
  ['#ed695c','#59b783','#f1c348','#549ae6'].forEach((color, i) => {
    key(9.7 + i*12.2, 166, 8.5, 4, '', { fill: [color, color, '#0000003d'] });
  });

  function initial(paper = 'A4') {
    return { w, h, paper, holes: basics.map(o => ({ ...o })), selected: 0 };
  }
  function find(x, y) {
    return keys.find(o => Math.abs(o.x - x) <= o.w / 2 && Math.abs(o.y - y) <= o.h / 2);
  }
  return { image, w, h, initial, find };
})();
