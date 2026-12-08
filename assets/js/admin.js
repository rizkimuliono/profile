/* ==========================================================
   Admin — kelola data profil (SQLite di browser via sql.js)
   Alur: edit → draf otomatis di localStorage → pratinjau →
         publikasikan (GitHub API) atau unduh profile.db
   ========================================================== */
(function ($) {
  'use strict';

  var SESSION_KEY = 'profile_admin_session';
  var TOKEN_KEY = 'profile_gh_token';

  /* ---------- Skema form ---------- */
  var F = function (name, label, type, opt) { return $.extend({ name: name, label: label, type: type || 'text' }, opt || {}); };
  var ICON_HELP = 'Kelas Font Awesome, mis. <code>fa-solid fa-code</code> — lihat fontawesome.com/icons';

  var TABLES = {
    expertise: {
      label: 'Spesialisasi', icon: 'fa-solid fa-star', desc: 'Kartu bidang keahlian utama yang tampil di bagian "Keahlian".',
      fields: [F('icon', 'Ikon', 'icon', { full: true }), F('title_id', 'Judul', 'text', { lang: 'ID' }), F('title_en', 'Judul', 'text', { lang: 'EN' }),
        F('desc_id', 'Deskripsi', 'textarea', { lang: 'ID' }), F('desc_en', 'Deskripsi', 'textarea', { lang: 'EN' })],
      title: function (r) { return r.title_id; }, sub: function (r) { return r.desc_id; }
    },
    skills: {
      label: 'Skill & Teknologi', icon: 'fa-solid fa-sliders', desc: 'Dikelompokkan per kategori. Level 0–100 tampil sebagai bar.',
      fields: [F('category_id', 'Kategori', 'text', { lang: 'ID' }), F('category_en', 'Kategori', 'text', { lang: 'EN' }),
        F('name', 'Nama skill', 'text'), F('level', 'Level (%)', 'range')],
      title: function (r) { return r.name; }, sub: function (r) { return r.category_id + ' · ' + r.level + '%'; }
    },
    experience: {
      label: 'Pengalaman', icon: 'fa-solid fa-briefcase', desc: 'Riwayat jabatan, proyek institusi, dan pengalaman kerja.',
      fields: [F('period', 'Periode', 'text', { help: 'mis. 2018 – Sekarang' }), F('org', 'Instansi / Organisasi'),
        F('role_id', 'Jabatan / Peran', 'text', { lang: 'ID' }), F('role_en', 'Jabatan / Peran', 'text', { lang: 'EN' }),
        F('desc_id', 'Deskripsi', 'textarea', { lang: 'ID' }), F('desc_en', 'Deskripsi', 'textarea', { lang: 'EN' })],
      title: function (r) { return r.role_id; }, sub: function (r) { return [r.period, r.org].filter(Boolean).join(' · '); }
    },
    education: {
      label: 'Pendidikan', icon: 'fa-solid fa-graduation-cap', desc: 'Riwayat pendidikan. Item tersembunyi (sakelar mati) tidak tampil di situs.',
      fields: [F('period', 'Periode / Tahun lulus'), F('institution', 'Institusi'),
        F('degree_id', 'Gelar / Jenjang', 'text', { lang: 'ID' }), F('degree_en', 'Gelar / Jenjang', 'text', { lang: 'EN' }),
        F('desc_id', 'Keterangan (judul tesis, dll.)', 'textarea', { lang: 'ID' }), F('desc_en', 'Keterangan', 'textarea', { lang: 'EN' })],
      title: function (r) { return r.degree_id; }, sub: function (r) { return [r.period, r.institution].filter(Boolean).join(' · '); }
    },
    courses: {
      label: 'Mata Kuliah', icon: 'fa-solid fa-chalkboard-user', desc: 'Mata kuliah yang diampu. Tampil di bawah Pendidikan.',
      fields: [F('icon', 'Ikon', 'icon', { full: true }), F('name_id', 'Nama mata kuliah', 'text', { lang: 'ID' }), F('name_en', 'Nama mata kuliah', 'text', { lang: 'EN' }),
        F('desc_id', 'Keterangan', 'textarea', { lang: 'ID' }), F('desc_en', 'Keterangan', 'textarea', { lang: 'EN' })],
      title: function (r) { return r.name_id; }, sub: function (r) { return r.name_en; }
    },
    projects: {
      label: 'Portofolio / Proyek', icon: 'fa-solid fa-layer-group', desc: 'Kartu portofolio. Kategori menentukan tab filter dan warna sampul.',
      fields: [F('year', 'Tahun'), F('category', 'Kategori', 'select', { options: [['web', 'Web'], ['mobile', 'Mobile'], ['ml', 'ML / AI'], ['other', 'Lainnya']] }),
        F('title_id', 'Judul', 'text', { lang: 'ID' }), F('title_en', 'Judul', 'text', { lang: 'EN' }),
        F('desc_id', 'Deskripsi', 'textarea', { lang: 'ID' }), F('desc_en', 'Deskripsi', 'textarea', { lang: 'EN' }),
        F('tech', 'Teknologi', 'text', { help: 'pisahkan dengan koma' }), F('url', 'Tautan (demo / artikel / repo)'),
        F('image', 'Gambar sampul (opsional)', 'image', { full: true })],
      title: function (r) { return r.title_id; }, sub: function (r) { return [r.year, r.category, r.tech].filter(Boolean).join(' · '); }
    },
    publications: {
      label: 'Publikasi', icon: 'fa-solid fa-book', desc: 'Daftar publikasi. Bisa impor massal dari BibTeX (ekspor dari Google Scholar).',
      fields: [F('year', 'Tahun', 'number'), F('type', 'Jenis', 'select', { options: [['journal', 'Jurnal'], ['conference', 'Konferensi'], ['service', 'Pengabdian'], ['book', 'Buku'], ['other', 'Lainnya']] }),
        F('title', 'Judul', 'textarea', { full: true, rows: 2 }), F('authors', 'Penulis', 'text', { full: true, help: 'pisahkan dengan titik koma ( ; )' }),
        F('venue', 'Jurnal / Penerbit / Vol(No)', 'text', { full: true }), F('doi', 'DOI', 'text', { help: 'tanpa https://doi.org/' }),
        F('url', 'URL (opsional)'), F('tags', 'Tag', 'text', { full: true, help: 'pisahkan dengan ; — tag "Scopus"/"SINTA 2" disorot' })],
      title: function (r) { return r.title; }, sub: function (r) { return [r.year, r.venue].filter(Boolean).join(' · '); }, badge: function (r) { return r.type; },
      searchable: true, sortHint: 'Di situs publik, publikasi diurutkan otomatis berdasarkan tahun (terbaru di atas).'
    },
    activities: {
      label: 'Pengabdian', icon: 'fa-solid fa-hand-holding-heart', desc: 'Kegiatan pengabdian kepada masyarakat.',
      fields: [F('year', 'Tahun'), F('url', 'Tautan'), F('title_id', 'Judul', 'text', { lang: 'ID' }), F('title_en', 'Judul', 'text', { lang: 'EN' }),
        F('desc_id', 'Deskripsi', 'textarea', { lang: 'ID' }), F('desc_en', 'Deskripsi', 'textarea', { lang: 'EN' })],
      title: function (r) { return r.title_id; }, sub: function (r) { return r.year; }
    },
    socials: {
      label: 'Sosial & Tautan', icon: 'fa-solid fa-share-nodes', desc: 'Ikon tautan di hero dan bagian Kontak. Item tanpa URL otomatis disembunyikan.',
      fields: [F('platform', 'Nama platform'), F('icon', 'Ikon', 'icon'), F('url', 'URL', 'text', { full: true, help: 'untuk Email cukup tulis alamat email' })],
      title: function (r) { return r.platform; }, sub: function (r) { return r.url || '(belum diisi)'; }
    }
  };

  var SETTINGS_GROUPS = [
    { title: 'Identitas', icon: 'fa-solid fa-id-card', fields: [
      F('name', 'Nama singkat'), F('full_title', 'Nama lengkap + gelar'), F('initials', 'Inisial (logo)'), F('affiliation', 'Afiliasi / Kampus'),
      F('title_id', 'Jabatan', 'text', { lang: 'ID' }), F('title_en', 'Jabatan', 'text', { lang: 'EN' }),
      F('location_id', 'Lokasi', 'text', { lang: 'ID' }), F('location_en', 'Lokasi', 'text', { lang: 'EN' })] },
    { title: 'Hero (bagian atas)', icon: 'fa-solid fa-wand-magic-sparkles', fields: [
      F('roles_id', 'Peran berganti (efek ketik)', 'text', { lang: 'ID', full: true, help: 'pisahkan dengan |' }),
      F('roles_en', 'Peran berganti (efek ketik)', 'text', { lang: 'EN', full: true, help: 'separate with |' }),
      F('tagline_id', 'Tagline', 'textarea', { lang: 'ID', rows: 2 }), F('tagline_en', 'Tagline', 'textarea', { lang: 'EN', rows: 2 }),
      F('photo', 'Foto hero kustom (opsional — PNG transparan)', 'image', { full: true, png: true, help: 'kosongkan untuk memakai foto bawaan sesuai Gaya Foto di menu Tampilan' })] },
    { title: 'Tentang Saya', icon: 'fa-solid fa-user', fields: [
      F('bio_id', 'Biografi', 'textarea', { lang: 'ID', full: true, rows: 7, help: 'baris kosong = paragraf baru' }),
      F('bio_en', 'Biografi', 'textarea', { lang: 'EN', full: true, rows: 7 }),
      F('photo_about', 'Foto bagian Tentang kustom (opsional)', 'image', { full: true, png: true, help: 'kosongkan untuk memakai foto bawaan sesuai Gaya Foto' })] },
    { title: 'Kontak & Tautan', icon: 'fa-solid fa-address-book', fields: [
      F('email', 'Email'), F('phone', 'Telepon / WhatsApp', 'text', { help: 'kosongkan bila tidak ingin ditampilkan' }),
      F('scholar_url', 'URL Google Scholar'), F('cv_url', 'URL CV (PDF)', 'text', { help: 'mis. Google Drive / file di repo' })] },
    { title: 'Statistik', icon: 'fa-solid fa-chart-column', desc: 'Jumlah publikasi & proyek dihitung otomatis. Isi angka lain dari Google Scholar / SINTA; kosong = tidak tampil.', fields: [
      F('stat_citations', 'Jumlah sitasi', 'number'), F('stat_hindex', 'h-index', 'number'),
      F('stat_years', 'Tahun mengajar', 'number'), F('stat_students', 'Mahasiswa dibimbing', 'number')] },
    { title: 'Footer', icon: 'fa-solid fa-shoe-prints', fields: [
      F('footer_note_id', 'Catatan footer', 'text', { lang: 'ID' }), F('footer_note_en', 'Catatan footer', 'text', { lang: 'EN' })] }
  ];

  var NAV = [
    { grp: 'Umum' }, { id: 'dashboard', label: 'Dasbor', icon: 'fa-solid fa-gauge' }, { id: 'appearance', label: 'Tampilan & Foto', icon: 'fa-solid fa-palette' }, { id: 'settings', label: 'Profil & Teks', icon: 'fa-solid fa-user-pen' },
    { grp: 'Konten' }, { id: 'expertise' }, { id: 'skills' }, { id: 'experience' }, { id: 'education' }, { id: 'courses' },
    { id: 'projects' }, { id: 'publications' }, { id: 'activities' }, { id: 'socials' },
    { grp: 'Sistem' }, { id: 'publish', label: 'Simpan & Publikasi', icon: 'fa-solid fa-cloud-arrow-up' }, { id: 'security', label: 'Keamanan', icon: 'fa-solid fa-shield-halved' }
  ];

  var cur = 'dashboard', modalCtx = null, imgTarget = null;

  /* ---------- Utils ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(msg, kind) {
    var $t = $('#toast').attr('class', 'toast show ' + (kind || '')).text(msg);
    clearTimeout($t.data('t')); $t.data('t', setTimeout(function () { $t.removeClass('show'); }, 3200));
  }
  function sha256(str) {
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(str)).then(function (buf) {
      return Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
    });
  }
  function ss(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { return null; } }

  function persist() {
    var ok = ProfileDB.saveDraft();
    setStatus(ok ? 'draft' : 'err');
    if (!ok) toast('Draf terlalu besar untuk penyimpanan browser — unduh profile.db agar tidak hilang.', 'err');
    refreshCounts();
  }
  function setStatus(s) {
    var map = { draft: ['draft', 'Ada perubahan belum dipublikasikan'], clean: ['clean', 'Sama dengan versi publik'], err: ['draft', 'Draf gagal disimpan di browser'] };
    var m = map[s] || map.clean;
    $('#saveStatus').attr('class', 'status ' + m[0]).find('span').text(m[1]);
  }

  /* ---------- Boot ---------- */
  $(function () {
    ProfileDB.load({ useDraft: true }).then(function () {
      setStatus(ProfileDB.source === 'draft' ? 'draft' : 'clean');
      var S = ProfileDB.settings();
      if (ss(SESSION_KEY) && ss(SESSION_KEY) === S.admin_hash) openApp();
    }).catch(function (e) {
      $('#loginErr').html('Gagal memuat database: ' + esc(e.message) + '<br>Buka melalui server (GitHub Pages / <code>python -m http.server</code>), bukan file://');
    });

    $('#loginForm').on('submit', function (e) {
      e.preventDefault();
      if (!ProfileDB.db) return;
      sha256($('#loginPass').val()).then(function (h) {
        if (h === ProfileDB.settings().admin_hash) { ss(SESSION_KEY, h); openApp(); }
        else { $('#loginErr').text('Kata sandi salah.'); $('#loginPass').val('').focus(); }
      });
    });
  });

  function openApp() {
    $('#loginView').prop('hidden', true); $('#appView').prop('hidden', false);
    buildNav(); bindGlobal();
    go(location.hash.slice(1) || 'dashboard');
  }

  function buildNav() {
    $('#sideName').text(ProfileDB.settings().name || '');
    $('#sideNav').html(NAV.map(function (n) {
      if (n.grp) return '<div class="grp">' + n.grp + '</div>';
      var t = TABLES[n.id];
      return '<a href="#' + n.id + '" data-view="' + n.id + '"><i class="' + (n.icon || t.icon) + '"></i>' + (n.label || t.label) + (t ? '<span class="count" data-count="' + n.id + '"></span>' : '') + '</a>';
    }).join(''));
    refreshCounts();
  }
  function refreshCounts() {
    Object.keys(TABLES).forEach(function (tb) {
      var n = ProfileDB.query('SELECT COUNT(*) n FROM ' + tb)[0].n;
      $('[data-count="' + tb + '"]').text(n);
    });
  }

  var bound = false;
  function bindGlobal() {
    if (bound) return; bound = true;
    $(window).on('hashchange', function () { go(location.hash.slice(1) || 'dashboard'); });
    $(document).on('click', '[data-goto]', function () { location.hash = $(this).data('goto'); });
    $('#sideToggle').on('click', function () { $('#side').toggleClass('open'); });
    $('#sideNav').on('click', 'a', function () { $('#side').removeClass('open'); });
    $('#logoutBtn').on('click', function () { ss(SESSION_KEY, null); location.reload(); });
    $('#modal').on('click', '[data-close]', closeModal).on('click', function (e) { if (e.target === this) closeModal(); });
    $(document).on('keydown', function (e) { if (e.key === 'Escape') closeModal(); });
    $('#modalSave').on('click', saveModal);

    // image upload
    $(document).on('click', '[data-pick-img]', function () { imgTarget = $(this).closest('.img-field'); $('#imgPicker').val('').click(); });
    $(document).on('click', '[data-clear-img]', function () { var f = $(this).closest('.img-field'); f.find('input[type=text]').val('').trigger('input'); });
    $(document).on('input', '.img-field input[type=text]', function () { $(this).closest('.img-field').find('img').attr('src', this.value || ''); });
    $(document).on('input', '.icon-input', function () { $(this).prev('.icon-prev').find('i').attr('class', this.value); });
    $(document).on('input', 'input[type=range]', function () { $(this).next('output').text(this.value + '%'); });
    $('#imgPicker').on('change', function () {
      var file = this.files[0]; if (!file || !imgTarget) return;
      var png = imgTarget.data('png') || file.type === 'image/png';
      resizeImage(file, png ? 800 : 1000, png).then(function (url) {
        imgTarget.find('input[type=text]').val(url).trigger('input');
        toast('Gambar dimuat (' + Math.round(url.length * 0.75 / 1024) + ' KB). Klik Simpan untuk menerapkan.', 'ok');
      });
    });
  }

  function resizeImage(file, max, png) {
    return new Promise(function (resolve, reject) {
      var img = new Image(), r = new FileReader();
      r.onload = function () { img.src = r.result; };
      img.onload = function () {
        var s = Math.min(1, max / Math.max(img.width, img.height));
        var c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(png ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = reject; r.readAsDataURL(file);
    });
  }

  /* ---------- Router ---------- */
  function go(view) {
    if (!view) view = 'dashboard';
    cur = view;
    $('#sideNav a').removeClass('active').filter('[data-view="' + view + '"]').addClass('active');
    var nav = NAV.filter(function (n) { return n.id === view; })[0] || {};
    $('#viewTitle').text(nav.label || (TABLES[view] && TABLES[view].label) || 'Dasbor');
    var $c = $('#content');
    if (view === 'dashboard') return renderDashboard($c);
    if (view === 'settings') return renderSettings($c);
    if (view === 'appearance') return renderAppearance($c);
    if (view === 'publish') return renderPublish($c);
    if (view === 'security') return renderSecurity($c);
    if (TABLES[view]) return renderTable($c, view);
    renderDashboard($c);
  }

  /* ---------- Field rendering ---------- */
  function fieldHTML(f, val) {
    val = val == null ? '' : val;
    var id = 'f_' + f.name, lab = esc(f.label) + (f.lang ? '<span class="lang-pill">' + f.lang + '</span>' : '');
    var help = f.help ? ' <span class="field-help">— ' + f.help + '</span>' : '';
    var cls = f.full || f.type === 'image' ? ' class="full"' : '';
    var input;
    switch (f.type) {
      case 'textarea': input = '<textarea id="' + id + '" name="' + f.name + '" rows="' + (f.rows || 4) + '">' + esc(val) + '</textarea>'; break;
      case 'number': input = '<input type="number" id="' + id + '" name="' + f.name + '" value="' + esc(val) + '">'; break;
      case 'range': input = '<div style="display:flex;gap:10px;align-items:center"><input type="range" min="0" max="100" id="' + id + '" name="' + f.name + '" value="' + esc(val || 80) + '"><output style="font-family:var(--mono);min-width:44px">' + esc(val || 80) + '%</output></div>'; break;
      case 'select': input = '<select id="' + id + '" name="' + f.name + '">' + f.options.map(function (o) { return '<option value="' + o[0] + '"' + (String(val) === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>'; break;
      case 'icon': input = '<div style="display:flex;gap:8px;align-items:center"><span class="icon-prev icon-btn"><i class="' + esc(val) + '"></i></span><input class="icon-input" type="text" id="' + id + '" name="' + f.name + '" value="' + esc(val) + '" placeholder="fa-solid fa-code"></div>'; help = ' <span class="field-help">— ' + ICON_HELP + '</span>'; break;
      case 'image':
        input = '<div class="img-field"' + (f.png ? ' data-png="1"' : '') + '><img src="' + esc(val) + '" alt=""><div class="stack"><input type="text" id="' + id + '" name="' + f.name + '" value="' + esc(val) + '" placeholder="assets/img/... atau https://...">' +
          '<div class="row"><button type="button" class="btn sm" data-pick-img><i class="fa-solid fa-upload"></i> Unggah gambar</button><button type="button" class="btn sm ghost" data-clear-img>Hapus</button></div></div></div>';
        help = ' <span class="field-help">— ' + (f.help || 'unggahan disimpan di dalam database (otomatis diperkecil)') + '</span>'; break;
      default: input = '<input type="text" id="' + id + '" name="' + f.name + '" value="' + esc(val) + '">';
    }
    return '<label' + cls + ' for="' + id + '"><span>' + lab + help + '</span>' + input + '</label>';
  }
  function readFields($scope, fields) {
    var o = {};
    fields.forEach(function (f) {
      var v = $scope.find('[name="' + f.name + '"]').val();
      o[f.name] = (f.type === 'number' || f.type === 'range') ? (v === '' ? null : Number(v)) : (v || '').trim();
    });
    return o;
  }

  /* ---------- Views ---------- */
  function renderDashboard($c) {
    var S = ProfileDB.settings();
    var tiles = Object.keys(TABLES).map(function (tb) {
      var n = ProfileDB.query('SELECT COUNT(*) n, SUM(visible) v FROM ' + tb)[0];
      return '<div class="dash-tile" data-goto="' + tb + '"><i class="' + TABLES[tb].icon + '"></i><b>' + n.n + '</b><span>' + TABLES[tb].label + (n.v < n.n ? ' · ' + (n.n - n.v) + ' tersembunyi' : '') + '</span></div>';
    }).join('');
    var warn = '';
    sha256('admin123').then(function (h) {
      if (h === S.admin_hash) $('#pwWarn').html('<div class="alert warn"><i class="fa-solid fa-triangle-exclamation"></i><div>Anda masih memakai kata sandi awal <code>admin123</code>. <a href="#security"><b>Ganti sekarang →</b></a></div></div>');
    });
    var todo = [];
    if (!S.email) todo.push('Isi <b>email</b> di <a href="#settings">Profil & Teks</a>.');
    var hiddenEdu = ProfileDB.query('SELECT COUNT(*) n FROM education WHERE visible=0')[0].n;
    if (hiddenEdu) todo.push('Lengkapi nama kampus di <a href="#education">Pendidikan</a>, lalu nyalakan sakelarnya (' + hiddenEdu + ' item masih tersembunyi).');
    var hiddenC = ProfileDB.query('SELECT COUNT(*) n FROM courses WHERE visible=0')[0].n;
    if (hiddenC) todo.push('Periksa daftar <a href="#courses">Mata Kuliah</a> dan nyalakan yang benar (' + hiddenC + ' tersembunyi).');
    if (!S.stat_citations) todo.push('Isi jumlah sitasi & h-index dari Google Scholar di <a href="#settings">Statistik</a>.');
    var emptySoc = ProfileDB.query("SELECT GROUP_CONCAT(platform, ', ') p FROM socials WHERE url='' OR url IS NULL")[0].p;
    if (emptySoc) todo.push('Lengkapi tautan <a href="#socials">' + esc(emptySoc) + '</a>.');
    $c.html('<div id="pwWarn"></div>' +
      '<div class="dash-grid">' + tiles + '</div>' +
      '<div class="grid2">' +
      '<div class="card"><h3><i class="fa-solid fa-list-check"></i> Perlu dilengkapi</h3><p class="muted">Data yang belum ditemukan dari sumber publik.</p>' +
      (todo.length ? '<ol class="steps">' + todo.map(function (x) { return '<li><span>' + x + '</span></li>'; }).join('') + '</ol>' : '<p class="muted">Semua sudah lengkap 🎉</p>') + '</div>' +
      '<div class="card"><h3><i class="fa-solid fa-route"></i> Cara kerja</h3><p class="muted">Situs ini statis; database SQLite dibaca langsung oleh browser.</p><ol class="steps">' +
      '<li><span><b>Edit</b> data di menu kiri. Setiap perubahan otomatis tersimpan sebagai <b>draf</b> di browser ini.</span></li>' +
      '<li><span><b>Pratinjau</b> draf lewat tombol di atas sebelum dipublikasikan.</span></li>' +
      '<li><span><b>Publikasikan</b>: kirim langsung ke GitHub (butuh token), atau unduh <code>profile.db</code> dan unggah ke folder <code>data/</code> di repo.</span></li>' +
      '<li><span>GitHub Pages memperbarui situs dalam ±1–2 menit.</span></li></ol></div></div>');
  }

  function renderSettings($c) {
    var S = ProfileDB.settings();
    $c.html(SETTINGS_GROUPS.map(function (g, gi) {
      return '<form class="card" data-group="' + gi + '"><h3><i class="' + g.icon + '"></i> ' + g.title + '</h3>' + (g.desc ? '<p class="muted">' + g.desc + '</p>' : '<p class="muted"></p>') +
        '<div class="form-grid">' + g.fields.map(function (f) { return fieldHTML(f, S[f.name]); }).join('') + '</div>' +
        '<div class="form-actions"><button type="submit" class="btn primary"><i class="fa-solid fa-floppy-disk"></i> Simpan bagian ini</button></div></form>';
    }).join(''));
    $c.find('form').on('submit', function (e) {
      e.preventDefault();
      var g = SETTINGS_GROUPS[$(this).data('group')], vals = readFields($(this), g.fields);
      Object.keys(vals).forEach(function (k) { ProfileDB.setSetting(k, vals[k]); });
      persist(); $('#sideName').text(ProfileDB.settings().name || '');
      toast('Bagian "' + g.title + '" disimpan ke draf.', 'ok');
    });
  }

  function renderTable($c, tb, q) {
    var cfg = TABLES[tb], rows = ProfileDB.list(tb, false);
    q = q || '';
    if (q) { var ql = q.toLowerCase(); rows = rows.filter(function (r) { return JSON.stringify(r).toLowerCase().indexOf(ql) > -1; }); }
    var head = '<div class="card" style="padding:16px 20px"><p class="muted" style="margin:0">' + cfg.desc + (cfg.sortHint ? ' ' + cfg.sortHint : '') + '</p></div>' +
      '<div class="list-head">' + (cfg.searchable || rows.length > 8 ? '<input class="search" type="search" id="tblSearch" placeholder="Cari..." value="' + esc(q) + '">' : '<div style="flex:1"></div>') +
      (tb === 'publications' ? '<button class="btn" id="bibBtn"><i class="fa-solid fa-file-import"></i> Impor BibTeX</button>' : '') +
      '<button class="btn primary" id="addBtn"><i class="fa-solid fa-plus"></i> Tambah</button></div>';
    var list = rows.length ? '<div class="rows">' + rows.map(function (r) {
      return '<div class="row-item' + (r.visible ? '' : ' hidden-row') + '" data-id="' + r.id + '">' +
        '<div class="order">' + (q ? '' : '<button data-move="-1" title="Naik"><i class="fa-solid fa-chevron-up"></i></button><button data-move="1" title="Turun"><i class="fa-solid fa-chevron-down"></i></button>') + '</div>' +
        '<div class="row-main"><b>' + (cfg.badge ? '<span class="badge">' + esc(cfg.badge(r)) + '</span>' : '') + esc(cfg.title(r) || '(tanpa judul)') + '</b><small>' + esc(cfg.sub(r) || '') + '</small></div>' +
        '<div class="row-actions"><label class="switch" title="Tampilkan di situs"><input type="checkbox" data-vis ' + (r.visible ? 'checked' : '') + '><span></span></label>' +
        '<button class="icon-btn" data-edit title="Edit"><i class="fa-solid fa-pen"></i></button>' +
        '<button class="icon-btn" data-dup title="Duplikat"><i class="fa-regular fa-copy"></i></button>' +
        '<button class="icon-btn danger" data-del title="Hapus"><i class="fa-solid fa-trash"></i></button></div></div>';
    }).join('') + '</div>' : '<div class="empty">' + (q ? 'Tidak ada hasil.' : 'Belum ada data. Klik <b>Tambah</b>.') + '</div>';
    $c.html(head + list);

    var t;
    $('#tblSearch').on('input', function () { var v = this.value, pos = this.selectionStart; clearTimeout(t); t = setTimeout(function () { renderTable($c, tb, v); var el = document.getElementById('tblSearch'); el.focus(); el.setSelectionRange(pos, pos); }, 200); });
    $('#addBtn').on('click', function () { openModal(tb, null); });
    $('#bibBtn').on('click', openBibtex);
    $c.find('[data-edit]').on('click', function () { openModal(tb, rowId(this)); });
    $c.find('[data-dup]').on('click', function () {
      var r = ProfileDB.query('SELECT * FROM ' + tb + ' WHERE id=?', [rowId(this)])[0]; delete r.id;
      r.sort_order = (r.sort_order || 0) + 1;
      var keys = Object.keys(r);
      ProfileDB.run('INSERT INTO ' + tb + ' (' + keys.join(',') + ') VALUES (' + keys.map(function () { return '?'; }).join(',') + ')', keys.map(function (k) { return r[k]; }));
      normalizeOrder(tb); persist(); renderTable($c, tb, q); toast('Item diduplikasi.', 'ok');
    });
    $c.find('[data-del]').on('click', function () {
      var id = rowId(this), r = ProfileDB.query('SELECT * FROM ' + tb + ' WHERE id=?', [id])[0];
      if (!confirm('Hapus "' + (cfg.title(r) || 'item') + '"?')) return;
      ProfileDB.run('DELETE FROM ' + tb + ' WHERE id=?', [id]); persist(); renderTable($c, tb, q); toast('Item dihapus.');
    });
    $c.find('[data-vis]').on('change', function () {
      ProfileDB.run('UPDATE ' + tb + ' SET visible=? WHERE id=?', [this.checked ? 1 : 0, rowId(this)]);
      $(this).closest('.row-item').toggleClass('hidden-row', !this.checked); persist();
    });
    $c.find('[data-move]').on('click', function () { moveRow(tb, rowId(this), Number($(this).data('move'))); renderTable($c, tb, q); });
  }
  function rowId(el) { return Number($(el).closest('.row-item').data('id')); }
  function normalizeOrder(tb) {
    ProfileDB.list(tb, false).forEach(function (r, i) { ProfileDB.run('UPDATE ' + tb + ' SET sort_order=? WHERE id=?', [i, r.id]); });
  }
  function moveRow(tb, id, dir) {
    normalizeOrder(tb);
    var rows = ProfileDB.list(tb, false), i = rows.findIndex(function (r) { return r.id === id; }), j = i + dir;
    if (j < 0 || j >= rows.length) return;
    ProfileDB.run('UPDATE ' + tb + ' SET sort_order=? WHERE id=?', [j, rows[i].id]);
    ProfileDB.run('UPDATE ' + tb + ' SET sort_order=? WHERE id=?', [i, rows[j].id]);
    persist();
  }


  /* ---------- Appearance ---------- */
  var PHOTO_STYLES = [
    { id: 'pro', name: 'Profesional', desc: 'Warna natural, latar mengikuti tema', bg: null },
    { id: 'neon', name: 'Cahaya Neon 2 Warna', desc: 'Rim light cyan & magenta, latar gelap', bg: 'radial-gradient(60% 55% at 18% 40%, rgba(0,220,255,.4), transparent 70%), radial-gradient(60% 55% at 85% 55%, rgba(255,40,200,.4), transparent 70%), linear-gradient(180deg,#120d2a,#06040f)' },
    { id: 'warm', name: 'Warm & Cozy', desc: 'Hangat keemasan, cahaya samping lembut', bg: 'radial-gradient(90% 70% at 70% 25%, #f2b06a 0%, #b8693a 40%, #3d2216 100%)' },
    { id: 'moody', name: 'Moody & Dark', desc: 'Low-key, kontras tinggi, dingin', bg: 'radial-gradient(70% 55% at 38% 30%, #3a4659 0%, #161c27 55%, #06080c 100%)' },
    { id: 'clean', name: 'Clean & Bright', desc: 'Minimalis, terang, latar putih', bg: 'radial-gradient(100% 80% at 50% 25%, #fff 0%, #eef1f5 55%, #d9dfe8 100%)' },
    { id: 'vintage', name: 'Vintage / Retro', desc: 'Sepia pudar dengan grain film', bg: 'radial-gradient(90% 75% at 50% 30%, #e6d5b2 0%, #c4ab80 55%, #7d6544 100%)' }
  ];
  var PALETTES = [
    { id: 'navy', name: 'Navy & Gold', desc: 'Akademik klasik (bawaan)', c: ['#0a1220', '#1d3358', '#c9a54c', '#8fb3e3'] },
    { id: 'slate', name: 'Slate & Royal Blue', desc: 'Korporat, netral', c: ['#0b0f17', '#22324f', '#5b8def', '#a5b4cf'] },
    { id: 'emerald', name: 'Emerald & Sand', desc: 'Tenang, segar', c: ['#08130f', '#164233', '#2fa77a', '#d6b77a'] },
    { id: 'burgundy', name: 'Burgundy & Cream', desc: 'Elegan, hangat', c: ['#130b0e', '#4a1f2a', '#c25b6e', '#e2c28c'] },
    { id: 'teal', name: 'Teal Tech', desc: 'Versi awal, nuansa teknologi', c: ['#0a101d', '#0f6c7a', '#2dd4bf', '#f5b544'] }
  ];
  function renderAppearance($c) {
    var S = ProfileDB.settings(), ps = S.photo_style || 'pro', pal = S.theme_palette || 'navy', mode = S.theme_mode || 'dark';
    var palObj = PALETTES.filter(function (p) { return p.id === pal; })[0] || PALETTES[0];
    var custom = S.photo || S.photo_about;
    $c.html(
      (custom ? '<div class="alert warn"><i class="fa-solid fa-triangle-exclamation"></i><div>Anda memakai foto kustom di <a href="#settings"><b>Profil & Teks</b></a>. Gaya foto di bawah hanya berlaku untuk foto bawaan — kosongkan kolom foto kustom untuk memakainya. <button class="btn sm" id="clearCustom" style="margin-left:6px">Kembali ke foto bawaan</button></div></div>' : '') +
      '<div class="appear-grid"><div>' +
      '<div class="card"><h3><i class="fa-solid fa-camera-retro"></i> Gaya Foto</h3><p class="muted">Wajah tidak diubah — hanya pencahayaan, warna, dan latar. Berlaku untuk foto hero dan foto bagian Tentang.</p><div class="ps-grid">' +
      PHOTO_STYLES.map(function (p) {
        var bg = p.bg || 'radial-gradient(120% 90% at 50% 18%, ' + palObj.c[1] + ' 0%, ' + palObj.c[0] + ' 100%)';
        return '<button type="button" class="ps-card' + (p.id === ps ? ' active' : '') + '" data-ps="' + p.id + '"><div class="ps-thumb" style="background:' + bg + '"><img src="assets/img/styles/' + p.id + '-formal.webp" alt="" loading="lazy"></div><b>' + p.name + '</b><small>' + p.desc + '</small></button>';
      }).join('') + '</div></div>' +
      '<div class="card"><h3><i class="fa-solid fa-palette"></i> Palet Warna Tema</h3><p class="muted">Warna aksen, latar, dan gradasi di seluruh situs.</p><div class="pal-grid">' +
      PALETTES.map(function (p) {
        return '<button type="button" class="pal-card' + (p.id === pal ? ' active' : '') + '" data-pal="' + p.id + '"><div class="sw">' + p.c.map(function (x) { return '<i style="background:' + x + '"></i>'; }).join('') + '</div><b>' + p.name + '</b><small>' + p.desc + '</small></button>';
      }).join('') + '</div>' +
      '<label style="margin-top:18px;max-width:320px"><span>Mode bawaan untuk pengunjung baru</span><select id="themeMode"><option value="dark"' + (mode === 'dark' ? ' selected' : '') + '>Gelap</option><option value="light"' + (mode === 'light' ? ' selected' : '') + '>Terang</option></select></label></div>' +
      '</div><div class="card preview-card"><h3><i class="fa-solid fa-eye"></i> Pratinjau langsung</h3><p class="muted">Draf, belum dipublikasikan.</p><div class="pv-wrap"><iframe id="pvFrame" src="index.html?preview=1" title="Pratinjau"></iframe></div></div></div>');

    function apply(k, v) {
      ProfileDB.setSetting(k, v); persist();
      try { localStorage.removeItem('theme'); } catch (e) {}
      renderAppearance($c); toast('Tampilan diperbarui (draf).', 'ok');
    }
    $c.find('[data-ps]').on('click', function () { apply('photo_style', $(this).data('ps')); });
    $c.find('[data-pal]').on('click', function () { apply('theme_palette', $(this).data('pal')); });
    $('#themeMode').on('change', function () { apply('theme_mode', this.value); });
    $('#clearCustom').on('click', function () { ProfileDB.setSetting('photo', ''); ProfileDB.setSetting('photo_about', ''); persist(); renderAppearance($c); toast('Kembali memakai foto bawaan.', 'ok'); });
  }

  /* ---------- Modal ---------- */
  function openModal(tb, id) {
    var cfg = TABLES[tb], r = id ? ProfileDB.query('SELECT * FROM ' + tb + ' WHERE id=?', [id])[0] : {};
    if (!id && tb === 'publications') r = { year: new Date().getFullYear(), type: 'journal' };
    if (!id && tb === 'projects') r = { category: 'web', year: String(new Date().getFullYear()) };
    modalCtx = { tb: tb, id: id };
    $('#modalTitle').text((id ? 'Edit ' : 'Tambah ') + cfg.label);
    $('#modalForm').html(cfg.fields.map(function (f) { return fieldHTML(f, r[f.name]); }).join(''));
    $('#modal').prop('hidden', false);
    setTimeout(function () { $('#modalForm').find('input,textarea').first().focus(); }, 50);
  }
  function closeModal() { $('#modal').prop('hidden', true); modalCtx = null; }
  function saveModal() {
    if (modalCtx && modalCtx.custom) return modalCtx.custom();
    if (!modalCtx) return;
    var cfg = TABLES[modalCtx.tb], vals = readFields($('#modalForm'), cfg.fields), keys = Object.keys(vals);
    if (modalCtx.id) {
      ProfileDB.run('UPDATE ' + modalCtx.tb + ' SET ' + keys.map(function (k) { return k + '=?'; }).join(',') + ' WHERE id=?', keys.map(function (k) { return vals[k]; }).concat([modalCtx.id]));
    } else {
      var max = ProfileDB.query('SELECT COALESCE(MAX(sort_order),-1)+1 m FROM ' + modalCtx.tb)[0].m;
      if (modalCtx.tb === 'publications') { ProfileDB.run('UPDATE publications SET sort_order=sort_order+1'); max = 0; }
      keys.push('sort_order'); vals.sort_order = max;
      ProfileDB.run('INSERT INTO ' + modalCtx.tb + ' (' + keys.join(',') + ') VALUES (' + keys.map(function () { return '?'; }).join(',') + ')', keys.map(function (k) { return vals[k]; }));
    }
    var tb = modalCtx.tb; closeModal(); persist(); renderTable($('#content'), tb); toast('Tersimpan ke draf.', 'ok');
  }

  /* ---------- BibTeX ---------- */
  function parseBibtex(src) {
    var out = [], re = /@(\w+)\s*\{\s*[^,]*,([\s\S]*?)\n\s*\}/g, m;
    while ((m = re.exec(src + '\n'))) {
      var type = m[1].toLowerCase(), body = m[2], e = {}, fr = /(\w+)\s*=\s*(\{((?:[^{}]|\{[^{}]*\})*)\}|"([^"]*)"|(\d+))/g, f;
      while ((f = fr.exec(body))) e[f[1].toLowerCase()] = (f[3] || f[4] || f[5] || '').replace(/[{}]/g, '').replace(/\s+/g, ' ').trim();
      if (!e.title) continue;
      var venue = e.journal || e.booktitle || e.publisher || '';
      if (e.volume) venue += ' ' + e.volume + (e.number ? '(' + e.number + ')' : '');
      out.push({
        year: Number(e.year) || null, title: e.title,
        authors: (e.author || '').split(/\s+and\s+/i).map(function (a) { var p = a.split(','); return p.length > 1 ? (p[1].trim() + ' ' + p[0].trim()) : a.trim(); }).join('; '),
        venue: venue.trim(), doi: (e.doi || '').replace(/^https?:\/\/(dx\.)?doi\.org\//, ''), url: e.url || '',
        type: type === 'inproceedings' || type === 'conference' ? 'conference' : (type === 'book' || type === 'incollection' ? 'book' : 'journal'), tags: ''
      });
    }
    return out;
  }
  function openBibtex() {
    $('#modalTitle').text('Impor BibTeX');
    $('#modalForm').html('<div class="full alert info"><i class="fa-solid fa-circle-info"></i><div>Di Google Scholar: centang artikel → <b>Ekspor → BibTeX</b>, salin semua teks lalu tempel di sini. Judul yang sudah ada akan dilewati.</div></div>' +
      '<label class="full"><span>Teks BibTeX</span><textarea id="bibText" rows="12" style="font-family:var(--mono);font-size:.8rem" placeholder="@article{...}"></textarea></label>');
    $('#modal').prop('hidden', false);
    modalCtx = { custom: function () {
      var items = parseBibtex($('#bibText').val()), added = 0, skipped = 0;
      var existing = {}; ProfileDB.query('SELECT title FROM publications').forEach(function (r) { existing[norm(r.title)] = 1; });
      items.forEach(function (p) {
        if (existing[norm(p.title)]) { skipped++; return; }
        ProfileDB.run('INSERT INTO publications (year,title,authors,venue,doi,url,type,tags,sort_order) VALUES (?,?,?,?,?,?,?,?,?)',
          [p.year, p.title, p.authors, p.venue, p.doi, p.url || (p.doi ? 'https://doi.org/' + p.doi : ''), p.type, p.tags, -1]);
        existing[norm(p.title)] = 1; added++;
      });
      normalizeOrder('publications');
      closeModal(); persist(); renderTable($('#content'), 'publications');
      toast(added + ' publikasi ditambahkan, ' + skipped + ' dilewati (duplikat).', added ? 'ok' : '');
    } };
  }
  function norm(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }

  /* ---------- Publish ---------- */
  function renderPublish($c) {
    var S = ProfileDB.settings(), token = ProfileDB.utils.safeGet(TOKEN_KEY) || ss(TOKEN_KEY) || '';
    var size = ProfileDB.exportBytes().length;
    $c.html(
      '<div class="alert ' + (ProfileDB.source === 'draft' ? 'warn' : 'info') + '"><i class="fa-solid fa-circle-info"></i><div>' +
      (ProfileDB.source === 'draft' ? 'Ada <b>draf</b> di browser ini yang belum dipublikasikan.' : 'Data yang Anda lihat sama dengan versi publik.') +
      ' Ukuran database: <b>' + (size / 1024).toFixed(0) + ' KB</b>.</div></div>' +

      '<div class="card"><h3><i class="fa-brands fa-github"></i> Publikasikan langsung ke GitHub</h3>' +
      '<p class="muted">Menulis ulang file <code>data/profile.db</code> di repositori Anda melalui GitHub API. Butuh <b>Fine-grained Personal Access Token</b> dengan izin <i>Contents: Read and write</i> hanya untuk repo ini.</p>' +
      '<form id="ghForm"><div class="grid2">' +
      fieldHTML(F('gh_owner', 'Pemilik repo (username)', 'text', { help: 'mis. rizkimuliono' }), S.gh_owner || guessOwner()) +
      fieldHTML(F('gh_repo', 'Nama repo', 'text', { help: 'mis. rizkimuliono.github.io' }), S.gh_repo || guessRepo()) +
      fieldHTML(F('gh_branch', 'Branch'), S.gh_branch || 'main') +
      fieldHTML(F('gh_path', 'Path file database'), S.gh_path || 'data/profile.db') +
      '<label class="full"><span>Token GitHub <span class="field-help">— tidak pernah disimpan di database</span></span><input type="password" id="ghToken" value="' + esc(token) + '" placeholder="github_pat_..."></label>' +
      '<label class="full" style="display:flex;gap:8px;align-items:center;flex-direction:row"><input type="checkbox" id="ghRemember" ' + (ProfileDB.utils.safeGet(TOKEN_KEY) ? 'checked' : '') + '> <span>Ingat token di browser ini (jangan dicentang di komputer umum)</span></label>' +
      '</div><div class="form-actions"><button type="submit" class="btn primary" id="ghPublish"><i class="fa-solid fa-cloud-arrow-up"></i> Publikasikan sekarang</button></div></form>' +
      '<div class="log" id="ghLog" hidden></div></div>' +

      '<div class="grid2">' +
      '<div class="card"><h3><i class="fa-solid fa-download"></i> Unduh / unggah manual</h3><p class="muted">Tanpa token: unduh database lalu unggah ke folder <code>data/</code> di GitHub (Add file → Upload files), timpa file lama.</p>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn primary" id="dlDb"><i class="fa-solid fa-database"></i> Unduh profile.db</button>' +
      '<button class="btn" id="dlJson"><i class="fa-solid fa-file-code"></i> Ekspor JSON</button>' +
      '<button class="btn" id="upDb"><i class="fa-solid fa-file-import"></i> Impor .db</button></div></div>' +
      '<div class="card"><h3><i class="fa-solid fa-rotate-left"></i> Buang draf</h3><p class="muted">Kembalikan data admin ke versi yang sedang tayang di situs publik. Perubahan yang belum dipublikasikan akan hilang.</p>' +
      '<button class="btn danger" id="discard"><i class="fa-solid fa-trash-arrow-up"></i> Buang draf & muat ulang versi publik</button></div></div>');

    $('#dlDb').on('click', function () { download(new Blob([ProfileDB.exportBytes()], { type: 'application/octet-stream' }), 'profile.db'); });
    $('#dlJson').on('click', function () {
      var out = { settings: ProfileDB.settings() }; delete out.settings.admin_hash;
      Object.keys(TABLES).forEach(function (tb) { out[tb] = ProfileDB.list(tb, false); });
      download(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }), 'profile.json');
    });
    $('#upDb').on('click', function () { $('#dbPicker').val('').click(); });
    $('#dbPicker').off('change').on('change', function () {
      var f = this.files[0]; if (!f) return;
      f.arrayBuffer().then(function (b) { return ProfileDB.loadBytes(new Uint8Array(b)); }).then(function () {
        persist(); buildNav(); renderPublish($c); toast('Database diimpor sebagai draf.', 'ok');
      }).catch(function (e) { toast('File bukan database profil yang valid: ' + e.message, 'err'); });
    });
    $('#discard').on('click', function () {
      if (!confirm('Buang semua perubahan yang belum dipublikasikan?')) return;
      ProfileDB.clearDraft();
      ProfileDB.reloadRemote().then(function () { setStatus('clean'); buildNav(); renderPublish($c); toast('Draf dibuang.', 'ok'); });
    });
    $('#ghForm').on('submit', function (e) { e.preventDefault(); publishGitHub(); });
  }
  function guessOwner() { var h = location.hostname; return /\.github\.io$/.test(h) ? h.split('.')[0] : ''; }
  function guessRepo() { var h = location.hostname; if (!/\.github\.io$/.test(h)) return ''; var p = location.pathname.split('/').filter(Boolean); return p.length && !/\.html$/.test(p[0]) ? p[0] : h; }
  function download(blob, name) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); }

  function publishGitHub() {
    var $f = $('#ghForm'), o = readFields($f, [F('gh_owner'), F('gh_repo'), F('gh_branch'), F('gh_path')]);
    var token = $('#ghToken').val().trim(), $log = $('#ghLog').prop('hidden', false).text('');
    function log(s) { $log.text($log.text() + s + '\n'); }
    if (!o.gh_owner || !o.gh_repo || !token) { toast('Lengkapi pemilik repo, nama repo, dan token.', 'err'); return; }
    Object.keys(o).forEach(function (k) { ProfileDB.setSetting(k, o[k]); });
    if ($('#ghRemember').is(':checked')) ProfileDB.utils.safeSet(TOKEN_KEY, token); else { ProfileDB.utils.safeDel(TOKEN_KEY); ss(TOKEN_KEY, token); }
    var api = 'https://api.github.com/repos/' + encodeURIComponent(o.gh_owner) + '/' + encodeURIComponent(o.gh_repo) + '/contents/' + o.gh_path.split('/').map(encodeURIComponent).join('/');
    var headers = { 'Authorization': 'Bearer ' + token, 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
    $('#ghPublish').prop('disabled', true);
    log('→ Mengambil SHA file lama dari ' + o.gh_owner + '/' + o.gh_repo + '@' + o.gh_branch + ' ...');
    fetch(api + '?ref=' + encodeURIComponent(o.gh_branch), { headers: headers, cache: 'no-store' }).then(function (r) {
      if (r.status === 404) { log('  file belum ada, akan dibuat baru.'); return null; }
      if (!r.ok) return r.json().then(function (j) { throw new Error('HTTP ' + r.status + ': ' + (j.message || '')); });
      return r.json().then(function (j) { log('  sha: ' + j.sha.slice(0, 10)); return j.sha; });
    }).then(function (sha) {
      log('→ Mengunggah database (' + (ProfileDB.exportBytes().length / 1024).toFixed(0) + ' KB) ...');
      var body = { message: 'Update profil via admin (' + new Date().toISOString().slice(0, 16).replace('T', ' ') + ')', content: ProfileDB.exportB64(), branch: o.gh_branch };
      if (sha) body.sha = sha;
      return fetch(api, { method: 'PUT', headers: headers, body: JSON.stringify(body) });
    }).then(function (r) {
      return r.json().then(function (j) { if (!r.ok) throw new Error('HTTP ' + r.status + ': ' + (j.message || '')); return j; });
    }).then(function (j) {
      log('✓ Berhasil. Commit: ' + (j.commit && j.commit.sha ? j.commit.sha.slice(0, 10) : '-'));
      log('  GitHub Pages akan memperbarui situs dalam ±1–2 menit.');
      ProfileDB.clearDraft(); setStatus('clean');
      toast('Berhasil dipublikasikan ke GitHub!', 'ok');
    }).catch(function (e) {
      log('✗ Gagal: ' + e.message);
      if (/401|Bad credentials/i.test(e.message)) log('  Token tidak valid atau kedaluwarsa.');
      if (/403|404/.test(e.message)) log('  Periksa nama repo/branch dan pastikan token punya izin Contents: Read and write.');
      toast('Publikasi gagal — lihat log.', 'err');
    }).then(function () { $('#ghPublish').prop('disabled', false); });
  }

  /* ---------- Security ---------- */
  function renderSecurity($c) {
    $c.html('<div class="card"><h3><i class="fa-solid fa-key"></i> Ganti kata sandi admin</h3>' +
      '<p class="muted">Kata sandi disimpan sebagai hash SHA-256 di database. Setelah diganti, <b>publikasikan</b> agar berlaku di situs.</p>' +
      '<form id="pwForm" class="grid3">' +
      '<label><span>Kata sandi saat ini</span><input type="password" id="pwOld" required></label>' +
      '<label><span>Kata sandi baru</span><input type="password" id="pwNew" minlength="8" required></label>' +
      '<label><span>Ulangi kata sandi baru</span><input type="password" id="pwNew2" minlength="8" required></label>' +
      '<div class="full form-actions"><button class="btn primary" type="submit"><i class="fa-solid fa-check"></i> Ganti kata sandi</button></div></form></div>' +
      '<div class="card"><h3><i class="fa-solid fa-shield-halved"></i> Tentang keamanan situs statis</h3><ol class="steps">' +
      '<li><span>GitHub Pages tidak punya server, jadi login ini adalah <b>gerbang di sisi browser</b>: ia mencegah pengunjung biasa mengubah tampilan, tetapi siapa pun tetap bisa mengunduh file <code>profile.db</code> yang memang publik.</span></li>' +
      '<li><span>Yang benar-benar melindungi situs adalah <b>token GitHub</b>: tanpa token (atau akses ke repo), tidak ada yang bisa mengubah situs publik. Jangan pernah menyimpan token di database.</span></li>' +
      '<li><span>Jangan masukkan data rahasia (nomor KTP, rekening, dll.) ke database — semua isinya dapat dibaca publik.</span></li>' +
      '<li><span>Gunakan token <i>fine-grained</i> yang hanya berlaku untuk repo ini dan beri masa kedaluwarsa.</span></li></ol></div>');
    $('#pwForm').on('submit', function (e) {
      e.preventDefault();
      var nw = $('#pwNew').val();
      if (nw !== $('#pwNew2').val()) return toast('Kata sandi baru tidak sama.', 'err');
      sha256($('#pwOld').val()).then(function (h) {
        if (h !== ProfileDB.settings().admin_hash) throw new Error('Kata sandi saat ini salah.');
        return sha256(nw);
      }).then(function (h2) {
        ProfileDB.setSetting('admin_hash', h2); ss(SESSION_KEY, h2); persist();
        $('#pwForm')[0].reset(); toast('Kata sandi diganti. Publikasikan agar berlaku di situs.', 'ok');
      }).catch(function (err) { toast(err.message, 'err'); });
    });
  }
})(jQuery);
