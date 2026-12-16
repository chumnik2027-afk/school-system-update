(function (global) {
  'use strict';

  var DB_NAME = 'SchoolScoreDB_Primary_2026_2027';
  var STORE_NAME = 'app_state';
  var STATE_KEY = 'main_state_v1';
  var LS_FALLBACK_KEY = 'school_score_primary_backup_v1';

  function openIDB() {
    return new Promise(function (resolve, reject) {
      if (!global.indexedDB) {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      var req = global.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function (e) {
        var db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = function (e) {
        resolve(e.target.result);
      };
      req.onerror = function (e) {
        reject(e.target.error || new Error('IndexedDB open failed'));
      };
    });
  }

  function readFromIDB() {
    return openIDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE_NAME, 'readonly');
        var store = tx.objectStore(STORE_NAME);
        var req = store.get(STATE_KEY);
        req.onsuccess = function () {
          resolve(req.result || null);
        };
        req.onerror = function () {
          reject(req.error);
        };
      });
    });
  }

  function writeToIDB(state) {
    return openIDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE_NAME, 'readwrite');
        var store = tx.objectStore(STORE_NAME);
        var req = store.put(state, STATE_KEY);
        req.onsuccess = function () {
          resolve(true);
        };
        req.onerror = function () {
          reject(req.error);
        };
      });
    });
  }

  function normalizeState(state) {
    if (!state || typeof state !== 'object' || !state.years) {
      return global.SchoolApp.Defaults.createInitialState();
    }
    if (!state.school) state.school = {};
    if (!state.school.schoolName || state.school.schoolName === 'សាលាបឋមសិក្សា ...') {
      state.school.schoolName = 'សាលាបឋមសិក្សា ជំនីក';
    }
    if (!state.school.directorTitle) {
      state.school.directorTitle = 'នាយក/នាយិកាសាលា';
    }
    if (state.school.showStampOnPrint === undefined) {
      state.school.showStampOnPrint = true;
    }
    if (state.school.autoTransparent === undefined) state.school.autoTransparent = true;
    if (state.school.preparerName === undefined) state.school.preparerName = '';
    if (state.school.preparerSigImage === undefined) state.school.preparerSigImage = '';
    if (state.school.stampSize === undefined) state.school.stampSize = 104;
    if (state.school.stampX === undefined) state.school.stampX = 16;
    if (state.school.stampY === undefined) state.school.stampY = 52;
    if (state.school.sigSize === undefined) state.school.sigSize = 54;
    if (state.school.sigX === undefined) state.school.sigX = 0;
    if (state.school.sigY === undefined) state.school.sigY = 2;
    if (!state.school.namePosition) state.school.namePosition = 'beside';
    if (!state.school.nameFont) state.school.nameFont = "'Khmer OS Muol Light', 'Khmer OS Muol', serif";
    if (!state.school.nameColor) state.school.nameColor = '#0f172a';
    if (state.school.nameSize === undefined) state.school.nameSize = 13.5;
    if (state.school.nameBold === undefined) state.school.nameBold = true;
    if (state.school.nameX === undefined) state.school.nameX = 0;
    if (state.school.nameY === undefined) state.school.nameY = 0;
    if (state.school.prepSigSize === undefined) state.school.prepSigSize = 48;
    if (state.school.prepSigX === undefined) state.school.prepSigX = 0;
    if (state.school.prepSigY === undefined) state.school.prepSigY = 0;
    if (!state.school.prepNamePosition) state.school.prepNamePosition = 'below';
    if (state.school.prepNameX === undefined) state.school.prepNameX = 0;
    if (state.school.prepNameY === undefined) state.school.prepNameY = 0;
    if (!state.school.honorTheme) state.school.honorTheme = 'classic_navy';
    if (state.school.honorLogoImg === undefined) state.school.honorLogoImg = '';
    if (state.school.honorLogoHide === undefined) state.school.honorLogoHide = false;
    if (!state.school.honorKingdomFont) state.school.honorKingdomFont = "'Khmer OS Muol Light', 'Khmer OS Muol', serif";
    if (!state.school.honorSubFont) state.school.honorSubFont = "'Khmer OS Muol Light', 'Khmer OS Muol', serif";
    if (!state.school.awardTheme) state.school.awardTheme = 'aw_kbach_orange';
    if (!state.school.awardTitleFont) state.school.awardTitleFont = "'Khmer OS Muol Light', 'Khmer OS Muol', serif";
    if (!state.school.awardBodyFont) state.school.awardBodyFont = "'Khmer OS Battambang', 'Khmer OS Siemreap', sans-serif";
    if (state.school.awardLogoImg === undefined) state.school.awardLogoImg = '';
    if (state.school.awardLogoHide === undefined) state.school.awardLogoHide = false;
    if (state.school.awardDocNo === undefined) state.school.awardDocNo = '';
    if (!state.school.awardMainTitle) state.school.awardMainTitle = 'ប័ណ្ណសរសើរ';
    if (state.school.awardDistrictText === undefined) state.school.awardDistrictText = '';
    if (state.school.awardSchoolText === undefined) state.school.awardSchoolText = '';
    if (state.school.awardIssuerText === undefined) state.school.awardIssuerText = '';
    if (!state.school.awardBodyIntro) state.school.awardBodyIntro = 'អបអរសាទរនិងកោតសរសើរចំពោះសិស្សឈ្មោះ';
    if (!state.school.awardCitationText) state.school.awardCitationText = 'ដែលរៀនបានលទ្ធផលល្អ និងសីលធម៌ល្អ ហើយទទួលបានចំណាត់ថ្នាក់លេខ';
    if (state.school.awardPeriodText === undefined) state.school.awardPeriodText = '';
    if (state.school.awardYearText === undefined) state.school.awardYearText = '';
    if (state.school.awardPlaceText === undefined) state.school.awardPlaceText = '';
    if (state.school.awardCustomDateLines === undefined) state.school.awardCustomDateLines = '';
    if (!state.school.awardLeftAgreeText) state.school.awardLeftAgreeText = 'បានឃើញ និងឯកភាព';
    if (state.school.awardLeftRoleText === undefined) state.school.awardLeftRoleText = '';
    if (state.school.awardLeftNameText === undefined) state.school.awardLeftNameText = '';
    if (!state.school.awardRightRoleText) state.school.awardRightRoleText = 'គ្រូប្រចាំថ្នាក់';
    if (state.school.awardRightNameText === undefined) state.school.awardRightNameText = '';
    if (!state.school.awardLogoPos) state.school.awardLogoPos = 'auto';
    if (state.school.awardLogoSize === undefined) state.school.awardLogoSize = 66;
    if (state.school.awardLogoX === undefined) state.school.awardLogoX = 0;
    if (state.school.awardLogoY === undefined) state.school.awardLogoY = 0;
    if (state.school.awardMetaX === undefined) state.school.awardMetaX = 0;
    if (state.school.awardMetaY === undefined) state.school.awardMetaY = 0;
    if (state.school.awardKingdomX === undefined) state.school.awardKingdomX = 0;
    if (state.school.awardKingdomY === undefined) state.school.awardKingdomY = 0;
    if (state.school.awardTitleSize === undefined) state.school.awardTitleSize = 33;
    if (state.school.awardTitleX === undefined) state.school.awardTitleX = 0;
    if (state.school.awardTitleY === undefined) state.school.awardTitleY = 0;
    if (state.school.awardBodySize === undefined) state.school.awardBodySize = 16.5;
    if (state.school.awardBodyX === undefined) state.school.awardBodyX = 0;
    if (state.school.awardBodyY === undefined) state.school.awardBodyY = 0;
    if (state.school.awardLeftSigX === undefined) state.school.awardLeftSigX = 0;
    if (state.school.awardLeftSigY === undefined) state.school.awardLeftSigY = 0;
    if (state.school.awardRightSigX === undefined) state.school.awardRightSigX = 0;
    if (state.school.awardRightSigY === undefined) state.school.awardRightSigY = 0;
    if (state.school.awardRightSigGap === undefined) state.school.awardRightSigGap = 48;
    if (state.school.awardSignY === undefined) state.school.awardSignY = 0;
    if (!state.school.awardGalaBadgeText) state.school.awardGalaBadgeText = '✦ ស្នាដៃឆ្នើមប្រចាំឆ្នាំ ✦';
    if (state.school.awardStuPhotoSize === undefined) state.school.awardStuPhotoSize = 146;
    if (state.school.awardStuPhotoX === undefined) state.school.awardStuPhotoX = 0;
    if (state.school.awardStuPhotoY === undefined) state.school.awardStuPhotoY = 0;
    if (!state.school.idCardTheme) state.school.idCardTheme = 'idc_blue_wave';
    if (!state.school.idCardTitle) state.school.idCardTitle = 'កាតសម្គាល់ខ្លួនសិស្ស';
    if (state.school.idCardSubtitle === undefined) state.school.idCardSubtitle = '';
    if (!state.school.idCardTitleFont) state.school.idCardTitleFont = "'Khmer OS Muol Light', 'Khmer OS Muol', serif";
    if (!state.school.idCardBodyFont) state.school.idCardBodyFont = "'Khmer OS Battambang', 'Khmer OS Siemreap', sans-serif";
    if (state.school.idCardLogoImg === undefined) state.school.idCardLogoImg = '';
    if (state.school.idCardLogoHide === undefined) state.school.idCardLogoHide = false;
    if (state.school.idCardNote === undefined) state.school.idCardNote = 'សូមពាក់កាតនេះជានិច្ចពេលចូលសាលារៀន';
    if (state.school.idCardSchoolText === undefined) state.school.idCardSchoolText = '';
    if (state.school.idCardDistrictText === undefined) state.school.idCardDistrictText = '';
    if (state.school.idCardDirectorText === undefined) state.school.idCardDirectorText = '';
    if (state.school.idCardIssueDateText === undefined) state.school.idCardIssueDateText = '';
    if (state.school.idCardLogoSize === undefined) state.school.idCardLogoSize = 36;
    if (state.school.idCardLogoX === undefined) state.school.idCardLogoX = 0;
    if (state.school.idCardLogoY === undefined) state.school.idCardLogoY = 0;
    if (state.school.idCardHeaderX === undefined) state.school.idCardHeaderX = 0;
    if (state.school.idCardHeaderY === undefined) state.school.idCardHeaderY = 0;
    if (state.school.idCardPhotoScale === undefined) state.school.idCardPhotoScale = 100;
    if (state.school.idCardPhotoX === undefined) state.school.idCardPhotoX = 0;
    if (state.school.idCardPhotoY === undefined) state.school.idCardPhotoY = 0;
    if (state.school.idCardTitleSize === undefined) state.school.idCardTitleSize = 16;
    if (state.school.idCardTitleX === undefined) state.school.idCardTitleX = 0;
    if (state.school.idCardTitleY === undefined) state.school.idCardTitleY = 0;
    if (state.school.idCardBodySize === undefined) state.school.idCardBodySize = 11.5;
    if (state.school.idCardBodyX === undefined) state.school.idCardBodyX = 0;
    if (state.school.idCardBodyY === undefined) state.school.idCardBodyY = 0;
    if (state.school.idCardFooterX === undefined) state.school.idCardFooterX = 0;
    if (state.school.idCardFooterY === undefined) state.school.idCardFooterY = 0;
    if (!state.school.bgTheme) state.school.bgTheme = 'sky_breeze';
    if (!state.school.dateMode) {
      var untouchedPlaceholder = !state.school.locationDateText ||
        state.school.locationDateText.indexOf('............') !== -1;
      state.school.dateMode = untouchedPlaceholder ? 'auto_today' : 'custom_text';
    }
    if (state.school.includeLunar === undefined) state.school.includeLunar = true;
    if (state.school.includeWeekday === undefined) state.school.includeWeekday = true;
    if (state.school.includeBE === undefined) state.school.includeBE = true;
    if (state.school.placeName === undefined || (state.school.placeName === '' && state.school.schoolName.indexOf('ជំនីក') !== -1)) {
      state.school.placeName = state.school.schoolName.indexOf('ជំនីក') !== -1 ? 'ជំនីក' : '';
    }
    if (state.school.pickedDate === undefined) state.school.pickedDate = '';
    if (!state.authorInfo) {
      state.authorInfo = {
        name: 'លោកគ្រូ ណាន់ សុខហេង',
        role: 'នាយករង សាលាបឋមសិក្សា ជំនីក',
        contact: ''
      };
    }
    if (!Array.isArray(state.teachers)) {
      state.teachers = [];
    }
    if (state.gradingConfig && state.gradingConfig.excellentThreshold === undefined) {
      state.gradingConfig.excellentThreshold = 9.5;
    }
    if (!state.classesExpandedV1 || !state.classesExpandedV2) {
      var Defaults = global.SchoolApp.Defaults;
      var defaultClasses = Defaults.createDefaultClasses();
      Object.keys(state.years).forEach(function (yId) {
        var yr = state.years[yId];
        if (!yr || !Array.isArray(yr.classes)) return;
        defaultClasses.forEach(function (dc) {
          var exists = yr.classes.some(function (c) {
            return c.id === dc.id || (Number(c.grade) === dc.grade && c.section === dc.section);
          });
          if (!exists) {
            yr.classes.push(Defaults.clone(dc));
          }
        });
        Defaults.sortClasses(yr.classes);
      });
      state.classesExpandedV1 = true;
      state.classesExpandedV2 = true;
    }
    if (!state.subjectsSumMigratedV1) {
      Object.keys(state.years || {}).forEach(function (yId) {
        var yr = state.years[yId];
        if (!yr) return;
        function switchGroupToSum(list) {
          if (!Array.isArray(list)) return;
          list.forEach(function (subj) {
            if (subj && Array.isArray(subj.subSubjects) && subj.subSubjects.length > 0 && subj.calcMode === 'average') {
              subj.calcMode = 'sum';
            }
          });
        }
        switchGroupToSum(yr.defaultSubjects);
        if (yr.classSubjects) {
          Object.keys(yr.classSubjects).forEach(function (cid) {
            switchGroupToSum(yr.classSubjects[cid]);
          });
        }
      });
      state.subjectsSumMigratedV1 = true;
    }
    var splitFn = global.SchoolApp && global.SchoolApp.Defaults && global.SchoolApp.Defaults.splitKhmerName;
    if (splitFn) {
      Object.keys(state.years || {}).forEach(function (yId) {
        var yr = state.years[yId];
        if (!yr || !Array.isArray(yr.students)) return;
        yr.students.forEach(function (stu) {
          if (!stu) return;
          var parts = splitFn(stu.name, stu.lastName, stu.firstName);
          stu.lastName = parts.lastName;
          stu.firstName = parts.firstName;
          stu.name = parts.fullName;
        });
      });
    }
    return state;
  }

  function loadState() {
    return readFromIDB()
      .then(function (data) {
        if (data && data.years) return normalizeState(data);
        // Try localStorage fallback
        try {
          var raw = global.localStorage.getItem(LS_FALLBACK_KEY);
          if (raw) {
            var parsed = JSON.parse(raw);
            if (parsed && parsed.years) return normalizeState(parsed);
          }
        } catch (err) {
          // ignore
        }
        return global.SchoolApp.Defaults.createInitialState();
      })
      .catch(function () {
        try {
          var raw = global.localStorage.getItem(LS_FALLBACK_KEY);
          if (raw) {
            var parsed = JSON.parse(raw);
            if (parsed && parsed.years) return normalizeState(parsed);
          }
        } catch (err) {
          // ignore
        }
        return global.SchoolApp.Defaults.createInitialState();
      });
  }

  function saveState(state) {
    // Save to localStorage synchronously as extra safety net
    try {
      global.localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(state));
    } catch (err) {
      // Ignore quota errors on localStorage; IndexedDB handles large datasets
    }
    return writeToIDB(state).catch(function () {
      return false;
    });
  }

  function exportBackupFile(state) {
    var payload = {
      app: 'PrimarySchoolScoreSystem',
      exportedAt: new Date().toISOString(),
      state: state
    };
    var json = JSON.stringify(payload, null, 2);
    var blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    var dateStr = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = 'school-scores-backup-' + dateStr + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
  }

  function parseBackupFile(fileText) {
    var parsed = JSON.parse(fileText);
    var candidate = parsed && parsed.state ? parsed.state : parsed;
    if (!candidate || typeof candidate !== 'object' || !candidate.years || !candidate.activeYearId) {
      throw new Error('ទម្រង់ File Backup មិនត្រឹមត្រូវទេ!');
    }
    return candidate;
  }

  global.SchoolApp = global.SchoolApp || {};
  global.SchoolApp.DB = {
    loadState: loadState,
    saveState: saveState,
    exportBackupFile: exportBackupFile,
    parseBackupFile: parseBackupFile
  };
})(window);
