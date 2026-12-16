/**
 * Offline License Verification Engine (Pure-JS SHA-256 + HMAC-SHA256)
 * Works 100% offline including file:// protocol (no WebCrypto / no Internet required).
 */
(function (global) {
  'use strict';

  var DEVICE_ID_STORAGE = 'nsk_school_device_id_v1';
  var LICENSE_STORAGE = 'nsk_school_license_v1';
  var APP_SECRET = 'NSK-CHUMNIK-2026-SCHOOL-SYSTEM-SECRET-KEY-V2';
  var APP_VERSION = '2.1.0';

  var K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  function utf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(String(str));
    }
    var utf8 = unescape(encodeURIComponent(String(str)));
    var arr = new Uint8Array(utf8.length);
    for (var i = 0; i < utf8.length; i++) arr[i] = utf8.charCodeAt(i);
    return arr;
  }

  function rotr(x, n) {
    return (x >>> n) | (x << (32 - n));
  }

  function sha256Bytes(msgBytes) {
    var bitLen = msgBytes.length * 8;
    var paddedLen = Math.ceil((msgBytes.length + 9) / 64) * 64;
    var buf = new Uint8Array(paddedLen);
    buf.set(msgBytes);
    buf[msgBytes.length] = 0x80;
    var view = new DataView(buf.buffer);
    view.setUint32(paddedLen - 4, bitLen >>> 0, false);
    view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);

    var h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    var h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    var w = new Uint32Array(64);

    for (var off = 0; off < paddedLen; off += 64) {
      for (var i = 0; i < 16; i++) {
        w[i] = view.getUint32(off + i * 4, false);
      }
      for (var j = 16; j < 64; j++) {
        var s0 = rotr(w[j - 15], 7) ^ rotr(w[j - 15], 18) ^ (w[j - 15] >>> 3);
        var s1 = rotr(w[j - 2], 17) ^ rotr(w[j - 2], 19) ^ (w[j - 2] >>> 10);
        w[j] = (w[j - 16] + s0 + w[j - 7] + s1) >>> 0;
      }

      var a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (var r = 0; r < 64; r++) {
        var S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        var ch = (e & f) ^ ((~e) & g);
        var temp1 = (h + S1 + ch + K[r] + w[r]) >>> 0;
        var S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        var maj = (a & b) ^ (a & c) ^ (b & c);
        var temp2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + temp1) >>> 0;
        d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
      }
      h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
    }

    var out = new Uint8Array(32);
    var ov = new DataView(out.buffer);
    [h0, h1, h2, h3, h4, h5, h6, h7].forEach(function (val, idx) { ov.setUint32(idx * 4, val, false); });
    return out;
  }

  function hmacSha256Hex(secret, message) {
    var keyBytes = utf8Bytes(secret);
    if (keyBytes.length > 64) keyBytes = sha256Bytes(keyBytes);
    var oPad = new Uint8Array(64);
    var iPad = new Uint8Array(64);
    for (var i = 0; i < 64; i++) {
      var kb = i < keyBytes.length ? keyBytes[i] : 0;
      oPad[i] = kb ^ 0x5c;
      iPad[i] = kb ^ 0x36;
    }
    var msgBytes = utf8Bytes(message);
    var inner = new Uint8Array(64 + msgBytes.length);
    inner.set(iPad, 0);
    inner.set(msgBytes, 64);
    var innerHash = sha256Bytes(inner);

    var outer = new Uint8Array(64 + 32);
    outer.set(oPad, 0);
    outer.set(innerHash, 64);
    var finalHash = sha256Bytes(outer);

    var hex = '';
    for (var m = 0; m < finalHash.length; m++) {
      var b = finalHash[m].toString(16);
      hex += (b.length === 1 ? '0' + b : b);
    }
    return hex.toUpperCase();
  }

  function normalizeSchoolName(name) {
    return String(name || '').trim().replace(/\s+/g, ' ');
  }

  function getOrCreateDeviceId() {
    try {
      var existing = global.localStorage.getItem(DEVICE_ID_STORAGE);
      if (existing && /^NSK-[A-F0-9]{4}-[A-F0-9]{4}$/.test(existing)) {
        return existing;
      }
      var scrW = (global.screen && global.screen.width) || 1280;
      var scrH = (global.screen && global.screen.height) || 720;
      var rawSeed = [
        (global.navigator && global.navigator.userAgent) || '',
        (global.navigator && global.navigator.language) || '',
        scrW + 'x' + scrH,
        String(Math.random()),
        String(Date.now())
      ].join('|');
      var hex = hmacSha256Hex('DEVICE-SEED-V2', rawSeed);
      var id = 'NSK-' + hex.slice(0, 4) + '-' + hex.slice(4, 8);
      global.localStorage.setItem(DEVICE_ID_STORAGE, id);
      return id;
    } catch (e) {
      return 'NSK-OFFL-0001';
    }
  }

  function todayYmd() {
    var d = new Date();
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1);
    var day = String(d.getDate());
    return String(y) + (m.length === 1 ? '0' + m : m) + (day.length === 1 ? '0' + day : day);
  }

  function formatYmdKhmer(ymd) {
    if (ymd === 'LIFE') return 'ប្រើបានរហូត (គ្មានថ្ងៃផុតកំណត់)';
    if (!/^\d{8}$/.test(ymd)) return ymd;
    return ymd.slice(6, 8) + '/' + ymd.slice(4, 6) + '/' + ymd.slice(0, 4);
  }

  function computeExpectedSignature(deviceId, schoolName, expiryCode) {
    var cleanDev = String(deviceId || '').trim().toUpperCase();
    var cleanSchool = normalizeSchoolName(schoolName);
    var cleanExp = String(expiryCode || 'LIFE').trim().toUpperCase();
    var payload = cleanDev + '|' + cleanSchool + '|' + cleanExp;
    var sig = hmacSha256Hex(APP_SECRET, payload).slice(0, 12);
    var prefix = cleanExp === 'LIFE' ? 'LIFE' : ('D' + cleanExp);
    return prefix + '-' + sig.slice(0, 4) + '-' + sig.slice(4, 8) + '-' + sig.slice(8, 12);
  }

  function verifyLicenseKey(deviceId, schoolName, keyInput) {
    var cleanDev = String(deviceId || '').trim().toUpperCase();
    var cleanSchool = normalizeSchoolName(schoolName);
    var cleanKey = String(keyInput || '').trim().toUpperCase().replace(/\s+/g, '');

    if (!cleanDev || !cleanSchool || !cleanKey) {
      return { valid: false, reason: 'missing' };
    }

    var match = cleanKey.match(/^(LIFE|D\d{8})-([A-F0-9]{4})-([A-F0-9]{4})-([A-F0-9]{4})$/);
    if (!match) {
      return { valid: false, reason: 'format' };
    }

    var prefix = match[1];
    var expiryCode = prefix === 'LIFE' ? 'LIFE' : prefix.slice(1);
    var expected = computeExpectedSignature(cleanDev, cleanSchool, expiryCode);
    if (cleanKey !== expected) {
      return { valid: false, reason: 'mismatch' };
    }

    if (expiryCode !== 'LIFE' && todayYmd() > expiryCode) {
      return {
        valid: false,
        reason: 'expired',
        schoolName: cleanSchool,
        expiryCode: expiryCode,
        expiryLabel: formatYmdKhmer(expiryCode)
      };
    }

    return {
      valid: true,
      deviceId: cleanDev,
      schoolName: cleanSchool,
      expiryCode: expiryCode,
      expiryLabel: formatYmdKhmer(expiryCode),
      key: cleanKey
    };
  }

  function getSavedLicense() {
    try {
      var raw = global.localStorage.getItem(LICENSE_STORAGE);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      var currentDev = getOrCreateDeviceId();
      if (parsed.deviceId !== currentDev) return null;
      var check = verifyLicenseKey(currentDev, parsed.schoolName, parsed.key);
      if (!check.valid) {
        return {
          valid: false,
          invalidReason: check.reason,
          schoolName: parsed.schoolName,
          deviceId: parsed.deviceId,
          expiryCode: parsed.expiryCode,
          expiryLabel: check.expiryLabel || formatYmdKhmer(parsed.expiryCode || ''),
          key: parsed.key
        };
      }
      check.activatedAt = parsed.activatedAt || '';
      return check;
    } catch (e) {
      return null;
    }
  }

  function saveLicense(licenseObj) {
    global.localStorage.setItem(LICENSE_STORAGE, JSON.stringify({
      deviceId: licenseObj.deviceId,
      schoolName: licenseObj.schoolName,
      expiryCode: licenseObj.expiryCode,
      key: licenseObj.key,
      activatedAt: new Date().toISOString()
    }));
  }

  function clearLicense() {
    global.localStorage.removeItem(LICENSE_STORAGE);
  }

  global.SchoolApp = global.SchoolApp || {};
  global.SchoolApp.License = {
    APP_VERSION: APP_VERSION,
    getOrCreateDeviceId: getOrCreateDeviceId,
    normalizeSchoolName: normalizeSchoolName,
    verifyLicenseKey: verifyLicenseKey,
    getSavedLicense: getSavedLicense,
    saveLicense: saveLicense,
    clearLicense: clearLicense,
    formatYmdKhmer: formatYmdKhmer
  };
})(window);
