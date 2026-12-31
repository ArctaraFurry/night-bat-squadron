/* ==========================================================================
   박쥐 특수편대 (Night-Bat Special Squadron) — app.js
   ========================================================================== */
(function () {
  'use strict';

  var DATA = window.NIGHT_BAT_DATA;
  if (!DATA || !Array.isArray(DATA.members)) {
    console.error('NIGHT_BAT_DATA를 불러오지 못했습니다.');
    return;
  }

  var members = DATA.members;
  var groups = DATA.groups || [];
  var byId = {};
  members.forEach(function (m) { byId[m.id] = m; });

  function imgUrl(file) {
    return 'assets/images/' + String(file).replace(/\.png$/i, '.webp');
  }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function clean(s) {
    return String(s == null ? '' : s).replace(/\*\*/g, '').replace(/\*/g, '').replace(/\s+/g, ' ').trim();
  }

  /* --------------------------------------------------- readable text formatter
     ?v=677b — 데이터 원문(data/members.js)은 그대로 두고 렌더링 시에만 문단을 나눈다.
     · ZWSP(\u200b) 제거, 기존 \n / \n\n 개행 존중
     · 문장 끝(. ! ? …) + 닫는 따옴표 뒤의 공백에서만 문장 분리 (7.2 같은 소수점은 보존)
     · 여는 따옴표(“ " 「 『)로 시작하는 대사는 문단을 새로 시작
     · [기본 정보]·[외형]·[상편]·대표 대사: 같은 섹션 라벨 앞에서 문단 분리
     · list 모드(features)에서는 ' · ' 항목 구분마다 줄바꿈 (가운뎃점은 그대로 표시)
     원문의 비공백 문자는 바꾸거나 지우지 않고, 문단 경계에서만 분리한다. */
  var SEC_LABELS = '기본 정보|외형|외관|복장·장비|무대|배경|성격·특징|성격·취향|성격|능력|능력치|스킬|수록 소설|수록 이미지|대표 대사|관계|약점|비밀 설정|5부작 소설|RPG 스탯|상편|중편|하편|외전 1|외전 2|상권|중권|하권';
  var SEC_BRACKET = '\\[(?:' + SEC_LABELS + ')\\]|\\[(?:상|중|하)\\]편';
  var SEC_LOOK = SEC_BRACKET + '|대표 대사:';
  var SEC_SPLIT_RE = new RegExp('\\s+(·\\s+)?(?=(?:' + SEC_LOOK + '))', 'g');
  var SEC_WRAP_RE = new RegExp('^(·\\s*)?(' + SEC_BRACKET + '|대표 대사:)');

  function splitSentences(str) {
    var marked = str.replace(/([.!?…]+[”"'』」]?)(\s+)/g, '$1\u0001$2');
    return marked.split('\u0001').map(function (s) { return s.replace(/^\s+|\s+$/g, ''); })
      .filter(function (s) { return s.length > 0; });
  }
  function groupSentences(sentences, target, breakOnQuote) {
    var paras = [], cur = '';
    sentences.forEach(function (s) {
      if (cur && breakOnQuote && /^[“"「『]/.test(s)) { paras.push(cur); cur = ''; }
      cur = cur ? (cur + ' ' + s) : s;
      if (cur.length >= target) { paras.push(cur); cur = ''; }
    });
    if (cur) paras.push(cur);
    return paras;
  }
  /* 목록 구분 ' · '을 괄호 바깥(최상위)에서만 줄바꿈으로 바꾼다 — 괄호 안 ' · '은 그대로 둔다 */
  function markTopLevelListBreaks(str) {
    var out = '', depth = 0;
    for (var i = 0; i < str.length; i++) {
      var ch = str.charAt(i);
      if (ch === '(' || ch === '（' || ch === '[' || ch === '〈' || ch === '《') depth++;
      else if (ch === ')' || ch === '）' || ch === ']' || ch === '〉' || ch === '》') { if (depth > 0) depth--; }
      if (depth === 0 && ch === ' ' && str.charAt(i + 1) === '·' && str.charAt(i + 2) === ' ') {
        out += '\u0002· '; i += 2; continue;
      }
      out += ch;
    }
    return out;
  }
  function formatReadableText(raw, opts) {
    opts = opts || {};
    var text = String(raw == null ? '' : raw)
      .replace(/[\u200b\u200c\u200d\ufeff]/g, '')
      .replace(/\r\n?/g, '\n')
      .replace(/\*\*/g, '')
      .replace(/[ \t\f\v]+/g, ' ')
      .replace(/ *\n */g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .replace(/^\s+|\s+$/g, '');
    if (!text) return '';
    var paras = [];
    text.split(/\n+/).forEach(function (line) {
      line = line.replace(/^\s+|\s+$/g, '');
      if (!line) return;
      line = line.replace(SEC_SPLIT_RE, function (m, dot) { return '\u0002' + (dot || ''); });
      line.split('\u0002').forEach(function (sec) {
        sec = sec.replace(/^\s+|\s+$/g, '');
        if (!sec) return;
        var blocks = opts.list ? markTopLevelListBreaks(sec).split('\u0002') : [sec];
        blocks.forEach(function (piece) {
          piece = piece.replace(/^\s+|\s+$/g, '');
          if (!piece) return;
          var isBullet = /^·\s/.test(piece) || piece === '·';
          var target = isBullet ? (opts.bulletTarget || 190) : (opts.target || 130);
          groupSentences(splitSentences(piece), target, !isBullet).forEach(function (p) {
            paras.push({ text: p, bullet: isBullet });
          });
        });
      });
    });
    if (!paras.length) return '';
    return paras.map(function (p) {
      var html = esc(p.text).replace(SEC_WRAP_RE, function (m, dot, label) {
        return (dot ? '<span class="txt-dot">·</span> ' : '') + '<span class="txt-sec">' + label + '</span>';
      });
      return '<p' + (p.bullet ? ' class="txt-li"' : '') + '>' + html + '</p>';
    }).join('');
  }
  /* 검증·확장용 참조 (렌더러 내부에서만 사용) */
  window.__nbsFormatReadableText = formatReadableText;
  function shortDate(d) {
    var mm = String(d || '').split('-');
    return mm.length === 3 ? mm[1] + '.' + mm[2] : (d || '');
  }
  function fullDate(d) { return String(d || '').replace(/-/g, '.'); }

  /* ------------------------------------------------------------------ theme */
  var root = document.documentElement;
  var themeBtn = document.getElementById('themeToggle');
  var themeMeta = document.querySelector('meta[name="theme-color"]');

  function applyTheme(t) {
    root.setAttribute('data-theme', t);
    var isLight = t === 'light';
    if (themeBtn) {
      themeBtn.querySelector('.tt-icon').textContent = isLight ? '☀' : '☾';
      themeBtn.querySelector('.tt-label').textContent = isLight ? '다크 모드' : '라이트 모드';
      themeBtn.setAttribute('aria-pressed', String(isLight));
    }
    if (themeMeta) themeMeta.setAttribute('content', isLight ? '#f2f5fb' : '#05070f');
  }
  var savedTheme = null;
  try { savedTheme = localStorage.getItem('nightbat-theme'); } catch (e) { savedTheme = null; }
  applyTheme(savedTheme === 'light' ? 'light' : 'dark');
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      applyTheme(next);
      try { localStorage.setItem('nightbat-theme', next); } catch (e) { /* ignore */ }
    });
  }

  /* --------------------------------------------------------------- data prep */
  var AVENGER_ORDER = ['엘리아엘', '로디엘', '토르엘', '네티엘', '스피엘', '브루엘', '파이엘', '블루엘'];
  var FOUNDER_ORDER = ['사마엘', '자하르', '라미엘', '아즈리엘', '아비엘'];
  var avengers = AVENGER_ORDER.map(function (n) { return members.filter(function (m) { return m.ko === n; })[0]; }).filter(Boolean);
  if (avengers.length === 0) avengers = members.filter(function (m) { return !!m.avengers; });
  var founders = FOUNDER_ORDER.map(function (n) { return members.filter(function (m) { return m.ko === n; })[0]; }).filter(Boolean);
  var youngAvengers = members.filter(function (m) { return !!(m && (m.youngAvengers || m.group === 'young-avengers')); });

  var idOrder = {};
  members.forEach(function (m, i) { idOrder[m.id] = i; });

  // 고유 번호: member.number 우선, 없으면 전체 개수 기준 역순(#271 → #1)
  var numOf = {};
  members.forEach(function (m, i) {
    numOf[m.id] = (typeof m.number === 'number' && m.number > 0) ? m.number : members.length - i;
  });

  var haystack = {};
  members.forEach(function (m) {
    haystack[m.id] = [
      m.ko, m.en, m.role, m.age, m.eyes, m.features,
      m.story && m.story.title, m.story && m.story.summary,
      (m.extraStories || []).map(function (s) { return [s.title, s.subtitle, s.summary, (s.parts || []).map(function (p) { return (p.label || '') + ' ' + (p.title || '') + ' ' + (p.text || ''); }).join(' ')].join(' '); }).join(' '),
      (m.tags || []).join(' '),
      m.stats.height, m.stats.weight, m.stats.bf, m.stats.bmi, m.stats.wingspan,
      m.date,
      m.avengers ? ('양자영역 어벤져스 ' + m.avengers.weapon + ' ' + m.avengers.motif) : '',
      m.youngAvengers ? ('영어벤져스 young avengers ' + m.youngAvengers.weapon + ' ' + m.youngAvengers.motif) : '',
      m.founder ? '창설 5인방' : '',
      m.groupLabel || '', m.group === 'steel' ? '스틸 베일 steel veil' : '',
      m.group === 'xmen' ? '엑스맨 유니버스 xmen 갬빗 gambit' : '',
      '#' + numOf[m.id], String(numOf[m.id]), numOf[m.id] + '번'
    ].map(clean).join(' ').toLowerCase();
  });

  /* -------------------------------------------------------------- hero stats */
  var statCounts = [
    DATA.stats.members,
    DATA.stats.images,
    avengers.length,
    youngAvengers.length,
    groups.length
  ];
  var statEls = document.querySelectorAll('#heroStats .stat .num');
  statEls.forEach(function (el, i) {
    if (typeof statCounts[i] === 'number') el.setAttribute('data-count', String(statCounts[i]));
  });
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function runCounters() {
    statEls.forEach(function (el) {
      var target = parseInt(el.getAttribute('data-count'), 10) || 0;
      if (reduced) { el.textContent = String(target); return; }
      var start = null, dur = 800;
      function tick(ts) {
        if (start === null) start = ts;
        var p = Math.min(1, (ts - start) / dur);
        var eased = 1 - Math.pow(1 - p, 3);
        el.textContent = String(Math.round(target * eased));
        if (p < 1) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
  }
  runCounters();

  // foot stats
  var fm = document.getElementById('footMembers');
  var fi = document.getElementById('footImages');
  if (fm) fm.textContent = String(DATA.stats.members);
  if (fi) fi.textContent = String(DATA.stats.images);

  /* ------------------------------------------------------------- lineup chips */
  var lineup = document.getElementById('lineupChips');
  if (lineup) {
    var cnt223 = members.filter(function (m) { return m.stats.height === '223cm'; }).length;
    var cnt160 = members.filter(function (m) { return m.stats.height === '160cm'; }).length;
    var cntTri = members.filter(function (m) { return /세눈박이|오드아이/.test(m.eyes); }).length;
    var cntSteel = members.filter(isSteel).length;
    var cntXmen = members.filter(isXmen).length;
    var chips = [
      ['223cm 고정 라인업', cnt223],
      ['160cm 전선 라인업', cnt160],
      ['세눈박이 오드아이', cntTri],
      ['창설 5인방', founders.length],
      ['양자영역 어벤져스 8인방', avengers.length],
      ['영어벤져스 (Young Avengers)', youngAvengers.length],
      ['🛡️ 스틸 베일', cntSteel],
      ['🃏 엑스맨 유니버스', cntXmen]
    ];
    lineup.innerHTML = chips.map(function (c) {
      return '<span class="lineup-chip"><b>' + c[1] + '</b>명 · ' + esc(c[0]) + '</span>';
    }).join('');
  }

  /* ---------------------------------------------------------------- founders */
  var foundersRow = document.getElementById('foundersRow');
  if (foundersRow) {
    foundersRow.innerHTML = founders.map(function (m) {
      return '<button class="founder-card" type="button" data-id="' + esc(m.id) + '" aria-label="' + esc(m.ko) + ' 프로필 보기">' +
        '<img src="' + esc(imgUrl(m.img)) + '" alt="' + esc(m.ko) + ' 일러스트" loading="lazy" decoding="async" draggable="false" />' +
        '<span class="founder-name">' + esc(m.ko) + '<small>' + esc(m.en) + '</small></span>' +
        '</button>';
    }).join('');
  }

  /* ---------------------------------------------------------------- avengers */
  var avGrid = document.getElementById('avengersGrid');
  if (avGrid) {
    avGrid.innerHTML = avengers.map(function (m) {
      var av = m.avengers || {};
      return '<article class="avenger-card" data-id="' + esc(m.id) + '">' +
        '<div class="av-media" data-open="' + esc(m.id) + '">' +
          '<img src="' + esc(imgUrl(m.img)) + '" alt="' + esc(m.ko) + ' — ' + esc(av.weapon || '') + ' 일러스트" loading="lazy" decoding="async" draggable="false" />' +
          '<span class="mc-num" aria-hidden="true">#' + numOf[m.id] + '</span>' +
          '<span class="av-code">' + esc(av.code || 'AVENGER') + '</span>' +
        '</div>' +
        '<div class="av-body">' +
          '<h3 class="av-name">' + esc(m.ko) + ' <span>' + esc(m.en) + '</span></h3>' +
          '<p class="av-weapon">' + esc(av.weapon || m.role || '') + '</p>' +
          '<p class="av-motif">' + esc(av.motif || '') + '</p>' +
          (av.line ? '<p class="av-line">“' + esc(av.line) + '”</p>' : '') +
          '<button class="av-open" type="button" data-open="' + esc(m.id) + '">프로필 보기 →</button>' +
        '</div>' +
      '</article>';
    }).join('');
  }

  /* ---------------------------------------------------------------- gallery */
  var galGrid = document.getElementById('galleryGrid');
  if (galGrid) {
    galGrid.innerHTML = groups.map(function (g, i) {
      return '<button class="gallery-card" type="button" data-group="' + i + '" aria-label="' + esc(g.title) + ' 크게 보기">' +
        '<img src="' + esc(imgUrl(g.file)) + '" alt="' + esc(g.title) + ' — ' + esc(g.desc) + '" loading="lazy" decoding="async" draggable="false" />' +
        '<span class="gc-body"><strong>' + esc(g.title) + '</strong><small>' + esc(g.desc) + ' · ' + esc(fullDate(g.date)) + '</small></span>' +
        '</button>';
    }).join('');
  }

  /* ---------------------------------------------------------------- archive */
  function isSteel(m) { return m.group === 'steel' || m.category === 'steel'; }
  function isXmen(m) { return m.group === 'xmen' || m.category === 'xmen' || !!m.xmen; }
  function isYoungAvenger(m) { return !!(m && (m.youngAvengers || m.group === 'young-avengers')); }
  var FILTERS = [
    { key: 'all', label: '전체', test: function () { return true; } },
    { key: 'steel', label: '🛡️ 스틸 베일', test: function (m) { return isSteel(m); } },
    { key: 'xmen', label: '🃏 엑스맨 유니버스', test: function (m) { return isXmen(m); } },
    { key: 'avengers', label: '양자영역 어벤져스', test: function (m) { return !!m.avengers; } },
    { key: 'youngavengers', label: '영어벤져스', test: function (m) { return isYoungAvenger(m); } },
    { key: 'founders', label: '창설 5인방', test: function (m) { return m.founder; } },
    { key: 'tall223', label: '223cm 고정', test: function (m) { return m.stats.height === '223cm'; } },
    { key: 'front160', label: '160cm 전선', test: function (m) { return m.stats.height === '160cm'; } },
    { key: 'other', label: '그 외 라인업', test: function (m) { return !(isSteel(m) || isXmen(m) || m.avengers || isYoungAvenger(m) || m.founder || m.stats.height === '223cm' || m.stats.height === '160cm'); } }
  ];

  var state = { query: '', filter: 'all', sort: 'newest', limit: 24 };
  var searchInput = document.getElementById('searchInput');
  var clearSearch = document.getElementById('clearSearch');
  var sortSelect = document.getElementById('sortSelect');
  var chipsBox = document.getElementById('filterChips');
  var grid = document.getElementById('grid');
  var emptyBox = document.getElementById('empty');
  var resultCount = document.getElementById('resultCount');
  var loadMore = document.getElementById('loadMore');

  function filterCount(f) {
    return members.filter(f.test).length;
  }
  function renderChips() {
    var prevScroll = chipsBox ? chipsBox.scrollLeft : 0;
    chipsBox.innerHTML = FILTERS.map(function (f) {
      var active = f.key === state.filter;
      return '<button class="chip' + (active ? ' is-active' : '') + '" type="button" data-filter="' + f.key + '" aria-pressed="' + active + '">' +
        esc(f.label) + ' <b>' + filterCount(f) + '</b></button>';
    }).join('');
    if (chipsBox) chipsBox.scrollLeft = prevScroll;
  }
  function statNum(v) { var n = parseFloat(String(v || '').replace(/[^0-9.]/g, '')); return isNaN(n) ? 0 : n; }

  function getFiltered() {
    var f = FILTERS.filter(function (x) { return x.key === state.filter; })[0] || FILTERS[0];
    var list = members.filter(f.test);
    var q = state.query.trim().toLowerCase().replace(/#\s+(?=\d)/g, '#');
    // '323' · '#323' · '323번'처럼 대원 번호만 입력한 경우 → 번호 정확 일치 대원을 맨 앞에 배치
    var numQ = /^#?\d+$/.test(q) ? String(parseInt(q.replace('#', ''), 10)) : (/^\d+번$/.test(q) ? String(parseInt(q.replace('번', ''), 10)) : null);
    if (q) {
      var words = q.split(/\s+/);
      list = list.filter(function (m) {
        var h = haystack[m.id];
        return words.every(function (w) { return h.indexOf(w) !== -1; });
      });
    }
    list = list.slice();
    if (state.sort === 'name') {
      list.sort(function (a, b) { return a.ko.localeCompare(b.ko, 'ko'); });
    } else if (state.sort === 'height') {
      list.sort(function (a, b) { return (statNum(b.stats.height) - statNum(a.stats.height)) || (idOrder[a.id] - idOrder[b.id]); });
    } else if (state.sort === 'wingspan') {
      list.sort(function (a, b) { return (statNum(b.stats.wingspan) - statNum(a.stats.wingspan)) || (idOrder[a.id] - idOrder[b.id]); });
    } else {
      list.sort(function (a, b) { return idOrder[a.id] - idOrder[b.id]; });
    }
    if (numQ !== null) {
      var exactNum = [], otherNum = [];
      list.forEach(function (m) { (String(numOf[m.id]) === numQ ? exactNum : otherNum).push(m); });
      list = exactNum.concat(otherNum);
    }
    return list;
  }

  function badgeHtml(m) {
    if (isSteel(m)) return '<span class="mc-badge steel">🛡️ 스틸 베일</span>';
    if (isXmen(m)) return '<span class="mc-badge xmen">🃏 엑스맨 유니버스</span>';
    if (m.avengers) return '<span class="mc-badge">어벤져스</span>';
    if (isYoungAvenger(m)) return '<span class="mc-badge young">영어벤져스</span>';
    if (m.founder) return '<span class="mc-badge founder">창설 5인</span>';
    return '';
  }
  function cardHtml(m) {
    var tags = (m.tags || []).filter(function (t) { return t !== '박쥐날개' && t !== '수영복' && t !== '후드망토' && t !== '고글'; }).slice(0, 3);
    var h = m.stats.height || '—';
    var w = m.stats.wingspan || '—';
    return '<article class="member-card" data-id="' + esc(m.id) + '" tabindex="0" role="button" aria-label="' + esc(m.ko) + ' (' + esc(m.en) + ') 프로필 보기">' +
      '<div class="mc-media">' +
        '<img src="' + esc(imgUrl(m.img)) + '" alt="' + esc(m.ko) + ' 일러스트" loading="lazy" decoding="async" draggable="false" />' +
        '<span class="mc-num">#' + numOf[m.id] + '</span>' +
        badgeHtml(m) +
        '<span class="mc-date">' + esc(shortDate(m.date)) + '</span>' +
      '</div>' +
      '<div class="mc-body">' +
        '<div class="mc-title"><h3>' + esc(m.ko) + '</h3><span class="mc-en">' + esc(m.en) + '</span></div>' +
        '<p class="mc-role">' + esc(clean(m.tagline || m.role) || '박쥐 특수편대 대원') + '</p>' +
        '<div class="mc-tags">' + tags.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') + '</div>' +
        '<dl class="mc-stats"><div><dt>키</dt><dd>' + esc(h) + '</dd></div><div><dt>날개</dt><dd>' + esc(w) + '</dd></div></dl>' +
      '</div>' +
    '</article>';
  }

  var currentList = [];
  function renderGrid() {
    currentList = getFiltered();
    var slice = currentList.slice(0, state.limit);
    grid.innerHTML = slice.map(cardHtml).join('');
    var total = members.length;
    if (currentList.length === 0) {
      resultCount.innerHTML = '조건에 맞는 대원 <b>0</b>명 · 전체 ' + total + '명';
      emptyBox.hidden = false;
      loadMore.hidden = true;
    } else {
      resultCount.innerHTML = '조건에 맞는 대원 <b>' + currentList.length + '</b>명 · 전체 ' + total + '명 · 현재 ' + slice.length + '명 표시';
      emptyBox.hidden = true;
      var more = state.limit < currentList.length;
      loadMore.hidden = !more;
      if (more) {
        var remain = currentList.length - state.limit;
        loadMore.textContent = '더 보기 (' + Math.min(24, remain) + '명 · 남은 ' + remain + '명)';
      }
    }
  }

  searchInput && searchInput.addEventListener('input', function () {
    state.query = searchInput.value;
    state.limit = 24;
    clearSearch.classList.toggle('is-visible', state.query.length > 0);
    renderGrid();
  });
  clearSearch && clearSearch.addEventListener('click', function () {
    searchInput.value = '';
    state.query = '';
    state.limit = 24;
    clearSearch.classList.remove('is-visible');
    renderGrid();
    searchInput.focus();
  });
  sortSelect && sortSelect.addEventListener('change', function () {
    state.sort = sortSelect.value;
    renderGrid();
  });
  chipsBox && chipsBox.addEventListener('click', function (e) {
    var btn = e.target.closest('.chip');
    if (!btn) return;
    state.filter = btn.getAttribute('data-filter');
    state.limit = 24;
    renderChips();
    renderGrid();
    var arch = document.getElementById('archive');
    if (arch && arch.getBoundingClientRect().top > window.innerHeight * 0.6) {
      arch.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    }
  });
  loadMore && loadMore.addEventListener('click', function () {
    state.limit += 24;
    renderGrid();
  });
  /* 헤더 ‘대원 아카이브 검색 →’ — 필터를 전체로 되돌리고 검색어를 비운 뒤 아카이브로 이동 + 검색창 포커스 */
  var headArchiveSearch = document.getElementById('headArchiveSearch');
  headArchiveSearch && headArchiveSearch.addEventListener('click', function (e) {
    e.preventDefault();
    state.filter = 'all';
    state.query = '';
    state.limit = 24;
    if (searchInput) searchInput.value = '';
    if (clearSearch) clearSearch.classList.remove('is-visible');
    renderChips();
    renderGrid();
    var arch = document.getElementById('archive');
    var focusSearch = function () {
      if (!searchInput) return;
      try { searchInput.focus({ preventScroll: true }); } catch (err) { searchInput.focus(); }
    };
    if (arch) {
      if (reduced) {
        arch.scrollIntoView({ block: 'start' });
        focusSearch();
      } else {
        var done = false;
        var whenArrived = function () {
          if (done) return;
          done = true;
          if ('onscrollend' in window) window.removeEventListener('scrollend', whenArrived);
          focusSearch();
        };
        if ('onscrollend' in window) window.addEventListener('scrollend', whenArrived);
        arch.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setTimeout(whenArrived, 900);
      }
    } else {
      focusSearch();
    }
    if (history.replaceState) {
      try { history.replaceState(null, '', '#archive'); } catch (err) {}
    }
  });

  /* 헤더 ‘메뉴 ▾’ 리스트형 드롭다운 — 열기/닫기 (항목 클릭·바깥 클릭·Escape) */
  var headMenuBtn = document.getElementById('headMenuBtn');
  var headMenuPanel = document.getElementById('headMenuPanel');
  function setHeadMenu(open) {
    if (!headMenuBtn || !headMenuPanel) return;
    headMenuPanel.hidden = !open;
    headMenuBtn.setAttribute('aria-expanded', String(open));
  }
  if (headMenuBtn && headMenuPanel) {
    headMenuBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      setHeadMenu(headMenuPanel.hidden);
    });
    headMenuPanel.addEventListener('click', function (e) {
      if (e.target.closest('a')) setHeadMenu(false);
    });
    document.addEventListener('click', function (e) {
      if (headMenuPanel.hidden) return;
      if (headMenuBtn.contains(e.target) || headMenuPanel.contains(e.target)) return;
      setHeadMenu(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !headMenuPanel.hidden) {
        setHeadMenu(false);
        headMenuBtn.focus();
      }
    });
  }

  function cardClick(e) {
    var card = e.target.closest('.member-card');
    if (card) openMember(card.getAttribute('data-id'));
  }
  grid.addEventListener('click', cardClick);
  grid.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') {
      var card = e.target.closest('.member-card');
      if (card) { e.preventDefault(); openMember(card.getAttribute('data-id')); }
    }
  });
  foundersRow && foundersRow.addEventListener('click', function (e) {
    var c = e.target.closest('.founder-card');
    if (c) openMember(c.getAttribute('data-id'));
  });
  avGrid && avGrid.addEventListener('click', function (e) {
    var t = e.target.closest('[data-open]');
    if (t) openMember(t.getAttribute('data-open'));
  });

  /* 기밀 작전 부대 브리핑 — 11인 호출부호 버튼 → 해당 대원 모달 열기 */
  var dossierRoster = document.getElementById('dossierRoster');
  dossierRoster && dossierRoster.addEventListener('click', function (e) {
    var t = e.target.closest('[data-open-member]');
    if (t) openMember(t.getAttribute('data-open-member'));
  });

  /* 흑철야행회 브리핑 — 핵심 간부 4인·산하 4개 직할 조직 버튼 → 해당 대원 모달 열기 (#571~#590) */
  var kuroganeRoster = document.getElementById('kuroganeRoster');
  kuroganeRoster && kuroganeRoster.addEventListener('click', function (e) {
    var t = e.target.closest('[data-open-member]');
    if (t) openMember(t.getAttribute('data-open-member'));
  });
  var kuroganeDivisions = document.getElementById('kuroganeDivisions');
  kuroganeDivisions && kuroganeDivisions.addEventListener('click', function (e) {
    var t = e.target.closest('[data-open-member]');
    if (t) openMember(t.getAttribute('data-open-member'));
  });

  /* 백은성좌회·구미야화단 브리핑 — 소속 호출 버튼 → 해당 대원 모달 열기 (#601~#611) */
  ['astralRoster', 'emberRoster'].forEach(function (rid) {
    var box = document.getElementById(rid);
    if (!box) return;
    box.addEventListener('click', function (e) {
      var t = e.target.closest('[data-open-member]');
      if (t) openMember(t.getAttribute('data-open-member'));
    });
  });

  /* ------------------------------------------------------------ member modal */
  var modal = document.getElementById('memberModal');
  var modalClose = document.getElementById('modalClose');
  var modalMainImg = document.getElementById('modalMainImg');
  var modalMainCap = document.getElementById('modalMainCap');
  var modalThumbs = document.getElementById('modalThumbs');
  var modalEyebrow = document.getElementById('modalEyebrow');
  var modalTitle = document.getElementById('modalTitle');
  var modalEn = document.getElementById('modalEn');
  var modalRole = document.getElementById('modalRole');
  var modalProfileLink = document.getElementById('modalProfileLink');
  var modalTags = document.getElementById('modalTags');
  var modalAvengers = document.getElementById('modalAvengers');
  var modalStats = document.getElementById('modalStats');
  var modalEyesBlock = document.getElementById('modalEyesBlock');
  var modalEyes = document.getElementById('modalEyes');
  var modalFeatBlock = document.getElementById('modalFeatBlock');
  var modalFeat = document.getElementById('modalFeat');
  var modalStoryBlock = document.getElementById('modalStoryBlock');
  var modalStoryTitle = document.getElementById('modalStoryTitle');
  var modalStory = document.getElementById('modalStory');
  var modalExtraStoriesBlock = document.getElementById('modalExtraStoriesBlock');
  var modalExtraStoriesBox = document.getElementById('modalExtraStories');
  var modalPrev = document.getElementById('modalPrev');
  var modalNext = document.getElementById('modalNext');
  var modalList = [];
  var currentId = null;

  function modalSlides(m) {
    var slides = [{ src: imgUrl(m.img), caption: m.ko + ' — ' + (clean(m.role) || '기본 일러스트') }];
    (m.extras || []).forEach(function (ex) {
      slides.push({ src: imgUrl(ex.file), caption: ex.caption || (m.ko + ' — 추가 컷') });
    });
    return slides;
  }

  function showSlide(slide, idx, slides) {
    modalMainImg.src = slide.src;
    modalMainImg.alt = slide.caption + ' 일러스트';
    modalMainCap.textContent = slide.caption;
    var thumbs = modalThumbs.querySelectorAll('.modal-thumb');
    thumbs.forEach(function (t, i) { t.classList.toggle('is-active', i === idx); });
  }

  function fillModal(m) {
    currentId = m.id;
    var slides = modalSlides(m);
    modalEyebrow.textContent = '#' + numOf[m.id] + ' · ' + (isSteel(m) ? '🛡️ 스틸 베일' : isXmen(m) ? '🃏 엑스맨 유니버스' : m.avengers ? '양자영역 어벤져스 8인방' : isYoungAvenger(m) ? '영어벤져스 (Young Avengers)' : m.founder ? '창설 5인방' : 'NIGHT-BAT SPECIAL SQUADRON') + ' · ' + fullDate(m.date);
    modalTitle.textContent = m.ko;
    modalEn.textContent = m.en;
    if (modalRole) {
      var roleLine = clean(m.tagline || m.role);
      modalRole.innerHTML = formatReadableText(m.tagline || m.role, { target: 120 });
      modalRole.hidden = !roleLine;
    }
    if (modalProfileLink) {
      if (m.profileUrl) {
        modalProfileLink.hidden = false;
        modalProfileLink.innerHTML = '<a class="ember-btn ember-btn-primary" href="' + esc(m.profileUrl) + '">' + esc(m.profileLabel || '상세 HTML 프로필 열기') + ' <span aria-hidden="true">→</span></a>';
      } else {
        modalProfileLink.hidden = true;
        modalProfileLink.innerHTML = '';
      }
    }
    var tags = (m.tags || []).slice();
    modalTags.innerHTML = tags.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('');

    var avBox = m.avengers || m.youngAvengers;
    if (avBox) {
      modalAvengers.hidden = false;
      modalAvengers.innerHTML = '<span class="ab-label">' + (m.avengers ? '양자영역 어벤져스' : '영어벤져스 (Young Avengers)') + ' · ' + esc(avBox.code) + '</span>' +
        '<span class="ab-weapon">' + esc(avBox.weapon) + '</span>' +
        '<p class="ab-motif">모티브 — ' + esc(avBox.motif) + '</p>' +
        '<p class="ab-line">“' + esc(avBox.line) + '”</p>';
    } else {
      modalAvengers.hidden = true;
      modalAvengers.innerHTML = '';
    }

    var st = m.stats || {};
    var statRows = [
      ['키', st.height || '—'],
      ['몸무게', st.weight || '—'],
      ['체지방률', st.bf || '—'],
      ['BMI', st.bmi || '—'],
      ['날개폭', st.wingspan || '—'],
      ['나이', clean(m.age) || '—']
    ];
    modalStats.innerHTML = statRows.map(function (r) {
      return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>';
    }).join('');

    if (m.eyes) {
      modalEyesBlock.hidden = false;
      modalEyesBlock.querySelector('h3').textContent = /오드아이|세눈박이/.test(m.eyes) ? '세눈박이 오드아이' : '눈 · 인상';
      modalEyes.textContent = clean(m.eyes);
    } else {
      modalEyesBlock.hidden = true;
    }

    if (m.features) {
      modalFeatBlock.hidden = false;
      modalFeat.innerHTML = formatReadableText(m.features, { list: true, target: 135 });
    } else {
      modalFeatBlock.hidden = true;
      modalFeat.innerHTML = '';
    }

    var stT = m.story && m.story.title ? clean(m.story.title) : '';
    var stS = m.story && m.story.summary ? m.story.summary : '';
    if (stT || stS) {
      modalStoryBlock.hidden = false;
      modalStoryTitle.hidden = !stT;
      modalStoryTitle.textContent = stT;
      modalStory.innerHTML = formatReadableText(stS, { target: 130 });
      modalStory.hidden = !stS;
    } else {
      modalStoryBlock.hidden = true;
      modalStory.innerHTML = '';
    }

    var extraStories = Array.isArray(m.extraStories) ? m.extraStories : [];
    if (modalExtraStoriesBlock && modalExtraStoriesBox) {
      if (extraStories.length) {
        modalExtraStoriesBlock.hidden = false;
        var exHead = modalExtraStoriesBlock.querySelector('h3');
        if (exHead) exHead.textContent = extraStories[0].heading || '수록 소설 · 합동 5부작';
        modalExtraStoriesBox.innerHTML = extraStories.map(function (s) {
          return '<p class="story-title">' + esc(s.title || '') + '</p>' +
            (s.subtitle ? '<p class="story-sub">' + esc(s.subtitle) + '</p>' : '') +
            (s.summary ? '<div class="story-body readable-text">' + formatReadableText(s.summary, { target: 130 }) + '</div>' : '') +
            '<div class="story-parts">' + (s.parts || []).map(function (p, i) {
              return '<details class="story-part"' + (i === 0 ? ' open' : '') + '><summary><span class="part-label">' + esc(p.label || '') + '</span>' +
                '<span class="part-title">' + esc(p.title || '') + '</span><span class="arrow" aria-hidden="true">▶</span></summary>' +
                '<div class="part-text readable-text">' + formatReadableText(p.text || '', { target: 130 }) + '</div></details>';
            }).join('') + '</div>';
        }).join('');
      } else {
        modalExtraStoriesBlock.hidden = true;
        modalExtraStoriesBox.innerHTML = '';
      }
    }

    modalThumbs.innerHTML = slides.length > 1 ? slides.map(function (s, i) {
      return '<button class="modal-thumb' + (i === 0 ? ' is-active' : '') + '" type="button" data-slide="' + i + '" aria-label="' + esc(s.caption) + ' 크게 보기">' +
        '<img src="' + esc(s.src) + '" alt="" loading="lazy" draggable="false" /></button>';
    }).join('') : '';

    modalThumbs.onclick = function (e) {
      var b = e.target.closest('.modal-thumb');
      if (!b) return;
      var idx = parseInt(b.getAttribute('data-slide'), 10) || 0;
      showSlide(slides[idx], idx, slides);
    };
    showSlide(slides[0], 0, slides);

    var idx = modalList.indexOf(m.id);
    modalPrev.disabled = idx <= 0;
    modalNext.disabled = idx < 0 || idx >= modalList.length - 1;
  }

  function openMember(id) {
    var m = byId[id];
    if (!m) return;
    var filtered = getFiltered().map(function (x) { return x.id; });
    modalList = filtered.indexOf(id) !== -1 ? filtered : members.map(function (x) { return x.id; });
    fillModal(m);
    if (typeof modal.showModal === 'function') {
      if (modal.open) { modal.close(); }
      modal.showModal();
    } else {
      modal.setAttribute('open', '');
    }
    document.body.classList.add('modal-open');
    modal.querySelector('.modal-inner').scrollTop = 0;
  }

  function stepModal(dir) {
    var idx = modalList.indexOf(currentId);
    var next = modalList[idx + dir];
    if (next) {
      fillModal(byId[next]);
      var inner = modal.querySelector('.modal-inner');
      if (inner) inner.scrollTop = 0;
    }
  }
  modalPrev && modalPrev.addEventListener('click', function () { stepModal(-1); });
  modalNext && modalNext.addEventListener('click', function () { stepModal(1); });
  modalClose && modalClose.addEventListener('click', function () { modal.close(); });
  modal.addEventListener('click', function (e) { if (e.target === modal) modal.close(); });
  modal.addEventListener('close', function () {
    closeLightbox();
    if (!groupModal.open) document.body.classList.remove('modal-open');
  });

  /* ---------------------------------------------------------------- lightbox */
  var lightbox = document.getElementById('lightbox');
  var lightboxScroll = document.getElementById('lightboxScroll');
  var lightboxStage = document.getElementById('lightboxStage');
  var lightboxImg = document.getElementById('lightboxImg');
  var lightboxCap = document.getElementById('lightboxCap');
  var lightboxClose = document.getElementById('lightboxClose');
  var lightboxZoom = document.getElementById('lightboxZoom');

  function setLightboxFit(isFit) {
    if (!lightbox) return;
    lightbox.classList.toggle('is-fit', !!isFit);
    if (lightboxZoom) lightboxZoom.textContent = isFit ? '원본 크기 (100%)' : '화면에 맞추기';
  }
  function openLightbox(src, alt, cap) {
    if (!lightbox || !src) return;
    lightboxImg.src = src;
    lightboxImg.alt = alt || '';
    if (lightboxCap) lightboxCap.textContent = cap || '';
    setLightboxFit(false);
    if (lightboxScroll) { lightboxScroll.scrollTop = 0; lightboxScroll.scrollLeft = 0; }
    if (typeof lightbox.showModal === 'function') {
      if (!lightbox.open) lightbox.showModal();
    } else {
      lightbox.setAttribute('open', '');
    }
  }
  function closeLightbox() {
    if (!lightbox) return;
    if (typeof lightbox.close === 'function') { if (lightbox.open) lightbox.close(); }
    else lightbox.removeAttribute('open');
  }
  if (modalMainImg) {
    modalMainImg.setAttribute('tabindex', '0');
    modalMainImg.setAttribute('role', 'button');
    modalMainImg.setAttribute('aria-label', '일러스트 원본 크기로 보기');
    modalMainImg.addEventListener('click', function () {
      openLightbox(modalMainImg.currentSrc || modalMainImg.src, modalMainImg.alt, modalMainCap ? modalMainCap.textContent : '');
    });
    modalMainImg.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openLightbox(modalMainImg.currentSrc || modalMainImg.src, modalMainImg.alt, modalMainCap ? modalMainCap.textContent : '');
      }
    });
  }
  lightboxClose && lightboxClose.addEventListener('click', closeLightbox);
  lightboxZoom && lightboxZoom.addEventListener('click', function () { setLightboxFit(!lightbox.classList.contains('is-fit')); });
  lightboxImg && lightboxImg.addEventListener('click', function (e) {
    e.stopPropagation();
    setLightboxFit(!lightbox.classList.contains('is-fit'));
  });
  lightbox && lightbox.addEventListener('click', function (e) {
    if (e.target === lightbox || e.target === lightboxScroll || e.target === lightboxStage) closeLightbox();
  });
  lightbox && lightbox.addEventListener('close', function () {
    setLightboxFit(false);
    if (modal.open && modalMainImg) modalMainImg.focus();
  });

  /* ------------------------------------------------------------- group modal */
  var groupModal = document.getElementById('groupModal');
  var groupClose = document.getElementById('groupClose');
  var groupImg = document.getElementById('groupImg');
  var groupTitle = document.getElementById('groupTitle');
  var groupDesc = document.getElementById('groupDesc');

  galGrid && galGrid.addEventListener('click', function (e) {
    var b = e.target.closest('.gallery-card');
    if (!b) return;
    var g = groups[parseInt(b.getAttribute('data-group'), 10)];
    if (!g) return;
    groupImg.src = imgUrl(g.file);
    groupImg.alt = g.title + ' — ' + g.desc;
    groupTitle.textContent = g.title;
    groupDesc.textContent = g.desc + ' · ' + fullDate(g.date);
    if (typeof groupModal.showModal === 'function') groupModal.showModal();
    document.body.classList.add('modal-open');
  });
  groupClose && groupClose.addEventListener('click', function () { groupModal.close(); });
  groupModal.addEventListener('click', function (e) { if (e.target === groupModal) groupModal.close(); });
  groupModal.addEventListener('close', function () {
    if (!modal.open) document.body.classList.remove('modal-open');
  });

  /* --------------------------------------------- image-save protection (?v=728b)
     이미지 우클릭 · 드래그 · Ctrl/Cmd+S 저장을 막는다. 텍스트 입력과 클릭/스크롤/검색은 그대로. */
  var PROTECT_IMG_SEL = 'img, .mc-media, .av-media, .modal-figure, .modal-media, .modal-thumb, .lightbox, .lightbox-scroll, .lightbox-stage, .group-inner, .founder-card, .gallery-card';
  function hardenImage(img) {
    if (img && img.tagName === 'IMG' && img.getAttribute('draggable') !== 'false') img.setAttribute('draggable', 'false');
  }
  function hardenImages(scope) {
    if (!scope) return;
    if (scope.tagName === 'IMG') { hardenImage(scope); return; }
    if (scope.querySelectorAll) {
      var imgs = scope.querySelectorAll('img');
      for (var i = 0; i < imgs.length; i++) hardenImage(imgs[i]);
    }
  }
  hardenImages(document);
  if (typeof MutationObserver === 'function' && document.body) {
    new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) {
        var added = muts[i].addedNodes;
        for (var j = 0; j < added.length; j++) {
          if (added[j].nodeType === 1) hardenImages(added[j]);
        }
      }
    }).observe(document.body, { childList: true, subtree: true });
  }
  document.addEventListener('contextmenu', function (e) {
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    e.preventDefault();
  }, true);
  document.addEventListener('dragstart', function (e) {
    var t = e.target;
    if (t && (t.tagName === 'IMG' || (t.closest && t.closest(PROTECT_IMG_SEL)))) e.preventDefault();
  }, true);
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 's' || e.key === 'S')) e.preventDefault();
  }, true);

  /* -------------------------------------------------------------------- init */
  renderChips();
  renderGrid();
})();
