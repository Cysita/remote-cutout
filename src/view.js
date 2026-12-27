const View = (() => {
  const { $, t, zh } = UI;
  const editor = $('editor'), viewport = $('viewport');
  let zoom = 1, printing = false;

  function context(canvas, width, height, units, radius) {
    const ratio = Math.min(Math.max(2,window.devicePixelRatio), 3600 / Math.max(width,height));
    canvas.width = Math.ceil(width * ratio);
    canvas.height = Math.ceil(height * ratio);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    canvas.style.setProperty('--corner', radius + 'px');
    const ctx = canvas.getContext('2d');
    ctx.scale(canvas.width / units.w, canvas.height / units.h);
    ctx.imageSmoothingQuality = 'high';
    return ctx;
  }

  function outline(ctx,o) {
    Pattern.trace(ctx,Pattern.outline(o.x,o.y,o.w,o.h,o.oval));
  }

  function editorView(ctx, model, image, scale) {
    const { w,h,holes,selected } = model;
    ctx.drawImage(image,0,0,w,h);
    const px = 1 / scale;
    ctx.save();
    for (const [i,o] of holes.entries()) {
      const active = i === selected;
      ctx.beginPath();
      outline(ctx,o);
      ctx.lineWidth = (active ? 4.5 : 3.5)*px;
      ctx.strokeStyle = '#132818bd';
      ctx.stroke();
      ctx.fillStyle = active ? '#dcff751f' : '#dcff750f';
      ctx.fill();
      ctx.lineWidth = (active ? 2.6 : 2)*px;
      ctx.strokeStyle = '#d7fd70';
      ctx.setLineDash(active ? [] : [5*px,3*px]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    const o = holes[selected];
    if (o) {
      ctx.beginPath();
      ctx.arc(o.x+o.w/2, o.y+o.h/2, 5*px, 0, Math.PI*2);
      ctx.fillStyle = '#e0ff86';
      ctx.fill();
      ctx.strokeStyle = '#14271b';
      ctx.lineWidth = 1.5*px;
      ctx.stroke();
    }
    ctx.restore();
  }

  function coverView(ctx, model, image, captions) {
    const { w,h,holes } = model;
    ctx.drawImage(image,0,0,w,h);
    ctx.save();
    ctx.beginPath();
    Pattern.trace(ctx, Pattern.outline(w/2,h/2,w,h,false,4));
    for (const o of holes) outline(ctx,o);
    const paper = ctx.createLinearGradient(0,0,w,h*.6);
    paper.addColorStop(0,'#ffffff');
    paper.addColorStop(.54,'#fcfbf5');
    paper.addColorStop(1,'#f7f6ed');
    ctx.fillStyle = paper;
    ctx.shadowColor = '#171a18b8';
    ctx.shadowOffsetY = ctx.canvas.width/w*.45;
    ctx.shadowBlur = ctx.canvas.width/w*.7;
    ctx.fill('evenodd');
    ctx.restore();
    ctx.strokeStyle = '#24291f';
    ctx.lineWidth = .25;
    for (const o of holes) {
      ctx.beginPath();
      outline(ctx,o);
      ctx.stroke();
    }
    ctx.fillStyle = '#162e27';
    for (const p of captions) {
      Pattern.paintText(ctx, { x:p.x,y:p.y,value:p.label,size:4,bold:true,align:'center',max:p.w });
    }
  }

  function draw(model, image, captions, warning) {
    const { w,h } = model;
    const width = viewport.clientWidth, height = viewport.clientHeight;
    const mobile = window.matchMedia('(max-width:850px)').matches;
    const compact = width < 500;
    $('bench').hidden = printing;
    $('pageArea').hidden = !printing || !!warning;
    $('unavailable').hidden = !printing || !warning;
    $('edit').setAttribute('aria-pressed',!printing);
    $('sheet').setAttribute('aria-pressed',printing);
    $('fit').textContent = zoom === 1 ? t('Fit','适合') : Geometry.round(zoom) + '×';
    $('more').disabled = zoom >= 3;
    $('less').disabled = zoom <= 1;
    if (printing) {
      if (warning) {
        $('unavailable').querySelector('p').textContent = warning;
      } else {
        const page = Pattern.page(model,captions,zh());
        const k = Math.min((width-42)/page.width,(height-25)/page.height) * zoom;
        const ctx = context($('page'),page.width*k,page.height*k,{w:page.width,h:page.height},0);
        Pattern.preview(ctx,page);
      }
    } else {
      const arrow = document.querySelector('.flow').getBoundingClientRect().width;
      const pad = parseFloat(getComputedStyle($('bench')).paddingLeft);
      const minGap = compact ? 6 : 12;
      const maxWidth = Math.max(75, (width - arrow - 2*(pad+minGap) - 2)/2);
      const maxHeight = height - (mobile ? 77 : 102);
      const scale = Math.min(maxHeight/h, maxWidth/w) * zoom;
      const free = width - 2*w*scale - arrow;
      const gap = Geometry.clamp(Math.min(free / (mobile ? 5.1 : 5.6),free/2-pad-1),minGap,100);
      $('bench').style.setProperty('--gap', gap+'px');
      const ctx = context(editor,w*scale,h*scale,model,(image===Sample.image ? 6 : 1)*scale);
      const cover = context($('after'),w*scale,h*scale,model,4*scale);
      editorView(ctx,model,image,scale);
      coverView(cover,model,image,captions);
    }
    $('measureX').firstChild.textContent = w+' mm';
    $('measureY').firstChild.textContent = h+' mm';
    $('beforeTitle').textContent = image === Sample.image ? t('Example remote','示例遥控器') : t('Your photo','你的照片');
    const hint = $('hint');
    hint.querySelector('i').hidden = printing;
    hint.querySelector('span').textContent = printing ?
      t('Preview only. Download the PDF and print at Actual size (100%).','预览仅供参考。请下载 PDF，按实际大小（100%）打印。') :
      t('Tap a button on the left to add a cutout. Drag to adjust.','轻点左图按键添加开孔，拖动调整。');
  }

  function mode(value) {
    printing = value;
    zoom = 1;
    viewport.scrollTop = viewport.scrollLeft = 0;
  }
  function magnify(delta, update, model) {
    const prev = zoom;
    const mid = viewport.scrollTop + viewport.clientHeight/2;
    const o = model.holes[model.selected];
    zoom = delta ? Geometry.clamp(zoom+delta,1,3) : 1;
    update();
    viewport.scrollTop = mid*zoom/prev - viewport.clientHeight/2;
    viewport.scrollLeft = 0;
    if (!printing && zoom > 1) {
      const r = editor.getBoundingClientRect();
      if (prev === 1 && o) viewport.scrollTop = viewport.scrollTop + r.top +
        r.height*o.y/model.h - viewport.getBoundingClientRect().top - viewport.clientHeight/2;
      viewport.scrollLeft = r.left + r.width/2 - viewport.getBoundingClientRect().left - viewport.clientWidth/2;
    }
  }
  return { draw, mode, magnify, printing:() => printing };
})();
