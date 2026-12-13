/* prkl.link — терминал PRKL */
(function () {
  'use strict';

  // ======== НАСТРОЙКИ ========
  var TWITCH = 'perkelee_';   // канал: по нему проверяется, идёт ли стрим
  var LIVE_CHECK = true;      // проверять «в эфире» через decapi.me (false — не проверять)
  // ===========================

  function mq(q) { return !!(window.matchMedia && matchMedia(q).matches); }
  var reduce = mq('(prefers-reduced-motion: reduce)');
  var phone = mq('(max-width: 700px)') || mq('(pointer: coarse)');
  var SPEED = phone ? 0.5 : 1;   // на телефоне печатает вдвое быстрее — ссылки видны сразу
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  // ---------- часы ----------
  var clock = $('#clock');
  function tickClock() { var d = new Date(); clock.textContent = pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()); }
  tickClock(); setInterval(tickClock, 1000);

  // ---------- ссылки: незаполненные (с «ИМЯ» в адресе) показываем как «скоро» ----------
  $$('.links a[href]').forEach(function (a) {
    if (/ИМЯ|%D0%98%D0%9C%D0%AF/i.test(a.getAttribute('href'))) {
      var span = document.createElement('span');
      span.className = 'off';
      span.setAttribute('data-cmd', a.getAttribute('data-cmd') || '');
      span.setAttribute('data-msg', 'ссылка ещё не указана. скоро!');
      span.innerHTML = a.innerHTML;
      var d = $('.d', span); if (d) d.textContent = 'скоро';
      $$('.url, .badge', span).forEach(function (x) { x.remove(); });
      a.parentNode.replaceChild(span, a);
    }
  });

  // ---------- печать команд при загрузке ----------
  // печатаем в том порядке, в каком блоки стоят на экране (на телефоне он другой)
  var blocks = $$('.block').map(function (b, i) { return { b: b, o: +getComputedStyle(b).order || 0, i: i }; })
    .sort(function (x, y) { return x.o - y.o || x.i - y.i; }).map(function (x) { return x.b; });
  var done = false, timers = [];
  function later(f, ms) { timers.push(setTimeout(f, ms)); }
  function intro() {
    if (reduce) return;
    var ins = blocks.map(function (b) {
      var el = $('.cmd .in', b);
      return el ? { el: el, text: el.textContent } : null;
    });
    blocks.forEach(function (b, k) { b.classList.add('pending'); if (ins[k]) ins[k].el.textContent = ''; });
    var i = 0;
    function finish() {
      if (done) return;
      done = true;
      timers.forEach(clearTimeout);
      blocks.forEach(function (b, k) { b.classList.remove('pending', 'typing'); if (ins[k]) ins[k].el.textContent = ins[k].text; });
    }
    function next() {
      if (done) return;
      if (i >= blocks.length) return finish();
      var b = blocks[i], it = ins[i]; i++;
      b.classList.remove('pending');
      if (!it) { later(next, 120 * SPEED); return; }
      b.classList.add('typing');
      var n = 0;
      (function type() {
        if (done) return;
        it.el.textContent = it.text.slice(0, ++n);
        if (n < it.text.length) later(type, (22 + Math.random() * 38) * SPEED);
        else later(function () { b.classList.remove('typing'); later(next, 240 * SPEED); }, 160 * SPEED);
      })();
    }
    // любое нажатие — сразу показать всё
    ['keydown', 'pointerdown', 'wheel', 'touchstart'].forEach(function (ev) {
      window.addEventListener(ev, finish, { once: true, passive: true });
    });
    later(next, 250 * SPEED);
  }
  intro();

  // ---------- осциллограф ----------
  var cv = $('#scope'), cx = cv.getContext && cv.getContext('2d');
  var BEAT = [[0, 0], [18, 0], [24, -6], [30, 0], [44, 0], [48, 8], [53, -52], [58, 18], [62, 0], [80, 0], [92, -12], [104, 0], [160, 0]];
  var dpr = 1, W = 0, H = 0, t0 = performance.now();
  function resize() {
    if (!cx) return;
    var r = cv.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = cv.width = Math.max(1, Math.round(r.width * dpr));
    H = cv.height = Math.max(1, Math.round(r.height * dpr));
  }
  function wave() {
    var period = 230 * dpr, amp = H * 0.42 / 52, mid = H * 0.55, pts = [];
    for (var b0 = 0; b0 < W + period; b0 += period)
      BEAT.forEach(function (p) { pts.push([b0 + p[0] * period / 160, mid + p[1] * amp]); });
    return pts;
  }
  function yAt(pts, x) {
    for (var k = 0; k < pts.length - 1; k++)
      if (pts[k][0] <= x && pts[k + 1][0] >= x) {
        var f = (x - pts[k][0]) / Math.max(1e-6, pts[k + 1][0] - pts[k][0]);
        return pts[k][1] + (pts[k + 1][1] - pts[k][1]) * f;
      }
    return H / 2;
  }
  function draw(now) {
    if (!cx || !W) return;
    var pts = wave();
    var head = reduce ? W * 0.7 : (Math.max(0, now - t0) * 0.32 * dpr) % W, gap = 26 * dpr;
    cx.clearRect(0, 0, W, H);
    // сетка
    cx.fillStyle = 'rgba(51,255,51,0.16)';
    for (var gy = 0; gy <= 4; gy++) for (var gx = 0; gx < W; gx += 6 * dpr) cx.fillRect(gx, Math.round(gy * (H - dpr) / 4), dpr, dpr);
    // линия: свежая часть ярче, перед лучом — пробел, дальше старая развёртка
    var g = cx.createLinearGradient(0, 0, W, 0);
    var h = Math.min(1, Math.max(0, head / W)), e = Math.min(1, (head + gap) / W);
    g.addColorStop(0, 'rgba(51,255,51,0.25)');
    g.addColorStop(Math.max(0, h - 0.0001), 'rgba(51,255,51,1)');
    g.addColorStop(h, 'rgba(51,255,51,0)');
    g.addColorStop(e, 'rgba(51,255,51,0)');
    g.addColorStop(Math.min(1, e + 0.0001), 'rgba(51,255,51,0.2)');
    g.addColorStop(1, 'rgba(51,255,51,0.25)');
    cx.save();
    cx.strokeStyle = g; cx.lineWidth = 2 * dpr; cx.lineJoin = 'round';
    cx.shadowColor = 'rgba(0,255,0,0.8)'; cx.shadowBlur = 8 * dpr;
    cx.beginPath();
    pts.forEach(function (p, i) { if (i) cx.lineTo(p[0], p[1]); else cx.moveTo(p[0], p[1]); });
    cx.stroke();
    cx.fillStyle = '#d8ffd8'; cx.shadowBlur = 14 * dpr;
    cx.beginPath(); cx.arc(head, yAt(pts, head), 3 * dpr, 0, Math.PI * 2); cx.fill();
    cx.restore();
  }
  function loop(now) { if (!document.hidden) draw(now); if (!reduce) requestAnimationFrame(loop); }
  resize(); window.addEventListener('resize', function () { resize(); draw(performance.now()); });
  requestAnimationFrame(loop);

  // ---------- идёт ли стрим ----------
  var state = $('#state');
  function ruUptime(t) {
    var map = { day: 'д', hour: 'ч', minute: 'мин', second: 'с' }, out = [];
    t.replace(/(\d+)\s+(day|hour|minute|second)s?/gi, function (m, n, u) { if (u.toLowerCase() !== 'second' || !out.length) out.push(n + ' ' + map[u.toLowerCase()]); });
    return out.join(' ');
  }
  if (LIVE_CHECK && window.fetch) {
    state.textContent = 'проверяю…';
    var ctrl = window.AbortController ? new AbortController() : null;
    var to = setTimeout(function () { if (ctrl) ctrl.abort(); }, 6000);
    fetch('https://decapi.me/twitch/uptime/' + encodeURIComponent(TWITCH), { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
      .then(function (t) {
        clearTimeout(to);
        var up = ruUptime(t);
        if (up) {
          document.body.classList.add('live');
          state.textContent = 'active (running) — В ЭФИРЕ уже ' + up;
        } else if (/offline/i.test(t)) {
          state.textContent = 'inactive (dead) — сейчас оффлайн';
        } else throw new Error(t);
      })
      .catch(function () { clearTimeout(to); state.textContent = 'неизвестно — загляни на twitch.tv/' + TWITCH; });
  }

  // ---------- терминал ----------
  var cli = $('#cli'), log = $('#log'), hist = [], hpos = 0;
  function line(text, cls) {
    var p = document.createElement('p');
    if (cls) p.className = cls;
    p.textContent = text;
    log.appendChild(p);
    while (log.children.length > 80) log.removeChild(log.firstChild);
  }
  function linkList() {
    return $$('[data-cmd]').map(function (el) {
      return { el: el, names: (el.getAttribute('data-cmd') || '').toLowerCase().split(/\s+/), href: el.getAttribute('href'), msg: el.getAttribute('data-msg') };
    });
  }
  function textOf(el) { return el.textContent.replace(/\s+/g, ' ').replace('● В ЭФИРЕ', '').trim(); }
  var bio = textOf($('.bio'));
  var CMDS = {
    help: function () {
      return ['команды:',
        '  1–4 · twitch · tg · donate · yt — открыть ссылку',
        '  ls      — список ссылок',
        '  whoami  — кто здесь',
        '  status  — идёт ли стрим',
        '  date    — дата и время',
        '  clear   — очистить экран'];
    },
    ls: function () { return linkList().map(function (l) { return textOf(l.el); }); },
    whoami: function () { return ['Perkelee_ — ' + bio]; },
    status: function () { return ['stream.service: ' + state.textContent]; },
    date: function () { return [new Date().toLocaleString('ru-RU')]; },
    clear: function () { log.textContent = ''; return []; },
    sudo: function () { return ['[sudo] пароль для prkl: ********', 'prkl нет в файле sudoers. об этом инциденте будет доложено шляпе.']; },
    exit: function () { return ['выхода нет. ты уже на prkl.link']; },
    rm: function () { return ['rm: отказано в доступе. ломать — не строить.']; },
    radio: function () { return ['85.2 FM ловится только на перерывах стрима. не переключайся!']; },
    ping: function () { return ['ответ от стримера: «ещё минутку!»']; },
    hello: function () { return ['привет! набери help']; }
  };
  CMDS['привет'] = CMDS.hello; CMDS.dir = CMDS.ls; CMDS['?'] = CMDS.help; CMDS.cls = CMDS.clear;
  function open(l) {
    if (!l.href) { line(l.msg || 'пока недоступно'); return; }
    line('открываю ' + l.href.replace(/^https?:\/\/(www\.)?/, '') + ' …');
    var a = l.el;
    a.classList.add('hit'); setTimeout(function () { a.classList.remove('hit'); }, 600);
    window.open(l.href, '_blank', 'noopener');
  }
  function run(raw) {
    var echo = document.createElement('p');
    echo.className = 'echo';
    echo.innerHTML = '<span class="ps">prkl@link:~$</span> ';
    echo.appendChild(document.createTextNode(raw));
    log.appendChild(echo);
    var words = raw.trim().toLowerCase().split(/\s+/), cmd = words[0];
    if (!cmd) return;
    if ((cmd === 'open' || cmd === 'cd' || cmd === 'start') && words[1]) cmd = words[1];
    var hit = linkList().filter(function (l) { return l.names.indexOf(cmd) >= 0; })[0];
    if (hit) { open(hit); return; }
    var f = CMDS[cmd];
    if (f) f(words).forEach(function (t) { line(t); });
    else line('команда не найдена: ' + cmd + '. набери help');
  }
  function fit() { cli.style.width = (Math.max(cli.value.length, 0) + 1) + 'ch'; }
  cli.addEventListener('input', fit);
  cli.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      var v = cli.value; cli.value = ''; fit();
      if (v.trim()) { hist.push(v); hpos = hist.length; }
      run(v);
      cli.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'ArrowUp' && hist.length) {
      hpos = Math.max(0, hpos - 1); cli.value = hist[hpos]; fit(); e.preventDefault();
    } else if (e.key === 'ArrowDown' && hist.length) {
      hpos = Math.min(hist.length, hpos + 1); cli.value = hist[hpos] || ''; fit(); e.preventDefault();
    } else if (e.key === 'l' && e.ctrlKey) {
      log.textContent = ''; e.preventDefault();
    }
  });
  // печатаешь где угодно — текст попадает в терминал
  document.addEventListener('keydown', function (e) {
    if (e.target === cli || e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return;
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    cli.focus();
  });
  fit();

  // ---------- телефон: команды кнопками ----------
  var term = $('#term'), chips = $('#chips');
  function showEnd() { (term.classList.contains('kb-on') ? cli : chips).scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' }); }
  $$('#chips [data-run]').forEach(function (b) {
    b.addEventListener('click', function () { run(b.getAttribute('data-run')); showEnd(); });
  });
  $('#kbd').addEventListener('click', function () { term.classList.add('kb-on'); fit(); cli.focus(); showEnd(); });

  // ---------- поделиться ----------
  var share = $('#share');
  var SHARE = { title: 'Perkelee_ · prkl.link', text: 'Все ссылки Perkelee_: стримы, телеграм, ютуб, донаты', url: 'https://prkl.link/' };
  function flash(text) {
    var old = share.getAttribute('data-label') || share.innerHTML;
    share.setAttribute('data-label', old);
    share.classList.add('ok'); share.textContent = text;
    setTimeout(function () { share.classList.remove('ok'); share.innerHTML = old; }, 1800);
  }
  function copyText(t) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(t);
    return new Promise(function (ok, fail) {
      var ta = document.createElement('textarea');
      ta.value = t; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      var done = false; try { done = document.execCommand('copy'); } catch (e) {}
      ta.remove(); done ? ok() : fail();
    });
  }
  share.addEventListener('click', function () {
    if (navigator.share) { navigator.share(SHARE).catch(function () {}); return; }
    copyText(SHARE.url).then(function () { flash('ссылка скопирована: prkl.link'); },
                             function () { flash('prkl.link — скопируй вручную'); });
  });
})();
