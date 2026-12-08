/* ==========================================================
   ProfileDB — lapisan data SQLite (sql.js) untuk situs statis
   - Memuat data/profile.db dari repo (GitHub Pages)
   - Menyimpan draf hasil edit admin di localStorage
   ========================================================== */
(function (global) {
  'use strict';

  var DRAFT_KEY = 'profile_db_draft_v1';
  var DB_PATH = 'data/profile.db';
  var SQL = null;

  function initSQL() {
    if (SQL) return Promise.resolve(SQL);
    return initSqlJs({ locateFile: function (f) { return 'vendor/' + f; } }).then(function (s) {
      SQL = s; return s;
    });
  }

  function u8ToB64(u8) {
    var s = '', chunk = 0x8000;
    for (var i = 0; i < u8.length; i += chunk) {
      s += String.fromCharCode.apply(null, u8.subarray(i, i + chunk));
    }
    return btoa(s);
  }
  function b64ToU8(b64) {
    var bin = atob(b64), u8 = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return u8;
  }

  function safeGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function safeSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function safeDel(k) { try { localStorage.removeItem(k); } catch (e) {} }

  function fetchRemote() {
    return fetch(DB_PATH + '?v=' + Date.now(), { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('Gagal memuat ' + DB_PATH + ' (HTTP ' + r.status + ')');
      return r.arrayBuffer();
    }).then(function (buf) { return new Uint8Array(buf); });
  }

  var ProfileDB = {
    db: null,
    source: 'remote',

    /** opts.useDraft: pakai draf localStorage jika ada */
    load: function (opts) {
      opts = opts || {};
      var self = this;
      return initSQL().then(function () {
        var draft = opts.useDraft ? safeGet(DRAFT_KEY) : null;
        if (draft) {
          self.db = new SQL.Database(b64ToU8(draft));
          self.source = 'draft';
          return self;
        }
        return fetchRemote().then(function (u8) {
          self.db = new SQL.Database(u8);
          self.source = 'remote';
          return self;
        });
      });
    },

    loadBytes: function (u8) {
      var self = this;
      return initSQL().then(function () {
        var test = new SQL.Database(u8);
        test.exec('SELECT key FROM settings LIMIT 1');
        if (self.db) self.db.close();
        self.db = test;
        self.source = 'draft';
        return self;
      });
    },

    reloadRemote: function () {
      var self = this;
      return fetchRemote().then(function (u8) {
        if (self.db) self.db.close();
        self.db = new SQL.Database(u8);
        self.source = 'remote';
        return self;
      });
    },

    query: function (sql, params) {
      var stmt = this.db.prepare(sql), rows = [];
      if (params) stmt.bind(params);
      while (stmt.step()) rows.push(stmt.getAsObject());
      stmt.free();
      return rows;
    },

    run: function (sql, params) { this.db.run(sql, params || []); },

    settings: function () {
      var o = {};
      this.query('SELECT key, value FROM settings').forEach(function (r) { o[r.key] = r.value; });
      return o;
    },

    setSetting: function (k, v) {
      this.run('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', [k, v == null ? '' : String(v)]);
    },

    list: function (table, onlyVisible) {
      var sql = 'SELECT * FROM ' + table + (onlyVisible ? ' WHERE visible=1' : '') + ' ORDER BY sort_order ASC, id ASC';
      return this.query(sql);
    },

    exportBytes: function () { return this.db.export(); },
    exportB64: function () { return u8ToB64(this.db.export()); },

    saveDraft: function () { return safeSet(DRAFT_KEY, this.exportB64()); },
    hasDraft: function () { return !!safeGet(DRAFT_KEY); },
    clearDraft: function () { safeDel(DRAFT_KEY); },

    utils: { u8ToB64: u8ToB64, b64ToU8: b64ToU8, safeGet: safeGet, safeSet: safeSet, safeDel: safeDel }
  };

  global.ProfileDB = ProfileDB;
})(window);
