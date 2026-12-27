(() => {
  'use strict';
  const { $, t, zh, note } = UI;
  const { clamp, constrain, near, maxHoles } = Geometry;
  const editor = $('editor');
  const measurements = ['w','h','cw','ch','cx','cy'].map($);
  const past = [], future = [];
  let model = Sample.initial(), image = Sample.image;
  let gesture, captions, warning;
  const active = () => model.holes[model.selected];
  const invalid = () => measurements.find(el => (el.id.length===1 || active()) && !el.validity.valid);
  const snapshot = () => JSON.stringify(model);

  const gapMessage = (a,b) => t('Separate cutouts ' + a + ' and ' + b + ' by at least 1 mm.',
    '请移开第 ' + a + ' 和第 ' + b + ' 个孔，外接矩形间距至少为 1 毫米。');
  const labelMessage = n => t('Label ' + n + ' has no space. Shorten or clear it, or move the cutout.',
    '第 ' + n + ' 个标签空间不足，请缩短、清空或移动开孔。');

  // Reserve the tallest possible drag notice for the current language. Changing
  // lines must never rescale the working surface under a finger.
  function reserveMessages() {
    $('spaceForGap').textContent = gapMessage(maxHoles-1,maxHoles);
    $('spaceForLabel').textContent = labelMessage(maxHoles);
  }

  function validate(missed) {
    const issue = Geometry.issue(model);
    if (issue?.reason === 'paper') {
      const msg = t(
        model.paper + ' fits up to ' + issue.limit + ' mm. This cover is ' + issue.excess + ' mm too long.',
        model.paper + ' 最长可印 ' + issue.limit + ' 毫米，当前超出 ' + issue.excess + ' 毫米。');
      return msg + (model.h <= 267 ? t(' Choose A4.', '请选 A4。') :
        t(' Realign to a shorter area.','请重新选取较短的区域。'));
    }
    if (issue?.reason === 'empty') return t('Add at least one cutout to make a PDF.','请至少添加一个开孔再导出。');
    if (issue?.reason === 'close') return gapMessage(issue.i+1,issue.j+1);
    if (issue) return t('Leave a 2 mm border around the cover.', '纸罩边缘需预留 2 毫米。');
    if (missed.length) return labelMessage(missed[0]+1);
    return '';
  }

  function paint() {
    const labels = Geometry.captions(model,Pattern.labelWidth);
    captions = labels.placed;
    warning = validate(labels.missed);
    const alert = $('alert');
    if (alert.textContent !== warning) alert.textContent = warning;
    alert.hidden = !warning || View.printing() || (model.holes.length === 0 && model.h <= Geometry.papers[model.paper][1]-30);
    $('hint').classList.toggle('quiet',!alert.hidden);
    $('download').setAttribute('aria-disabled',!!warning || !!invalid());
    View.draw(model,image,captions,warning);
  }

  function describe(o,i) {
    const name = o.label || (o.oval ? t('Oval','椭圆') : t('Rectangle','圆角矩形'));
    return (i+1) + '  ·  ' + name;
  }
  function syncInputs() {
    $('w').value = model.w;
    $('h').value = model.h;
    const o = active();
    if (!o) return;
    $('cw').max = model.w - 4;
    $('ch').max = model.h - 4;
    $('cx').min = 2 + o.w/2;
    $('cy').min = 2 + o.h/2;
    $('cx').max = +(model.w-2-o.w/2).toFixed(2);
    $('cy').max = +(model.h-2-o.h/2).toFixed(2);
    for (const key of ['w','h','x','y']) $('c'+key).value = o[key];
  }

  function historyButtons() {
    $('undo').disabled = !past.length;
    $('redo').disabled = !future.length;
  }

  function sync() {
    syncInputs();
    historyButtons();
    $('count').textContent = model.holes.length;
    $('empty').hidden = !!active();
    $('properties').hidden = !active();
    $('add').disabled = $('copy').disabled = model.holes.length >= maxHoles;
    $('align').hidden = image === Sample.image;
    $('example').textContent = image === Sample.image ? t('Reset example','重置示例') : t('Use example','恢复示例');
    $('holes').replaceChildren(...model.holes.map((o,i) => new Option(describe(o,i), String(i))));
    if (active()) {
      $('holes').selectedIndex = model.selected;
      $('rect').setAttribute('aria-pressed',!active().oval);
      $('oval').setAttribute('aria-pressed',active().oval);
      $('label').value = active().label;
    }
    const o = active();
    $('selectionInfo').textContent = o ?
      describe(o,model.selected) + ', ' + o.w + ' × ' + o.h + ' mm, ' +
        t('center from left and top ', '中心距左侧和顶部 ') + o.x + ', ' + o.y + ' mm' :
      t('No cutouts.','尚未开孔。');
    for (const size of ['A4','Letter']) $(size).setAttribute('aria-pressed',model.paper === size);
    paint();
  }

  function remember(before) {
    if (before !== snapshot()) {
      past.push(before);
      if (past.length > 80) past.shift();
      future.length = 0;
      historyButtons();
    }
  }
  function edit(fn) {
    const before = snapshot();
    fn();
    remember(before);
    sync();
  }
  function restore(stack, other) {
    if (!stack.length || gesture) return;
    other.push(snapshot());
    model = JSON.parse(stack.pop());
    sync();
  }

  function replace(next, newImage) {
    image = newImage;
    model = next;
    past.length = future.length = 0;
    View.mode(false);
    sync();
  }
  function openEditor() {
    if (View.printing()) View.mode(false);
    paint();
  }

  Photo.init((output,w,h,revising) => {
    const next = revising ? Geometry.resize(model,w,h) : { w,h,paper:model.paper,holes:[],selected:-1 };
    replace(next,output);
    if (window.innerWidth <= 850) window.scrollTo(0,0);
  }, () => model);

  $('example').onclick = () => {
    if ((image !== Sample.image || past.length) &&
        !confirm(t('Replace this layout with the example? Your current edits will be cleared.',
          '恢复示例会清除当前照片和编辑。确定继续吗？'))) return;
    Photo.clear();
    replace(Sample.initial(model.paper),Sample.image);
  };
  $('locale').onclick = () => { UI.toggleLanguage(); reserveMessages(); sync(); };
  $('edit').onclick = $('back').onclick = () => { View.mode(false); paint(); };
  $('sheet').onclick = () => { View.mode(true); paint(); };
  $('undo').onclick = () => restore(past,future);
  $('redo').onclick = () => restore(future,past);
  $('more').onclick = () => View.magnify(.5,paint,model);
  $('less').onclick = () => View.magnify(-.5,paint,model);
  $('fit').onclick = () => View.magnify(0,paint,model);
  $('holes').onchange = () => { model.selected = $('holes').selectedIndex; sync(); };
  for (const size of ['A4','Letter']) $(size).onclick = () => edit(() => { model.paper = size; });
  for (const shape of ['rect','oval']) $(shape).onclick = () => edit(() => { active().oval = shape === 'oval'; });

  for (const input of measurements) {
    input.oninput = () => {
      $('download').setAttribute('aria-disabled',!!warning || !!invalid());
    };
    input.onchange = () => {
      if (!input.checkValidity()) {
        input.reportValidity();
        return;
      }
      edit(() => {
        const value = input.valueAsNumber;
        if (input.id.length === 1) {
          model = Geometry.resize(model, input.id==='w' ? value : model.w, input.id==='h' ? value : model.h);
        } else {
          const o = { ...active(), [input.id[1]]:value };
          model.holes[model.selected] = constrain(o,model.w,model.h);
        }
      });
    };
    input.onkeydown = e => {
      if (e.key === 'Enter' && input.reportValidity()) input.blur();
      if (e.key === 'Escape') { syncInputs(); paint(); }
    };
  }
  let labelBefore;
  $('label').onfocus = () => { labelBefore=snapshot(); };
  $('label').oninput = e => {
    active().label = e.target.value;
    $('holes').selectedOptions[0].text = describe(active(),model.selected);
    paint();
  };
  $('label').onchange = () => remember(labelBefore);
  $('label').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };

  function append(o) {
    model.selected = model.holes.push(constrain(o,model.w,model.h))-1;
  }
  function insert(copy) {
    if (model.holes.length >= maxHoles) return;
    const base = copy ? { ...active() } : {x:model.w/2,y:model.h/2,w:12,h:10,oval:false,label:''};
    const candidates = [];
    for (const dx of [-1,0,1]) for (const dy of [-1,0,1]) {
      candidates.push([base.x + dx*(base.w+2),base.y + dy*(base.h+2)]);
    }
    for (let y=base.h/2+2; y<=model.h-base.h/2-2; y+=3) {
      for (let x=base.w/2+2; x<=model.w-base.w/2-2; x+=3) candidates.push([x,y]);
    }
    let best, score = Infinity;
    for (const [x,y] of candidates) {
      const d = Math.hypot(x-base.x,y-base.y);
      if (d >= score) continue;
      const o = constrain({ ...base,x,y },model.w,model.h);
      if (!model.holes.some(a => near(a,o,1.5))) { best=o; score=d; }
    }
    edit(() => append(best || base));
    openEditor();
    editor.focus({preventScroll:true});
    editor.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  $('add').onclick = () => insert(false);
  $('copy').onclick = () => insert(true);
  function remove() {
    if (!active()) return;
    edit(() => {
      model.holes.splice(model.selected,1);
      model.selected = Math.min(model.selected,model.holes.length-1);
    });
    if (!active()) $('add').focus({preventScroll:true});
  }
  $('remove').onclick = remove;

  function point(e) {
    const r = editor.getBoundingClientRect();
    return { x:(e.clientX-r.left)*model.w/r.width, y:(e.clientY-r.top)*model.h/r.height, unit:model.w/r.width };
  }
  function hit(p) {
    const selected = active();
    if (selected) {
      const dist = Math.hypot(p.x-selected.x-selected.w/2,p.y-selected.y-selected.h/2);
      if (dist < Math.min(11*p.unit,Math.min(selected.w,selected.h)*.45)) return { i:model.selected, action:'resize' };
    }
    const contains = o => Math.abs(o.x-p.x) <= o.w/2 && Math.abs(o.y-p.y) <= o.h/2;
    const i = selected && contains(selected) ? model.selected : model.holes.findIndex(contains);
    return { i, action:i === -1 ? 'draw' : 'move' };
  }
  editor.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0 || gesture) return;
    const p = point(e), {i,action}=hit(p);
    if (i < 0 && model.holes.length >= maxHoles) {
      note(t('This sheet already has 48 cutouts.','纸样已达到 48 个开孔。'));
      return;
    }
    editor.setPointerCapture(e.pointerId);
    editor.focus({preventScroll:true});
    gesture = { p,action,id:e.pointerId,before:snapshot() };
    if (i < 0) {
      const key = image === Sample.image && Sample.find(p.x*Sample.w/model.w,p.y*Sample.h/model.h);
      if (key) append({ ...key, x:key.x*model.w/Sample.w, y:key.y*model.h/Sample.h,
        w:key.w*model.w/Sample.w, h:key.h*model.h/Sample.h });
      else append({ x:p.x,y:p.y,w:12,h:10,oval:false,label:'' });
    } else {
      model.selected = i;
      gesture.before=snapshot();
    }
    gesture.start = { ...active() };
    sync();
  };
  editor.onpointermove = e => {
    const p=point(e);
    if (!gesture) {
      editor.style.cursor = {move:'move',resize:'nwse-resize',draw:'crosshair'}[hit(p).action];
      return;
    }
    if (e.pointerId !== gesture.id) return;
    const {p:origin,action,start}=gesture;
    const dx=p.x-origin.x, dy=p.y-origin.y;
    if (!gesture.moved && Math.hypot(dx,dy) < 4*p.unit) return;
    gesture.moved=true;
    let o;
    if (action === 'move') o={ ...start,x:start.x+dx,y:start.y+dy };
    if (action === 'resize') {
      const left=start.x-start.w/2, top=start.y-start.h/2;
      const w=clamp(start.w+dx,3,model.w-left-2), h=clamp(start.h+dy,3,model.h-top-2);
      o={ ...start,w,h,x:left+w/2,y:top+h/2 };
    }
    if (action === 'draw') {
      const x=clamp(p.x,2,model.w-2), y=clamp(p.y,2,model.h-2);
      o={ x:(origin.x+x)/2,y:(origin.y+y)/2,w:Math.abs(x-origin.x),h:Math.abs(y-origin.y),oval:false,label:'' };
    }
    model.holes[model.selected]=constrain(o,model.w,model.h);
    syncInputs();
    paint();
  };
  editor.onpointerup = e => {
    if (gesture?.id !== e.pointerId) return;
    remember(gesture.before);
    gesture=null;
    sync();
  };
  function cancelGesture() {
    if (!gesture) return;
    model=JSON.parse(gesture.before);
    gesture=null;
    sync();
  }
  editor.onlostpointercapture = editor.onpointercancel = cancelGesture;
  editor.onkeydown = e => {
    if (e.key === 'Escape') cancelGesture();
    if (!active() || gesture) return;
    const delta = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if (delta) {
      e.preventDefault();
      const step=e.shiftKey ? .1 : 1;
      edit(() => {
        const o=active();
        model.holes[model.selected]=constrain({ ...o,x:o.x+step*delta[0],y:o.y+step*delta[1] },model.w,model.h);
      });
    }
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(); }
  };
  document.addEventListener('keydown',e => {
    if (e.target.matches('input,select') || document.querySelector('dialog[open]') || !(e.ctrlKey || e.metaKey)) return;
    if (e.key.toLowerCase()==='z') {
      e.preventDefault();
      if (e.shiftKey) restore(future,past);
      else restore(past,future);
    }
  });

  $('download').onclick = () => {
    const bad = invalid();
    if (bad) {
      if (bad.closest('details')) $('position').open=true;
      bad.reportValidity();
      return;
    }
    if (warning) {
      note(warning);
      return;
    }
    try {
      const sheet = Pattern.page(model,captions,zh());
      const file = new Blob([Pattern.pdf(sheet)],{type:'application/pdf'});
      const url = URL.createObjectURL(file);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'remote-cutout-' + model.paper + '.pdf';
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url),60000);
      note(t('PDF ready. Print at 100% and measure both rulers.','PDF 已生成。请按 100% 打印并核对两把标尺。'));
    } catch {
      note(t('Could not create the PDF. Try a shorter label or another browser.', '无法生成 PDF，请尝试缩短标签或更换浏览器。'));
    }
  };

  reserveMessages();
  sync();
  new ResizeObserver(paint).observe($('viewport'));
})();
