/* ==========================================================
   Halaman publik — merender profil dari SQLite (sql.js)
   ========================================================== */
(function ($) {
  'use strict';

  var I18N = {
    id: {
      nav_about: 'Tentang', nav_expertise: 'Keahlian', nav_journey: 'Perjalanan', nav_projects: 'Portofolio',
      nav_publications: 'Publikasi', nav_contact: 'Kontak',
      cta_pubs: 'Lihat Publikasi', cta_contact: 'Hubungi Saya', publications: 'Publikasi',
      about_title: 'Tentang Saya', expertise_title: 'Spesialisasi',
      expertise_sub: 'Bidang yang saya tekuni dalam pengajaran, riset, dan pengembangan.',
      skills_title: 'Teknologi & Metode', journey_title: 'Pengalaman & Pendidikan',
      experience: 'Pengalaman', education: 'Pendidikan', teaching: 'Mata Kuliah yang Diampu',
      projects_title: 'Proyek & Karya Terpilih',
      projects_sub: 'Dari sistem informasi hingga model kecerdasan buatan — dibangun untuk masalah nyata.',
      all: 'Semua', pubs_title: 'Publikasi Ilmiah', pubs_sub: 'Artikel jurnal dan pengabdian masyarakat.',
      search_ph: 'Cari judul, metode, jurnal...', all_years: 'Semua tahun', all_types: 'Semua jenis',
      type_journal: 'Jurnal', type_conference: 'Konferensi', type_service: 'Pengabdian', type_book: 'Buku',
      show_more: 'Tampilkan lebih banyak', show_less: 'Tampilkan lebih sedikit', no_result: 'Tidak ada publikasi yang cocok.',
      activities_kicker: 'Pengabdian', activities_title: 'Pengabdian kepada Masyarakat',
      contact_title: 'Mari berkolaborasi',
      contact_sub: 'Terbuka untuk kolaborasi riset, pembicara, pelatihan, dan pengembangan aplikasi.',
      draft_banner: 'Mode pratinjau: menampilkan draf dari halaman admin (belum dipublikasikan).',
      draft_exit: 'Lihat versi publik',
      st_pubs: 'Publikasi', st_projects: 'Proyek & Karya', st_citations: 'Sitasi', st_hindex: 'h-index',
      st_years: 'Tahun Mengajar', st_students: 'Mahasiswa Dibimbing', st_service: 'Pengabdian',
      info_affiliation: 'Afiliasi', info_location: 'Lokasi', info_email: 'Email', info_phone: 'Telepon',
      info_focus: 'Fokus', focus_val: 'Web · Mobile · ML', view_paper: 'Lihat artikel', view_detail: 'Lihat detail',
      no_edu: 'Belum ada data pendidikan.', load_err: 'Gagal memuat database. Jika membuka file secara lokal, jalankan melalui server (mis. GitHub Pages atau "python -m http.server").'
    },
    en: {
      nav_about: 'About', nav_expertise: 'Expertise', nav_journey: 'Journey', nav_projects: 'Portfolio',
      nav_publications: 'Publications', nav_contact: 'Contact',
      cta_pubs: 'View Publications', cta_contact: 'Get in Touch', publications: 'Publications',
      about_title: 'About Me', expertise_title: 'Specialisation',
      expertise_sub: 'Fields I focus on across teaching, research and development.',
      skills_title: 'Technologies & Methods', journey_title: 'Experience & Education',
      experience: 'Experience', education: 'Education', teaching: 'Courses Taught',
      projects_title: 'Selected Projects & Work',
      projects_sub: 'From information systems to AI models — built for real problems.',
      all: 'All', pubs_title: 'Scientific Publications', pubs_sub: 'Journal articles and community service.',
      search_ph: 'Search title, method, journal...', all_years: 'All years', all_types: 'All types',
      type_journal: 'Journal', type_conference: 'Conference', type_service: 'Community Service', type_book: 'Book',
      show_more: 'Show more', show_less: 'Show less', no_result: 'No matching publications.',
      activities_kicker: 'Service', activities_title: 'Community Service',
      contact_title: "Let's collaborate",
      contact_sub: 'Open to research collaboration, speaking, training and application development.',
      draft_banner: 'Preview mode: showing the admin draft (not yet published).',
      draft_exit: 'View public version',
      st_pubs: 'Publications', st_projects: 'Projects & Works', st_citations: 'Citations', st_hindex: 'h-index',
      st_years: 'Years Teaching', st_students: 'Students Supervised', st_service: 'Community Service',
      info_affiliation: 'Affiliation', info_location: 'Location', info_email: 'Email', info_phone: 'Phone',
      info_focus: 'Focus', focus_val: 'Web · Mobile · ML', view_paper: 'Read article', view_detail: 'View details',
      no_edu: 'No education data yet.', load_err: 'Failed to load the database. If opening the file locally, serve it over HTTP (e.g. GitHub Pages or "python -m http.server").'
    }
  };

  var state = { lang: 'id', S: {}, data: {}, pubLimit: 8, pubYear: 'all', pubType: 'all', pubQ: '', projFilter: 'all', typedTimer: null };

  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function t(k) { return (I18N[state.lang] || I18N.id)[k] || k; }
  function L(row, base) { var v = row[base + '_' + state.lang]; return v ? v : (row[base + '_id'] || row[base + '_en'] || ''); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function safeUrl(u) { u = String(u || '').trim(); return /^(https?:|mailto:|tel:|data:image\/|assets\/|#)/i.test(u) ? u : (u ? 'https://' + u : ''); }

  /* ---------- Boot ---------- */
  $(function () {
    var params = new URLSearchParams(location.search);
    var preview = params.get('preview') === '1';
    state.lang = params.get('lang') || store('lang') || (navigator.language || 'id').slice(0, 2) === 'en' && 'en' || 'id';
    if (!I18N[state.lang]) state.lang = 'id';

    ProfileDB.load({ useDraft: preview }).then(function () {
      if (ProfileDB.source === 'draft') $('#draftBanner').prop('hidden', false);
      readData();
      var theme = store('theme') || (state.S.theme_mode === 'light' ? 'light' : 'dark');
      document.documentElement.setAttribute('data-theme', theme);
      setThemeIcon(theme);
      renderAll();
      bindUI();
      $('#loader').addClass('done');
    }).catch(function (err) {
      console.error(err);
      $('#loader .loader-bar').remove();
      $('#loader').append('<p class="err">' + esc(t('load_err')) + '<br><small>' + esc(err.message) + '</small></p>');
    });
  });

  function readData() {
    state.S = ProfileDB.settings();
    ['expertise', 'skills', 'experience', 'education', 'publications', 'projects', 'courses', 'activities', 'socials'].forEach(function (tb) {
      state.data[tb] = ProfileDB.list(tb, true);
    });
    state.data.publications.sort(function (a, b) { return (b.year || 0) - (a.year || 0) || a.sort_order - b.sort_order; });
  }

  function renderAll() {
    var S = state.S;
    document.documentElement.lang = state.lang;
    $('[data-i18n]').each(function () { $(this).text(t($(this).data('i18n'))); });
    $('[data-i18n-ph]').each(function () { $(this).attr('placeholder', t($(this).data('i18n-ph'))); });
    $('[data-bind]').each(function () { $(this).text(S[$(this).data('bind')] || ''); });
    $('[data-bind-lang]').each(function () { $(this).text(L(S, $(this).data('bind-lang'))); });
    $('.lang-switch button').removeClass('active').filter('[data-lang="' + state.lang + '"]').addClass('active');
    document.title = (S.full_title || S.name) + ' — ' + L(S, 'title');

    var PHOTO_STYLES = ['pro', 'neon', 'warm', 'moody', 'clean', 'vintage'], PALETTES = ['navy', 'slate', 'emerald', 'burgundy', 'teal'];
    var ps = PHOTO_STYLES.indexOf(S.photo_style) > -1 ? S.photo_style : 'pro';
    document.documentElement.setAttribute('data-photo', ps);
    document.documentElement.setAttribute('data-palette', PALETTES.indexOf(S.theme_palette) > -1 ? S.theme_palette : 'navy');
    $('#heroPhoto').attr('src', S.photo ? safeUrl(S.photo) : 'assets/img/styles/' + ps + '-formal.webp');
    $('#aboutPhoto').attr('src', S.photo_about ? safeUrl(S.photo_about) : 'assets/img/styles/' + ps + '-casual.webp');
    $('#cvBtn').prop('hidden', !S.cv_url).attr('href', safeUrl(S.cv_url));
    $('#scholarLink').prop('hidden', !S.scholar_url).attr('href', safeUrl(S.scholar_url));
    $('#year').text(new Date().getFullYear());

    renderSocials(); renderStats(); renderAbout(); renderExpertise(); renderSkills();
    renderTimeline(); renderProjects(); renderPubFilters(); renderPubs(); renderActivities(); renderContact();
    startTyping();
    observeReveal();
  }

  /* ---------- Sections ---------- */
  function renderSocials() {
    var html = state.data.socials.filter(function (s) { return s.url; }).map(function (s) {
      var href = s.platform.toLowerCase() === 'email' && s.url.indexOf('@') > -1 && s.url.indexOf('mailto:') !== 0 ? 'mailto:' + s.url : safeUrl(s.url);
      return '<a class="social" href="' + esc(href) + '" target="_blank" rel="noopener" title="' + esc(s.platform) + '"><i class="' + esc(s.icon || 'fa-solid fa-link') + '"></i></a>';
    }).join('');
    $('#heroSocials').html(html);
  }

  function renderStats() {
    var S = state.S, d = state.data;
    var items = [
      { n: d.publications.filter(function (p) { return p.type !== 'service'; }).length, l: 'st_pubs', plus: true },
      { n: d.projects.length, l: 'st_projects', plus: true },
      { n: S.stat_citations, l: 'st_citations' },
      { n: S.stat_hindex, l: 'st_hindex' },
      { n: S.stat_years, l: 'st_years', plus: true },
      { n: S.stat_students, l: 'st_students', plus: true },
      { n: d.activities.length, l: 'st_service' }
    ].filter(function (x) { return x.n !== '' && x.n != null && Number(x.n) > 0; });
    $('#statsGrid').html(items.slice(0, 5).map(function (x) {
      return '<div class="stat"><div class="stat-num"><span class="count" data-to="' + Number(x.n) + '">0</span>' + (x.plus ? '<small>+</small>' : '') + '</div><div class="stat-label">' + esc(t(x.l)) + '</div></div>';
    }).join(''));
    $('#heroPubCount').attr('data-to', d.publications.length).addClass('count');
  }

  function renderAbout() {
    var S = state.S;
    var bio = L(S, 'bio').split(/\n\s*\n/).map(function (p) { return '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>'; }).join('');
    $('#bio').html(bio);
    var info = [
      ['fa-solid fa-building-columns', 'info_affiliation', S.affiliation],
      ['fa-solid fa-location-dot', 'info_location', L(S, 'location')],
      ['fa-solid fa-envelope', 'info_email', S.email ? '<a href="mailto:' + esc(S.email) + '">' + esc(S.email) + '</a>' : '', true],
      ['fa-solid fa-phone', 'info_phone', S.phone],
      ['fa-solid fa-bullseye', 'info_focus', t('focus_val')]
    ].filter(function (r) { return r[2]; });
    $('#infoList').html(info.slice(0, 4).map(function (r) {
      return '<li><i class="' + r[0] + '"></i><div><small>' + esc(t(r[1])) + '</small><span>' + (r[3] ? r[2] : esc(r[2])) + '</span></div></li>';
    }).join(''));
  }

  function renderExpertise() {
    $('#expertiseGrid').html(state.data.expertise.map(function (e, i) {
      return '<article class="exp-card reveal" style="transition-delay:' + (i * 80) + 'ms"><span class="exp-num">0' + (i + 1) + '</span>' +
        '<div class="exp-icon"><i class="' + esc(e.icon || 'fa-solid fa-star') + '"></i></div>' +
        '<h3>' + esc(L(e, 'title')) + '</h3><p>' + esc(L(e, 'desc')) + '</p></article>';
    }).join(''));
  }

  function renderSkills() {
    var groups = {}, order = [];
    state.data.skills.forEach(function (s) {
      var k = L(s, 'category') || 'Skills';
      if (!groups[k]) { groups[k] = []; order.push(k); }
      groups[k].push(s);
    });
    $('#skillsGrid').html(order.map(function (k) {
      return '<div class="skill-group"><h4>' + esc(k) + '</h4>' + groups[k].map(function (s) {
        var lv = Math.max(0, Math.min(100, Number(s.level) || 0));
        return '<div class="skill"><div class="skill-top"><span>' + esc(s.name) + '</span><em>' + lv + '%</em></div><div class="bar"><span data-w="' + lv + '"></span></div></div>';
      }).join('') + '</div>';
    }).join(''));
  }

  function tlItem(period, title, org, desc) {
    return '<li><div class="tl-period">' + esc(period) + '</div><h4>' + esc(title) + '</h4>' +
      (org ? '<div class="tl-org">' + esc(org) + '</div>' : '') + (desc ? '<p>' + esc(desc) + '</p>' : '') + '</li>';
  }
  function renderTimeline() {
    $('#expList').html(state.data.experience.map(function (e) { return tlItem(e.period, L(e, 'role'), e.org, L(e, 'desc')); }).join(''));
    var edu = state.data.education;
    $('#eduList').html(edu.length ? edu.map(function (e) { return tlItem(e.period, L(e, 'degree'), e.institution, L(e, 'desc')); }).join('') : '');
    $('#eduList').prev('.sub-title').toggle(edu.length > 0);
    var cs = state.data.courses;
    $('#coursesBlock').prop('hidden', !cs.length);
    $('#courseList').html(cs.map(function (c) {
      return '<span class="course" title="' + esc(L(c, 'desc')) + '"><i class="' + esc(c.icon || 'fa-solid fa-book') + '"></i>' + esc(L(c, 'name')) + '</span>';
    }).join(''));
    var noEdu = !edu.length && !cs.length; $('#eduCol').toggle(!noEdu); $('.journey-grid').toggleClass('single', noEdu);
  }

  var CAT_ICON = { web: 'fa-solid fa-globe', mobile: 'fa-solid fa-mobile-screen-button', ml: 'fa-solid fa-brain', other: 'fa-solid fa-cube' };
  function renderProjects() {
    var f = state.projFilter;
    var list = state.data.projects.filter(function (p) { return f === 'all' || p.category === f; });
    $('#projectGrid').html(list.map(function (p) {
      var cat = CAT_ICON[p.category] ? p.category : 'other';
      var cover = p.image ? '<img src="' + esc(safeUrl(p.image)) + '" alt="" loading="lazy">' : '<i class="' + CAT_ICON[cat] + '"></i>';
      var tags = (p.tech || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean).map(function (s) { return '<span class="tag">' + esc(s) + '</span>'; }).join('');
      return '<article class="project"><div class="project-cover ' + cat + '">' + cover + (p.year ? '<span class="project-year">' + esc(p.year) + '</span>' : '') + '</div>' +
        '<div class="project-body"><h3>' + esc(L(p, 'title')) + '</h3><p>' + esc(L(p, 'desc')) + '</p><div class="tags">' + tags + '</div>' +
        (p.url ? '<a class="project-link" href="' + esc(safeUrl(p.url)) + '" target="_blank" rel="noopener">' + esc(t('view_detail')) + ' <i class="fa-solid fa-arrow-right"></i></a>' : '') +
        '</div></article>';
    }).join(''));
    var cats = {}; state.data.projects.forEach(function (p) { cats[p.category] = 1; });
    $('#projectTabs button').each(function () { var c = $(this).data('filter'); $(this).toggle(c === 'all' || !!cats[c]); });
  }

  function renderPubFilters() {
    var years = {}; state.data.publications.forEach(function (p) { if (p.year) years[p.year] = (years[p.year] || 0) + 1; });
    var ys = Object.keys(years).sort().reverse();
    $('#pubYear').html('<option value="all">' + esc(t('all_years')) + '</option>' + ys.map(function (y) { return '<option value="' + y + '">' + y + ' (' + years[y] + ')</option>'; }).join('')).val(state.pubYear);
    var types = {}; state.data.publications.forEach(function (p) { types[p.type] = 1; });
    $('#pubType option').each(function () { var v = $(this).val(); $(this).toggle(v === 'all' || !!types[v]); });
    $('#pubType').val(state.pubType);
    var max = Math.max.apply(null, ys.map(function (y) { return years[y]; }).concat([1]));
    $('#pubChart').html(ys.slice().reverse().map(function (y) {
      return '<div class="pc-col' + (state.pubYear === y ? ' active' : '') + '" data-year="' + y + '"><div class="pc-bar" style="height:' + (years[y] / max * 72) + '%"><b>' + years[y] + '</b></div><div class="pc-year">' + y + '</div></div>';
    }).join('')).toggle(ys.length > 1);
  }

  function highlight(text, q) {
    var e = esc(text);
    if (!q) return e;
    var re = new RegExp('(' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig');
    return e.replace(re, '<mark>$1</mark>');
  }
  function renderPubs() {
    var q = state.pubQ.trim().toLowerCase(), name = (state.S.name || '').toLowerCase();
    var list = state.data.publications.filter(function (p) {
      if (state.pubYear !== 'all' && String(p.year) !== state.pubYear) return false;
      if (state.pubType !== 'all' && p.type !== state.pubType) return false;
      if (q && (p.title + ' ' + p.authors + ' ' + p.venue + ' ' + p.tags).toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
    var shown = q ? list : list.slice(0, state.pubLimit);
    if (!list.length) { $('#pubList').html('<li class="empty-note">' + esc(t('no_result')) + '</li>'); $('#pubMore').hide(); return; }
    $('#pubList').html(shown.map(function (p) {
      var authors = esc(p.authors || '').split(';').map(function (a) {
        a = a.trim(); return name && a.toLowerCase().indexOf(name) > -1 ? '<b>' + a + '</b>' : a;
      }).join(', ');
      var tags = (p.tags || '').split(';').map(function (s) { return s.trim(); }).filter(Boolean).map(function (s) {
        return '<span class="tag' + (/scopus|wos|sinta ?[12]/i.test(s) ? ' hl' : '') + '">' + esc(s) + '</span>';
      }).join('');
      var href = p.url || (p.doi ? 'https://doi.org/' + p.doi : '');
      var title = highlight(p.title, state.pubQ.trim());
      return '<li class="pub"><span class="pub-yr">' + esc(p.year || '') + '</span>' +
        '<h4>' + (href ? '<a href="' + esc(safeUrl(href)) + '" target="_blank" rel="noopener">' + title + '</a>' : title) + '</h4>' +
        '<div class="pub-authors">' + authors + '</div>' +
        '<div class="pub-meta"><span class="pub-venue">' + highlight(p.venue || '', state.pubQ.trim()) + '</span>' + tags +
        (p.doi ? '<span class="pub-doi">doi:' + esc(p.doi) + '</span>' : '') + '</div></li>';
    }).join(''));
    if (q || list.length <= 8) $('#pubMore').hide();
    else $('#pubMore').show().text(state.pubLimit >= list.length ? t('show_less') : t('show_more'));
  }

  function renderActivities() {
    var a = state.data.activities;
    $('#activities').toggle(a.length > 0);
    $('#activityGrid').html(a.map(function (x) {
      return '<article class="activity reveal"><div class="yr">' + esc(x.year) + '</div><h3>' + esc(L(x, 'title')) + '</h3><p>' + esc(L(x, 'desc')) + '</p>' +
        (x.url ? '<a class="link" href="' + esc(safeUrl(x.url)) + '" target="_blank" rel="noopener">' + esc(t('view_paper')) + ' →</a>' : '') + '</article>';
    }).join(''));
  }

  function renderContact() {
    var S = state.S, items = [];
    if (S.email) items.push(['fa-solid fa-envelope', 'Email', S.email, 'mailto:' + S.email]);
    if (S.phone) items.push(['fa-brands fa-whatsapp', t('info_phone'), S.phone, 'https://wa.me/' + String(S.phone).replace(/[^0-9]/g, '').replace(/^0/, '62')]);
    items.push(['fa-solid fa-building-columns', t('info_affiliation'), S.affiliation + ' — ' + L(S, 'location'), '']);
    state.data.socials.forEach(function (s) {
      if (!s.url || s.platform.toLowerCase() === 'email') return;
      items.push([s.icon || 'fa-solid fa-link', s.platform, s.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '').slice(0, 48), safeUrl(s.url)]);
    });
    $('#contactItems').html(items.map(function (i) {
      var tag = i[3] ? 'a href="' + esc(i[3]) + '" target="_blank" rel="noopener"' : 'div';
      return '<' + tag + ' class="contact-item"><i class="' + esc(i[0]) + '"></i><div><small>' + esc(i[1]) + '</small><span>' + esc(i[2]) + '</span></div></' + (i[3] ? 'a' : 'div') + '>';
    }).join(''));
  }

  /* ---------- Effects ---------- */
  function startTyping() {
    clearTimeout(state.typedTimer);
    var roles = (L(state.S, 'roles') || '').split('|').map(function (s) { return s.trim(); }).filter(Boolean);
    if (!roles.length) return;
    var ri = 0, ci = 0, del = false, el = $('#typed');
    (function tick() {
      var w = roles[ri];
      ci += del ? -1 : 1;
      el.text(w.slice(0, ci));
      var wait = del ? 35 : 70;
      if (!del && ci === w.length) { del = true; wait = 1800; }
      else if (del && ci === 0) { del = false; ri = (ri + 1) % roles.length; wait = 300; }
      state.typedTimer = setTimeout(tick, wait);
    })();
  }

  var io;
  function observeReveal() {
    if (!('IntersectionObserver' in window)) { $('.reveal').addClass('in'); animateCounts($('.count')); $('.bar span').each(function () { this.style.width = $(this).data('w') + '%'; }); return; }
    if (!io) io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var $t = $(en.target);
        $t.addClass('in');
        animateCounts($t.find('.count').addBack('.count'));
        $t.find('.bar span').each(function () { this.style.width = $(this).data('w') + '%'; });
        io.unobserve(en.target);
      });
    }, { threshold: .15 });
    $('.reveal:not(.in), .stats-strip, .hero-visual').each(function () { io.observe(this); });
    $('.reveal.in').each(function () { $(this).find('.bar span').each(function () { this.style.width = $(this).data('w') + '%'; }); });
  }
  function animateCounts($els) {
    $els.each(function () {
      var el = this, to = Number($(el).attr('data-to')) || 0, start = null;
      if (el._done === to) return; el._done = to;
      function step(ts) { if (!start) start = ts; var p = Math.min((ts - start) / 1400, 1); el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); }
      requestAnimationFrame(step);
    });
  }

  function setThemeIcon(th) { $('#themeToggle i').attr('class', th === 'dark' ? 'fa-solid fa-sun' : 'fa-solid fa-moon'); }

  /* ---------- UI events ---------- */
  function bindUI() {
    $('.lang-switch').on('click', 'button', function () {
      state.lang = $(this).data('lang'); store('lang', state.lang);
      renderAll();
      $('.reveal').addClass('in');
    });
    $('#themeToggle').on('click', function () {
      var th = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', th); store('theme', th); setThemeIcon(th);
    });
    $('#menuToggle').on('click', function () { $('#navLinks').toggleClass('open'); });
    $('#navLinks').on('click', 'a', function () { $('#navLinks').removeClass('open'); });
    $('#projectTabs').on('click', 'button', function () {
      $(this).addClass('active').siblings().removeClass('active');
      state.projFilter = $(this).data('filter'); renderProjects();
    });
    var deb;
    $('#pubSearch').on('input', function () { var v = this.value; clearTimeout(deb); deb = setTimeout(function () { state.pubQ = v; renderPubs(); }, 150); });
    $('#pubYear').on('change', function () { state.pubYear = this.value; state.pubLimit = 8; renderPubFilters(); renderPubs(); });
    $('#pubType').on('change', function () { state.pubType = this.value; state.pubLimit = 8; renderPubs(); });
    $('#pubChart').on('click', '.pc-col', function () {
      var y = String($(this).data('year'));
      state.pubYear = state.pubYear === y ? 'all' : y; state.pubLimit = 8; renderPubFilters(); renderPubs();
    });
    $('#pubMore').on('click', function () {
      var total = state.data.publications.length;
      state.pubLimit = state.pubLimit >= total ? 8 : total; renderPubs();
      if (state.pubLimit === 8) document.getElementById('publications').scrollIntoView();
    });
    $('#toTop').on('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });

    var $nav = $('#nav'), $top = $('#toTop'), sections = $('main section[id]');
    $(window).on('scroll', function () {
      var y = window.scrollY;
      $nav.toggleClass('scrolled', y > 20);
      $top.toggleClass('show', y > 600);
      var cur = '';
      sections.each(function () { if (y + 120 >= this.offsetTop) cur = this.id; });
      $('#navLinks a').removeClass('active').filter('[href="#' + cur + '"]').addClass('active');
    }).trigger('scroll');
  }
})(jQuery);
