const UI = (() => {
  const $ = id => document.getElementById(id);
  const icons = {
    book: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
    world: 'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 0 1 19 0M2.5 12h19M12 2.5q-8.5 9.5 0 19 8.5-9.5 0-19',
    download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
    camera: 'M3 7h4l2-3h6l2 3h4a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1M16 13a4 4 0 1 0-8 0 4 4 0 0 0 8 0',
    lock: 'M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5zM12 14v3',
    undo: 'M4 10h10a6 6 0 0 1 6 6v2M9 5l-5 5 5 5',
    redo: 'M20 10H10a6 6 0 0 0-6 6v2m11-13 5 5-5 5',
    pencil: 'M4 15 16 3a2 2 0 0 1 3 0l2 2a2 2 0 0 1 0 3L9 20l-6 1zM14 5l5 5',
    sheet: 'M5 3h9l5 5v13H5zM14 3v5h5M9 13h6M9 17h5',
    minus: 'M5 12h14', plus: 'M5 12h14M12 5v14', chevron: 'm6 9 6 6 6-6',
    cursor: 'm4 3 16 9-7 1-4 7zM15 15l5 5',
    copy: 'M9 8h11v13H9zM5 16H3V3h11v2',
    trash: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
    rect: 'M5 5h14q3 0 3 3v8q0 3-3 3H5q-3 0-3-3V8q0-3 3-3z',
    oval: 'M22 12a10 7.5 0 1 1-20 0 10 7.5 0 1 1 20 0',
    ruler: 'M2 7h20v10H2zM6 7v5M10 7v3M14 7v5M18 7v3',
    x: 'm5 5 14 14M5 19 19 5',
    rotate: 'M4 10a8 8 0 1 1 2 8M4 4v6h6'
  };
  document.querySelectorAll('[data-i]').forEach(el => {
    el.setAttribute('aria-hidden','true');
    el.innerHTML = '<svg viewBox="0 0 24 24"><path d="' + icons[el.dataset.i] + '"/></svg>';
  });
  const zh = () => document.documentElement.lang === 'zh-CN';
  const t = (a,b) => zh() ? b : a;
  const strings = [...document.querySelectorAll('[data-zh],[data-title],[data-label]')].map(el => ({
    el, en: el.textContent, title: el.title, label: el.getAttribute('aria-label')
  }));
  function translate() {
    strings.forEach(({el, en, title, label}) => {
      if (el.dataset.zh) el.textContent = t(en,el.dataset.zh);
      if (el.dataset.title) {
        el.title = t(title,el.dataset.title);
        el.setAttribute('aria-label',el.title);
      }
      if (el.dataset.label) el.setAttribute('aria-label', t(label,el.dataset.label));
    });
  }
  translate();
  let timer;
  function note(s) {
    clearTimeout(timer);
    $('note').textContent = s;
    timer = setTimeout(() => $('note').textContent = '', 4600);
  }
  $('help').onclick = () => $('guide').showModal();
  document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());
  function toggleLanguage() {
    document.documentElement.lang = zh() ? 'en' : 'zh-CN';
    document.title = t('Remote Cutout · Printable remote covers','Remote Cutout · 遥控器纸罩');
    translate();
    note('');
  }
  return { $, t, zh, toggleLanguage, note };
})();
