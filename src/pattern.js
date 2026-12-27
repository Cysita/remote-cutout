// A single millimetre drawing drives the sheet preview and PDF. Photographs
// never enter this module. Text uses the browser's local fonts, including CJK.
const Pattern = (() => {
  const { papers } = typeof module !== 'undefined' ? require('./geometry.js') : Geometry;
  const font = (size, bold) => (bold ? '700 ' : '400 ') + size + 'px Arial, "Microsoft YaHei", sans-serif';
  function labelWidth(text) {
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.font = font(80, true);
    return ctx.measureText(text).width / 20;
  }

  function page(model, captions, chinese) {
    const { w, h, paper, holes } = model;
    const [width, height] = papers[paper];
    const left = (137 - w) / 2, top = (height - h) / 2;
    const ops = [];
    const word = (en, zh) => chinese ? zh : en;
    const path = (d, thickness = .25) => ops.push({ d, thickness });
    const line = (x, y, x2, y2, thickness) => path([['m',x,y], ['l',x2,y2]], thickness);
    const text = (x, y, value, size = 3.6, bold = false, align = 'left', max = 62) =>
      ops.push({ x, y, value, size, bold, align, max });

    text(left + w / 2, top - 3.4, word('TOP', '顶端'), 3.1, true, 'center');
    path(outline(left + w/2, top + h/2, w, h, false, 4), .3);
    for (const o of holes) {
      const x = left + o.x, y = top + o.y;
      path(outline(x, y, o.w, o.h, o.oval));
      const r = Math.min(1.35, o.w/5, o.h/5);
      line(x-r, y-r, x+r, y+r, .22);
      line(x+r, y-r, x-r, y+r, .22);
    }
    for (const p of captions) text(left + p.x, top + p.y, p.label, 4, true, 'center', p.w);

    const col = 134;
    line(128, 15, 128, height - 15, .15);
    text(col, 19, 'Remote Cutout', 6, true);
    text(col, 28, paper + '   /   1:1   /   ' + w + ' × ' + h + ' mm', 3.9, true);
    text(col, 36, holes.length + word(' openings', ' 个开孔'), 3.5);
    line(col, 43, col + 61, 43);
    text(col, 52, word('1   Check both rulers', '1   核对横竖标尺'), 4.6, true);
    text(col, 61, word('Use Actual size (100%).', '打印选实际大小（100%）。'));
    text(col, 67, word('Turn off Fit to page.', '关闭适合页面或缩放。'));
    text(col, 73, word('Both lines must measure 50 mm.', '两条线都应量得 50 毫米。'));

    // Two independent, perpendicular reference lengths. Measure tick centres.
    const x0 = 140, y0 = 85;
    line(x0, y0, x0+50, y0, .35);
    line(x0, y0, x0, y0+50, .35);
    for (let i=0; i<=50; i++) {
      const a = i%10 === 0 ? 3 : i%5 === 0 ? 2 : 1;
      line(x0+i, y0-a, x0+i, y0, .2);
      line(x0-a, y0+i, x0, y0+i, .2);
    }
    text(x0 + 25, y0 + 5.5, '50 mm', 3.7, true, 'center');
    text(x0 + 3, y0 + 25, '50 mm', 3.7, true);
    text(col, 148, word('2   Cut on the lines', '2   沿实线剪裁'), 4.6, true);
    text(col, 157, word('Work away from the remote.', '在桌面操作，远离遥控器。'));
    text(col, 163, word('Remove each shape marked ×.', '挖掉标有 × 的区域。'));
    text(col, 169, word('Cut out the outer shape last.', '最后剪下整个外轮廓。'));
    text(col, 184, word('3   Try it on', '3   试套纸罩'), 4.6, true);
    text(col, 193, word('Line up the top edge. Check', '对齐顶边，轻放纸罩。'));
    text(col, 199, word('that buttons move freely.', '检查按键是否能正常回弹。'));
    text(col, 205, word('Trim before taping the sides.', '按需修剪，再固定两侧。'));
    text(col, 211, word('Leave the signal window clear.', '不要挡住信号发射窗口。'));
    line(col, 224, col+61, 224);
    text(col, 233, word('Paper hides buttons.', '纸罩只能遮住按键，'), 3.8, true);
    text(col, 240, word('They can still be pressed.', '仍可能按到被遮住的按键。'), 3.8, true);
    return { width, height, ops };
  }

  // Cubic quarter arcs in a top-left, y-down coordinate system.
  function outline(x, y, w, h, oval, radius = 2) {
    const l = x-w/2, r = x+w/2, t = y-h/2, b = y+h/2;
    const rx = oval ? w/2 : Math.min(radius,w/2,h/2);
    const ry = oval ? h/2 : rx;
    const sx = rx*.44771525, sy = ry*.44771525;
    return [
      ['m',l+rx,t], ['l',r-rx,t], ['c',r-sx,t,r,t+sy,r,t+ry],
      ['l',r,b-ry], ['c',r,b-sy,r-sx,b,r-rx,b],
      ['l',l+rx,b], ['c',l+sx,b,l,b-sy,l,b-ry],
      ['l',l,t+ry], ['c',l,t+sy,l+sx,t,l+rx,t], ['h']
    ];
  }

  function trace(ctx, commands) {
    for (const [op, ...args] of commands) {
      if (op === 'm') ctx.moveTo(...args);
      if (op === 'l') ctx.lineTo(...args);
      if (op === 'c') ctx.bezierCurveTo(...args);
      if (op === 'h') ctx.closePath();
    }
  }

  function paintText(ctx, op) {
    // Scale up text coordinates so small sizes don't hit browser font-size floors.
    ctx.save();
    ctx.translate(op.x, op.y);
    ctx.scale(.05,.05);
    ctx.font = font(op.size * 20, op.bold);
    ctx.textAlign = op.align;
    ctx.textBaseline = 'middle';
    ctx.fillText(op.value, 0, 0, op.max * 20);
    ctx.restore();
  }

  function preview(ctx, { width, height, ops }) {
    ctx.fillStyle = 'white';
    ctx.fillRect(0,0,width,height);
    ctx.fillStyle = ctx.strokeStyle = '#121212';
    for (const op of ops) {
      if (!op.d) paintText(ctx, op);
      else {
        ctx.beginPath();
        trace(ctx, op.d);
        ctx.lineWidth = op.thickness;
        ctx.stroke();
      }
    }
  }

  // A small one-bit stencil per line retains local glyphs without distributing
  // a font. The only raster data in this PDF is text at about 406 dpi.
  function stencil(op) {
    const scale = 16;
    const canvas = document.createElement('canvas');
    const pad = 1;
    canvas.width = Math.ceil((op.max + 2*pad) * scale);
    canvas.height = Math.ceil(op.size * 2 * scale);
    const c = canvas.getContext('2d');
    c.scale(scale,scale);
    const x = op.align === 'center' ? pad + op.max / 2 : pad;
    paintText(c, { ...op, x, y: op.size });
    const { width, height } = canvas;
    const data = c.getImageData(0,0,width,height).data;
    const rows = [];
    for (let y=0; y<height; y++) {
      let row = '';
      for (let i=0; i<width; i+=8) {
        let bits = 0;
        for (let k=0; k<8 && i+k<width; k++) {
          if (data[(y*width+i+k)*4+3] >= 110) bits |= 128 >> k;
        }
        row += bits.toString(16).padStart(2, '0');
      }
      rows.push(row);
    }
    return { width, height, scale, left: op.x-x, top: op.y-op.size, bits: rows.join('\n') };
  }

  // One uncompressed PDF 1.4 page. All emitted bytes are ASCII, so character
  // offsets and xref byte offsets agree. No file names, links or photo data.
  function pdf({ width, height, ops }, render = stencil) {
    const n = value => String(+value.toFixed(6));
    const unit = 72 / 25.4;
    const content = [n(unit) + ' 0 0 -' + n(unit) + ' 0 ' + n(height*unit) + ' cm'];
    for (const op of ops) {
      if (op.d) {
        content.push(n(op.thickness) + ' w');
        for (const [name, ...values] of op.d) content.push([...values.map(n),name].join(' '));
        content.push('S');
      } else {
        const m = render(op);
        const w=m.width/m.scale, h=m.height/m.scale;
        content.push('q', [n(w),0,0,n(-h),n(m.left),n(m.top+h),'cm'].join(' '),
          'BI /W ' + m.width + ' /H ' + m.height + ' /IM true /BPC 1 /D [1 0] /F /AHx ID',
          m.bits + '>', 'EI', 'Q');
      }
    }
    const stream = content.join('\n') + '\n';
    const objects = [
      '<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None >> >>',
      '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + n(width*unit) + ' ' + n(height*unit) +
        '] /Resources << /ProcSet [/PDF /ImageB] >> /Contents 4 0 R >>',
      '<< /Length ' + stream.length + ' >>\nstream\n' + stream + 'endstream'
    ];
    let result = '%PDF-1.4\n';
    const refs = ['0000000000 65535 f '];
    objects.forEach((obj, i) => {
      refs.push(String(result.length).padStart(10,'0') + ' 00000 n ');
      result += (i+1) + ' 0 obj\n' + obj + '\nendobj\n';
    });
    const xref = result.length;
    result += 'xref\n0 5\n' + refs.join('\n') +
      '\ntrailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
    return result;
  }
  return { labelWidth, page, preview, pdf, trace, outline, paintText };
})();
if (typeof module !== 'undefined') module.exports = Pattern;
