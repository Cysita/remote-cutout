const Photo = (() => {
  const { $, t, note } = UI;
  const modal = $('calibrate'), frame = $('frame');
  const handles = [...frame.querySelectorAll('button')];
  let source, saved, points, selected, apply, revising, pointer, sequence = 0;
  const copyPoints = pts => pts.map(([x,y]) => [x,y]);
  const rect = (l,t,r,b) => [[l,t],[r,t],[r,b],[l,b]];
  const canvasOf = (width, height) => Object.assign(document.createElement('canvas'), { width, height });

  async function decode(file) {
    if (!file || file.size > 20*1024*1024) {
      throw new Error(t('Choose a photo up to 20 MB.', '请选择不超过 20 MB 的照片。'));
    }
    const bytes = new Uint8Array(await file.slice(0,12).arrayBuffer());
    const match = (i,...values) => values.every((n,j) => bytes[i+j] === n);
    const type = match(0,255,216,255) ? 'image/jpeg' :
      match(0,137,80,78,71,13,10,26,10) ? 'image/png' :
      match(0,82,73,70,70) && match(8,87,69,66,80) ? 'image/webp' : '';
    if (!type) throw new Error(t('Use a JPEG, PNG or WebP photo.', '请选择 JPEG、PNG 或 WebP 照片。'));
    const url = URL.createObjectURL(file.slice(0,file.size,type));
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const w = img.naturalWidth, h = img.naturalHeight;
      if (w*h > 40000000 || Math.min(w,h) < 40 || Math.max(w,h) > 25*Math.min(w,h)) throw new RangeError();
      const scale = Math.min(1, 2400 / Math.max(w,h));
      const canvas = canvasOf(Math.round(w*scale), Math.round(h*scale));
      const c = canvas.getContext('2d', {willReadFrequently:true});
      c.fillStyle = '#fff';
      c.fillRect(0,0,canvas.width,canvas.height);
      c.drawImage(img,0,0,canvas.width,canvas.height);
      return canvas;
    } catch {
      throw new Error(t('Cannot open this photo. Try a clear JPEG under 40 megapixels.', '照片无法读取。请尝试 4000 万像素以下的清晰 JPEG。'));
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function resetCorners() {
    const ratio = source.height / source.width;
    const half = Geometry.clamp(.142*ratio,.12,.42);
    const k = Math.min(1,420/Math.max(source.width,source.height));
    const small = canvasOf(Math.round(k*source.width),Math.round(k*source.height));
    const c = small.getContext('2d');
    c.drawImage(source,0,0,small.width,small.height);
    const guess = Edges.estimate(c.getImageData(0,0,small.width,small.height));
    $('estimate').hidden = !guess;
    points = guess || rect(.5-half,.08,.5+half,.92);
    selected = 0;
  }

  function message(id) {
    const area = $('alignMessage');
    for (const child of area.children) child.classList.toggle('current',child.id === id);
    area.classList.toggle('error',id === 'alignInvalid' || id === 'alignError');
  }

  function draw() {
    if (!modal.open || !source) return;
    const area = $('photoArea');
    const scale = Math.min((area.clientWidth-44)/source.width,(area.clientHeight-44)/source.height);
    const w = Math.round(scale*source.width), h = Math.round(scale*source.height);
    frame.style.width = w+'px';
    frame.style.height = h+'px';
    const canvas = $('calImage');
    canvas.width = w*2;
    canvas.height = h*2;
    const c = canvas.getContext('2d');
    c.scale(2,2);
    c.drawImage(source,0,0,w,h);
    const valid = Geometry.frameOK(points);
    const path = new Path2D();
    points.forEach(([x,y],i) => {
      path.lineTo(x*w,y*h);
      const handle = handles[i];
      handle.style.left = x*100+'%';
      handle.style.top = y*100+'%';
      handle.setAttribute('aria-pressed',i === selected);
    });
    path.closePath();
    const outside = new Path2D(path);
    outside.rect(0,0,w,h);
    c.fillStyle = '#14271fcc';
    c.fill(outside,'evenodd');
    c.strokeStyle = '#143029';
    c.lineWidth = 3;
    c.stroke(path);
    c.strokeStyle = valid ? '#dcff6a' : '#ff9577';
    c.lineWidth = 1.8;
    c.stroke(path);
    if (valid) {
      const [a,b,d,e,f,g,p,q] = Geometry.homography(points);
      const project = (x,y) => [(a*x+b*y+d)*w/(p*x+q*y+1), (e*x+f*y+g)*h/(p*x+q*y+1)];
      c.beginPath();
      for (const v of [.25,.5,.75]) {
        c.moveTo(...project(v,0));
        c.lineTo(...project(v,1));
        c.moveTo(...project(0,v));
        c.lineTo(...project(1,v));
      }
      c.strokeStyle = '#ffffff9c';
      c.lineWidth = .8;
      c.stroke();
    }
    const [x,y] = points[selected];
    const l = $('loupe').getContext('2d');
    const k = 6 * scale;
    l.fillStyle = '#c4d2ce';
    l.fillRect(0,0,240,240);
    l.drawImage(source,120-x*source.width*k,120-y*source.height*k,source.width*k,source.height*k);
    l.beginPath();
    l.moveTo(0,120); l.lineTo(240,120); l.moveTo(120,0); l.lineTo(120,240);
    l.lineWidth=5; l.strokeStyle='#142924'; l.stroke();
    l.lineWidth=2; l.strokeStyle='#ddff7a'; l.stroke();
    message(!valid ? 'alignInvalid' : revising ? 'alignAgain' : 'alignNew');
    $('use').disabled = !valid;
  }

  function open(realign, model) {
    revising = realign;
    if (realign) {
      $('estimate').hidden = true;
      source = saved.source;
      points = copyPoints(saved.points);
      selected = 0;
    } else resetCorners();
    $('aw').value = revising ? model.w : '';
    $('ah').value = revising ? model.h : '';
    modal.showModal();
    modal.scrollTop = 0;
    draw();
  }

  function move(e) {
    const b = frame.getBoundingClientRect();
    points[selected] = [
      Geometry.clamp((e.clientX-b.left)/b.width-pointer.dx,0,1),
      Geometry.clamp((e.clientY-b.top)/b.height-pointer.dy,0,1)
    ];
    draw();
  }
  frame.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return;
    e.preventDefault();
    const handle = handles.indexOf(e.target);
    if (handle >= 0) selected = handle;
    handles[selected].focus({ preventScroll:true });
    const b = frame.getBoundingClientRect();
    pointer = { id:e.pointerId, dx:0, dy:0 };
    if (handle >= 0) {
      pointer.dx = (e.clientX-b.left)/b.width - points[selected][0];
      pointer.dy = (e.clientY-b.top)/b.height - points[selected][1];
    } else move(e);
    frame.setPointerCapture(e.pointerId);
    draw();
  };
  frame.onpointermove = e => { if (pointer && pointer.id === e.pointerId) move(e); };
  frame.onlostpointercapture = () => { pointer = null; };
  handles.forEach((button,i) => {
    button.onfocus = () => { selected=i; draw(); };
    button.onkeydown = e => {
      const dir = {ArrowUp:[0,-1], ArrowDown:[0,1], ArrowLeft:[-1,0], ArrowRight:[1,0]}[e.key];
      if (!dir) return;
      e.preventDefault();
      const s = e.shiftKey ? 10 : 1;
      points[i] = points[i].map((v,j) => Geometry.clamp(v + dir[j]*s/(j ? source.height : source.width),0,1));
      draw();
    };
  });
  $('rotate').onclick = () => {
    const out = canvasOf(source.height,source.width);
    const c = out.getContext('2d', {willReadFrequently:true});
    c.translate(out.width,0);
    c.rotate(Math.PI/2);
    c.drawImage(source,0,0);
    source = out;
    resetCorners();
    draw();
  };
  $('fill').onclick = () => { $('estimate').hidden = true; points = rect(0,0,1,1); draw(); };
  $('use').onclick = () => {
    if (!$('aw').reportValidity() || !$('ah').reportValidity() || !Geometry.frameOK(points)) return;
    const w = $('aw').valueAsNumber, h = $('ah').valueAsNumber;
    const scale = Math.min(12,2160 / Math.max(w,h));
    const output = canvasOf(Math.round(w*scale),Math.round(h*scale));
    try {
      const src = source.getContext('2d').getImageData(0,0,source.width,source.height);
      const c = output.getContext('2d');
      const dest = c.createImageData(output.width,output.height);
      Geometry.rectify(src,dest,points);
      c.putImageData(dest,0,0);
      saved = { source, points:copyPoints(points) };
      modal.close();
      apply(output, w, h, revising);
    } catch {
      message('alignError');
    }
  };
  modal.onclose = () => {
    source = null;
    pointer = null;
    $('calImage').width = 0;
    $('loupe').getContext('2d').clearRect(0,0,240,240);
  };
  new ResizeObserver(draw).observe($('photoArea'));
  function init(onApply, model) {
    apply = onApply;
    $('pick').onclick = () => $('file').click();
    $('file').onchange = async () => {
      note('');
      const file = $('file').files[0];
      $('file').value = '';
      if (!file) return;
      const request = ++sequence;
      try {
        const loaded = await decode(file);
        if (request !== sequence) return;
        source = loaded;
        open(false);
      } catch (e) { note(e.message); }
    };
    $('align').onclick = () => open(true,model());
  }
  return { init, clear: () => { saved=null; sequence++; } };
})();
