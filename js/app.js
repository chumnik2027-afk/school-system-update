(function (global) {
  'use strict';

  var Defaults = global.SchoolApp.Defaults;
  var DB = global.SchoolApp.DB;
  var Calc = global.SchoolApp.Calc;
  var CSV = global.SchoolApp.CSV;
  var License = global.SchoolApp.License || null;

  var appState = null;
  var activeLicense = null;
  var saveTimer = null;

  var uiState = {
    view: 'home', // 'home' | 'dashboard' | 'classes' | 'subjects' | 'settings' | 'students' | 'scores' | 'results' | 'transcript'
    selectedClassId: '',
    selectedPeriodId: 'm10',
    scoreSubjectFilter: 'all',
    resultMode: 'm10',
    resultSort: 'rank',
    resultLayout: 'portrait', // 'portrait' (8-column A4) | 'detailed'
    transcriptStudentId: '',
    transcriptMode: 'm10',
    studentSearch: '',
    studentGenderFilter: 'all',
    teacherSearch: '',
    teacherGenderFilter: 'all',
    teacherRoleFilter: 'all',
    dashClassFilter: 'auto',
    classesGradeFilter: 'auto',
    honorTopN: 5,
    honorShowAvg: false,
    awardStudentId: '',
    awardBatchTopN: 5,
    awardRankOverride: '',
    awardStuNameOverride: '',
    awardStuGenderOverride: 'auto',
    awardClassOverride: '',
    awardEditorOpen: true,
    awardEditorTab: 'content', // 'content' | 'layout'
    awardOrientFilter: 'all', // 'all' | 'landscape' | 'portrait'
    idCardStudentId: '',
    idCardEditorOpen: true,
    idCardEditorTab: 'content', // 'content' | 'layout'
    idcNameOverride: '',
    idcCodeOverride: '',
    idcGenderOverride: 'auto',
    idcDobOverride: '',
    idcClassOverride: '',
    idcGuardianOverride: '',
    idcPhoneOverride: '',
    idcAddressOverride: '',
    classAdminGrade: 0,
    classAdminRoomId: '',
    classAdminTab: 'roster',
    printDateOverride: '',
    subjectScope: 'default' // 'default' or classId
  };

  function getEffectivePrintDateLines(sc, overrideIso) {
    var cfg = sc || (appState && appState.school) || {};
    var opts = {
      place: cfg.placeName || '',
      includeLunar: cfg.includeLunar !== false,
      includeWeekday: cfg.includeWeekday !== false,
      includeBE: cfg.includeBE !== false
    };
    if (overrideIso) {
      return Defaults.formatKhmerDateLines(overrideIso, opts);
    }
    if (cfg.dateMode === 'custom_text' && cfg.locationDateText) {
      return { line1: cfg.locationDateText, line2: '' };
    }
    if (cfg.dateMode === 'pick_date' && cfg.pickedDate) {
      return Defaults.formatKhmerDateLines(cfg.pickedDate, opts);
    }
    return Defaults.formatKhmerDateLines(new Date(), opts);
  }

  function getEffectivePrintDateHtml(sc, overrideIso) {
    var lines = getEffectivePrintDateLines(sc, overrideIso);
    return '<div class="kh-date-lines">' +
      '<div>' + esc(lines.line1) + '</div>' +
      (lines.line2 ? '<div>' + esc(lines.line2) + '</div>' : '') +
      '</div>';
  }

  function getEffectivePrintDateText(sc, overrideIso) {
    var lines = getEffectivePrintDateLines(sc, overrideIso);
    return lines.line2 ? (lines.line1 + ' | ' + lines.line2) : lines.line1;
  }

  function getToolbarDateIso(sc) {
    if (uiState.printDateOverride) return uiState.printDateOverride;
    var cfg = sc || (appState && appState.school) || {};
    if (cfg.dateMode === 'pick_date' && cfg.pickedDate) return cfg.pickedDate;
    return Defaults.getTodayIso();
  }

  function daysInSolarMonth(year, month) {
    return new Date(year, month, 0).getDate();
  }

  function buildKhmerDatePickerHtml(idPrefix, labelText, currentIso, yearFrom, yearTo, themeClass) {
    var y = '';
    var m = '';
    var d = '';
    if (currentIso && /^\d{4}-\d{2}-\d{2}$/.test(String(currentIso).trim())) {
      var parts = String(currentIso).trim().split('-');
      y = parts[0];
      m = parts[1];
      d = parts[2];
    }

    var dayMax = (y && m) ? daysInSolarMonth(Number(y), Number(m)) : 31;
    var dayOpts = '<option value="">-- ថ្ងៃ --</option>';
    for (var di = 1; di <= dayMax; di++) {
      var dv = String(di).padStart(2, '0');
      dayOpts += '<option value="' + dv + '"' + (d === dv ? ' selected' : '') + '>ថ្ងៃ ' + Defaults.toKhmerDigits(dv) + '</option>';
    }

    var monthNames = Defaults.KH_MONTHS || ['មករា', 'កុម្ភៈ', 'មីនា', 'មេសា', 'ឧសភា', 'មិថុនា', 'កក្កដា', 'សីហា', 'កញ្ញា', 'តុលា', 'វិច្ឆិកា', 'ធ្នូ'];
    var monthOpts = '<option value="">-- ខែ --</option>';
    monthNames.forEach(function (mn, idx) {
      var mv = String(idx + 1).padStart(2, '0');
      monthOpts += '<option value="' + mv + '"' + (m === mv ? ' selected' : '') + '>' + esc(mn) + '</option>';
    });

    var yearOpts = '<option value="">-- ឆ្នាំ --</option>';
    for (var yi = yearTo; yi >= yearFrom; yi--) {
      var yv = String(yi);
      yearOpts += '<option value="' + yv + '"' + (y === yv ? ' selected' : '') + '>' + Defaults.toKhmerDigits(yv) + ' (' + yv + ')</option>';
    }

    return '<div class="kh-date-box ' + (themeClass || 'is-blue') + '">' +
      '<label>' + esc(labelText) + '</label>' +
      '<div class="kh-date-grid">' +
      '<select id="' + esc(idPrefix) + 'Day" title="ថ្ងៃ">' + dayOpts + '</select>' +
      '<select id="' + esc(idPrefix) + 'Month" title="ខែ">' + monthOpts + '</select>' +
      '<select id="' + esc(idPrefix) + 'Year" title="ឆ្នាំ">' + yearOpts + '</select>' +
      '</div></div>';
  }

  function readKhmerDatePickerValue(idPrefix) {
    var yEl = document.getElementById(idPrefix + 'Year');
    var mEl = document.getElementById(idPrefix + 'Month');
    var dEl = document.getElementById(idPrefix + 'Day');
    if (!yEl || !mEl || !dEl) return '';
    var y = yEl.value;
    var m = mEl.value;
    var d = dEl.value;
    if (!y && !m && !d) return '';
    if (!y) return '';
    var mm = m || '01';
    var maxD = daysInSolarMonth(Number(y), Number(mm));
    var dd = d ? String(Math.min(Number(d), maxD)).padStart(2, '0') : '01';
    return y + '-' + mm + '-' + dd;
  }

  function bindKhmerDatePicker(idPrefix, onChangeFn) {
    var yEl = document.getElementById(idPrefix + 'Year');
    var mEl = document.getElementById(idPrefix + 'Month');
    var dEl = document.getElementById(idPrefix + 'Day');
    if (!yEl || !mEl || !dEl) return;

    function syncDayCount() {
      var y = Number(yEl.value) || 2000;
      var m = Number(mEl.value) || 1;
      var maxD = daysInSolarMonth(y, m);
      var curD = dEl.value;
      var dayOpts = '<option value="">-- ថ្ងៃ --</option>';
      for (var di = 1; di <= maxD; di++) {
        var dv = String(di).padStart(2, '0');
        dayOpts += '<option value="' + dv + '">ថ្ងៃ ' + Defaults.toKhmerDigits(dv) + '</option>';
      }
      dEl.innerHTML = dayOpts;
      if (curD) {
        dEl.value = Number(curD) > maxD ? String(maxD).padStart(2, '0') : curD;
      }
    }

    function handle() {
      syncDayCount();
      if (typeof onChangeFn === 'function') {
        onChangeFn(readKhmerDatePickerValue(idPrefix));
      }
    }

    yEl.addEventListener('change', handle);
    mEl.addEventListener('change', handle);
    dEl.addEventListener('change', handle);
  }

  function esc(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function activeYear() {
    return appState.years[appState.activeYearId];
  }

  function ensureSelections() {
    var year = activeYear();
    if (!year) return;
    if (!year.classes.some(function (c) { return c.id === uiState.selectedClassId; })) {
      uiState.selectedClassId = year.classes.length ? year.classes[0].id : '';
    }
    var periods = appState.gradingConfig.periods || [];
    if (!periods.some(function (p) { return p.id === uiState.selectedPeriodId; })) {
      uiState.selectedPeriodId = periods.length ? periods[0].id : '';
    }
    var classStudents = year.students.filter(function (s) {
      return s.classId === uiState.selectedClassId;
    });
    if (!classStudents.some(function (s) { return s.id === uiState.transcriptStudentId; })) {
      uiState.transcriptStudentId = classStudents.length ? classStudents[0].id : '';
    }
  }

  function showToast(msg, type) {
    var container = document.getElementById('toastContainer');
    var el = document.createElement('div');
    el.className = 'toast ' + (type || '');
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 3200);
  }

  function setSaveStatus(text, isPending) {
    var el = document.getElementById('saveStatus');
    if (!el) return;
    el.textContent = text;
    el.style.background = isPending ? '#fef4e3' : '#e7f8f0';
    el.style.color = isPending ? '#b45309' : '#0d8a55';
  }

  var hasPendingSave = false;

  function persistNow(silent) {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    hasPendingSave = false;
    setSaveStatus('កំពុងរក្សាទុកអូតូ...', true);
    return DB.saveState(appState).then(function () {
      if (!hasPendingSave) setSaveStatus('រក្សាទុកអូតូរួចរាល់', false);
      if (!silent) showToast('រក្សាទុកទិន្នន័យរួចរាល់', 'success');
    });
  }

  function schedulePersist() {
    hasPendingSave = true;
    setSaveStatus('កំពុងរក្សាទុកអូតូ...', true);
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      persistNow(true);
    }, 250);
  }

  function flushPendingPersist() {
    if (hasPendingSave && appState) {
      if (saveTimer) {
        clearTimeout(saveTimer);
        saveTimer = null;
      }
      hasPendingSave = false;
      DB.saveState(appState);
    }
  }

  function openModal(opts) {
    var backdrop = document.getElementById('modalBackdrop');
    var card = document.getElementById('modalCard');
    if (card) card.classList.toggle('wide', Boolean(opts.wide));
    document.getElementById('modalTitle').textContent = opts.title || '';
    document.getElementById('modalBody').innerHTML = opts.bodyHtml || '';
    document.getElementById('modalFooter').innerHTML = opts.footerHtml || '';
    backdrop.classList.remove('hidden');
    if (typeof opts.onMount === 'function') {
      opts.onMount(backdrop);
    }
  }

  function closeModal() {
    document.getElementById('modalBackdrop').classList.add('hidden');
  }

  function getPeriodLabel(mode) {
    if (mode === 'sem1') return 'លទ្ធផលឆមាសទី១';
    if (mode === 'sem2') return 'លទ្ធផលឆមាសទី២';
    if (mode === 'annual') return 'លទ្ធផលប្រចាំឆ្នាំ';
    var p = (appState.gradingConfig.periods || []).find(function (item) {
      return item.id === mode;
    });
    return p ? p.name : mode;
  }

  function buildPeriodOptionsHtml(selectedVal, includeSummaries) {
    var periods = appState.gradingConfig.periods || [];
    var html = '';
    periods.forEach(function (p) {
      var prefix = p.type === 'exam' ? '★ ' : 'ខែ ';
      html += '<option value="' + esc(p.id) + '"' + (selectedVal === p.id ? ' selected' : '') + '>' +
        esc(prefix + p.name) + '</option>';
    });
    if (includeSummaries) {
      html += '<option value="sem1"' + (selectedVal === 'sem1' ? ' selected' : '') + '>📊 សរុបឆមាសទី១</option>';
      html += '<option value="sem2"' + (selectedVal === 'sem2' ? ' selected' : '') + '>📊 សរុបឆមាសទី២</option>';
      html += '<option value="annual"' + (selectedVal === 'annual' ? ' selected' : '') + '>🏆 សរុបប្រចាំឆ្នាំ</option>';
    }
    return html;
  }

  function buildClassOptionsHtml(selectedId) {
    var year = activeYear();
    if (!year || !year.classes.length) {
      return '<option value="">-- មិនទាន់មានថ្នាក់ --</option>';
    }
    var sorted = Defaults.sortClasses(year.classes.slice());
    var groups = {};
    sorted.forEach(function (c) {
      var g = Number(c.grade) || 0;
      if (!groups[g]) groups[g] = [];
      groups[g].push(c);
    });
    return Object.keys(groups)
      .sort(function (a, b) { return Number(a) - Number(b); })
      .map(function (g) {
        var opts = groups[g].map(function (c) {
          return '<option value="' + esc(c.id) + '"' + (c.id === selectedId ? ' selected' : '') + '>' +
            esc(c.name) + '</option>';
        }).join('');
        return '<optgroup label="ថ្នាក់ទី ' + Defaults.toKhmerDigits(g) + '">' + opts + '</optgroup>';
      }).join('');
  }

  var BG_GRADIENT_THEMES = [
    { id: 'sky_breeze', name: '១. ខៀវស្រាលថ្លា (Sky Breeze)', css: 'linear-gradient(135deg, #e0f2fe 0%, #dbeafe 50%, #ede9fe 100%)' },
    { id: 'ocean_wave', name: '២. រលកសមុទ្រ (Ocean Wave)', css: 'linear-gradient(135deg, #0ea5e9 0%, #2563eb 52%, #4f46e5 100%)' },
    { id: 'emerald_lagoon', name: '៣. បៃតងមរកត (Emerald Lagoon)', css: 'linear-gradient(135deg, #d1fae5 0%, #a7f3d0 45%, #bae6fd 100%)' },
    { id: 'teal_aurora', name: '៤. អូរ៉ូរ៉ាបៃតងខៀវ (Teal Aurora)', css: 'linear-gradient(135deg, #0d9488 0%, #0284c7 55%, #1d4ed8 100%)' },
    { id: 'royal_indigo', name: '៥. ស្វាយខៀវរាជវង្ស (Royal Indigo)', css: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 55%, #a855f7 100%)' },
    { id: 'lavender_mist', name: '៦. ឡាវេនឌ័រស្រទន់ (Lavender Mist)', css: 'linear-gradient(135deg, #f3e8ff 0%, #e0e7ff 50%, #fce7f3 100%)' },
    { id: 'sunset_amber', name: '៧. ថ្ងៃរៀបលិចមាស (Sunset Amber)', css: 'linear-gradient(135deg, #fef3c7 0%, #fde68a 45%, #fecaca 100%)' },
    { id: 'sunrise_coral', name: '៨. ពន្លឺព្រឹកផ្កាឈូកទឹកក្រូច (Sunrise Coral)', css: 'linear-gradient(135deg, #f97316 0%, #ec4899 55%, #8b5cf6 100%)' },
    { id: 'rose_blossom', name: '៩. ផ្កាឈូកសុទ្ធ (Rose Blossom)', css: 'linear-gradient(135deg, #ffe4e6 0%, #fbcfe8 52%, #f5d0fe 100%)' },
    { id: 'crimson_velvet', name: '១០. ក្រហមវែលវែត (Crimson Velvet)', css: 'linear-gradient(135deg, #e11d48 0%, #be123c 50%, #7c2d12 100%)' },
    { id: 'forest_mint', name: '១១. ព្រៃបៃតងស្រស់ (Forest Mint)', css: 'linear-gradient(135deg, #059669 0%, #10b981 50%, #0d9488 100%)' },
    { id: 'golden_champagne', name: '១២. ទឹកមាសភ្លឺថ្លា (Golden Champagne)', css: 'linear-gradient(135deg, #fffbeb 0%, #fef08a 50%, #fed7aa 100%)' },
    { id: 'rainbow_pastel', name: '១៣. ឥន្ទធនូស្រទន់ (Pastel Rainbow)', css: 'linear-gradient(135deg, #dbeafe 0%, #d1fae5 33%, #fef3c7 66%, #fce7f3 100%)' },
    { id: 'cyan_ice', name: '១៤. ទឹកកកខៀវភ្លឺ (Cyan Ice)', css: 'linear-gradient(135deg, #cffafe 0%, #a5f3fc 50%, #bfdbfe 100%)' },
    { id: 'midnight_sky', name: '១៥. មេឃរាត្រីខៀវចាស់ (Midnight Sky)', css: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 52%, #312e81 100%)' },
    { id: 'peacock_blend', name: '១៦. កន្ទុយក្ងោក (Peacock Blend)', css: 'linear-gradient(135deg, #0284c7 0%, #0d9488 52%, #059669 100%)' },
    { id: 'peach_sorbet', name: '១៧. ពណ៌ផ្លែប៉េសស្រស់ (Peach Sorbet)', css: 'linear-gradient(135deg, #ffedd5 0%, #fed7aa 48%, #fecdd3 100%)' },
    { id: 'berry_fusion', name: '១៨. ស្វាយក្រហមបឺរី (Berry Fusion)', css: 'linear-gradient(135deg, #7e22ce 0%, #db2777 52%, #e11d48 100%)' },
    { id: 'aqua_marine', name: '១៩. ទឹកសមុទ្រអាគ្វា (Aqua Marine)', css: 'linear-gradient(135deg, #22d3ee 0%, #06b6d4 45%, #3b82f6 100%)' },
    { id: 'pearl_classic', name: '២០. ប្រផេះគុជស្អាត (Pearl Classic)', css: 'linear-gradient(135deg, #f8fafc 0%, #eef2f6 50%, #e2e8f0 100%)' }
  ];

  var SIDEBAR_GRADIENT_THEMES = [
    { id: 'obsidian_navy', name: '១. ខៀវរាត្រីប្រណីត (លំនាំដើម)', css: 'linear-gradient(180deg, #0b162c 0%, #132646 52%, #0c1930 100%)' },
    { id: 'midnight_indigo', name: '២. ស្វាយឥន្ទនូងងឹត', css: 'linear-gradient(180deg, #1e1b4b 0%, #312e81 55%, #1e1b4b 100%)' },
    { id: 'royal_purple', name: '៣. ស្វាយរាជវាំង', css: 'linear-gradient(180deg, #2e1065 0%, #581c87 55%, #3b0764 100%)' },
    { id: 'emerald_forest', name: '៤. បៃតងព្រៃស្រស់', css: 'linear-gradient(180deg, #022c22 0%, #064e3b 52%, #065f46 100%)' },
    { id: 'teal_abyss', name: '៥. ខៀវទឹកសមុទ្រជ្រៅ', css: 'linear-gradient(180deg, #042f2e 0%, #115e59 55%, #0f766e 100%)' },
    { id: 'ocean_cobalt', name: '៦. មហាសមុទ្រកូបាល់', css: 'linear-gradient(180deg, #0c4a6e 0%, #0369a1 55%, #1e3a8a 100%)' },
    { id: 'crimson_velvet', name: '៧. ក្រហមវែលវេត', css: 'linear-gradient(180deg, #450a0a 0%, #7f1d1d 55%, #4c0519 100%)' },
    { id: 'magenta_berry', name: '៨. ផ្កាឈូកដិតប្រណីត', css: 'linear-gradient(180deg, #500724 0%, #831843 52%, #701a75 100%)' },
    { id: 'cosmic_aurora', name: '៩. ពន្លឺអូរ៉ូរ៉ា', css: 'linear-gradient(160deg, #0f172a 0%, #1e3a8a 45%, #0f766e 100%)' },
    { id: 'sunset_plum', name: '១០. ថ្ងៃលិចស្វាយក្រហម', css: 'linear-gradient(165deg, #3b0764 0%, #9d174d 55%, #b45309 100%)' },
    { id: 'cyber_violet', name: '១១. ស្វាយលាយខៀវ Neon', css: 'linear-gradient(165deg, #1d4ed8 0%, #6d28d9 52%, #a21caf 100%)' },
    { id: 'sapphire_mint', name: '១២. ខៀវកែវមរកត', css: 'linear-gradient(170deg, #1e40af 0%, #0284c7 52%, #0d9488 100%)' },
    { id: 'amber_chocolate', name: '១៣. មាសទុំលាយត្នោត', css: 'linear-gradient(180deg, #451a03 0%, #78350f 55%, #431407 100%)' },
    { id: 'carbon_slate', name: '១៤. ប្រផេះដែកថែប', css: 'linear-gradient(180deg, #18181b 0%, #27272a 52%, #09090b 100%)' },
    { id: 'dark_jade', name: '១៥. ត្បូងថ្មបៃតងខ្មៅ', css: 'linear-gradient(165deg, #0f172a 0%, #065f46 58%, #047857 100%)' },
    { id: 'galaxy_indigo', name: '១៦. កាឡាក់ស៊ីស្វាយខៀវ', css: 'linear-gradient(160deg, #090d16 0%, #312e81 48%, #5b21b6 100%)' },
    { id: 'ruby_gold', name: '១៧. ត្បូងទទឹមលាយមាស', css: 'linear-gradient(165deg, #7f1d1d 0%, #be123c 52%, #b45309 100%)' },
    { id: 'aurora_teal_violet', name: '១៨. ខៀវបៃតងលាយស្វាយ', css: 'linear-gradient(165deg, #0f766e 0%, #2563eb 52%, #7c3aed 100%)' },
    { id: 'peacock_blue', name: '១៩. កន្ទុយក្ងោកខៀវ', css: 'linear-gradient(175deg, #164e63 0%, #0e7490 50%, #1d4ed8 100%)' },
    { id: 'deep_wine', name: '២០. ទំពាំងបាយជូរក្រហម', css: 'linear-gradient(180deg, #2b0920 0%, #6b1d45 55%, #3b0764 100%)' },
    { id: 'copper_dusk', name: '២១. ទង់ដែងភ្លឺស្រទន់', css: 'linear-gradient(165deg, #1e293b 0%, #7c2d12 58%, #9a3412 100%)' },
    { id: 'northern_lights', name: '២២. ពន្លឺប៉ូលខាងជើង', css: 'linear-gradient(175deg, #064e3b 0%, #0369a1 50%, #4338ca 100%)' },
    { id: 'golden_royal', name: '២៣. រាជមាសភ្លឺ', css: 'linear-gradient(165deg, #1e1b4b 0%, #4c1d95 50%, #b45309 100%)' },
    { id: 'rose_indigo', name: '២៤. ផ្កាឈូកលាយខៀវ', css: 'linear-gradient(165deg, #1e3a8a 0%, #6d28d9 52%, #db2777 100%)' }
  ];

  function applyBgTheme(themeId) {
    var th = BG_GRADIENT_THEMES.find(function (t) { return t.id === themeId; }) || BG_GRADIENT_THEMES[0];
    document.documentElement.style.setProperty('--app-bg-gradient', th.css);
    return th;
  }

  function applySidebarBgTheme(themeId) {
    var th = SIDEBAR_GRADIENT_THEMES.find(function (t) { return t.id === themeId; }) || SIDEBAR_GRADIENT_THEMES[0];
    document.documentElement.style.setProperty('--sidebar-bg-gradient', th.css);
    return th;
  }

  function openBgThemeModal(initialTab) {
    var activeTab = (initialTab === 'sidebar') ? 'sidebar' : 'main';
    var curMainId = (appState.school && appState.school.bgTheme) || 'sky_breeze';
    var curSideId = (appState.school && appState.school.sidebarBgTheme) || 'obsidian_navy';

    function renderModalGridHtml(tab) {
      if (tab === 'sidebar') {
        return '<div class="bg-theme-grid">' +
          SIDEBAR_GRADIENT_THEMES.map(function (t) {
            return '<button type="button" class="bg-theme-card' + (t.id === curSideId ? ' active' : '') + '" data-pick-sb="' + esc(t.id) + '">' +
              '<div class="bg-theme-swatch" style="background:' + t.css + ';"></div>' +
              '<div class="bg-theme-label">' + esc(t.name) + '</div>' +
              '</button>';
          }).join('') +
          '</div>';
      }
      return '<div class="bg-theme-grid">' +
        BG_GRADIENT_THEMES.map(function (t) {
          return '<button type="button" class="bg-theme-card' + (t.id === curMainId ? ' active' : '') + '" data-pick-bg="' + esc(t.id) + '">' +
            '<div class="bg-theme-swatch" style="background:' + t.css + ';"></div>' +
            '<div class="bg-theme-label">' + esc(t.name) + '</div>' +
            '</button>';
        }).join('') +
        '</div>';
    }

    openModal({
      wide: true,
      title: '🎨 ជ្រើសរើសផ្ទៃក្រេឌៀនខាងក្រោយ & របារខាងឆ្វេង',
      bodyHtml:
        '<div class="theme-modal-tabs">' +
        '<button type="button" class="theme-modal-tab-btn' + (activeTab === 'main' ? ' active' : '') + '" data-theme-tab="main">🖼️ ផ្ទៃខាងក្រោយទំព័រ (២០ ម៉ូត)</button>' +
        '<button type="button" class="theme-modal-tab-btn' + (activeTab === 'sidebar' ? ' active' : '') + '" data-theme-tab="sidebar">📌 ផ្ទៃក្រេឌៀនរបារខាងឆ្វេង (២៤ ម៉ូត)</button>' +
        '</div>' +
        '<p style="font-size:13px;color:var(--text-muted);margin-top:0;margin-bottom:12px;">ចុចលើពណ៌ក្រេឌៀនណាមួយខាងក្រោមដើម្បីប្ដូរភ្លាមៗ (រក្សាទុកជាប់ក្នុងម៉ាស៊ីន និង Backup)៖</p>' +
        '<div id="themeModalGridWrap">' + renderModalGridHtml(activeTab) + '</div>',
      footerHtml: '<button class="btn btn-primary" id="closeBgModalBtn">រួចរាល់</button>',
      onMount: function (backdrop) {
        var gridWrap = backdrop.querySelector('#themeModalGridWrap');

        function bindGridClicks() {
          backdrop.querySelectorAll('[data-pick-bg]').forEach(function (card) {
            card.addEventListener('click', function () {
              var id = card.getAttribute('data-pick-bg');
              curMainId = id;
              if (!appState.school) appState.school = {};
              appState.school.bgTheme = id;
              applyBgTheme(id);
              backdrop.querySelectorAll('.bg-theme-card').forEach(function (el) {
                el.classList.toggle('active', el.getAttribute('data-pick-bg') === id);
              });
              persistNow(true);
              showToast('បានប្ដូរផ្ទៃក្រេឌៀនខាងក្រោយរួចរាល់!', 'success');
            });
          });
          backdrop.querySelectorAll('[data-pick-sb]').forEach(function (card) {
            card.addEventListener('click', function () {
              var id = card.getAttribute('data-pick-sb');
              curSideId = id;
              if (!appState.school) appState.school = {};
              appState.school.sidebarBgTheme = id;
              applySidebarBgTheme(id);
              backdrop.querySelectorAll('.bg-theme-card').forEach(function (el) {
                el.classList.toggle('active', el.getAttribute('data-pick-sb') === id);
              });
              persistNow(true);
              showToast('បានប្ដូរពណ៌ក្រេឌៀនរបារខាងឆ្វេងរួចរាល់!', 'success');
            });
          });
        }
        bindGridClicks();

        backdrop.querySelectorAll('[data-theme-tab]').forEach(function (tabBtn) {
          tabBtn.addEventListener('click', function () {
            activeTab = tabBtn.getAttribute('data-theme-tab') || 'main';
            backdrop.querySelectorAll('[data-theme-tab]').forEach(function (b) {
              b.classList.toggle('active', b === tabBtn);
            });
            if (gridWrap) {
              gridWrap.innerHTML = renderModalGridHtml(activeTab);
              bindGridClicks();
            }
          });
        });

        document.getElementById('closeBgModalBtn').addEventListener('click', closeModal);
      }
    });
  }

  function applyUiHeaderFont(fontFamily) {
    var val = (fontFamily && String(fontFamily).trim()) || 'inherit';
    if (document.documentElement && document.documentElement.style) {
      document.documentElement.style.setProperty('--ui-header-font', val);
    }
    var sel = document.getElementById('topbarFontSel');
    if (sel) {
      var hasOpt = Array.prototype.some.call(sel.options, function (o) { return o.value === val; });
      sel.value = hasOpt ? val : 'inherit';
    }
  }

  function syncChrome() {
    var year = activeYear();
    syncSignatureCssVars(appState.school);
    applyBgTheme(appState.school && appState.school.bgTheme);
    applySidebarBgTheme(appState.school && appState.school.sidebarBgTheme);
    applyUiHeaderFont(appState.school && appState.school.uiHeaderFont);
    document.getElementById('sidebarSchoolName').textContent = appState.school.schoolName || 'សាលាបឋមសិក្សា';

    var yearSel = document.getElementById('activeYearSelect');
    yearSel.innerHTML = Object.keys(appState.years)
      .sort()
      .map(function (yId) {
        var y = appState.years[yId];
        return '<option value="' + esc(yId) + '"' + (yId === appState.activeYearId ? ' selected' : '') + '>ឆ្នាំសិក្សា ' + esc(y.label) + '</option>';
      }).join('');

    var titles = {
      home: 'ទំព័រដើម — ជ្រើសរើសផ្នែកការងារ',
      dashboard: '១. កិច្ចការសាលារៀន — ទិដ្ឋភាពទូទៅ',
      classes: '១. កិច្ចការសាលារៀន — ថ្នាក់រៀន និងគ្រូបន្ទុក',
      subjects: '១. កិច្ចការសាលារៀន — មុខវិជ្ជា និងមុខវិជ្ជារង',
      attendance: '១. កិច្ចការសាលារៀន — ប្រព័ន្ធវត្តមានគ្រូ និងបុគ្គលិក',
      teachers: '១. កិច្ចការសាលារៀន — ព័ត៌មានគ្រូបង្រៀន',
      health: '១. កិច្ចការសាលារៀន — សុខភាពសិក្សា',
      settings: '១. កិច្ចការសាលារៀន — ការកំណត់ និង Backup',
      students: '២. កិច្ចការគ្រូបង្រៀន — បញ្ជីឈ្មោះសិស្ស',
      scores: '២. កិច្ចការគ្រូបង្រៀន — បញ្ចូលពិន្ទុ និងអវត្តមាន',
      results: '២. កិច្ចការគ្រូបង្រៀន — តារាងចំណាត់ថ្នាក់',
      transcript: '២. កិច្ចការគ្រូបង្រៀន — ព្រឹត្តិបត្រពិន្ទុសិស្ស',
      honor: '២. កិច្ចការគ្រូបង្រៀន — តារាងកិត្តិយស អូតូ',
      class_admin: '២. កិច្ចការគ្រូបង្រៀន — តារាងរដ្ឋបាលថ្នាក់រៀន',
      award: '២. កិច្ចការគ្រូបង្រៀន — បណ្ណសរសើរ',
      id_cards: '២. កិច្ចការគ្រូបង្រៀន — កាតសម្គាល់ខ្លួនសិស្ស'
    };

    document.getElementById('pageTitle').textContent = titles[uiState.view] || 'ផ្ទាំងគ្រប់គ្រង';
    var todayKh = Defaults.getKhmerLunarInfo(new Date()).line1;
    document.getElementById('pageSubtitle').textContent =
      (appState.school.schoolName || 'សាលាបឋមសិក្សា') + ' • ឆ្នាំសិក្សា ' + (year ? year.label : '') + ' • ' + todayKh;

    var activePillar = getPillarForView(uiState.view);
    var navBtns = document.querySelectorAll('#navMenu .nav-item');
    navBtns.forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-pillar') === activePillar);
    });

    var auth = appState.authorInfo || {
      name: 'លោកគ្រូ ណាន់ សុខហេង',
      role: 'នាយករង សាលាបឋមសិក្សា ជំនីក',
      contact: '',
      photo: ''
    };
    var authNameEl = document.getElementById('sidebarAuthorName');
    var authRoleEl = document.getElementById('sidebarAuthorRole');
    var authImgEl = document.getElementById('sidebarAuthorImg');
    var authPhEl = document.getElementById('sidebarAuthorPlaceholder');
    if (authNameEl) authNameEl.textContent = auth.name || 'លោកគ្រូ ណាន់ សុខហេង';
    if (authRoleEl) authRoleEl.textContent = auth.role || 'នាយករង សាលាបឋមសិក្សា ជំនីក';
    var authPhoto = getAuthorPhoto(auth);
    if (authImgEl && authPhEl) {
      if (authPhoto) {
        authImgEl.src = authPhoto;
        authImgEl.classList.remove('hidden');
        authPhEl.classList.add('hidden');
      } else {
        authImgEl.removeAttribute('src');
        authImgEl.classList.add('hidden');
        authPhEl.classList.remove('hidden');
      }
    }
  }

  function getAuthorPhoto(auth) {
    return (auth && auth.photo) || (global.SchoolApp && global.SchoolApp.DEFAULT_AUTHOR_PHOTO) || '';
  }

  function renderAvatarInner(photoUrl, iconSize) {
    if (photoUrl) {
      return '<img src="' + esc(photoUrl) + '" alt="រូបថតអ្នករៀបរៀង" />';
    }
    return '<span class="avatar-placeholder"><svg viewBox="0 0 24 24" width="' + (iconSize || 32) + '" height="' + (iconSize || 32) + '" fill="none" stroke="currentColor" stroke-width="1.8">' +
      '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></span>';
  }

  function processAuthorPhotoFile(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var rawUrl = reader.result;
      var img = new Image();
      img.onload = function () {
        var maxSide = 320;
        var w = img.width;
        var h = img.height;
        if (w > maxSide || h > maxSide) {
          if (w >= h) {
            h = Math.round((h * maxSide) / w);
            w = maxSide;
          } else {
            w = Math.round((w * maxSide) / h);
            h = maxSide;
          }
        }
        var canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        var ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        var finalUrl = canvas.toDataURL('image/jpeg', 0.86);
        if (!appState.authorInfo) {
          appState.authorInfo = { name: 'លោកគ្រូ ណាន់ សុខហេង', role: 'នាយករង សាលាបឋមសិក្សា ជំនីក', contact: '' };
        }
        appState.authorInfo.photo = finalUrl;
        persistNow(false).then(function () {
          showToast('បានរក្សាទុករូបថតរួចរាល់', 'success');
          render();
        });
      };
      img.onerror = function () {
        showToast('មិនអាចអានរូបភាពនេះបានទេ!', 'error');
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  }

  function syncSignatureCssVars(sc) {
    sc = sc || (appState && appState.school) || {};
    var root = document.documentElement.style;
    var stampSize = Number(sc.stampSize) || 104;
    var stampX = sc.stampX !== undefined ? Number(sc.stampX) : 16;
    var stampY = sc.stampY !== undefined ? Number(sc.stampY) : 52;
    var sigSize = Number(sc.sigSize) || 54;
    var sigX = sc.sigX !== undefined ? Number(sc.sigX) : 0;
    var sigY = sc.sigY !== undefined ? Number(sc.sigY) : 2;
    var nameFont = sc.nameFont || "'Khmer OS Muol Light', 'Khmer OS Muol', serif";
    var nameColor = sc.nameColor || '#0f172a';
    var nameSize = Number(sc.nameSize) || 13.5;
    var nameWeight = sc.nameBold === false ? '400' : '700';
    var nameX = sc.nameX !== undefined ? Number(sc.nameX) : 0;
    var nameY = sc.nameY !== undefined ? Number(sc.nameY) : 0;
    var prepSigSize = Number(sc.prepSigSize) || 48;
    var prepSigX = sc.prepSigX !== undefined ? Number(sc.prepSigX) : 0;
    var prepSigY = sc.prepSigY !== undefined ? Number(sc.prepSigY) : 0;
    var prepNameX = sc.prepNameX !== undefined ? Number(sc.prepNameX) : 0;
    var prepNameY = sc.prepNameY !== undefined ? Number(sc.prepNameY) : 0;

    root.setProperty('--stamp-size', stampSize + 'px');
    root.setProperty('--stamp-x', stampX + '%');
    root.setProperty('--stamp-y', stampY + '%');
    root.setProperty('--sig-size', sigSize + 'px');
    root.setProperty('--sig-x', sigX + 'px');
    root.setProperty('--sig-y', sigY + 'px');
    root.setProperty('--name-font', nameFont);
    root.setProperty('--name-color', nameColor);
    root.setProperty('--name-size', nameSize + 'px');
    root.setProperty('--name-weight', nameWeight);
    root.setProperty('--name-x', nameX + 'px');
    root.setProperty('--name-y', nameY + 'px');
    root.setProperty('--prep-sig-size', prepSigSize + 'px');
    root.setProperty('--prep-sig-x', prepSigX + 'px');
    root.setProperty('--prep-sig-y', prepSigY + 'px');
    root.setProperty('--prep-name-x', prepNameX + 'px');
    root.setProperty('--prep-name-y', prepNameY + 'px');
  }

  function processSignatureOrStampFile(file, targetField, successMsg, autoTransparent) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var rawUrl = reader.result;
      var img = new Image();
      img.onload = function () {
        var maxDim = 460;
        var ratio = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        var w = Math.max(1, Math.round((img.width || 1) * ratio));
        var h = Math.max(1, Math.round((img.height || 1) * ratio));
        var canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        var ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);

        if (autoTransparent !== false) {
          var imgData = ctx.getImageData(0, 0, w, h);
          var px = imgData.data;
          for (var i = 0; i < px.length; i += 4) {
            var r = px[i], g = px[i + 1], b = px[i + 2], a = px[i + 3];
            if (a === 0) continue;
            var minC = Math.min(r, g, b);
            var maxC = Math.max(r, g, b);
            if (minC > 228 && (maxC - minC) < 35) {
              px[i + 3] = 0;
            } else if (minC > 195 && (maxC - minC) < 30) {
              var fade = Math.round(((228 - minC) / 33) * a);
              px[i + 3] = Math.max(0, Math.min(a, fade));
            }
          }
          ctx.putImageData(imgData, 0, 0);
        }

        // Tight-crop transparent border around ink so sizing/centering stays consistent
        var cropped = ctx.getImageData(0, 0, w, h);
        var cp = cropped.data;
        var minX = w, minY = h, maxX = -1, maxY = -1;
        for (var y = 0; y < h; y++) {
          for (var x = 0; x < w; x++) {
            if (cp[(y * w + x) * 4 + 3] > 12) {
              if (x < minX) minX = x;
              if (y < minY) minY = y;
              if (x > maxX) maxX = x;
              if (y > maxY) maxY = y;
            }
          }
        }
        var outUrl = '';
        if (maxX >= minX && maxY >= minY) {
          var pad = 3;
          var sx = Math.max(0, minX - pad);
          var sy = Math.max(0, minY - pad);
          var sw = Math.min(w - sx, maxX - minX + 1 + pad * 2);
          var sh = Math.min(h - sy, maxY - minY + 1 + pad * 2);
          var outCanvas = document.createElement('canvas');
          outCanvas.width = sw;
          outCanvas.height = sh;
          outCanvas.getContext('2d').drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);
          outUrl = outCanvas.toDataURL('image/png');
        } else {
          outUrl = canvas.toDataURL('image/png');
        }

        appState.school[targetField] = outUrl;
        persistNow(false).then(function () {
          showToast(successMsg, 'success');
          render();
        });
      };
      img.onerror = function () {
        showToast('មិនអាចអានរូបភាពនេះបានទេ!', 'error');
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  }

  function getPillarForView(view) {
    if (view === 'home') return 'home';
    if (view === 'dashboard' || view === 'classes' || view === 'subjects' || view === 'attendance' || view === 'teachers' || view === 'health' || view === 'settings') return 'school';
    return 'teacher';
  }

  var PILLAR_TABS = {
    school: [
      { view: 'dashboard', icon: '📊', label: 'ទិដ្ឋភាពទូទៅសាលា', grad: 'grad-1' },
      { view: 'classes', icon: '🏷️', label: 'ថ្នាក់រៀន និងគ្រូបន្ទុក', grad: 'grad-2' },
      { view: 'subjects', icon: '📚', label: 'មុខវិជ្ជា និងមុខវិជ្ជារង', grad: 'grad-3' },
      { view: 'settings', icon: '⚙️', label: 'ការកំណត់ និង Backup', grad: 'grad-4' },
      { view: 'attendance', icon: '📅', label: 'ប្រព័ន្ធវត្តមានគ្រូ', homeLabel: 'ប្រព័ន្ធវត្តមានគ្រូ និងបុគ្គលិក', grad: 'grad-9' },
      { view: 'teachers', icon: '👨‍🏫', label: 'ព័ត៌មានគ្រូបង្រៀន', grad: 'grad-10' },
      { view: 'health', icon: '🩺', label: 'សុខភាពសិក្សា', grad: 'grad-11' }
    ],
    teacher: [
      { view: 'students', icon: '👥', label: 'បញ្ជីឈ្មោះសិស្ស', grad: 'grad-5' },
      { view: 'scores', icon: '✍️', label: 'បញ្ចូលពិន្ទុ និងអវត្តមាន', grad: 'grad-6' },
      { view: 'results', icon: '🏆', label: 'តារាងចំណាត់ថ្នាក់', grad: 'grad-7' },
      { view: 'transcript', icon: '📄', label: 'ព្រឹត្តិបត្រពិន្ទុសិស្ស', grad: 'grad-8' },
      { view: 'honor', icon: '🏅', label: 'តារាងកិត្តិយស អូតូ', grad: 'grad-10' },
      { view: 'class_admin', icon: '📋', label: 'តារាងរដ្ឋបាលថ្នាក់រៀន', grad: 'grad-9' },
      { view: 'award', icon: '🎖️', label: 'បណ្ណសរសើរ', grad: 'grad-11' },
      { view: 'id_cards', icon: '🪪', label: 'កាតសម្គាល់ខ្លួនសិស្ស', grad: 'grad-12' }
    ]
  };

  function renderPillarTabInner(tab, useHomeLabel) {
    var txt = (useHomeLabel && tab.homeLabel) ? tab.homeLabel : tab.label;
    return '<span class="pill-3d-icon">' + tab.icon + '</span><span>' + esc(txt) + '</span>';
  }

  function render() {
    ensureSelections();
    syncChrome();
    var root = document.getElementById('mainContent');

    if (uiState.view === 'home') {
      renderHomePortal(root);
      return;
    }

    var pillar = getPillarForView(uiState.view);
    var tabs = PILLAR_TABS[pillar] || [];
    var otherPillar = pillar === 'school' ? 'teacher' : 'school';
    var otherLabel = pillar === 'school' ? '២. កិច្ចការគ្រូបង្រៀន →' : '← ១. កិច្ចការសាលារៀន';

    var navHtml = '<div class="section-subnav">' +
      '<div class="section-subnav-pills">' +
      tabs.map(function (t) {
        return '<button class="subnav-pill ' + t.grad + (uiState.view === t.view ? ' active' : '') + '" data-subnav-view="' + t.view + '">' +
          renderPillarTabInner(t, false) + '</button>';
      }).join('') +
      '</div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
      '<button class="btn btn-secondary btn-sm" id="subnavHomeBtn">🏠 ទំព័រដើម</button>' +
      '<button class="btn btn-secondary btn-sm" id="subnavSwitchPillarBtn">' + esc(otherLabel) + '</button>' +
      '</div></div><div id="viewBody"></div>';

    root.innerHTML = navHtml;

    root.querySelectorAll('[data-subnav-view]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        uiState.view = btn.getAttribute('data-subnav-view');
        render();
      });
    });
    document.getElementById('subnavHomeBtn').addEventListener('click', function () {
      uiState.view = 'home';
      render();
    });
    document.getElementById('subnavSwitchPillarBtn').addEventListener('click', function () {
      uiState.view = otherPillar === 'school' ? 'dashboard' : 'scores';
      render();
    });

    var container = document.getElementById('viewBody');
    if (uiState.view === 'dashboard') renderDashboard(container);
    else if (uiState.view === 'classes') renderClassesView(container);
    else if (uiState.view === 'subjects') renderSubjectsView(container);
    else if (uiState.view === 'attendance') renderAttendanceView(container);
    else if (uiState.view === 'teachers') renderTeachersView(container);
    else if (uiState.view === 'health') renderSchoolHealthView(container);
    else if (uiState.view === 'settings') renderSettingsView(container);
    else if (uiState.view === 'students') renderStudentsView(container);
    else if (uiState.view === 'scores') renderScoresView(container);
    else if (uiState.view === 'results') renderResultsView(container);
    else if (uiState.view === 'transcript') renderTranscriptView(container);
    else if (uiState.view === 'honor') renderHonorRollView(container);
    else if (uiState.view === 'class_admin') renderClassAdminView(container);
    else if (uiState.view === 'award') renderAwardView(container);
    else if (uiState.view === 'id_cards') renderIdCardsView(container);
  }

  function getRealClassesSummary(year) {
    var classes = (year && year.classes) || [];
    var students = (year && year.students) || [];
    var classSubj = (year && year.classSubjects) || {};
    var realClasses = classes.filter(function (c) {
      var hasStu = students.some(function (s) { return s.classId === c.id; });
      var hasTeacher = Boolean(c.teacher && c.teacher.trim());
      var hasSubj = Array.isArray(classSubj[c.id]);
      return hasStu || hasTeacher || hasSubj || Boolean(c.userCreated);
    });
    var gradeSet = {};
    realClasses.forEach(function (c) {
      var g = Number(c.grade) || 0;
      if (g > 0) gradeSet[g] = true;
    });
    var grades = Object.keys(gradeSet).map(Number).sort(function (a, b) { return a - b; });
    var subText = grades.length === 0
      ? 'មិនទាន់មានទិន្នន័យ (ត្រៀម ' + Defaults.toKhmerDigits(classes.length) + ' បន្ទប់)'
      : (grades.length === 1
        ? 'ថ្នាក់ទី ' + Defaults.toKhmerDigits(grades[0]) + ' • មានសិស្ស ឬគ្រូបន្ទុក'
        : 'ថ្នាក់ទី ' + Defaults.toKhmerDigits(grades[0]) + ' ដល់ ទី ' + Defaults.toKhmerDigits(grades[grades.length - 1]) + ' • មានសិស្ស ឬគ្រូបន្ទុក');
    return {
      realClasses: realClasses,
      count: realClasses.length,
      totalPrepared: classes.length,
      subText: subText
    };
  }

  /* ==================== 0. HOME PORTAL (2 BIG PILLARS) ==================== */
  function renderHomePortal(container) {
    var year = activeYear();
    var students = year.students || [];
    var femaleCount = students.filter(function (s) { return s.gender === 'F'; }).length;
    var classSummary = getRealClassesSummary(year);
    var defaultSubjects = year.defaultSubjects || [];
    var subSubjectCount = defaultSubjects.reduce(function (acc, s) {
      return acc + (s.subSubjects ? s.subSubjects.length : 0);
    }, 0);
    var auth = appState.authorInfo || {
      name: 'លោកគ្រូ ណាន់ សុខហេង',
      role: 'នាយករង សាលាបឋមសិក្សា ជំនីក',
      contact: '',
      photo: ''
    };

    var html = '<div class="stats-grid">' +
      '<div class="stat-card"><div class="stat-head"><div class="stat-label">សិស្សសរុប</div><span class="stat-icon-badge" aria-hidden="true">👥</span></div><div class="stat-value">' + Defaults.toKhmerDigits(students.length) + '</div><div class="stat-sub">ស្រី៖ ' + Defaults.toKhmerDigits(femaleCount) + ' នាក់</div></div>' +
      '<div class="stat-card"><div class="stat-head"><div class="stat-label">ថ្នាក់រៀនជាក់ស្ដែង</div><span class="stat-icon-badge" aria-hidden="true">🏫</span></div><div class="stat-value">' + Defaults.toKhmerDigits(classSummary.count) + '</div><div class="stat-sub">' + esc(classSummary.subText) + '</div></div>' +
      '<div class="stat-card"><div class="stat-head"><div class="stat-label">មុខវិជ្ជាគោល</div><span class="stat-icon-badge" aria-hidden="true">📚</span></div><div class="stat-value">' + Defaults.toKhmerDigits(defaultSubjects.length) + '</div><div class="stat-sub">មុខវិជ្ជារង៖ ' + Defaults.toKhmerDigits(subSubjectCount) + '</div></div>' +
      '<div class="stat-card"><div class="stat-head"><div class="stat-label">ឆ្នាំសិក្សាបច្ចុប្បន្ន</div><span class="stat-icon-badge" aria-hidden="true">🗓️</span></div><div class="stat-value" style="font-size:21px;">' + esc(year.label) + '</div><div class="stat-sub">Offline 100% (មិនប្រើ Internet)</div></div>' +
      '</div>';

    html += '<div class="pillar-grid">' +
      '<div class="pillar-card">' +
      '<button class="pillar-card-head school-grad" data-portal-goto="dashboard">' +
      '<div>' +
      '<div class="pillar-card-title">១. កិច្ចការសាលារៀន</div>' +
      '<div class="pillar-card-desc">សម្រាប់នាយក / នាយករង និងរដ្ឋបាលសាលារៀន</div>' +
      '</div>' +
      '<span style="font-size:24px;">🏫</span>' +
      '</button>' +
      '<div class="pillar-card-body">' +
      PILLAR_TABS.school.map(function (t) {
        return '<button class="pillar-sub-btn ' + t.grad + '" data-portal-goto="' + t.view + '">' + renderPillarTabInner(t, true) + '</button>';
      }).join('') +
      '</div></div>' +

      '<div class="pillar-card">' +
      '<button class="pillar-card-head teacher-grad" data-portal-goto="scores">' +
      '<div>' +
      '<div class="pillar-card-title">២. កិច្ចការគ្រូបង្រៀន</div>' +
      '<div class="pillar-card-desc">សម្រាប់គ្រូបន្ទុកថ្នាក់បញ្ចូលពិន្ទុ និងចេញលទ្ធផល</div>' +
      '</div>' +
      '<span style="font-size:24px;">👩‍🏫</span>' +
      '</button>' +
      '<div class="pillar-card-body">' +
      PILLAR_TABS.teacher.map(function (t) {
        return '<button class="pillar-sub-btn ' + t.grad + '" data-portal-goto="' + t.view + '">' + renderPillarTabInner(t, true) + '</button>';
      }).join('') +
      '</div></div>' +
      '</div>';

    html += '<div class="card" style="background:linear-gradient(135deg,#f8fbff 0%,#eef4fc 100%);border-color:#c8daf1;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:14px;">' +
      '<div style="display:flex;align-items:center;gap:14px;">' +
      '<div class="dash-author-avatar" id="homeAuthorAvatar" title="ចុចដើម្បីដាក់ ឬប្ដូររូបថត">' +
      renderAvatarInner(getAuthorPhoto(auth), 34) +
      '</div>' +
      '<div>' +
      '<div style="font-size:12.5px;color:var(--text-muted);">រៀបរៀង និងអភិវឌ្ឍប្រព័ន្ធដោយ</div>' +
      '<div style="font-size:16px;font-weight:700;color:var(--primary-dark);">' + esc(auth.name) + ' — ' + esc(auth.role) + '</div>' +
      (auth.contact ? '<div style="font-size:13px;color:var(--text-muted);margin-top:2px;">ទំនាក់ទំនងជំនួយបច្ចេកទេស៖ <strong>' + esc(auth.contact) + '</strong></div>' : '') +
      '</div></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
      '<button class="btn btn-primary btn-sm" id="homeChangePhotoBtn">📷 ដាក់/ប្ដូររូបថត</button>' +
      '<button class="btn btn-secondary btn-sm" id="homeThemeBtn">🎨 ផ្ទៃក្រេឌៀន (២០ ម៉ូត)</button>' +
      '<button class="btn btn-secondary btn-sm" data-portal-goto="settings">កំណត់ព័ត៌មានសាលា</button>' +
      '</div></div></div>';

    container.innerHTML = html;

    container.querySelectorAll('[data-portal-goto]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        uiState.view = btn.getAttribute('data-portal-goto');
        render();
      });
    });

    var triggerPhoto = function () {
      var inp = document.getElementById('authorPhotoQuickInput');
      if (inp) inp.click();
    };
    var ha = document.getElementById('homeAuthorAvatar');
    var hb = document.getElementById('homeChangePhotoBtn');
    if (ha) ha.addEventListener('click', triggerPhoto);
    if (hb) hb.addEventListener('click', triggerPhoto);
    var hTheme = document.getElementById('homeThemeBtn');
    if (hTheme) hTheme.addEventListener('click', openBgThemeModal);
  }

  /* ==================== 1. DASHBOARD ==================== */
  function renderDashboard(container) {
    var year = activeYear();
    var students = year.students || [];
    var femaleCount = students.filter(function (s) { return s.gender === 'F'; }).length;
    var classSummary = getRealClassesSummary(year);
    var defaultSubjects = year.defaultSubjects || [];
    var subSubjectCount = defaultSubjects.reduce(function (acc, s) {
      return acc + (s.subSubjects ? s.subSubjects.length : 0);
    }, 0);

    var html = '';
    if (students.length === 0) {
      html += '<div class="notice notice-info">' +
        '<strong>សូមស្វាគមន៍មកកាន់ប្រព័ន្ធគ្រប់គ្រងពិន្ទុបឋមសិក្សា ២០២៦–២០២៧ (Offline 100%)!</strong><br>' +
        'ប្រព័ន្ធនេះដំណើរការដោយមិនប្រើ Internet ឡើយ។ ដើម្បីចាប់ផ្ដើម បងអាចបញ្ចូលឈ្មោះសិស្សថ្មី នាំចូលពី Excel (.csv) ឬចុចប៊ូតុង <strong>«បង្កើតទិន្នន័យសាកល្បង»</strong> ខាងក្រោមដើម្បីសាកប្រើមើលសិន។' +
        '<div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap;">' +
        '<button class="btn btn-primary btn-sm" id="dashLoadDemoBtn">បង្កើតទិន្នន័យសាកល្បង (Demo)</button>' +
        '<button class="btn btn-secondary btn-sm" data-goto="students">ទៅបញ្ចូលឈ្មោះសិស្សផ្ទាល់</button>' +
        '</div></div>';
    }

    html += '<div class="stats-grid">' +
      '<div class="stat-card"><div class="stat-label">សិស្សសរុប</div><div class="stat-value">' + Defaults.toKhmerDigits(students.length) + '</div><div class="stat-sub">ស្រី៖ ' + Defaults.toKhmerDigits(femaleCount) + ' នាក់</div></div>' +
      '<div class="stat-card"><div class="stat-label">ថ្នាក់រៀនជាក់ស្ដែង</div><div class="stat-value">' + Defaults.toKhmerDigits(classSummary.count) + '</div><div class="stat-sub">' + esc(classSummary.subText) + '</div></div>' +
      '<div class="stat-card"><div class="stat-label">មុខវិជ្ជាគោល</div><div class="stat-value">' + Defaults.toKhmerDigits(defaultSubjects.length) + '</div><div class="stat-sub">មុខវិជ្ជារង៖ ' + Defaults.toKhmerDigits(subSubjectCount) + '</div></div>' +
      '<div class="stat-card"><div class="stat-label">ឆ្នាំសិក្សាបច្ចុប្បន្ន</div><div class="stat-value" style="font-size:20px;">' + esc(year.label) + '</div><div class="stat-sub">រក្សាទុកក្នុងម៉ាស៊ីនផ្ទាល់</div></div>' +
      '</div>';

    var dashFilter = uiState.dashClassFilter;
    var realIds = {};
    classSummary.realClasses.forEach(function (c) { realIds[c.id] = true; });
    var effectiveDashFilter = dashFilter === 'auto' ? (classSummary.count > 0 ? 'active' : '1') : dashFilter;
    if (effectiveDashFilter === 'has_students') effectiveDashFilter = 'active';
    var dashClasses = Defaults.sortClasses(year.classes.slice()).filter(function (cls) {
      if (effectiveDashFilter === 'active') {
        return Boolean(realIds[cls.id]);
      }
      if (effectiveDashFilter === 'all') return true;
      return String(cls.grade) === String(effectiveDashFilter);
    });

    html += '<div class="card">' +
      '<div class="card-header"><h2 class="card-title">បញ្ជីថ្នាក់រៀន និងសកម្មភាពរហ័ស</h2>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">' +
      '<select id="dashClassFilterSel">' +
      '<option value="active"' + (effectiveDashFilter === 'active' ? ' selected' : '') + '>ថ្នាក់ជាក់ស្ដែង (' + Defaults.toKhmerDigits(classSummary.count) + ')</option>' +
      [1, 2, 3, 4, 5, 6].map(function (g) {
        return '<option value="' + g + '"' + (String(effectiveDashFilter) === String(g) ? ' selected' : '') + '>ថ្នាក់ទី ' + Defaults.toKhmerDigits(g) + '</option>';
      }).join('') +
      '<option value="all"' + (effectiveDashFilter === 'all' ? ' selected' : '') + '>គ្រប់បន្ទប់ត្រៀម (' + Defaults.toKhmerDigits(year.classes.length) + ')</option>' +
      '</select>' +
      '<button class="btn btn-primary btn-sm" data-goto="scores">បញ្ចូលពិន្ទុ</button>' +
      '<button class="btn btn-secondary btn-sm" data-goto="results">តារាងចំណាត់ថ្នាក់</button>' +
      '<button class="btn btn-secondary btn-sm" data-goto="subjects">កែសម្រួលមុខវិជ្ជា</button>' +
      '</div></div>';

    html += '<div class="table-wrap"><table class="data-table">' +
      '<thead><tr><th>ល.រ</th><th>ថ្នាក់ / បន្ទប់</th><th>គ្រូបន្ទុកថ្នាក់</th><th>សិស្សសរុប</th><th>ស្រី</th><th>សកម្មភាព</th></tr></thead><tbody>';

    if (dashClasses.length === 0) {
      html += '<tr><td colspan="6" class="text-center">មិនទាន់មានថ្នាក់ក្នុងតម្រងនេះទេ។ សូមជ្រើសរើសកម្រិតថ្នាក់ខាងលើ ឬចុច «បញ្ចូលពិន្ទុ»។</td></tr>';
    } else {
      dashClasses.forEach(function (cls, idx) {
        var clsStudents = students.filter(function (s) { return s.classId === cls.id; });
        var clsFemale = clsStudents.filter(function (s) { return s.gender === 'F'; }).length;
        html += '<tr>' +
          '<td class="text-center">' + Defaults.toKhmerDigits(idx + 1) + '</td>' +
          '<td><strong>' + esc(cls.name) + '</strong></td>' +
          '<td>' + esc(cls.teacher || '—') + '</td>' +
          '<td class="text-center">' + Defaults.toKhmerDigits(clsStudents.length) + '</td>' +
          '<td class="text-center">' + Defaults.toKhmerDigits(clsFemale) + '</td>' +
          '<td class="text-center nowrap">' +
          '<button class="btn btn-secondary btn-sm" data-jump-view="students" data-class-id="' + esc(cls.id) + '">សិស្ស</button> ' +
          '<button class="btn btn-primary btn-sm" data-jump-view="scores" data-class-id="' + esc(cls.id) + '">បញ្ចូលពិន្ទុ</button> ' +
          '<button class="btn btn-secondary btn-sm" data-jump-view="results" data-class-id="' + esc(cls.id) + '">ចំណាត់ថ្នាក់</button>' +
          '</td></tr>';
      });
    }
    html += '</tbody></table></div></div>';

    html += '<div class="card"><div class="card-header"><h2 class="card-title">រចនាសម្ព័ន្ធមុខវិជ្ជាសាលាបឋមសិក្សា</h2>' +
      '<button class="btn btn-secondary btn-sm" data-goto="subjects">គ្រប់គ្រងមុខវិជ្ជា</button></div>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px;">';
    defaultSubjects.forEach(function (subj) {
      html += '<div class="subject-box" style="margin-bottom:0;">' +
        '<strong>' + esc(subj.name) + '</strong>' +
        '<div style="font-size:12px;color:var(--text-muted);margin-top:3px;">' +
        (subj.subSubjects && subj.subSubjects.length
          ? subj.subSubjects.map(function (ss) { return esc(ss.name); }).join(' • ')
          : 'ពិន្ទុផ្ទាល់ (អតិបរមា ' + esc(subj.maxScore) + ')') +
        '</div></div>';
    });
    html += '</div></div>';

    var auth = appState.authorInfo || {
      name: 'លោកគ្រូ ណាន់ សុខហេង',
      role: 'នាយករង សាលាបឋមសិក្សា ជំនីក',
      contact: '',
      photo: ''
    };
    html += '<div class="card" style="background:linear-gradient(135deg,#f8fbff 0%,#eef4fc 100%);border-color:#c8daf1;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:14px;">' +
      '<div style="display:flex;align-items:center;gap:14px;">' +
      '<div class="dash-author-avatar" id="dashAuthorAvatar" title="ចុចដើម្បីដាក់ ឬប្ដូររូបថត">' +
      renderAvatarInner(getAuthorPhoto(auth), 34) +
      '</div>' +
      '<div>' +
      '<div style="font-size:12.5px;color:var(--text-muted);">រៀបរៀង និងអភិវឌ្ឍប្រព័ន្ធដោយ</div>' +
      '<div style="font-size:16px;font-weight:700;color:var(--primary-dark);">' + esc(auth.name) + ' — ' + esc(auth.role) + '</div>' +
      (auth.contact ? '<div style="font-size:13px;color:var(--text-muted);margin-top:2px;">ទំនាក់ទំនងជំនួយបច្ចេកទេស៖ <strong>' + esc(auth.contact) + '</strong></div>' : '') +
      '</div></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
      '<button class="btn btn-primary btn-sm" id="dashChangePhotoBtn">📷 ដាក់/ប្ដូររូបថត</button>' +
      '<button class="btn btn-secondary btn-sm" data-goto="settings">កំណត់ព័ត៌មានសាលា</button>' +
      '</div></div></div>';

    container.innerHTML = html;

    var dashPhotoTrigger = function () {
      var inp = document.getElementById('authorPhotoQuickInput');
      if (inp) inp.click();
    };
    var dashAvatar = document.getElementById('dashAuthorAvatar');
    var dashPhotoBtn = document.getElementById('dashChangePhotoBtn');
    if (dashAvatar) dashAvatar.addEventListener('click', dashPhotoTrigger);
    if (dashPhotoBtn) dashPhotoBtn.addEventListener('click', dashPhotoTrigger);

    var dashSel = document.getElementById('dashClassFilterSel');
    if (dashSel) {
      dashSel.addEventListener('change', function () {
        uiState.dashClassFilter = dashSel.value;
        render();
      });
    }

    var demoBtn = document.getElementById('dashLoadDemoBtn');
    if (demoBtn) {
      demoBtn.addEventListener('click', function () {
        Defaults.createDemoDataForYear(activeYear());
        persistNow(false).then(render);
      });
    }

    container.querySelectorAll('[data-goto]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        uiState.view = btn.getAttribute('data-goto');
        render();
      });
    });

    container.querySelectorAll('[data-jump-view]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        uiState.selectedClassId = btn.getAttribute('data-class-id');
        uiState.view = btn.getAttribute('data-jump-view');
        render();
      });
    });
  }

  /* ==================== 2. SCORE ENTRY (IMAGE 2 REGISTER FORMAT) ==================== */
  function buildBandSummaryHtml(stats) {
    var bands = (stats && stats.bands) || [];
    var rowsHtml = bands.map(function (b) {
      return '<tr>' +
        '<td><strong>' + esc(b.rangeLabel) + '</strong> (' + esc(b.title) + ')</td>' +
        '<td class="text-right"><strong>' + Defaults.toKhmerDigits(b.count) + '</strong> នាក់</td>' +
        '<td>ស្រី <strong>' + Defaults.toKhmerDigits(b.female) + '</strong> នាក់</td>' +
        '<td class="text-right"><strong>' + b.pct + '%</strong></td>' +
        '</tr>';
    }).join('');

    return '<div class="register-footer-summary" id="scoreBandSummary">' +
      '<div>' +
      '<div>សិស្សសរុប៖ <strong>' + Defaults.toKhmerDigits(stats.total) + '</strong> នាក់ (ស្រី <strong>' + Defaults.toKhmerDigits(stats.femaleTotal) + '</strong> នាក់)</div>' +
      '<div>ជាប់មធ្យមភាគ៖ <strong style="color:var(--success);">' + Defaults.toKhmerDigits(stats.passedCount) + '</strong> នាក់ (ស្រី <strong>' + Defaults.toKhmerDigits(stats.passedFemale) + '</strong> នាក់) • ' +
      'ធ្លាក់៖ <strong style="color:var(--danger);">' + Defaults.toKhmerDigits(stats.failedCount) + '</strong> នាក់ (ស្រី <strong>' + Defaults.toKhmerDigits(stats.failedFemale) + '</strong> នាក់)</div>' +
      '</div>' +
      '<div class="band-summary-wrap">' +
      '<div><strong>សរុបសិស្សជាប់មធ្យមភាគ៖</strong></div>' +
      '<div class="band-brace" aria-hidden="true">{</div>' +
      '<table class="band-table"><tbody>' + rowsHtml + '</tbody></table>' +
      '</div></div>';
  }

  function renderScoresView(container) {
    var year = activeYear();
    var classId = uiState.selectedClassId;
    var periodId = uiState.selectedPeriodId;
    var cls = year.classes.find(function (c) { return c.id === classId; });
    var subjects = Calc.getSubjectsForClass(year, classId);

    var filteredSubjects = uiState.scoreSubjectFilter === 'all'
      ? subjects
      : subjects.filter(function (s) { return s.id === uiState.scoreSubjectFilter; });

    var students = year.students
      .filter(function (s) { return s.classId === classId; })
      .slice()
      .sort(function (a, b) {
        return String(a.code || '').localeCompare(String(b.code || ''), 'km');
      });

    var femaleInClass = students.filter(function (s) { return s.gender === 'F'; }).length;

    var html = '<div class="card">' +
      '<div class="toolbar">' +
      '<div class="field"><label>ជ្រើសរើសថ្នាក់</label><select id="scoreClassSel">' + buildClassOptionsHtml(classId) + '</select></div>' +
      '<div class="field"><label>ខែ / ការប្រឡង</label><select id="scorePeriodSel">' + buildPeriodOptionsHtml(periodId, false) + '</select></div>' +
      '<div class="field"><label>បង្ហាញមុខវិជ្ជា</label><select id="scoreSubjFilterSel">' +
      '<option value="all"' + (uiState.scoreSubjectFilter === 'all' ? ' selected' : '') + '>គ្រប់មុខវិជ្ជាទាំងអស់ (ទម្រង់សៀវភៅ)</option>' +
      subjects.map(function (s) {
        return '<option value="' + esc(s.id) + '"' + (uiState.scoreSubjectFilter === s.id ? ' selected' : '') + '>' + esc(s.name) + '</option>';
      }).join('') +
      '</select></div>' +
      '<div class="field"><label>កាលបរិច្ឆេទបោះពុម្ព</label><div style="display:flex;gap:4px;"><input type="date" id="scorePrintDate" value="' + esc(getToolbarDateIso()) + '"><button type="button" class="btn btn-secondary btn-sm" id="scoreDateTodayBtn" title="កំណត់ថ្ងៃនេះ">ថ្ងៃនេះ</button></div></div>' +
      '<div style="margin-left:auto;display:flex;gap:8px;flex-wrap:wrap;">' +
      '<button class="btn btn-success btn-sm" id="saveScoresNowBtn">រក្សាទុកពិន្ទុ</button>' +
      '<button class="btn btn-primary btn-sm" id="printScoreRegisterBtn">បោះពុម្ពតារាង (A4 ផ្ដេក)</button>' +
      '<button class="btn btn-secondary btn-sm" id="gotoResultsFromScoresBtn">មើលចំណាត់ថ្នាក់</button>' +
      '</div>' +
      '</div>';

    if (!classId || students.length === 0) {
      html += '<div class="notice notice-warn">' +
        '<div><strong>មិនទាន់មានសិស្សក្នុងថ្នាក់នេះនៅឡើយទេ។</strong> បងអាចបន្ថែមសិស្សភ្លាមៗនៅទីនេះ ឬនាំចូលពី Excel (.csv) ដើម្បីចាប់ផ្ដើមបញ្ចូលពិន្ទុតាមតារាងគំរូ៖</div>' +
        '<div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap;">' +
        (classId ? '<button class="btn btn-primary btn-sm" id="scoreQuickAddStuBtn">+ បន្ថែមសិស្សក្នុងថ្នាក់នេះ</button>' : '') +
        (classId ? '<button class="btn btn-secondary btn-sm" id="scoreQuickImportCsvBtn">នាំចូលពី Excel (.csv)</button>' : '') +
        '<button class="btn btn-secondary btn-sm" id="scoreQuickDemoBtn">បង្កើតទិន្នន័យសាកល្បង (Demo)</button>' +
        '</div></div></div>';
      container.innerHTML = html;
      bindScoreToolbar(cls, null);
      return;
    }

    html += '<div class="register-banner">' +
      '<div class="register-banner-title">តារាងស្រង់ពិន្ទុប្រចាំខែ</div>' +
      '<div>' +
      '<span>' + esc(getPeriodLabel(periodId)) + '</span> • ' +
      '<span>បន្ទប់៖ <strong>' + esc(cls ? cls.name : '') + '</strong></span> • ' +
      '<span>ឆ្នាំសិក្សា <strong>' + esc(year.label) + '</strong></span> • ' +
      '<span>សិស្ស <strong>' + Defaults.toKhmerDigits(students.length) + '</strong> នាក់ (ស្រី <strong>' + Defaults.toKhmerDigits(femaleInClass) + '</strong> នាក់)</span>' +
      '</div>' +
      '</div>';

    html += '<div class="table-wrap score-table-wrap"><table class="data-table score-table book-table" id="scoreEntryTable">';
    // Header Row 1 (Matches Image 2 layout)
    html += '<thead><tr>' +
      '<th rowspan="2" class="sticky-col-1">ល.រ</th>' +
      '<th rowspan="2" class="sticky-col-2a">គោត្តនាម</th>' +
      '<th rowspan="2" class="sticky-col-2b">នាម</th>' +
      '<th rowspan="2" class="sticky-col-3">ភេទ</th>';

    filteredSubjects.forEach(function (subj) {
      if (subj.subSubjects && subj.subSubjects.length > 0) {
        html += '<th colspan="' + subj.subSubjects.length + '">' + esc(subj.name) + '</th>';
      } else {
        html += '<th rowspan="2" class="v-th"><span class="v-text">' + esc(subj.name) + ' (/' + esc(subj.maxScore) + ')</span></th>';
      }
    });

    html += '<th colspan="4">លទ្ធផលប្រចាំខែ</th>' +
      '<th colspan="2">អវត្តមាន</th>' +
      '<th rowspan="2" class="v-th"><span class="v-text">ផ្សេងៗ</span></th>' +
      '</tr>';

    // Header Row 2 (Vertical Sub-subject headers just like Image 2)
    html += '<tr class="sub-header-row">';
    filteredSubjects.forEach(function (subj) {
      if (subj.subSubjects && subj.subSubjects.length > 0) {
        subj.subSubjects.forEach(function (ss) {
          html += '<th class="v-th" title="' + esc(ss.name) + ' (អតិបរមា ' + esc(ss.maxScore) + ')"><span class="v-text">' + esc(ss.name) + '</span></th>';
        });
      }
    });
    html += '<th class="v-th"><span class="v-text">ពិន្ទុសរុប</span></th>' +
      '<th class="v-th"><span class="v-text">មធ្យមភាគ</span></th>' +
      '<th class="v-th"><span class="v-text">ចំណាត់ថ្នាក់</span></th>' +
      '<th class="v-th"><span class="v-text">និទ្ទេស</span></th>' +
      '<th class="v-th"><span class="v-text">មានច្បាប់</span></th>' +
      '<th class="v-th"><span class="v-text">ឥតច្បាប់</span></th>' +
      '</tr></thead><tbody>';

    // Compute initial ranking for display
    var rankingSnapshot = Calc.buildClassRanking(year, classId, periodId, appState.gradingConfig);
    var rankByStuId = {};
    rankingSnapshot.rows.forEach(function (r) { rankByStuId[r.student.id] = r; });

    students.forEach(function (stu, rowIdx) {
      var stuScores = (year.scores[stu.id] && year.scores[stu.id][periodId]) || { items: {}, absPerm: 0, absNoPerm: 0, note: '' };
      var items = stuScores.items || {};
      var rowCalc = rankByStuId[stu.id];
      var evalRes = rowCalc.eval;

      var np = getStudentNameParts(stu);
      html += '<tr data-student-id="' + esc(stu.id) + '">' +
        '<td class="text-center sticky-col-1">' + Defaults.toKhmerDigits(rowIdx + 1) + '</td>' +
        '<td class="sticky-col-2a">' + esc(np.lastName) + '</td>' +
        '<td class="sticky-col-2b"><strong>' + esc(np.firstName) + '</strong></td>' +
        '<td class="text-center sticky-col-3">' + (stu.gender === 'F' ? 'ស' : 'ប') + '</td>';

      filteredSubjects.forEach(function (subj) {
        if (subj.subSubjects && subj.subSubjects.length > 0) {
          subj.subSubjects.forEach(function (ss) {
            var val = items[ss.id];
            var valAttr = (val !== undefined && val !== null && val !== '') ? esc(val) : '';
            html += '<td class="text-center"><input type="number" step="0.25" min="0" max="' + esc(ss.maxScore) + '" ' +
              'class="score-input" data-stu="' + esc(stu.id) + '" data-leaf="' + esc(ss.id) + '" data-max="' + esc(ss.maxScore) + '" value="' + valAttr + '"></td>';
          });
        } else {
          var directVal = items[subj.id];
          var dAttr = (directVal !== undefined && directVal !== null && directVal !== '') ? esc(directVal) : '';
          html += '<td class="text-center"><input type="number" step="0.25" min="0" max="' + esc(subj.maxScore) + '" ' +
            'class="score-input" data-stu="' + esc(stu.id) + '" data-leaf="' + esc(subj.id) + '" data-max="' + esc(subj.maxScore) + '" value="' + dAttr + '"></td>';
        }
      });

      html += '<td class="text-center main-subj-cell" data-row-total="' + esc(stu.id) + '">' + Calc.fmt(evalRes.totalScore, 2) + '</td>' +
        '<td class="text-center" style="font-weight:700;" data-row-avg="' + esc(stu.id) + '">' + Calc.fmt(evalRes.average, 2) + '</td>' +
        '<td class="text-center" data-row-rank="' + esc(stu.id) + '">' + renderRankBadge(rowCalc.rank) + '</td>' +
        '<td class="text-center" data-row-mention="' + esc(stu.id) + '">' + renderGradeMentionHtml(rowCalc.average, rowCalc.mention) + '</td>' +
        '<td class="text-center"><input type="number" min="0" step="1" class="abs-input" data-stu="' + esc(stu.id) + '" data-abs="absPerm" value="' + esc(stuScores.absPerm || 0) + '"></td>' +
        '<td class="text-center"><input type="number" min="0" step="1" class="abs-input" data-stu="' + esc(stu.id) + '" data-abs="absNoPerm" value="' + esc(stuScores.absNoPerm || 0) + '"></td>' +
        '<td class="text-center"><input type="text" class="note-input" data-stu="' + esc(stu.id) + '" data-note="1" value="' + esc(stuScores.note || '') + '" placeholder="..."></td>' +
        '</tr>';
    });

    html += '</tbody></table></div>' +
      '<div id="scoreBandSummaryWrap">' + buildGradeDistributionBarHtml(rankingSnapshot.stats) + buildBandSummaryHtml(rankingSnapshot.stats) + '</div>' +
      '</div>';

    container.innerHTML = html;

    bindScoreToolbar(cls, rankingSnapshot);
    bindScoreTableInputs(classId, periodId);
  }

  function getStudentNameParts(stu) {
    if (!stu) return { lastName: '', firstName: '', fullName: '' };
    return Defaults.splitKhmerName(stu.name, stu.lastName, stu.firstName);
  }

  function renderRankBadge(rank) {
    if (!rank) return '—';
    var cls = 'rank-pill';
    if (rank === 1) cls += ' rank-1';
    else if (rank === 2) cls += ' rank-2';
    else if (rank === 3) cls += ' rank-3';
    return '<span class="' + cls + '">' + String(rank) + '</span>';
  }

  function renderGradeMentionHtml(avg, mention, textOnly) {
    var lg = Calc.getLetterGrade(avg, 10);
    if (!mention || lg.key === 'none') {
      return textOnly ? '—' : '<span class="badge badge-neutral">—</span>';
    }
    if (textOnly) {
      return '<span class="grade-mention-pair"><span class="grade-letter-badge grade-letter-' + esc(lg.key) + '">' + esc(lg.letter) + '</span><span>' + esc(mention.label) + '</span></span>';
    }
    return '<span class="grade-mention-pair"><span class="grade-letter-badge grade-letter-' + esc(lg.key) + '">' + esc(lg.letter) + '</span>' +
      '<span class="badge ' + esc(mention.badgeClass) + '">' + esc(mention.label) + '</span></span>';
  }

  function bindScoreToolbar(cls, rankingSnapshot) {
    var classSel = document.getElementById('scoreClassSel');
    if (classSel) {
      classSel.addEventListener('change', function () {
        uiState.selectedClassId = classSel.value;
        render();
      });
    }
    var periodSel = document.getElementById('scorePeriodSel');
    if (periodSel) {
      periodSel.addEventListener('change', function () {
        uiState.selectedPeriodId = periodSel.value;
        render();
      });
    }
    var subjSel = document.getElementById('scoreSubjFilterSel');
    if (subjSel) {
      subjSel.addEventListener('change', function () {
        uiState.scoreSubjectFilter = subjSel.value;
        render();
      });
    }
    var pDateInp = document.getElementById('scorePrintDate');
    if (pDateInp) {
      pDateInp.addEventListener('change', function () {
        uiState.printDateOverride = pDateInp.value;
      });
    }
    var pDateTodayBtn = document.getElementById('scoreDateTodayBtn');
    if (pDateTodayBtn) {
      pDateTodayBtn.addEventListener('click', function () {
        uiState.printDateOverride = '';
        if (pDateInp) pDateInp.value = Defaults.getTodayIso();
        showToast('បានកំណត់កាលបរិច្ឆេទថ្ងៃនេះស្វ័យប្រវត្តិ', 'success');
      });
    }
    var saveBtn = document.getElementById('saveScoresNowBtn');
    if (saveBtn) {
      saveBtn.addEventListener('click', function () {
        persistNow(false);
      });
    }
    var printRegBtn = document.getElementById('printScoreRegisterBtn');
    if (printRegBtn && rankingSnapshot) {
      printRegBtn.addEventListener('click', function () {
        var freshSnap = Calc.buildClassRanking(activeYear(), uiState.selectedClassId, uiState.selectedPeriodId, appState.gradingConfig);
        printMonthlyRegisterSheet(cls, freshSnap, freshSnap.rows, uiState.selectedPeriodId);
      });
    }
    var gotoResBtn = document.getElementById('gotoResultsFromScoresBtn');
    if (gotoResBtn) {
      gotoResBtn.addEventListener('click', function () {
        uiState.resultMode = uiState.selectedPeriodId;
        uiState.view = 'results';
        render();
      });
    }
    var qAdd = document.getElementById('scoreQuickAddStuBtn');
    if (qAdd) {
      qAdd.addEventListener('click', function () {
        openStudentModal(null);
      });
    }
    var qImp = document.getElementById('scoreQuickImportCsvBtn');
    if (qImp) {
      qImp.addEventListener('click', function () {
        openImportStudentsModal();
      });
    }
    var qDemo = document.getElementById('scoreQuickDemoBtn');
    if (qDemo) {
      qDemo.addEventListener('click', function () {
        Defaults.createDemoDataForYear(activeYear());
        persistNow(false).then(render);
      });
    }
  }

  function bindScoreTableInputs(classId, periodId) {
    var year = activeYear();
    var table = document.getElementById('scoreEntryTable');
    if (!table) return;

    function refreshAllCalculatedCells() {
      var snap = Calc.buildClassRanking(year, classId, periodId, appState.gradingConfig);
      snap.rows.forEach(function (r) {
        var sid = r.student.id;
        var totEl = table.querySelector('[data-row-total="' + sid + '"]');
        var avgEl = table.querySelector('[data-row-avg="' + sid + '"]');
        var rnkEl = table.querySelector('[data-row-rank="' + sid + '"]');
        var menEl = table.querySelector('[data-row-mention="' + sid + '"]');
        if (totEl) totEl.textContent = Calc.fmt(r.eval.totalScore, 2);
        if (avgEl) avgEl.textContent = Calc.fmt(r.average, 2);
        if (rnkEl) rnkEl.innerHTML = renderRankBadge(r.rank);
        if (menEl) menEl.innerHTML = renderGradeMentionHtml(r.average, r.mention);
      });
      var sumWrap = document.getElementById('scoreBandSummaryWrap');
      if (sumWrap) {
        sumWrap.innerHTML = buildGradeDistributionBarHtml(snap.stats) + buildBandSummaryHtml(snap.stats);
      }
    }

    table.addEventListener('input', function (e) {
      var target = e.target;
      if (!target) return;
      var stuId = target.getAttribute('data-stu');
      if (!stuId) return;

      if (!year.scores[stuId]) year.scores[stuId] = {};
      if (!year.scores[stuId][periodId]) {
        year.scores[stuId][periodId] = { items: {}, absPerm: 0, absNoPerm: 0, note: '' };
      }

      if (target.hasAttribute('data-leaf')) {
        var leafId = target.getAttribute('data-leaf');
        var max = Number(target.getAttribute('data-max')) || 10;
        var raw = target.value.trim();

        if (raw === '') {
          delete year.scores[stuId][periodId].items[leafId];
          target.classList.remove('invalid');
        } else {
          var num = Number(raw);
          if (isNaN(num) || num < 0 || num > max) {
            target.classList.add('invalid');
            return;
          }
          target.classList.remove('invalid');
          year.scores[stuId][periodId].items[leafId] = num;
        }
        refreshAllCalculatedCells();
        schedulePersist();
      } else if (target.hasAttribute('data-abs')) {
        var absField = target.getAttribute('data-abs');
        year.scores[stuId][periodId][absField] = Math.max(0, parseInt(target.value || '0', 10) || 0);
        schedulePersist();
      } else if (target.hasAttribute('data-note')) {
        year.scores[stuId][periodId].note = target.value;
        schedulePersist();
      }
    });

    // Keyboard navigation across inputs
    table.addEventListener('keydown', function (e) {
      if (!e.target || e.target.tagName !== 'INPUT') return;
      if (e.key !== 'Enter' && e.key !== 'ArrowUp' && e.key !== 'ArrowDown' && e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') {
        return;
      }
      var td = e.target.closest('td');
      var tr = e.target.closest('tr');
      if (!td || !tr) return;

      var allRows = Array.from(table.querySelectorAll('tbody tr'));
      var rIdx = allRows.indexOf(tr);
      var rowInputs = Array.from(tr.querySelectorAll('input'));
      var cIdx = rowInputs.indexOf(e.target);

      if (e.key === 'Enter' || e.key === 'ArrowDown') {
        e.preventDefault();
        if (rIdx + 1 < allRows.length) {
          var nextInputs = allRows[rIdx + 1].querySelectorAll('input');
          if (nextInputs[cIdx]) { nextInputs[cIdx].focus(); nextInputs[cIdx].select(); }
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (rIdx - 1 >= 0) {
          var prevInputs = allRows[rIdx - 1].querySelectorAll('input');
          if (prevInputs[cIdx]) { prevInputs[cIdx].focus(); prevInputs[cIdx].select(); }
        }
      } else if (e.key === 'ArrowRight' && e.target.selectionStart === e.target.value.length) {
        if (cIdx + 1 < rowInputs.length) {
          e.preventDefault();
          rowInputs[cIdx + 1].focus(); rowInputs[cIdx + 1].select();
        }
      } else if (e.key === 'ArrowLeft' && e.target.selectionStart === 0) {
        if (cIdx - 1 >= 0) {
          e.preventDefault();
          rowInputs[cIdx - 1].focus(); rowInputs[cIdx - 1].select();
        }
      }
    });
  }

  /* ==================== 3. RESULTS & RANKING ==================== */
  function getRankingSheetTitle(mode) {
    if (mode === 'sem1') return 'តារាងចំណាត់ថ្នាក់ប្រឡង ឆមាសទី ១';
    if (mode === 'sem2') return 'តារាងចំណាត់ថ្នាក់ប្រឡង ឆមាសទី ២';
    if (mode === 'annual') return 'តារាងចំណាត់ថ្នាក់ប្រចាំឆ្នាំ';
    var p = (appState.gradingConfig.periods || []).find(function (item) { return item.id === mode; });
    if (p && p.type === 'month') return 'តារាងចំណាត់ថ្នាក់ប្រចាំខែ ' + p.name;
    if (p) return 'តារាងចំណាត់ថ្នាក់' + p.name;
    return 'តារាងចំណាត់ថ្នាក់ប្រចាំខែ';
  }

  function getStudentRankingNote(year, studentId, mode) {
    if (!year || !year.scores || !year.scores[studentId]) return '';
    if (mode === 'sem1' || mode === 'sem2' || mode === 'annual') return '';
    var rec = year.scores[studentId][mode];
    return (rec && rec.note) || '';
  }

  function buildGradeDistributionBarHtml(stats) {
    var list = (stats && stats.gradeStats) || [];
    if (!list.length) return '';
    return '<div class="rk-grade-pill-grid">' + list.map(function (g) {
      return '<div class="rk-grade-pill grade-letter-' + esc(g.key) + '">' +
        '<div class="rg-top"><span class="rg-letter">និទ្ទេស ' + esc(g.key) + '</span><span>•</span><span class="rg-pct">' + g.pct + '%</span></div>' +
        '<div class="rg-cnt">' + Defaults.toKhmerDigits(g.count) + ' នាក់ (ស្រី ' + Defaults.toKhmerDigits(g.female) + ')</div>' +
        '</div>';
    }).join('') + '</div>';
  }

  function buildPortraitRankingSheetHtml(cls, ranking, sortedRows, mode, forPrint) {
    var year = activeYear();
    var sc = appState.school;
    var st = ranking.stats;
    var titleText = getRankingSheetTitle(mode);

    var html = '<div class="paper-sheet portrait ranking-a4-sheet">' +
      '<div class="rk-formal-top">' +
      '<div class="rk-top-split">' +
      '<div class="rk-school-lines">' +
      '<div>' + esc(sc.province) + '</div>' +
      '<div>' + esc(sc.district) + '</div>' +
      '</div>' +
      buildKingdomBlockHtml() +
      '</div>' +
      '<div class="rk-title-band">' +
      '<div class="rk-class-left">' +
      '<div><strong>' + esc(sc.schoolName) + '</strong></div>' +
      '<div><strong>' + esc(cls ? cls.name : '') + '</strong></div>' +
      '</div>' +
      '<div class="rk-center-title">' +
      '<div class="rk-doc-title">' + esc(titleText) + '</div>' +
      '<div class="rk-doc-year">ឆ្នាំសិក្សា ' + esc(year.label) + '</div>' +
      '</div>' +
      '<div></div>' +
      '</div>' +
      '</div>';

    html += '<table class="rk-table"><thead><tr>' +
      '<th style="width:42px;">ល.រ</th>' +
      '<th style="width:92px;">គោត្តនាម</th>' +
      '<th>នាម</th>' +
      '<th style="width:46px;">ភេទ</th>' +
      '<th style="width:82px;">ពិន្ទុសរុប</th>' +
      '<th style="width:82px;">មធ្យមភាគ</th>' +
      '<th style="width:70px;">ចំ.ថ្នាក់</th>' +
      '<th style="width:66px;">និទ្ទេស</th>' +
      '<th style="width:95px;">ផ្សេងៗ</th>' +
      '</tr></thead><tbody>';

    sortedRows.forEach(function (r, idx) {
      var lg = Calc.getLetterGrade(r.average, 10);
      var note = getStudentRankingNote(year, r.student.id, mode);
      var np = getStudentNameParts(r.student);
      var firstCellHtml = forPrint
        ? esc(np.firstName)
        : '<button type="button" class="rk-stu-row-btn" data-open-transcript="' + esc(r.student.id) + '" title="ចុចដើម្បីមើលសៀវភៅពិន្ទុសិស្ស"><span>' + esc(np.firstName) + '</span><span class="rk-stu-open-tag no-print">សៀវភៅពិន្ទុ</span></button>';

      html += '<tr>' +
        '<td class="text-center">' + Defaults.toKhmerDigits(idx + 1) + '</td>' +
        '<td>' + esc(np.lastName) + '</td>' +
        '<td>' + firstCellHtml + '</td>' +
        '<td class="text-center">' + (r.student.gender === 'F' ? 'ស' : 'ប') + '</td>' +
        '<td class="text-center">' + Calc.fmt(r.eval.totalScore, 2) + '</td>' +
        '<td class="text-center"><strong>' + Calc.fmt(r.average, 2) + '</strong></td>' +
        '<td class="rk-rank-red">' + (r.rank ? String(r.rank) : '—') + '</td>' +
        '<td class="text-center"><span class="grade-letter-badge grade-letter-' + esc(lg.key) + '">' + esc(lg.letter) + '</span></td>' +
        '<td>' + esc(note) + '</td>' +
        '</tr>';
    });

    html += '</tbody></table>' +
      buildGradeDistributionBarHtml(st) +
      buildBandSummaryHtml(st) +
      '<div class="sign-row" style="margin-top:16px;">' +
      buildDirectorSignBoxHtml(sc, true) +
      '<div class="sign-box">' + getEffectivePrintDateHtml(sc, uiState.printDateOverride) + '<div><strong>គ្រូបន្ទុកថ្នាក់</strong></div><div class="sign-space" style="height:64px;"></div><div><strong>' + esc((cls && cls.teacher) || '................................') + '</strong></div></div>' +
      '</div></div>';

    return html;
  }

  function renderResultsView(container) {
    var year = activeYear();
    var classId = uiState.selectedClassId;
    var mode = uiState.resultMode;
    var layout = uiState.resultLayout || 'portrait';
    var cls = year.classes.find(function (c) { return c.id === classId; });
    var ranking = classId ? Calc.buildClassRanking(year, classId, mode, appState.gradingConfig) : null;

    var sortedRows = ranking ? ranking.rows.slice() : [];
    if (uiState.resultSort === 'rank') {
      sortedRows.sort(function (a, b) {
        if (a.rank === null && b.rank === null) return 0;
        if (a.rank === null) return 1;
        if (b.rank === null) return -1;
        if (a.rank !== b.rank) return a.rank - b.rank;
        return String(a.student.code || '').localeCompare(String(b.student.code || ''), 'km');
      });
    }

    var html = '<div class="card">' +
      '<div class="toolbar">' +
      '<div class="field"><label>ថ្នាក់រៀន</label><select id="resClassSel">' + buildClassOptionsHtml(classId) + '</select></div>' +
      '<div class="field"><label>ប្រភេទលទ្ធផល</label><select id="resModeSel">' + buildPeriodOptionsHtml(mode, true) + '</select></div>' +
      '<div class="field"><label>តម្រៀបតាម</label><select id="resSortSel">' +
      '<option value="rank"' + (uiState.resultSort === 'rank' ? ' selected' : '') + '>ចំណាត់ថ្នាក់ (លេខ១ ចុះក្រោម)</option>' +
      '<option value="code"' + (uiState.resultSort === 'code' ? ' selected' : '') + '>អត្តលេខ / បញ្ជីឈ្មោះ</option>' +
      '</select></div>' +
      '<div class="field"><label>ទម្រង់តារាង</label><select id="resLayoutSel">' +
      '<option value="portrait"' + (layout !== 'detailed' ? ' selected' : '') + '>តារាងចំណាត់ថ្នាក់ (A4 បញ្ឈរ ៩ ជួរឈរ)</option>' +
      '<option value="detailed"' + (layout === 'detailed' ? ' selected' : '') + '>តារាងលម្អិតតាមមុខវិជ្ជា (ផ្ដេក)</option>' +
      '</select></div>' +
      '<div class="field"><label>កាលបរិច្ឆេទបោះពុម្ព</label><div style="display:flex;gap:4px;"><input type="date" id="resPrintDate" value="' + esc(getToolbarDateIso()) + '"><button type="button" class="btn btn-secondary btn-sm" id="resDateTodayBtn" title="កំណត់ថ្ងៃនេះ">ថ្ងៃនេះ</button></div></div>' +
      '<div style="margin-left:auto;display:flex;gap:8px;flex-wrap:wrap;">' +
      '<button class="btn btn-primary btn-sm" id="printRankingBtn">បោះពុម្ពតារាង (Print A4)</button>' +
      '<button class="btn btn-secondary btn-sm" id="exportRankingCsvBtn">នាំចេញ Excel (.csv)</button>' +
      '</div></div>';

    if (!ranking || sortedRows.length === 0) {
      html += '<div class="notice notice-warn">មិនទាន់មានសិស្សក្នុងថ្នាក់នេះទេ។</div></div>';
      container.innerHTML = html;
      bindResultToolbar(cls, ranking, sortedRows);
      return;
    }

    var st = ranking.stats;
    html += '<div class="stats-grid" style="margin-bottom:14px;">' +
      '<div class="stat-card"><div class="stat-label">សិស្សក្នុងបញ្ជី</div><div class="stat-value" style="font-size:20px;">' + Defaults.toKhmerDigits(st.total) + ' នាក់</div><div class="stat-sub">ស្រី៖ ' + Defaults.toKhmerDigits(st.femaleTotal) + '</div></div>' +
      '<div class="stat-card"><div class="stat-label">ជាប់មធ្យមភាគ</div><div class="stat-value" style="font-size:20px;color:var(--success);">' + Defaults.toKhmerDigits(st.passedCount) + ' នាក់</div><div class="stat-sub">ស្រី៖ ' + Defaults.toKhmerDigits(st.passedFemale) + '</div></div>' +
      '<div class="stat-card"><div class="stat-label">ធ្លាក់ / ត្រូវប្រឹងប្រែង</div><div class="stat-value" style="font-size:20px;color:var(--danger);">' + Defaults.toKhmerDigits(st.failedCount) + ' នាក់</div><div class="stat-sub">ស្រី៖ ' + Defaults.toKhmerDigits(st.failedFemale) + '</div></div>' +
      '<div class="stat-card"><div class="stat-label">ភាគរយសិស្សជាប់</div><div class="stat-value" style="font-size:20px;">' + st.passRate + '%</div><div class="stat-sub">មានពិន្ទុ៖ ' + Defaults.toKhmerDigits(st.gradedCount) + ' នាក់</div></div>' +
      '</div>' +
      buildGradeDistributionBarHtml(st);

    if (layout !== 'detailed') {
      html += '</div>' + buildPortraitRankingSheetHtml(cls, ranking, sortedRows, mode, false);
      container.innerHTML = html;
      bindResultToolbar(cls, ranking, sortedRows);
      container.querySelectorAll('[data-open-transcript]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          uiState.transcriptStudentId = btn.getAttribute('data-open-transcript');
          uiState.transcriptMode = mode;
          uiState.view = 'transcript';
          render();
        });
      });
      return;
    }

    html += '<div class="table-wrap"><table class="data-table"><thead><tr>' +
      '<th>ល.រ</th><th>អត្តលេខ</th><th>គោត្តនាម</th><th>នាម</th><th>ភេទ</th>';

    ranking.subjects.forEach(function (subj) {
      html += '<th>' + esc(subj.name) + '</th>';
    });

    if (mode === 'annual') {
      html += '<th>ឆមាស១</th><th>ឆមាស២</th>';
    } else if (mode === 'sem1' || mode === 'sem2') {
      html += '<th>ម.ខែ</th><th>ប្រឡង</th>';
    }

    html += '<th>មធ្យមភាគ</th><th>ចំណាត់ថ្នាក់</th><th>និទ្ទេស</th><th>លទ្ធផល</th><th>អវត្តមាន<br><small>(ច/ឥ)</small></th><th>សៀវភៅពិន្ទុ</th></tr></thead><tbody>';

    sortedRows.forEach(function (r, idx) {
      var np = getStudentNameParts(r.student);
      html += '<tr>' +
        '<td class="text-center">' + Defaults.toKhmerDigits(idx + 1) + '</td>' +
        '<td class="text-center">' + esc(r.student.code) + '</td>' +
        '<td>' + esc(np.lastName) + '</td>' +
        '<td><strong>' + esc(np.firstName) + '</strong></td>' +
        '<td class="text-center">' + (r.student.gender === 'F' ? 'ស្រី' : 'ប្រុស') + '</td>';

      ranking.subjects.forEach(function (subj) {
        var val = null;
        if (mode === 'annual') {
          val = r.eval.subjectAnnual[subj.id] ? r.eval.subjectAnnual[subj.id].annual : null;
        } else if (mode === 'sem1' || mode === 'sem2') {
          val = r.eval.subjectAverages[subj.id] ? r.eval.subjectAverages[subj.id].semesterScore : null;
        } else {
          val = r.eval.subjectResults[subj.id] ? r.eval.subjectResults[subj.id].score : null;
        }
        html += '<td class="text-center">' + Calc.fmt(val, 2) + '</td>';
      });

      if (mode === 'annual') {
        html += '<td class="text-center">' + Calc.fmt(r.eval.sem1.average, 2) + '</td>' +
          '<td class="text-center">' + Calc.fmt(r.eval.sem2.average, 2) + '</td>';
      } else if (mode === 'sem1' || mode === 'sem2') {
        html += '<td class="text-center">' + Calc.fmt(r.eval.monthlyAvg, 2) + '</td>' +
          '<td class="text-center">' + Calc.fmt(r.eval.examAvg, 2) + '</td>';
      }

      var rowLg = Calc.getLetterGrade(r.average, 10);
      html += '<td class="text-center" style="font-weight:700;">' + Calc.fmt(r.average, 2) + '</td>' +
        '<td class="text-center">' + renderRankBadge(r.rank) + '</td>' +
        '<td class="text-center"><span class="grade-letter-badge grade-letter-' + esc(rowLg.key) + '">' + esc(rowLg.letter) + '</span> <span class="badge ' + r.mention.badgeClass + '">' + esc(r.mention.label) + '</span></td>' +
        '<td class="text-center">' + esc(r.mention.status) + '</td>' +
        '<td class="text-center">' + Defaults.toKhmerDigits(r.absPerm) + '/' + Defaults.toKhmerDigits(r.absNoPerm) + '</td>' +
        '<td class="text-center"><button class="btn btn-secondary btn-sm" data-open-transcript="' + esc(r.student.id) + '">មើល</button></td>' +
        '</tr>';
    });

    html += '</tbody></table></div></div>';
    container.innerHTML = html;

    bindResultToolbar(cls, ranking, sortedRows);
    container.querySelectorAll('[data-open-transcript]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        uiState.transcriptStudentId = btn.getAttribute('data-open-transcript');
        uiState.transcriptMode = mode;
        uiState.view = 'transcript';
        render();
      });
    });
  }

  function bindResultToolbar(cls, ranking, sortedRows) {
    var classSel = document.getElementById('resClassSel');
    if (classSel) {
      classSel.addEventListener('change', function () {
        uiState.selectedClassId = classSel.value;
        render();
      });
    }
    var modeSel = document.getElementById('resModeSel');
    if (modeSel) {
      modeSel.addEventListener('change', function () {
        uiState.resultMode = modeSel.value;
        render();
      });
    }
    var sortSel = document.getElementById('resSortSel');
    if (sortSel) {
      sortSel.addEventListener('change', function () {
        uiState.resultSort = sortSel.value;
        render();
      });
    }
    var layoutSel = document.getElementById('resLayoutSel');
    if (layoutSel) {
      layoutSel.addEventListener('change', function () {
        uiState.resultLayout = layoutSel.value;
        render();
      });
    }
    var resDateInp = document.getElementById('resPrintDate');
    if (resDateInp) {
      resDateInp.addEventListener('change', function () {
        uiState.printDateOverride = resDateInp.value;
      });
    }
    var resDateTodayBtn = document.getElementById('resDateTodayBtn');
    if (resDateTodayBtn) {
      resDateTodayBtn.addEventListener('click', function () {
        uiState.printDateOverride = '';
        if (resDateInp) resDateInp.value = Defaults.getTodayIso();
        showToast('បានកំណត់កាលបរិច្ឆេទថ្ងៃនេះស្វ័យប្រវត្តិ', 'success');
      });
    }
    var csvBtn = document.getElementById('exportRankingCsvBtn');
    if (csvBtn && ranking) {
      csvBtn.addEventListener('click', function () {
        var mode = uiState.resultMode;
        var year = activeYear();
        if (uiState.resultLayout !== 'detailed') {
          var pHeaders = ['ល.រ', 'គោត្តនាម', 'នាម', 'ភេទ', 'ពិន្ទុសរុប', 'មធ្យមភាគ', 'ចំ.ថ្នាក់', 'និទ្ទេស', 'ផ្សេងៗ'];
          var pRows = [pHeaders];
          sortedRows.forEach(function (r, idx) {
            var lg = Calc.getLetterGrade(r.average, 10);
            var np = getStudentNameParts(r.student);
            pRows.push([
              idx + 1,
              np.lastName,
              np.firstName,
              r.student.gender === 'F' ? 'ស' : 'ប',
              r.eval.totalScore !== null && r.eval.totalScore !== undefined ? r.eval.totalScore.toFixed(2) : '',
              r.average !== null ? r.average.toFixed(2) : '',
              r.rank || '',
              lg.letter === '—' ? '' : lg.letter,
              getStudentRankingNote(year, r.student.id, mode)
            ]);
          });
          CSV.downloadCsv('ranking-' + (cls ? cls.name : 'class') + '-' + mode + '.csv', pRows);
          showToast('បាននាំចេញ Excel (.csv) រួចរាល់', 'success');
          return;
        }
        var headers = ['ល.រ', 'អត្តលេខ', 'គោត្តនាម', 'នាម', 'ភេទ'];
        ranking.subjects.forEach(function (s) { headers.push(s.name); });
        if (mode === 'annual') headers.push('ឆមាសទី១', 'ឆមាសទី២');
        if (mode === 'sem1' || mode === 'sem2') headers.push('មធ្យមភាគខែ', 'ប្រឡងឆមាស');
        headers.push('មធ្យមភាគ', 'ចំណាត់ថ្នាក់', 'និទ្ទេស', 'លទ្ធផល', 'អវត្តមានច្បាប់', 'អវត្តមានឥតច្បាប់');

        var csvRows = [headers];
        sortedRows.forEach(function (r, idx) {
          var np = getStudentNameParts(r.student);
          var row = [idx + 1, r.student.code, np.lastName, np.firstName, r.student.gender === 'F' ? 'ស្រី' : 'ប្រុស'];
          ranking.subjects.forEach(function (subj) {
            var val = null;
            if (mode === 'annual') val = r.eval.subjectAnnual[subj.id] ? r.eval.subjectAnnual[subj.id].annual : null;
            else if (mode === 'sem1' || mode === 'sem2') val = r.eval.subjectAverages[subj.id] ? r.eval.subjectAverages[subj.id].semesterScore : null;
            else val = r.eval.subjectResults[subj.id] ? r.eval.subjectResults[subj.id].score : null;
            row.push(val !== null ? val.toFixed(2) : '');
          });
          if (mode === 'annual') {
            row.push(r.eval.sem1.average !== null ? r.eval.sem1.average.toFixed(2) : '');
            row.push(r.eval.sem2.average !== null ? r.eval.sem2.average.toFixed(2) : '');
          } else if (mode === 'sem1' || mode === 'sem2') {
            row.push(r.eval.monthlyAvg !== null ? r.eval.monthlyAvg.toFixed(2) : '');
            row.push(r.eval.examAvg !== null ? r.eval.examAvg.toFixed(2) : '');
          }
          var rowLgCsv = Calc.getLetterGrade(r.average, 10);
          row.push(r.average !== null ? r.average.toFixed(2) : '');
          row.push(r.rank || '');
          row.push(rowLgCsv.key !== 'none' ? (rowLgCsv.letter + ' (' + r.mention.label + ')') : '—');
          row.push(r.mention.status);
          row.push(r.absPerm);
          row.push(r.absNoPerm);
          csvRows.push(row);
        });
        var fname = 'ranking-' + (cls ? cls.name : 'class') + '-' + mode + '.csv';
        CSV.downloadCsv(fname, csvRows);
        showToast('បាននាំចេញ Excel (.csv) រួចរាល់', 'success');
      });
    }
    var printBtn = document.getElementById('printRankingBtn');
    if (printBtn && ranking) {
      printBtn.addEventListener('click', function () {
        printRankingSheet(cls, ranking, sortedRows, uiState.resultMode);
      });
    }
  }

  function buildKingdomBlockHtml() {
    return '<div class="kh-kingdom">' +
      '<div>ព្រះរាជាណាចក្រកម្ពុជា</div>' +
      '<div class="kh-motto">ជាតិ&nbsp;&nbsp;&nbsp;សាសនា&nbsp;&nbsp;&nbsp;ព្រះមហាក្សត្រ</div>' +
      '<div class="kh-ornament" aria-hidden="true">' +
      '<svg viewBox="0 0 220 20" width="175" height="16">' +
      '<line x1="8" y1="10" x2="72" y2="10" stroke="#111" stroke-width="1.2"/>' +
      '<circle cx="75" cy="10" r="1.6" fill="#111"/>' +
      '<path d="M81,10 C84,5 89,5 91,10 C89,15 84,15 81,10 Z" fill="none" stroke="#111" stroke-width="1.15"/>' +
      '<path d="M96,10 L103,4 L110,10 L103,16 Z" fill="none" stroke="#111" stroke-width="1.2"/>' +
      '<path d="M110,10 L117,4 L124,10 L117,16 Z" fill="none" stroke="#111" stroke-width="1.2"/>' +
      '<circle cx="110" cy="10" r="2.2" fill="#111"/>' +
      '<path d="M129,10 C131,5 136,5 139,10 C136,15 131,15 129,10 Z" fill="none" stroke="#111" stroke-width="1.15"/>' +
      '<circle cx="145" cy="10" r="1.6" fill="#111"/>' +
      '<line x1="148" y1="10" x2="212" y2="10" stroke="#111" stroke-width="1.2"/>' +
      '</svg>' +
      '</div>' +
      '</div>';
  }

  function buildDirectorSignBoxHtml(sc, compact) {
    var showMedia = sc.showStampOnPrint !== false;
    var hasSig = showMedia && Boolean(sc.signatureImage);
    var hasStamp = showMedia && Boolean(sc.stampImage);
    var stampHtml = hasStamp
      ? '<img class="stamp-overlay-img" src="' + esc(sc.stampImage) + '" alt="ត្រាសាលា" />'
      : '';
    var sigHtml = hasSig
      ? '<img class="sig-overlay-img" src="' + esc(sc.signatureImage) + '" alt="ហត្ថលេខានាយក" />'
      : '';
    var spaceStyle = compact ? ' style="min-height:56px;"' : '';
    var titleText = sc.directorTitle || 'នាយក/នាយិកាសាលា';
    var nameText = sc.directorName || '................................';
    var posMode = sc.namePosition || 'beside';
    var isBeside = posMode === 'beside' && (hasSig || hasStamp);
    var nameCls = isBeside ? 'sig-person-name is-beside' : 'sig-person-name';

    return '<div class="sign-box">' +
      '<div>បានឃើញ និងឯកភាព</div>' +
      '<div class="sig-block-wrap' + (isBeside ? ' has-name-beside' : '') + '">' +
      '<div class="signature-title">' + esc(titleText) + '</div>' +
      '<div class="signature-space"' + spaceStyle + '>' + sigHtml + '</div>' +
      '<div class="' + nameCls + '">' + esc(nameText) + '</div>' +
      stampHtml +
      '</div></div>';
  }

  function buildPreparerSignBoxHtml(sc, titleLabel, nameLabel, dateHtml, compact) {
    var showMedia = sc.showStampOnPrint !== false;
    var hasPrepSig = showMedia && Boolean(sc.preparerSigImage);
    var sigHtml = hasPrepSig
      ? '<img class="prep-sig-overlay-img" src="' + esc(sc.preparerSigImage) + '" alt="ហត្ថលេខាអ្នកធ្វើតារាង" />'
      : '';
    var prepPos = sc.prepNamePosition || 'below';
    var isBeside = prepPos === 'beside' && hasPrepSig;
    var nameCls = isBeside ? 'prep-person-name is-beside' : 'prep-person-name';
    var spaceStyle = compact ? ' style="min-height:56px;"' : '';
    var displayName = (nameLabel && nameLabel.trim()) ? nameLabel : '................................';

    return '<div class="sign-box">' +
      (dateHtml || '') +
      '<div class="sig-block-wrap' + (isBeside ? ' has-name-beside' : '') + '">' +
      '<div class="signature-title">' + esc(titleLabel || 'អ្នកធ្វើតារាង') + '</div>' +
      '<div class="signature-space"' + spaceStyle + '>' + sigHtml + '</div>' +
      '<div class="' + nameCls + '">' + esc(displayName) + '</div>' +
      '</div></div>';
  }

  function printMonthlyRegisterSheet(cls, ranking, sortedRows, periodId) {
    var year = activeYear();
    var sc = appState.school;
    var st = ranking.stats;
    var subjects = ranking.subjects;

    var html = '<div class="paper-sheet landscape">' +
      '<div class="kh-formal-header" style="margin-bottom:6px;">' +
      '<div class="kh-school-meta">' +
      '<div>' + esc(sc.province) + ' • <strong>' + esc(sc.schoolName) + '</strong></div>' +
      '<div>' + esc(getPeriodLabel(periodId)) + ' • បន្ទប់៖ <strong>' + esc(cls ? cls.name : '') + '</strong> • ឆ្នាំសិក្សា <strong>' + esc(year.label) + '</strong> • សិស្ស <strong>' + Defaults.toKhmerDigits(st.total) + '</strong> នាក់ (ស្រី <strong>' + Defaults.toKhmerDigits(st.femaleTotal) + '</strong> នាក់)</div>' +
      '</div>' +
      buildKingdomBlockHtml() +
      '</div>' +
      '<div class="kh-doc-title" style="margin:2px 0 6px;">តារាងស្រង់ពិន្ទុប្រចាំខែ</div>';

    html += '<table class="data-table register-print-table"><thead><tr>' +
      '<th rowspan="2">ល.រ</th><th rowspan="2" style="min-width:58px;">គោត្តនាម</th><th rowspan="2" style="min-width:74px;">នាម</th><th rowspan="2">ភេទ</th>';
    subjects.forEach(function (subj) {
      if (subj.subSubjects && subj.subSubjects.length > 0) {
        html += '<th colspan="' + subj.subSubjects.length + '">' + esc(subj.name) + '</th>';
      } else {
        html += '<th rowspan="2" class="v-th"><span class="v-text">' + esc(subj.name) + '</span></th>';
      }
    });
    html += '<th colspan="4">លទ្ធផលប្រចាំខែ</th><th colspan="2">អវត្តមាន</th><th rowspan="2" class="v-th"><span class="v-text">ផ្សេងៗ</span></th></tr>';

    html += '<tr>';
    subjects.forEach(function (subj) {
      if (subj.subSubjects && subj.subSubjects.length > 0) {
        subj.subSubjects.forEach(function (ss) {
          html += '<th class="v-th"><span class="v-text">' + esc(ss.name) + '</span></th>';
        });
      }
    });
    html += '<th class="v-th"><span class="v-text">ពិន្ទុសរុប</span></th>' +
      '<th class="v-th"><span class="v-text">មធ្យមភាគ</span></th>' +
      '<th class="v-th"><span class="v-text">ចំណាត់ថ្នាក់</span></th>' +
      '<th class="v-th"><span class="v-text">និទ្ទេស</span></th>' +
      '<th class="v-th"><span class="v-text">មានច្បាប់</span></th>' +
      '<th class="v-th"><span class="v-text">ឥតច្បាប់</span></th>' +
      '</tr></thead><tbody>';

    sortedRows.forEach(function (r, idx) {
      var stuScores = (year.scores[r.student.id] && year.scores[r.student.id][periodId]) || { items: {}, absPerm: 0, absNoPerm: 0, note: '' };
      var items = stuScores.items || {};
      var np = getStudentNameParts(r.student);
      html += '<tr>' +
        '<td class="text-center">' + Defaults.toKhmerDigits(idx + 1) + '</td>' +
        '<td>' + esc(np.lastName) + '</td>' +
        '<td><strong>' + esc(np.firstName) + '</strong></td>' +
        '<td class="text-center">' + (r.student.gender === 'F' ? 'ស' : 'ប') + '</td>';
      subjects.forEach(function (subj) {
        if (subj.subSubjects && subj.subSubjects.length > 0) {
          subj.subSubjects.forEach(function (ss) {
            var v = items[ss.id];
            html += '<td class="text-center">' + (v !== undefined && v !== null && v !== '' ? Calc.fmt(v, 2) : '') + '</td>';
          });
        } else {
          var dv = items[subj.id];
          html += '<td class="text-center">' + (dv !== undefined && dv !== null && dv !== '' ? Calc.fmt(dv, 2) : '') + '</td>';
        }
      });
      html += '<td class="text-center"><strong>' + Calc.fmt(r.eval.totalScore, 2) + '</strong></td>' +
        '<td class="text-center"><strong>' + Calc.fmt(r.average, 2) + '</strong></td>' +
        '<td class="text-center"><strong class="rank-arabic">' + (r.rank ? String(r.rank) : '—') + '</strong></td>' +
        '<td class="text-center">' + renderGradeMentionHtml(r.average, r.mention, true) + '</td>' +
        '<td class="text-center">' + Defaults.toKhmerDigits(r.absPerm) + '</td>' +
        '<td class="text-center">' + Defaults.toKhmerDigits(r.absNoPerm) + '</td>' +
        '<td>' + esc(stuScores.note || '') + '</td>' +
        '</tr>';
    });

    html += '</tbody></table>' +
      buildGradeDistributionBarHtml(st) +
      buildBandSummaryHtml(st) +
      '<div class="sign-row" style="margin-top:14px;">' +
      buildDirectorSignBoxHtml(sc, true) +
      '<div class="sign-box">' + getEffectivePrintDateHtml(sc, uiState.printDateOverride) + '<div><strong>គ្រូបន្ទុកថ្នាក់</strong></div><div class="sign-space" style="height:68px;"></div><div><strong>' + esc((cls && cls.teacher) || '................................') + '</strong></div></div>' +
      '</div></div>';

    document.getElementById('printRoot').innerHTML = html;
    window.print();
  }

  function printRankingSheet(cls, ranking, sortedRows, mode) {
    if (uiState.resultLayout !== 'detailed') {
      document.getElementById('printRoot').innerHTML = buildPortraitRankingSheetHtml(cls, ranking, sortedRows, mode, true);
      window.print();
      return;
    }
    if (mode !== 'sem1' && mode !== 'sem2' && mode !== 'annual') {
      printMonthlyRegisterSheet(cls, ranking, sortedRows, mode);
      return;
    }

    var year = activeYear();
    var sc = appState.school;
    var st = ranking.stats;
    var periodTitle = getPeriodLabel(mode);

    var html = '<div class="paper-sheet landscape">' +
      '<div class="kh-formal-header">' +
      '<div class="kh-school-meta">' +
      '<div>' + esc(sc.province) + '</div>' +
      '<div>' + esc(sc.district) + '</div>' +
      '<div><strong>' + esc(sc.schoolName) + '</strong></div>' +
      '</div>' +
      buildKingdomBlockHtml() +
      '</div>' +
      '<div class="kh-doc-title">តារាងស្រង់ពិន្ទុ និងចំណាត់ថ្នាក់សិស្ស</div>' +
      '<div class="kh-doc-subtitle">' + esc(periodTitle) + ' • ' + esc(cls ? cls.name : '') + ' • ឆ្នាំសិក្សា ' + esc(year.label) + '</div>';

    html += '<table class="data-table"><thead><tr>' +
      '<th>ល.រ</th><th>គោត្តនាម</th><th>នាម</th><th>ភេទ</th>';
    ranking.subjects.forEach(function (s) {
      html += '<th>' + esc(s.name) + '</th>';
    });
    if (mode === 'annual') html += '<th>ឆមាស១</th><th>ឆមាស២</th>';
    else html += '<th>ម.ខែ</th><th>ប្រឡង</th>';
    html += '<th>មធ្យមភាគ</th><th>ចំណាត់ថ្នាក់</th><th>និទ្ទេស</th><th>អវត្តមាន<br>(ច/ឥ)</th></tr></thead><tbody>';

    sortedRows.forEach(function (r, idx) {
      var np = getStudentNameParts(r.student);
      html += '<tr>' +
        '<td class="text-center">' + Defaults.toKhmerDigits(idx + 1) + '</td>' +
        '<td>' + esc(np.lastName) + '</td>' +
        '<td><strong>' + esc(np.firstName) + '</strong></td>' +
        '<td class="text-center">' + (r.student.gender === 'F' ? 'ស' : 'ប') + '</td>';
      ranking.subjects.forEach(function (subj) {
        var val = null;
        if (mode === 'annual') val = r.eval.subjectAnnual[subj.id] ? r.eval.subjectAnnual[subj.id].annual : null;
        else val = r.eval.subjectAverages[subj.id] ? r.eval.subjectAverages[subj.id].semesterScore : null;
        html += '<td class="text-center">' + Calc.fmt(val, 2) + '</td>';
      });
      if (mode === 'annual') {
        html += '<td class="text-center">' + Calc.fmt(r.eval.sem1.average, 2) + '</td><td class="text-center">' + Calc.fmt(r.eval.sem2.average, 2) + '</td>';
      } else {
        html += '<td class="text-center">' + Calc.fmt(r.eval.monthlyAvg, 2) + '</td><td class="text-center">' + Calc.fmt(r.eval.examAvg, 2) + '</td>';
      }
      html += '<td class="text-center"><strong>' + Calc.fmt(r.average, 2) + '</strong></td>' +
        '<td class="text-center"><strong class="rank-arabic">' + (r.rank ? String(r.rank) : '—') + '</strong></td>' +
        '<td class="text-center">' + renderGradeMentionHtml(r.average, r.mention, true) + '</td>' +
        '<td class="text-center">' + Defaults.toKhmerDigits(r.absPerm) + '/' + Defaults.toKhmerDigits(r.absNoPerm) + '</td>' +
        '</tr>';
    });

    html += '</tbody></table>' +
      buildBandSummaryHtml(st) +
      '<div class="sign-row">' +
      buildDirectorSignBoxHtml(sc, false) +
      '<div class="sign-box">' + getEffectivePrintDateHtml(sc, uiState.printDateOverride) + '<div><strong>គ្រូបន្ទុកថ្នាក់</strong></div><div class="sign-space"></div><div><strong>' + esc((cls && cls.teacher) || '................................') + '</strong></div></div>' +
      '</div></div>';

    document.getElementById('printRoot').innerHTML = html;
    window.print();
  }

  /* ==================== 4. STUDENT TRANSCRIPT ==================== */
  var TRANSCRIPT_BACKGROUNDS = [
    { id: 'classic', name: '១. សស្អាត (លំនាំដើម)', bg: '#ffffff', border: '#cbd5e1' },
    { id: 'soft_sky', name: '២. មេឃខៀវស្រាល', bg: 'linear-gradient(145deg, #e0f2fe 0%, #ffffff 50%, #bae6fd 100%)', border: '#38bdf8' },
    { id: 'emerald_mint', name: '៣. បៃតងខ្ចីស្រស់', bg: 'linear-gradient(145deg, #d1fae5 0%, #ffffff 50%, #a7f3d0 100%)', border: '#10b981' },
    { id: 'gold_cream', name: '៤. ក្រែមមាសរាជវង្ស', bg: 'linear-gradient(145deg, #fef3c7 0%, #fffdf5 50%, #fde68a 100%)', border: '#f59e0b', doubleFrame: true },
    { id: 'sakura_blush', name: '៥. ផ្កាឈូកសាគូរ៉ា', bg: 'linear-gradient(145deg, #ffe4e6 0%, #ffffff 50%, #fecdd3 100%)', border: '#fb7185' },
    { id: 'lavender_dream', name: '៦. ស្វាយឡាវេនឌ័រ', bg: 'linear-gradient(145deg, #ede9fe 0%, #ffffff 50%, #ddd6fe 100%)', border: '#8b5cf6' },
    { id: 'ocean_breeze', name: '៧. សមុទ្រខៀវទន្លេ', bg: 'linear-gradient(145deg, #cffafe 0%, #ffffff 50%, #a5f3fc 100%)', border: '#06b6d4' },
    { id: 'sunset_peach', name: '៨. ពណ៌ផ្លែប៉េសស្រាល', bg: 'linear-gradient(145deg, #ffedd5 0%, #ffffff 50%, #fed7aa 100%)', border: '#f97316' },
    { id: 'indigo_royal', name: '៩. ខៀវរាជវាំង', bg: 'linear-gradient(145deg, #e0e7ff 0%, #ffffff 50%, #c7d2fe 100%)', border: '#6366f1', doubleFrame: true },
    { id: 'lime_spring', name: '១០. បៃតងនិទាឃរដូវ', bg: 'linear-gradient(145deg, #ecfccb 0%, #ffffff 50%, #d9f99d 100%)', border: '#84cc16' },
    { id: 'rainbow_pastel', name: '១១. ឥន្ទធនូស្រាល (Pastel)', bg: 'linear-gradient(135deg, #dbeafe 0%, #fce7f3 35%, #fef9c3 70%, #d1fae5 100%)', border: '#a855f7' },
    { id: 'aurora_mint', name: '១២. ពន្លឺបៃតងលាយខៀវ', bg: 'linear-gradient(135deg, #dcfce7 0%, #e0f2fe 50%, #ede9fe 100%)', border: '#14b8a6' },
    { id: 'rose_gold', name: '១៣. មាសលាយផ្កាឈូក', bg: 'linear-gradient(135deg, #ffe4e6 0%, #fef3c7 55%, #fecaca 100%)', border: '#e11d48', doubleFrame: true },
    { id: 'khaki_parchment', name: '១៤. ក្រដាសបុរាណ', bg: 'linear-gradient(180deg, #faf3e0 0%, #fffdf7 50%, #f5e6c8 100%)', border: '#b45309', doubleFrame: true },
    { id: 'silver_cloud', name: '១៥. ពពកប្រាក់ថ្លា', bg: 'linear-gradient(145deg, #f1f5f9 0%, #ffffff 50%, #e2e8f0 100%)', border: '#64748b' },
    { id: 'lotus_pond', name: '១៦. បឹងឈូកខ្មែរ', bg: 'linear-gradient(180deg, #fce7f3 0%, #ffffff 48%, #d1fae5 100%)', border: '#ec4899' },
    { id: 'dawn_horizon', name: '១៧. ព្រលឹមអរុណរះ', bg: 'linear-gradient(180deg, #fef9c3 0%, #ffedd5 50%, #e0f2fe 100%)', border: '#d97706' },
    { id: 'coral_mist', name: '១៨. ផ្កាថ្មស្រាល', bg: 'linear-gradient(135deg, #fee2e2 0%, #fff7ed 50%, #ffe4e6 100%)', border: '#ef4444' },
    { id: 'aqua_silk', name: '១៩. សូត្រទឹកសមុទ្រ', bg: 'linear-gradient(135deg, #ccfbf1 0%, #f0fdfa 45%, #dbeafe 100%)', border: '#0d9488' },
    { id: 'grape_velvet', name: '២០. ទំពាំងបាយជូរស្រាល', bg: 'linear-gradient(135deg, #fae8ff 0%, #ffffff 50%, #f3e8ff 100%)', border: '#c026d3' },
    { id: 'sunrise_blue_gold', name: '២១. ខៀវលាយមាសប្រណីត', bg: 'linear-gradient(135deg, #dbeafe 0%, #ffffff 50%, #fef3c7 100%)', border: '#2563eb', doubleFrame: true },
    { id: 'dot_grid_sky', name: '២២. ចំណុចផ្កាយខៀវ', bg: 'radial-gradient(rgba(14,165,233,0.22) 1.5px, transparent 1.5px) 0 0 / 18px 18px, linear-gradient(180deg, #f0f9ff 0%, #ffffff 100%)', border: '#0284c7' },
    { id: 'dot_grid_gold', name: '២៣. ចំណុចមាសប្រណីត', bg: 'radial-gradient(rgba(217,119,6,0.20) 1.5px, transparent 1.5px) 0 0 / 18px 18px, linear-gradient(180deg, #fffbeb 0%, #ffffff 100%)', border: '#d97706' },
    { id: 'stripe_diag_mint', name: '២៤. ឆ្នូតទ្រេតបៃតង', bg: 'repeating-linear-gradient(45deg, rgba(16,185,129,0.08) 0px, rgba(16,185,129,0.08) 8px, transparent 8px, transparent 18px), #f0fdf4', border: '#059669' },
    { id: 'stripe_diag_rose', name: '២៥. ឆ្នូតទ្រេតផ្កាឈូក', bg: 'repeating-linear-gradient(45deg, rgba(244,63,94,0.07) 0px, rgba(244,63,94,0.07) 8px, transparent 8px, transparent 18px), #fff1f2', border: '#e11d48' },
    { id: 'grid_notebook', name: '២៦. ក្រឡាសៀវភៅស្អាត', bg: 'linear-gradient(rgba(99,102,241,0.09) 1px, transparent 1px) 0 0 / 22px 22px, linear-gradient(90deg, rgba(99,102,241,0.09) 1px, transparent 1px) 0 0 / 22px 22px, #f8fafc', border: '#4f46e5' },
    { id: 'emblem_watermark', name: '២៧. ស + Watermark អប់រំ', bg: '#ffffff', border: '#64748b', watermark: true },
    { id: 'blue_frame_emblem', name: '២៨. ខៀវស្រាល + Watermark អប់រំ', bg: 'linear-gradient(145deg, #e0f2fe 0%, #ffffff 55%, #dbeafe 100%)', border: '#2563eb', doubleFrame: true, watermark: true },
    { id: 'gold_frame_emblem', name: '២៩. មាសរាជវង្ស + Watermark អប់រំ', bg: 'linear-gradient(145deg, #fef3c7 0%, #fffdf7 55%, #fde68a 100%)', border: '#b45309', doubleFrame: true, watermark: true },
    { id: 'mint_frame_emblem', name: '៣០. បៃតងស្រាល + Watermark អប់រំ', bg: 'linear-gradient(145deg, #d1fae5 0%, #ffffff 55%, #ccfbf1 100%)', border: '#059669', doubleFrame: true, watermark: true }
  ];

  function getSelectedTranscriptBg() {
    var id = (appState.school && appState.school.transcriptBgId) || 'classic';
    return TRANSCRIPT_BACKGROUNDS.find(function (t) { return t.id === id; }) || TRANSCRIPT_BACKGROUNDS[0];
  }

  function getTranscriptPeriodLabel(mode) {
    if (mode === 'sem1') return 'លទ្ធផលឆមាសទី១';
    if (mode === 'sem2') return 'លទ្ធផលឆមាសទី២';
    if (mode === 'annual') return 'លទ្ធផលប្រចាំឆ្នាំ';
    var p = (appState.gradingConfig.periods || []).find(function (item) {
      return item.id === mode;
    });
    if (!p) return getPeriodLabel(mode);
    return p.type === 'month' ? ('ប្រចាំខែ ' + p.name) : p.name;
  }

  function buildTranscriptPaperHtml(cls, rankingRow, subjects, mode, forPrint) {
    var year = activeYear();
    var sc = appState.school;
    var stu = rankingRow.student;
    var evalRes = rankingRow.eval;
    var totalInClass = year.students.filter(function (s) { return s.classId === cls.id; }).length;

    var photoInner = stu.photo
      ? '<img src="' + esc(stu.photo) + '" alt="' + esc(stu.name) + '">'
      : '<div class="tr-stu-photo-placeholder">រូបថត<br>៣×៤</div>';
    var photoAttr = !forPrint
      ? ' data-tr-stu-photo="' + esc(stu.id) + '" title="ចុចដើម្បីដាក់ ឬប្ដូររូបថតសិស្ស"'
      : '';

    var trBg = getSelectedTranscriptBg();
    var sheetClasses = 'paper-sheet tr-themed-sheet' +
      (trBg.id === 'classic' ? ' is-classic-plain' : '') +
      (trBg.doubleFrame ? ' is-double-frame' : '');
    var sheetStyle = '--tr-bg:' + trBg.bg + ';--tr-border:' + trBg.border + ';';
    var watermarkHtml = trBg.watermark
      ? '<img class="tr-bg-watermark" src="attendance/cover_emblem.png" alt="" onerror="this.style.display=\'none\'">'
      : '';

    var html = '<div class="' + sheetClasses + '" style="' + esc(sheetStyle) + '">' +
      watermarkHtml +
      '<div class="tr-content-layer">' +
      '<div class="kh-formal-header">' +
      '<div class="kh-school-meta">' +
      '<div>' + esc(sc.province) + '</div>' +
      '<div>' + esc(sc.district) + '</div>' +
      '<div><strong>' + esc(sc.schoolName) + '</strong></div>' +
      '</div>' +
      buildKingdomBlockHtml() +
      '</div>' +
      '<div class="kh-doc-title">ព្រឹត្តិបត្រពិន្ទុ និងតាមដានការសិក្សា</div>' +
      '<div class="kh-doc-subtitle">' + esc(getTranscriptPeriodLabel(mode)) + ' • ឆ្នាំសិក្សា ' + esc(year.label) + '</div>';

    html += '<div class="tr-info-wrap">' +
      '<div class="tr-info-grid">' +
      '<div>គោត្តនាម-នាម៖ <strong>' + esc(stu.name) + '</strong></div>' +
      '<div>អត្តលេខ៖ <strong>' + esc(stu.code) + '</strong> • ភេទ៖ <strong>' + (stu.gender === 'F' ? 'ស្រី' : 'ប្រុស') + '</strong></div>' +
      '<div>ថ្នាក់រៀន៖ <strong>' + esc(cls.name) + '</strong></div>' +
      '<div>ថ្ងៃខែឆ្នាំកំណើត៖ <strong>' + esc(Defaults.formatKhmerDob(stu.dob)) + '</strong></div>' +
      '<div>អាណាព្យាបាល៖ <strong>' + esc(stu.guardian || '—') + '</strong></div>' +
      '<div>ទូរស័ព្ទទំនាក់ទំនង៖ <strong>' + esc(stu.phone || '—') + '</strong></div>' +
      '</div>' +
      '<div class="tr-stu-photo-box"' + photoAttr + '>' + photoInner + '</div>' +
      '</div>';

    function renderLetterCell(score, maxScore) {
      var lg = Calc.getLetterGrade(score, maxScore);
      if (lg.key === 'none') return '—';
      return '<span class="grade-letter-badge grade-letter-' + esc(lg.key) + '">' + esc(lg.letter) + '</span>';
    }

    if (mode === 'sem1' || mode === 'sem2') {
      html += '<table class="data-table"><thead><tr>' +
        '<th>ល.រ</th><th>មុខវិជ្ជា</th><th>មធ្យមភាគខែ</th><th>ប្រឡងឆមាស</th><th>ពិន្ទុឆមាស</th><th>និទ្ទេស</th><th>ពិន្ទុពេញ</th></tr></thead><tbody>';
      subjects.forEach(function (subj, idx) {
        var sa = evalRes.subjectAverages[subj.id];
        var semScore = sa ? sa.semesterScore : null;
        var semMax = sa ? sa.max : 10;
        html += '<tr>' +
          '<td class="text-center">' + Defaults.toKhmerDigits(idx + 1) + '</td>' +
          '<td><strong>' + esc(subj.name) + '</strong></td>' +
          '<td class="text-center">' + Calc.fmt(sa ? sa.monthlyAvg : null, 2) + '</td>' +
          '<td class="text-center">' + Calc.fmt(sa ? sa.examScore : null, 2) + '</td>' +
          '<td class="text-center"><strong>' + Calc.fmt(semScore, 2) + '</strong></td>' +
          '<td class="text-center">' + renderLetterCell(semScore, semMax) + '</td>' +
          '<td class="text-center">' + esc(semMax) + '</td>' +
          '</tr>';
      });
      html += '</tbody></table>';
    } else if (mode === 'annual') {
      html += '<table class="data-table"><thead><tr>' +
        '<th>ល.រ</th><th>មុខវិជ្ជា</th><th>ឆមាសទី១</th><th>ឆមាសទី២</th><th>មធ្យមភាគប្រចាំឆ្នាំ</th><th>និទ្ទេស</th><th>ពិន្ទុពេញ</th></tr></thead><tbody>';
      subjects.forEach(function (subj, idx) {
        var sa = evalRes.subjectAnnual[subj.id];
        var annScore = sa ? sa.annual : null;
        var annMax = sa ? sa.max : 10;
        html += '<tr>' +
          '<td class="text-center">' + Defaults.toKhmerDigits(idx + 1) + '</td>' +
          '<td><strong>' + esc(subj.name) + '</strong></td>' +
          '<td class="text-center">' + Calc.fmt(sa ? sa.sem1 : null, 2) + '</td>' +
          '<td class="text-center">' + Calc.fmt(sa ? sa.sem2 : null, 2) + '</td>' +
          '<td class="text-center"><strong>' + Calc.fmt(annScore, 2) + '</strong></td>' +
          '<td class="text-center">' + renderLetterCell(annScore, annMax) + '</td>' +
          '<td class="text-center">' + esc(annMax) + '</td>' +
          '</tr>';
      });
      html += '</tbody></table>';
    } else {
      // Single Month or Exam detailed sub-subject breakdown
      html += '<table class="data-table"><thead><tr>' +
        '<th>ល.រ</th><th>មុខវិជ្ជា និងមុខវិជ្ជារង</th><th>ពិន្ទុទទួលបាន</th><th>និទ្ទេស</th><th>ពិន្ទុអតិបរមា</th><th>ពិន្ទុមុខវិជ្ជាគោល</th></tr></thead><tbody>';
      subjects.forEach(function (subj, idx) {
        var sr = evalRes.subjectResults[subj.id];
        if (subj.subSubjects && subj.subSubjects.length > 0) {
          subj.subSubjects.forEach(function (ss, sIdx) {
            var val = sr && sr.subValues ? sr.subValues[ss.id] : null;
            html += '<tr>';
            if (sIdx === 0) {
              html += '<td class="text-center" rowspan="' + subj.subSubjects.length + '">' + Defaults.toKhmerDigits(idx + 1) + '</td>';
            }
            html += '<td><strong>' + esc(subj.name) + '</strong> — ' + esc(ss.name) + '</td>' +
              '<td class="text-center">' + Calc.fmt(val, 2) + '</td>' +
              '<td class="text-center">' + renderLetterCell(val, ss.maxScore) + '</td>' +
              '<td class="text-center">' + esc(ss.maxScore) + '</td>';
            if (sIdx === 0) {
              var grpMax = sr ? (sr.enteredMax || sr.max) : 10;
              var mainLg = Calc.getLetterGrade(sr ? sr.score : null, grpMax);
              html += '<td class="text-center" rowspan="' + subj.subSubjects.length + '"><strong>' +
                Calc.fmt(sr ? sr.score : null, 2) + ' / ' + esc(grpMax) + '</strong>' +
                (mainLg.key !== 'none' ? ' <span class="grade-letter-badge grade-letter-' + esc(mainLg.key) + '">' + esc(mainLg.letter) + '</span>' : '') +
                '</td>';
            }
            html += '</tr>';
          });
        } else {
          var subjScore = sr ? sr.score : null;
          var subjMax = sr ? sr.max : (subj.maxScore || 10);
          var subjLg = Calc.getLetterGrade(subjScore, subjMax);
          html += '<tr>' +
            '<td class="text-center">' + Defaults.toKhmerDigits(idx + 1) + '</td>' +
            '<td><strong>' + esc(subj.name) + '</strong></td>' +
            '<td class="text-center">' + Calc.fmt(subjScore, 2) + '</td>' +
            '<td class="text-center">' + renderLetterCell(subjScore, subjMax) + '</td>' +
            '<td class="text-center">' + esc(subj.maxScore) + '</td>' +
            '<td class="text-center"><strong>' + Calc.fmt(subjScore, 2) + ' / ' + esc(subjMax) + '</strong>' +
            (subjLg.key !== 'none' ? ' <span class="grade-letter-badge grade-letter-' + esc(subjLg.key) + '">' + esc(subjLg.letter) + '</span>' : '') +
            '</td>' +
            '</tr>';
        }
      });
      html += '</tbody></table>';
    }

    var overallLg = Calc.getLetterGrade(rankingRow.average, 10);
    html += '<div class="tr-summary-box" style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:12px;padding:10px;border:1px solid #d5dde8;border-radius:6px;background:#f8fafc;font-size:13px;">' +
      '<div>មធ្យមភាគ៖ <strong>' + Calc.fmt(rankingRow.average, 2) + ' / ១០</strong></div>' +
      '<div>ចំណាត់ថ្នាក់៖ <strong class="rank-arabic">' + (rankingRow.rank ? String(rankingRow.rank) + ' / ' + String(totalInClass) : '—') + '</strong></div>' +
      '<div>និទ្ទេស៖ <strong>' + esc(rankingRow.mention.label) + (overallLg.key !== 'none' ? ' (' + esc(overallLg.letter) + ')' : '') + ' — ' + esc(rankingRow.mention.status) + '</strong></div>' +
      '<div>អវត្តមាន៖ <strong>ច្បាប់ ' + Defaults.toKhmerDigits(rankingRow.absPerm) + ' / ឥត ' + Defaults.toKhmerDigits(rankingRow.absNoPerm) + '</strong></div>' +
      '</div>';

    html += '<div class="sign-row">' +
      '<div class="sign-box"><div>មតិ និងហត្ថលេខាអាណាព្យាបាល</div><div class="sign-space"></div><div>........................................</div></div>' +
      buildDirectorSignBoxHtml(sc, false) +
      '<div class="sign-box">' + getEffectivePrintDateHtml(sc, uiState.printDateOverride) + '<div><strong>គ្រូបន្ទុកថ្នាក់</strong></div><div class="sign-space"></div><div><strong>' + esc(cls.teacher || '................................') + '</strong></div></div>' +
      '</div></div></div>';

    return html;
  }

  function renderTranscriptView(container) {
    var year = activeYear();
    var classId = uiState.selectedClassId;
    var mode = uiState.transcriptMode;
    var cls = year.classes.find(function (c) { return c.id === classId; });
    var classStudents = year.students
      .filter(function (s) { return s.classId === classId; })
      .slice()
      .sort(function (a, b) {
        return String(a.code || '').localeCompare(String(b.code || ''), 'km');
      });

    var ranking = classId ? Calc.buildClassRanking(year, classId, mode, appState.gradingConfig) : null;
    var selectedRow = ranking
      ? ranking.rows.find(function (r) { return r.student.id === uiState.transcriptStudentId; })
      : null;

    var curTrBg = getSelectedTranscriptBg();
    var html = '<div class="tr-workspace-grid">' +
      '<div class="card tr-controls-panel">' +
      '<div class="card-header" style="margin-bottom:10px;"><h2 class="card-title" style="font-size:15px;">⚙️ កំណត់ព្រឹត្តិបត្រពិន្ទុ</h2></div>' +
      '<div class="tr-controls-fields">' +
      '<div class="field"><label>ថ្នាក់រៀន</label><select id="trClassSel">' + buildClassOptionsHtml(classId) + '</select></div>' +
      '<div class="field"><label>ជ្រើសរើសសិស្ស</label><select id="trStuSel">' +
      (classStudents.length
        ? classStudents.map(function (s) {
            return '<option value="' + esc(s.id) + '"' + (s.id === uiState.transcriptStudentId ? ' selected' : '') + '>' +
              esc(s.code + ' - ' + s.name) + '</option>';
          }).join('')
        : '<option value="">-- គ្មានសិស្ស --</option>') +
      '</select></div>' +
      '<div class="field"><label>កាលបរិច្ឆេទ / ប្រភេទ</label><select id="trModeSel">' + buildPeriodOptionsHtml(mode, true) + '</select></div>' +
      '<div class="field"><label>កាលបរិច្ឆេទបោះពុម្ព</label><div style="display:flex;gap:6px;"><input type="date" id="trPrintDate" value="' + esc(getToolbarDateIso()) + '"><button type="button" class="btn btn-secondary btn-sm" id="trDateTodayBtn" title="កំណត់ថ្ងៃនេះ">ថ្ងៃនេះ</button></div></div>' +
      '<div class="field"><label>ផ្ទៃខាងក្រោយ (៣០ ម៉ូត)</label><select id="trBgSel">' +
      TRANSCRIPT_BACKGROUNDS.map(function (t) {
        return '<option value="' + esc(t.id) + '"' + (t.id === curTrBg.id ? ' selected' : '') + '>' + esc(t.name) + '</option>';
      }).join('') +
      '</select></div>' +
      '</div>' +
      '<div class="tr-bg-swatch-bar">' +
      '<div class="tr-bg-swatch-title">🎨 ជ្រើសរើសម៉ូតផ្ទៃខាងក្រោយ (៣០):</div>' +
      TRANSCRIPT_BACKGROUNDS.map(function (t, tIdx) {
        return '<button type="button" class="tr-bg-swatch-btn' + (t.id === curTrBg.id ? ' active' : '') + '" data-tr-bg="' + esc(t.id) + '" title="' + esc(t.name) + '" style="background:' + esc(t.bg) + ';border-color:' + esc(t.border) + ';">' + (tIdx + 1) + '</button>';
      }).join('') +
      '</div>' +
      '<div style="display:flex;flex-direction:column;gap:8px;margin-top:14px;padding-top:12px;border-top:1px solid var(--border);">' +
      '<button class="btn btn-primary btn-sm" id="printOneTranscriptBtn" style="width:100%;">🖨️ បោះពុម្ពសិស្សនេះ (A4)</button>' +
      '<button class="btn btn-secondary btn-sm" id="printAllTranscriptsBtn" style="width:100%;">🖨️ បោះពុម្ពទាំងអស់ក្នុងថ្នាក់</button>' +
      '</div>' +
      '<input type="file" id="trStuPhotoInput" accept="image/*" style="display:none;">' +
      '</div>' +
      '<div class="tr-preview-stage">';

    if (!cls || !selectedRow) {
      html += '<div class="card"><div class="notice notice-warn">មិនទាន់មានទិន្នន័យសិស្សសម្រាប់បង្ហាញព្រឹត្តិបត្រពិន្ទុទេ។</div></div></div></div>';
      container.innerHTML = html;
      bindTranscriptToolbar(cls, ranking, selectedRow);
      return;
    }

    var paperHtml = buildTranscriptPaperHtml(cls, selectedRow, ranking.subjects, mode, false);
    html += paperHtml + '</div></div>';
    container.innerHTML = html;
    bindTranscriptToolbar(cls, ranking, selectedRow);
  }

  function bindTranscriptToolbar(cls, ranking, selectedRow) {
    var classSel = document.getElementById('trClassSel');
    if (classSel) {
      classSel.addEventListener('change', function () {
        uiState.selectedClassId = classSel.value;
        render();
      });
    }
    var stuSel = document.getElementById('trStuSel');
    if (stuSel) {
      stuSel.addEventListener('change', function () {
        uiState.transcriptStudentId = stuSel.value;
        render();
      });
    }
    var modeSel = document.getElementById('trModeSel');
    if (modeSel) {
      modeSel.addEventListener('change', function () {
        uiState.transcriptMode = modeSel.value;
        render();
      });
    }
    var trDateInp = document.getElementById('trPrintDate');
    if (trDateInp) {
      trDateInp.addEventListener('change', function () {
        uiState.printDateOverride = trDateInp.value;
        render();
      });
    }
    var trDateTodayBtn = document.getElementById('trDateTodayBtn');
    if (trDateTodayBtn) {
      trDateTodayBtn.addEventListener('click', function () {
        uiState.printDateOverride = '';
        render();
      });
    }
    var trBgSel = document.getElementById('trBgSel');
    if (trBgSel) {
      trBgSel.addEventListener('change', function () {
        appState.school.transcriptBgId = trBgSel.value;
        persistNow(true).then(render);
      });
    }
    document.querySelectorAll('[data-tr-bg]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        appState.school.transcriptBgId = btn.getAttribute('data-tr-bg') || 'classic';
        persistNow(true).then(render);
      });
    });
    var printOne = document.getElementById('printOneTranscriptBtn');
    if (printOne && cls && selectedRow) {
      printOne.addEventListener('click', function () {
        document.getElementById('printRoot').innerHTML =
          buildTranscriptPaperHtml(cls, selectedRow, ranking.subjects, uiState.transcriptMode, true);
        window.print();
      });
    }
    var printAll = document.getElementById('printAllTranscriptsBtn');
    if (printAll && cls && ranking && ranking.rows.length) {
      printAll.addEventListener('click', function () {
        var allPapers = ranking.rows.map(function (r) {
          return buildTranscriptPaperHtml(cls, r, ranking.subjects, uiState.transcriptMode, true);
        }).join('');
        document.getElementById('printRoot').innerHTML = allPapers;
        window.print();
      });
    }
    var trPhotoBox = document.querySelector('[data-tr-stu-photo]');
    var trPhotoInp = document.getElementById('trStuPhotoInput');
    if (trPhotoBox && trPhotoInp) {
      trPhotoBox.addEventListener('click', function () {
        trPhotoInp.click();
      });
      trPhotoInp.addEventListener('change', function (e) {
        var file = e.target.files && e.target.files[0];
        if (!file || !selectedRow || !selectedRow.student) return;
        resizePortraitPhotoFile(file, 280, function (dataUrl) {
          selectedRow.student.photo = dataUrl;
          persistNow(false).then(function () {
            showToast('បានរក្សាទុករូបថតសិស្សរួចរាល់!', 'success');
            render();
          });
        });
        e.target.value = '';
      });
    }
  }

  /* ==================== 4B. HONOR ROLL (AUTO) ==================== */
  function resizePortraitPhotoFile(file, maxSide, callback, onError) {
    if (!file) {
      if (onError) onError();
      return;
    }
    var reader = new FileReader();
    reader.onload = function () {
      var img = new Image();
      img.onload = function () {
        var side = maxSide || 260;
        var ratio = Math.min(1, side / Math.max(img.width || 1, img.height || 1));
        var w = Math.max(1, Math.round((img.width || 1) * ratio));
        var h = Math.max(1, Math.round((img.height || 1) * ratio));
        var canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        callback(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.onerror = function () {
        showToast('មិនអាចអានរូបភាពនេះបានទេ!', 'error');
        if (onError) onError();
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  var HONOR_THEMES = [
    {
      id: 'classic_navy',
      name: '១. ម៉ូតដើម (ខៀវរាជ - គែមមាស)',
      primary: '#162a66', primaryLight: '#243f8e', primaryDark: '#0f1d4a',
      gold: '#c59b38', bg: '#fdfcf7', sub: '#b91c1c', titleTop: '#3b66b8'
    },
    {
      id: 'beltei_gold',
      name: '២. ម៉ូតអន្តរជាតិ ខៀវសមុទ្រ - មាសឆើត',
      primary: '#1e3a8a', primaryLight: '#2563eb', primaryDark: '#172554',
      gold: '#eab308', bg: '#fffef5', sub: '#b91c1c', titleTop: '#3b82f6'
    },
    {
      id: 'sovannaphumi_crimson',
      name: '៣. ម៉ូតបណ្ឌិត្យសភា (ក្រហមឈាមជ្រូក - មាស)',
      primary: '#881337', primaryLight: '#be123c', primaryDark: '#4c0519',
      gold: '#d4a017', bg: '#fffaf7', sub: '#9f1239', titleTop: '#e11d48'
    },
    {
      id: 'sisowath_heritage',
      name: '៤. ម៉ូតប្រពៃណីជាតិ (ត្នោតមាសបុរាណ)',
      primary: '#78350f', primaryLight: '#b45309', primaryDark: '#451a03',
      gold: '#f59e0b', bg: '#fffbeb', sub: '#991b1b', titleTop: '#d97706'
    },
    {
      id: 'emerald_academy',
      name: '៥. ម៉ូតសាលាគំរូ (បៃតងត្បូងមរកត - មាស)',
      primary: '#065f46', primaryLight: '#059669', primaryDark: '#022c22',
      gold: '#d4a017', bg: '#f7fef9', sub: '#b91c1c', titleTop: '#10b981'
    },
    {
      id: 'angkor_silk',
      name: '៦. ម៉ូតក្បាច់អង្គរ (មាសភ្លឺ - សូត្រក្រហម)',
      primary: '#991b1b', primaryLight: '#dc2626', primaryDark: '#450a0a',
      gold: '#f59e0b', bg: '#fffcf0', sub: '#7f1d1d', titleTop: '#b45309'
    },
    {
      id: 'ocean_sapphire',
      name: '៧. ម៉ូតទំនើប (ខៀវទឹកសមុទ្រ - ទឹកមាស)',
      primary: '#0369a1', primaryLight: '#0284c7', primaryDark: '#0c4a6e',
      gold: '#d97706', bg: '#f8fcff', sub: '#be123c', titleTop: '#0ea5e9'
    },
    {
      id: 'royal_violet',
      name: '៨. ម៉ូតស្វាយរាជវង្ស (ស្វាយមង្ឃុត - មាស)',
      primary: '#581c87', primaryLight: '#7e22ce', primaryDark: '#3b0764',
      gold: '#eab308', bg: '#fcfaff', sub: '#a21caf', titleTop: '#9333ea'
    },
    {
      id: 'jade_prestige',
      name: '៩. ម៉ូតបៃតងគជ់ខៀវ (Teal - មាស)',
      primary: '#0f766e', primaryLight: '#0d9488', primaryDark: '#134e4a',
      gold: '#d4a017', bg: '#f7fefe', sub: '#b91c1c', titleTop: '#14b8a6'
    },
    {
      id: 'lotus_rose',
      name: '១០. ម៉ូតផ្កាឈូក-មាស (Rose Gold)',
      primary: '#9d174d', primaryLight: '#db2777', primaryDark: '#500724',
      gold: '#d97706', bg: '#fff9fb', sub: '#881337', titleTop: '#ec4899'
    },
    {
      id: 'obsidian_luxury',
      name: '១១. ម៉ូតប្រណីតពេជ្រ (ខ្មៅកាបូន - មាសល្អ)',
      primary: '#1e293b', primaryLight: '#334155', primaryDark: '#0f172a',
      gold: '#eab308', bg: '#fefdf9', sub: '#b45309', titleTop: '#475569'
    },
    {
      id: 'kbach_blue_scroll',
      name: '១២. ម៉ូតគំរូ ខៀវរាជ-រមូរក្រដាស (រង្វង់ខ្សែភ្លោះ)',
      primary: '#0b2c78', primaryLight: '#1d4ed8', primaryDark: '#081e54',
      gold: '#d4a017', bg: '#ffffff', sub: '#0b2c78', titleTop: '#e0f2fe',
      frame: 'kbach_fret', ring: 'dual_arc', pill: 'scroll', rosette: 'blue_gold', titleMode: 'sky_outline'
    },
    {
      id: 'kbach_crimson_scroll',
      name: '១៣. ម៉ូតគំរូ ក្រហមឈាមជ្រូក-រមូរក្រដាស',
      primary: '#881337', primaryLight: '#be123c', primaryDark: '#4c0519',
      gold: '#d4a017', bg: '#fffdfb', sub: '#881337', titleTop: '#ffe4e6',
      frame: 'kbach_fret', ring: 'dual_arc', pill: 'scroll', rosette: 'crimson_gold', titleMode: 'sky_outline'
    },
    {
      id: 'kbach_emerald_scroll',
      name: '១៤. ម៉ូតគំរូ បៃតងមរកត-រមូរក្រដាស',
      primary: '#065f46', primaryLight: '#059669', primaryDark: '#022c22',
      gold: '#d4a017', bg: '#f9fffb', sub: '#065f46', titleTop: '#d1fae5',
      frame: 'kbach_fret', ring: 'dual_arc', pill: 'scroll', rosette: 'blue_gold', titleMode: 'sky_outline'
    },
    {
      id: 'kbach_gold_scroll',
      name: '១៥. ម៉ូតគំរូ ត្នោតមាសបុរាណ-រមូរក្រដាស',
      primary: '#78350f', primaryLight: '#b45309', primaryDark: '#451a03',
      gold: '#eab308', bg: '#fffef8', sub: '#78350f', titleTop: '#fef3c7',
      frame: 'kbach_fret', ring: 'dual_arc', pill: 'scroll', rosette: 'crimson_gold', titleMode: 'sky_outline'
    },
    {
      id: 'angkor_lotus_navy',
      name: '១៦. ម៉ូតក្បាច់ភ្ញីអង្គរ-កម្រងផ្កាមាស (ខៀវរាជ)',
      primary: '#1e3a8a', primaryLight: '#2563eb', primaryDark: '#0f172a',
      gold: '#d4a017', bg: '#fffdf7', sub: '#b91c1c', titleTop: '#60a5fa',
      frame: 'angkor_lotus', ring: 'laurel_wreath', pill: 'arrow', rosette: 'gold'
    },
    {
      id: 'angkor_lotus_crimson',
      name: '១៧. ម៉ូតក្បាច់ភ្ញីអង្គរ-កម្រងផ្កាមាស (ក្រហមទទឹម)',
      primary: '#991b1b', primaryLight: '#dc2626', primaryDark: '#450a0a',
      gold: '#eab308', bg: '#fffaf5', sub: '#991b1b', titleTop: '#f87171',
      frame: 'angkor_lotus', ring: 'laurel_wreath', pill: 'arrow', rosette: 'gold'
    },
    {
      id: 'angkor_lotus_emerald',
      name: '១៨. ម៉ូតក្បាច់ភ្ញីអង្គរ-កម្រងផ្កាមាស (បៃតងអង្គរ)',
      primary: '#047857', primaryLight: '#10b981', primaryDark: '#064e3b',
      gold: '#eab308', bg: '#f7fef9', sub: '#047857', titleTop: '#34d399',
      frame: 'angkor_lotus', ring: 'laurel_wreath', pill: 'arrow', rosette: 'gold'
    },
    {
      id: 'wave_sky_modern',
      name: '១៩. ម៉ូតរលកទំនើប (ខៀវផ្ទៃមេឃ - មាស)',
      primary: '#0284c7', primaryLight: '#38bdf8', primaryDark: '#0c4a6e',
      gold: '#eab308', bg: '#f8fcff', sub: '#0369a1', titleTop: '#7dd3fc',
      frame: 'wave_ribbon', ring: 'gold_crown', pill: 'glass', rosette: 'blue_gold'
    },
    {
      id: 'wave_sunset_amber',
      name: '២០. ម៉ូតរលកថ្ងៃលិច (ទឹកក្រូចមាស - ក្រហម)',
      primary: '#c2410c', primaryLight: '#f97316', primaryDark: '#7c2d12',
      gold: '#f59e0b', bg: '#fffbf5', sub: '#b91c1c', titleTop: '#fdba74',
      frame: 'wave_ribbon', ring: 'gold_crown', pill: 'glass', rosette: 'gold'
    },
    {
      id: 'wave_pastel_pink',
      name: '២១. ម៉ូតរលកផាសស្ទែល (ផ្កាឈូក-ស្វាយទន់)',
      primary: '#9d174d', primaryLight: '#ec4899', primaryDark: '#500724',
      gold: '#d97706', bg: '#fffafd', sub: '#9d174d', titleTop: '#f9a8d4',
      frame: 'wave_ribbon', ring: 'gold_crown', pill: 'glass', rosette: 'crimson_gold'
    },
    {
      id: 'gala_navy_vip',
      name: '២២. ម៉ូតពិសេស រាត្រីផ្កាយមាស VIP (ខៀវចាស់)',
      primary: '#0f172a', primaryLight: '#1e3a8a', primaryDark: '#020617',
      gold: '#eab308', bg: '#fffef9', sub: '#b45309', titleTop: '#fde047',
      frame: 'gala_vip', ring: 'gold_crown', pill: 'scroll', rosette: 'blue_gold'
    },
    {
      id: 'gala_emerald_vip',
      name: '២៣. ម៉ូតពិសេស មរកតផ្កាយមាស VIP (បៃតងចាស់)',
      primary: '#064e3b', primaryLight: '#047857', primaryDark: '#022c22',
      gold: '#facc15', bg: '#fbfffd', sub: '#065f46', titleTop: '#fde047',
      frame: 'gala_vip', ring: 'gold_crown', pill: 'scroll', rosette: 'gold'
    },
    {
      id: 'modern_teal_minimal',
      name: '២៤. ម៉ូតស្ថាបត្យកម្មទំនើប សាមញ្ញ-ថ្លៃថ្នូរ (Teal)',
      primary: '#0f766e', primaryLight: '#14b8a6', primaryDark: '#134e4a',
      gold: '#d97706', bg: '#ffffff', sub: '#0f766e', titleTop: '#5eead4',
      frame: 'modern_bracket', ring: 'dual_arc', pill: 'modern', rosette: 'blue_gold'
    }
  ];

  function getHonorTheme(id) {
    return HONOR_THEMES.find(function (t) { return t.id === id; }) || HONOR_THEMES[0];
  }

  function buildHonorCornerSvg(clsPos, th) {
    return '<svg class="hc-corner ' + clsPos + '" viewBox="0 0 80 80" aria-hidden="true">' +
      '<polygon points="0,0 74,0 0,74" fill="' + th.primary + '"/>' +
      '<polygon points="0,0 58,0 0,58" fill="' + th.primary + '"/>' +
      '<polyline points="72,0 0,72" stroke="' + th.gold + '" stroke-width="5" fill="none"/>' +
      '<polygon points="0,0 44,0 0,44" fill="' + th.primaryLight + '"/>' +
      '</svg>';
  }

  function buildHonorFrameOverlaySvg(th) {
    if (!th.frame) return '';
    if (th.frame === 'kbach_fret') {
      // Exact match to uploaded sample image: bold outer rectangular frame + inner thin rule + interlocking square key-fret corners
      function fretCorner(x, y, sx, sy) {
        return '<g transform="translate(' + x + ',' + y + ') scale(' + sx + ',' + sy + ')">' +
          '<rect x="0" y="0" width="38" height="38" fill="' + th.bg + '"/>' +
          '<path d="M2,2 L34,2 L34,22 L12,22 L12,12 L24,12 L24,34 L2,34 Z" fill="none" stroke="' + th.primary + '" stroke-width="2.4"/>' +
          '<rect x="6" y="6" width="3.5" height="3.5" fill="' + th.primary + '"/>' +
          '</g>';
      }
      return '<svg class="hc-frame-overlay" viewBox="0 0 794 1123" preserveAspectRatio="none" aria-hidden="true">' +
        '<rect x="18" y="18" width="758" height="1087" fill="none" stroke="' + th.primary + '" stroke-width="6"/>' +
        '<rect x="27" y="27" width="740" height="1069" fill="none" stroke="' + th.primaryLight + '" stroke-width="1.6"/>' +
        fretCorner(14, 14, 1, 1) +
        fretCorner(780, 14, -1, 1) +
        fretCorner(14, 1109, 1, -1) +
        fretCorner(780, 1109, -1, -1) +
        '</svg>';
    }
    if (th.frame === 'angkor_lotus') {
      function lotusCorner(x, y, sx, sy) {
        return '<g transform="translate(' + x + ',' + y + ') scale(' + sx + ',' + sy + ')">' +
          '<path d="M0,0 C34,6 68,6 88,0 C72,22 50,24 38,38 C24,50 22,72 0,88 C6,68 6,34 0,0 Z" fill="' + th.gold + '" opacity="0.22"/>' +
          '<path d="M12,12 Q44,10 74,26 M12,12 Q10,44 26,74 M14,14 C32,20 42,32 50,50" fill="none" stroke="' + th.gold + '" stroke-width="2.6" stroke-linecap="round"/>' +
          '<circle cx="14" cy="14" r="5" fill="' + th.primary + '" stroke="' + th.gold + '" stroke-width="2"/>' +
          '</g>';
      }
      return '<svg class="hc-frame-overlay" viewBox="0 0 794 1123" preserveAspectRatio="none" aria-hidden="true">' +
        '<rect x="16" y="16" width="762" height="1091" fill="none" stroke="' + th.primary + '" stroke-width="6"/>' +
        '<rect x="28" y="28" width="738" height="1067" fill="none" stroke="' + th.gold + '" stroke-width="2.5"/>' +
        '<rect x="34" y="34" width="726" height="1055" fill="none" stroke="' + th.primaryLight + '" stroke-width="1"/>' +
        lotusCorner(16, 16, 1, 1) + lotusCorner(778, 16, -1, 1) +
        lotusCorner(16, 1107, 1, -1) + lotusCorner(778, 1107, -1, -1) +
        '</svg>';
    }
    if (th.frame === 'wave_ribbon') {
      return '<svg class="hc-frame-overlay" viewBox="0 0 794 1123" preserveAspectRatio="none" aria-hidden="true">' +
        '<path d="M0,0 L240,0 Q115,65 0,145 Z" fill="' + th.primary + '" opacity="0.92"/>' +
        '<path d="M0,148 Q120,66 256,0" fill="none" stroke="' + th.gold + '" stroke-width="5"/>' +
        '<path d="M794,1123 L554,1123 Q679,1058 794,978 Z" fill="' + th.primary + '" opacity="0.92"/>' +
        '<path d="M538,1123 Q674,1057 794,975" fill="none" stroke="' + th.gold + '" stroke-width="5"/>' +
        '<rect x="18" y="18" width="758" height="1087" rx="14" fill="none" stroke="' + th.primaryLight + '" stroke-width="2.5"/>' +
        '</svg>';
    }
    if (th.frame === 'gala_vip') {
      return '<svg class="hc-frame-overlay" viewBox="0 0 794 1123" preserveAspectRatio="none" aria-hidden="true">' +
        '<rect x="12" y="12" width="770" height="1099" fill="none" stroke="' + th.primary + '" stroke-width="12"/>' +
        '<rect x="26" y="26" width="742" height="1071" fill="none" stroke="' + th.gold + '" stroke-width="3"/>' +
        '<rect x="34" y="34" width="726" height="1055" fill="none" stroke="' + th.gold + '" stroke-width="1" stroke-dasharray="6 4"/>' +
        '<polygon points="48,48 54,60 66,62 56,70 58,82 48,76 38,82 40,70 30,62 42,60" fill="' + th.gold + '" opacity="0.85"/>' +
        '<polygon points="746,48 752,60 764,62 754,70 756,82 746,76 736,82 738,70 728,62 740,60" fill="' + th.gold + '" opacity="0.85"/>' +
        '</svg>';
    }
    // modern_bracket
    return '<svg class="hc-frame-overlay" viewBox="0 0 794 1123" preserveAspectRatio="none" aria-hidden="true">' +
      '<rect x="20" y="20" width="754" height="1083" fill="none" stroke="' + th.primary + '" stroke-width="2"/>' +
      '<path d="M12,110 L12,12 L110,12" fill="none" stroke="' + th.primary + '" stroke-width="10"/>' +
      '<path d="M684,1111 L782,1111 L782,1013" fill="none" stroke="' + th.primary + '" stroke-width="10"/>' +
      '<path d="M694,20 L774,20 L774,100" fill="none" stroke="' + th.gold + '" stroke-width="5"/>' +
      '<path d="M20,1023 L20,1103 L100,1103" fill="none" stroke="' + th.gold + '" stroke-width="5"/>' +
      '</svg>';
  }

  function buildHonorMedallionRingSvg(th) {
    if (th.ring === 'dual_arc') {
      // Exact dual-arc circular strokes shown in uploaded template
      return '<svg class="hc-ring-svg" viewBox="0 0 160 160" aria-hidden="true">' +
        '<circle cx="80" cy="80" r="64" fill="none" stroke="#94a3b8" stroke-width="1.2" opacity="0.75"/>' +
        '<path d="M 28,118 A 66,66 0 0,1 88,14" fill="none" stroke="' + th.primary + '" stroke-width="5" stroke-linecap="round"/>' +
        '<path d="M 142,64 A 66,66 0 0,1 80,146" fill="none" stroke="#dc2626" stroke-width="4.5" stroke-linecap="round"/>' +
        '<path d="M 102,18 A 65,65 0 0,1 140,104" fill="none" stroke="#64748b" stroke-width="1.5" stroke-dasharray="18 8"/>' +
        '</svg>';
    }
    if (th.ring === 'laurel_wreath') {
      return '<svg class="hc-ring-svg" viewBox="0 0 160 160" aria-hidden="true">' +
        '<circle cx="80" cy="80" r="66" fill="none" stroke="' + th.gold + '" stroke-width="2" stroke-dasharray="4 3"/>' +
        '<path d="M36,132 C12,104 12,56 38,24" fill="none" stroke="' + th.gold + '" stroke-width="2.5"/>' +
        '<path d="M124,132 C148,104 148,56 122,24" fill="none" stroke="' + th.gold + '" stroke-width="2.5"/>' +
        '<ellipse cx="18" cy="80" rx="6" ry="3.2" transform="rotate(-25 18 80)" fill="' + th.gold + '"/>' +
        '<ellipse cx="22" cy="54" rx="6" ry="3.2" transform="rotate(-48 22 54)" fill="' + th.gold + '"/>' +
        '<ellipse cx="23" cy="106" rx="6" ry="3.2" transform="rotate(28 23 106)" fill="' + th.gold + '"/>' +
        '<ellipse cx="142" cy="80" rx="6" ry="3.2" transform="rotate(25 142 80)" fill="' + th.gold + '"/>' +
        '<ellipse cx="138" cy="54" rx="6" ry="3.2" transform="rotate(48 138 54)" fill="' + th.gold + '"/>' +
        '<ellipse cx="137" cy="106" rx="6" ry="3.2" transform="rotate(-28 137 106)" fill="' + th.gold + '"/>' +
        '</svg>';
    }
    if (th.ring === 'gold_crown') {
      return '<svg class="hc-ring-svg" viewBox="0 0 160 160" aria-hidden="true">' +
        '<circle cx="80" cy="80" r="65" fill="none" stroke="' + th.primary + '" stroke-width="2.5"/>' +
        '<circle cx="80" cy="80" r="70" fill="none" stroke="' + th.gold + '" stroke-width="2" stroke-dasharray="8 4"/>' +
        '<polygon points="80,4 84,12 92,13 86,18 88,26 80,22 72,26 74,18 68,13 76,12" fill="' + th.gold + '"/>' +
        '</svg>';
    }
    return '<svg class="hc-ring-svg" viewBox="0 0 160 160" aria-hidden="true">' +
      '<path d="M 32,42 A 64,64 0 0,1 136,48" fill="none" stroke="' + th.primary + '" stroke-width="2.5" stroke-linecap="round"/>' +
      '<path d="M 134,116 A 64,64 0 0,1 32,120" fill="none" stroke="' + th.primary + '" stroke-width="2.5" stroke-linecap="round"/>' +
      '<circle cx="136" cy="48" r="3" fill="' + th.primary + '"/>' +
      '<circle cx="32" cy="120" r="3" fill="' + th.primary + '"/>' +
      '<circle cx="116" cy="22" r="4.5" fill="' + th.primary + '"/>' +
      '<circle cx="144" cy="96" r="4.5" fill="none" stroke="' + th.primary + '" stroke-width="2"/>' +
      '<circle cx="48" cy="139" r="3.5" fill="' + th.gold + '"/>' +
      '<polygon points="46,16 53,23 44,26" fill="' + th.primary + '"/>' +
      '<polygon points="141,66 149,69 144,76" fill="' + th.gold + '"/>' +
      '<polygon points="18,86 11,81 17,74" fill="' + th.gold + '"/>' +
      '<polygon points="122,138 114,142 117,133" fill="' + th.primary + '"/>' +
      '<line x1="128" y1="28" x2="136" y2="21" stroke="' + th.gold + '" stroke-width="2.2" stroke-linecap="round"/>' +
      '<line x1="18" y1="54" x2="26" y2="57" stroke="' + th.gold + '" stroke-width="2.2" stroke-linecap="round"/>' +
      '</svg>';
  }

  function buildHonorRibbonSealSvg(rankNum, th, extraCls) {
    var khNum = Defaults.toKhmerDigits(rankNum);
    var cls = extraCls || 'hc-ribbon-seal';
    if (th.rosette === 'blue_gold' || th.rosette === 'crimson_gold') {
      var petalCol = th.rosette === 'blue_gold' ? th.primaryLight : '#b91c1c';
      var tailCol = th.rosette === 'blue_gold' ? th.primaryDark : '#7f1d1d';
      return '<svg class="' + cls + '" viewBox="0 0 64 78" aria-hidden="true">' +
        '<polygon points="16,42 9,74 22,66 28,75 31,44" fill="' + tailCol + '" stroke="' + th.gold + '" stroke-width="1.3"/>' +
        '<polygon points="48,42 55,74 42,66 36,75 33,44" fill="' + petalCol + '" stroke="' + th.gold + '" stroke-width="1.3"/>' +
        '<circle cx="32" cy="27" r="23" fill="' + petalCol + '" stroke="' + th.gold + '" stroke-width="2.5" stroke-dasharray="3 1.5"/>' +
        '<circle cx="32" cy="27" r="18" fill="#fef3c7" stroke="' + th.gold + '" stroke-width="2"/>' +
        '<circle cx="32" cy="27" r="15" fill="' + th.primary + '" opacity="0.12"/>' +
        '<text x="32" y="34" text-anchor="middle" font-size="21" font-weight="900" fill="#dc2626" stroke="#7f1d1d" stroke-width="0.6">' + esc(khNum) + '</text>' +
        '</svg>';
    }
    return '<svg class="' + cls + '" viewBox="0 0 64 78" aria-hidden="true">' +
      '<polygon points="16,42 10,74 22,66 28,75 30,44" fill="#b91c1c" stroke="#991b1b" stroke-width="1"/>' +
      '<polygon points="48,42 54,74 42,66 36,75 34,44" fill="#dc2626" stroke="#991b1b" stroke-width="1"/>' +
      '<circle cx="32" cy="27" r="22" fill="' + th.gold + '" stroke="#92400e" stroke-width="2" stroke-dasharray="4 2"/>' +
      '<circle cx="32" cy="27" r="18" fill="#fef08a" stroke="#b45309" stroke-width="1.8"/>' +
      '<text x="32" y="34" text-anchor="middle" font-size="21" font-weight="800" fill="#991b1b">' + esc(khNum) + '</text>' +
      '</svg>';
  }

  function buildHonorSlotHtml(rankNum, rowObj, showAvg, forPrint, th) {
    var hasStu = Boolean(rowObj && rowObj.student);
    var stu = hasStu ? rowObj.student : null;
    var nameText = stu ? stu.name : '................................';
    var photoHtml = (stu && stu.photo)
      ? '<img src="' + esc(stu.photo) + '" alt="' + esc(stu.name) + '">'
      : '';
    var dataAttr = (!forPrint && stu) ? ' data-honor-stu-photo="' + esc(stu.id) + '" title="ចុចដើម្បីដាក់ ឬប្ដូររូបថតសិស្ស"' : '';
    var editChip = (!forPrint && stu) ? '<span class="hc-photo-edit-chip">📷 រូបសិស្ស</span>' : '';
    var avgLine = (showAvg && rowObj && rowObj.average !== null)
      ? '<div class="hc-avg-caption">មធ្យមភាគ៖ ' + Calc.fmt(rowObj.average, 2) + ' • ' + esc(rowObj.mention.label) + '</div>'
      : '';

    var circleCls = 'hc-photo-circle' +
      (th.ring === 'dual_arc' ? ' is-clean' : (th.ring === 'gold_crown' || th.ring === 'laurel_wreath' ? ' is-gold-clean' : ''));
    var isScrollSeal = th.pill === 'scroll';
    var nameExtraCls = th.pill === 'scroll' ? ' is-scroll' : (th.pill === 'arrow' ? ' is-arrow' : (th.pill === 'glass' ? ' is-glass' : (th.pill === 'modern' ? ' is-modern' : '')));

    var nameBlockHtml = isScrollSeal
      ? '<div class="hc-scroll-wrap">' + buildHonorRibbonSealSvg(rankNum, th, 'hc-scroll-seal') + '<div class="hc-name-pill' + nameExtraCls + '">' + esc(nameText) + '</div></div>'
      : '<div class="hc-name-pill' + nameExtraCls + '">' + esc(nameText) + '</div>';

    return '<div class="hc-slot hc-slot-' + rankNum + '">' +
      '<div class="hc-medallion-box"' + dataAttr + '>' +
      buildHonorMedallionRingSvg(th) +
      '<div class="' + circleCls + '">' + photoHtml + editChip + '</div>' +
      (isScrollSeal ? '' : buildHonorRibbonSealSvg(rankNum, th, 'hc-ribbon-seal')) +
      '</div>' +
      nameBlockHtml +
      avgLine +
      '</div>';
  }

  function getHonorSubtitleText(mode) {
    if (mode === 'sem1') return 'លទ្ធផលប្រចាំឆមាសទី ១';
    if (mode === 'sem2') return 'លទ្ធផលប្រចាំឆមាសទី ២';
    if (mode === 'annual') return 'លទ្ធផលប្រចាំឆ្នាំសិក្សា';
    var p = (appState.gradingConfig.periods || []).find(function (item) { return item.id === mode; });
    if (p && p.type === 'exam') return 'លទ្ធផល' + p.name;
    return 'លទ្ធផលប្រចាំខែ ' + (p ? p.name : getPeriodLabel(mode));
  }

  var HONOR_FONT_CHOICES = [
    { val: "'Khmer OS Muol Light', 'Khmer OS Muol', serif", label: 'Khmer OS Muol Light (អក្សរមូលស្រាល)' },
    { val: "'Khmer OS Muol', 'Khmer OS Muol Light', serif", label: 'Khmer OS Muol (អក្សរមូលដិត)' },
    { val: "'Khmer OS Muol Pali', 'Khmer OS Muol Light', serif", label: 'Khmer OS Muol Pali (អក្សរមូលបាលី)' },
    { val: "'Khmer OS Bokor', 'Khmer OS Muol Light', serif", label: 'Khmer OS Bokor (បូកគោ)' },
    { val: "'Khmer OS Koulen', 'Khmer OS Muol Light', sans-serif", label: 'Khmer OS Koulen (គូលែន)' },
    { val: "'Khmer OS Siemreap', 'Khmer OS Battambang', sans-serif", label: 'Khmer OS Siemreap (សៀមរាប)' },
    { val: "'Khmer OS Battambang', 'Khmer OS Siemreap', sans-serif", label: 'Khmer OS Battambang (បាត់ដំបង)' },
    { val: "'Khmer OS Content', 'Khmer OS Siemreap', sans-serif", label: 'Khmer OS Content (ខនធិន)' },
    { val: "'Khmer OS Metal Chrieng', 'Khmer OS Freehand', cursive", label: 'Khmer OS Metal Chrieng (មេតាល់ច្រៀង)' },
    { val: "'Khmer OS Freehand', 'Khmer OS Siemreap', cursive", label: 'Khmer OS Freehand (សរសេរដៃ)' },
    { val: "'Khmer OS Fasthand', 'Khmer OS Freehand', cursive", label: 'Khmer OS Fasthand (ហ្វាសហែន)' }
  ];

  function buildHonorRollBodyHtml(year, cls, topRows, mode, topN, forPrint) {
    var sc = appState.school;
    var th = getHonorTheme(sc.honorTheme || 'classic_navy');
    var kFont = sc.honorKingdomFont || HONOR_FONT_CHOICES[0].val;
    var sFont = sc.honorSubFont || HONOR_FONT_CHOICES[0].val;
    var showAvg = Boolean(uiState.honorShowAvg);
    var subTitle = getHonorSubtitleText(mode);
    var wrapCls = forPrint ? 'paper-sheet honor-cert-sheet' : 'honor-cert-sheet';
    var themeStyle = '--hc-primary:' + th.primary + ';--hc-primary-light:' + th.primaryLight +
      ';--hc-primary-dark:' + th.primaryDark + ';--hc-gold:' + th.gold +
      ';--hc-bg:' + th.bg + ';--hc-sub:' + th.sub +
      ';--hc-kingdom-font:' + kFont + ';--hc-sub-font:' + sFont + ';';

    var logoSrc = sc.honorLogoImg || 'attendance/cover_emblem.png';
    var logoHtml = sc.honorLogoHide
      ? ''
      : '<div class="hc-emblem-wrap"' + (!forPrint ? ' id="honLogoClickSlot" title="ចុចដើម្បីដាក់ ឬប្ដូរ Logo"' : '') + '>' +
        '<img src="' + esc(logoSrc) + '" alt="Logo" onerror="this.style.display=\'none\'">' +
        '</div>';

    // Map slots 1..5 to ranked students in order
    var slotRows = [null, null, null, null, null];
    for (var i = 0; i < Math.min(5, topRows.length); i++) {
      slotRows[i] = topRows[i];
    }

    var outerFrameCls = 'honor-cert-outer' + (th.frame ? ' has-svg-frame' : '');
    var html = '<div class="' + wrapCls + '"><div class="' + outerFrameCls + '" style="' + themeStyle + '">' +
      buildHonorFrameOverlaySvg(th) +
      buildHonorCornerSvg('tl', th) + buildHonorCornerSvg('tr', th) +
      buildHonorCornerSvg('bl', th) + buildHonorCornerSvg('br', th) +

      '<div class="hc-header-grid">' +
      '<div class="hc-top-left">' +
      logoHtml +
      '<div class="hc-school-meta">' +
      '<div>' + esc(sc.district) + '</div>' +
      '<div><strong>' + esc(sc.schoolName) + '</strong></div>' +
      '<div>' + esc(cls ? cls.name : '') + '</div>' +
      '</div></div>' +

      '<div class="hc-top-center">' +
      '<div class="hc-kingdom">ព្រះរាជាណាចក្រកម្ពុជា</div>' +
      '<div class="hc-motto">ជាតិ&nbsp;&nbsp;&nbsp;សាសនា&nbsp;&nbsp;&nbsp;ព្រះមហាក្សត្រ</div>' +
      '<div class="kh-ornament" aria-hidden="true">' +
      '<svg viewBox="0 0 220 18" width="165" height="14">' +
      '<line x1="8" y1="9" x2="72" y2="9" stroke="#111" stroke-width="1.2"/>' +
      '<circle cx="75" cy="9" r="1.5" fill="#111"/>' +
      '<path d="M81,9 C84,4 89,4 91,9 C89,14 84,14 81,9 Z" fill="none" stroke="#111" stroke-width="1.15"/>' +
      '<path d="M96,9 L103,3 L110,9 L103,15 Z" fill="none" stroke="#111" stroke-width="1.2"/>' +
      '<path d="M110,9 L117,3 L124,9 L117,15 Z" fill="none" stroke="#111" stroke-width="1.2"/>' +
      '<circle cx="110" cy="9" r="2.2" fill="#111"/>' +
      '<path d="M129,9 C131,4 136,4 139,9 C136,14 131,14 129,9 Z" fill="none" stroke="#111" stroke-width="1.15"/>' +
      '<circle cx="145" cy="9" r="1.5" fill="#111"/>' +
      '<line x1="148" y1="9" x2="212" y2="9" stroke="#111" stroke-width="1.2"/>' +
      '</svg></div>' +
      '<div class="hc-arch-wrap">' +
      '<svg viewBox="0 0 360 76" width="100%" height="68" aria-label="តារាងកិត្តិយស">' +
      '<defs>' +
      '<path id="honorArcPath' + (forPrint ? 'P' : 'S') + '" d="M 24,66 Q 180,10 336,66" />' +
      '<linearGradient id="honorTitleGrad' + (forPrint ? 'P' : 'S') + '" x1="0" y1="0" x2="0" y2="1">' +
      (th.titleMode === 'sky_outline'
        ? '<stop offset="0%" stop-color="#ffffff"/><stop offset="48%" stop-color="' + th.titleTop + '"/><stop offset="100%" stop-color="' + th.primaryLight + '"/>'
        : '<stop offset="0%" stop-color="' + th.titleTop + '"/><stop offset="55%" stop-color="' + th.primary + '"/><stop offset="100%" stop-color="' + th.primaryDark + '"/>') +
      '</linearGradient>' +
      '</defs>' +
      '<text font-family="' + esc(kFont) + '" font-size="33" font-weight="800" text-anchor="middle" fill="none" stroke="' + (th.titleMode === 'sky_outline' ? th.primaryLight : '#ffffff') + '" stroke-width="' + (th.titleMode === 'sky_outline' ? '4.5' : '6') + '" stroke-linejoin="round">' +
      '<textPath href="#honorArcPath' + (forPrint ? 'P' : 'S') + '" startOffset="50%">តារាងកិត្តិយស</textPath>' +
      '</text>' +
      '<text font-family="' + esc(kFont) + '" font-size="33" font-weight="800" text-anchor="middle" fill="url(#honorTitleGrad' + (forPrint ? 'P' : 'S') + ')" stroke="' + th.primaryDark + '" stroke-width="0.65">' +
      '<textPath href="#honorArcPath' + (forPrint ? 'P' : 'S') + '" startOffset="50%">តារាងកិត្តិយស</textPath>' +
      '</text>' +
      '</svg>' +
      '</div>' +
      '<div class="hc-period-sub">' + esc(subTitle) + '</div>' +
      '</div>' +
      '<div></div>' +
      '</div>';

    // Pyramid: Row 1 has Rank 2 (left), Rank 1 (top-center), Rank 3 (right)
    html += '<div class="hc-pyramid-top">' +
      buildHonorSlotHtml(2, slotRows[1], showAvg, forPrint, th) +
      buildHonorSlotHtml(1, slotRows[0], showAvg, forPrint, th) +
      buildHonorSlotHtml(3, slotRows[2], showAvg, forPrint, th) +
      '</div>';

    // Row 2 has Rank 4 & Rank 5 centered (if topN >= 5)
    if (topN >= 5) {
      html += '<div class="hc-pyramid-bottom">' +
        buildHonorSlotHtml(4, slotRows[3], showAvg, forPrint, th) +
        buildHonorSlotHtml(5, slotRows[4], showAvg, forPrint, th) +
        '</div>';
    }

    // Extra ranked students if user selected Top 10 or All Passing and > 5 students
    if (topN > 5 && topRows.length > 5) {
      var extraRows = topRows.slice(5);
      html += '<div class="hc-extra-table-wrap"><table class="data-table"><thead><tr>' +
        '<th>ចំណាត់ថ្នាក់</th><th>គោត្តនាម និងនាម</th><th>ភេទ</th><th>មធ្យមភាគ</th><th>និទ្ទេស</th>' +
        '</tr></thead><tbody>' +
        extraRows.map(function (r) {
          return '<tr><td class="text-center"><strong>លេខ ' + Defaults.toKhmerDigits(r.rank) + '</strong></td>' +
            '<td><strong>' + esc(r.student.name) + '</strong></td>' +
            '<td class="text-center">' + (r.student.gender === 'F' ? 'ស្រី' : 'ប្រុស') + '</td>' +
            '<td class="text-center">' + Calc.fmt(r.average, 2) + '</td>' +
            '<td class="text-center">' + esc(r.mention.label) + '</td></tr>';
        }).join('') +
        '</tbody></table></div>';
    }

    html += '<div class="hc-footer">' +
      buildDirectorSignBoxHtml(sc, true) +
      '<div class="sign-box">' + getEffectivePrintDateHtml(sc, uiState.printDateOverride) +
      '<div><strong>គ្រូបន្ទុកថ្នាក់</strong></div><div class="sign-space" style="height:64px;"></div>' +
      '<div><strong>' + esc((cls && cls.teacher) || '................................') + '</strong></div></div>' +
      '</div>';

    html += '</div></div>';
    return html;
  }

  function renderHonorRollView(container) {
    var year = activeYear();
    var sc = appState.school || {};
    var classId = uiState.selectedClassId;
    var mode = uiState.resultMode;
    var topN = Number(uiState.honorTopN) || 5;
    var cls = year.classes.find(function (c) { return c.id === classId; });
    var ranking = classId ? Calc.buildClassRanking(year, classId, mode, appState.gradingConfig) : null;

    var topRows = ranking
      ? ranking.rows
          .filter(function (r) {
            if (r.rank === null) return false;
            if (topN >= 999) return r.mention && r.mention.passed;
            return r.rank <= topN;
          })
          .slice()
          .sort(function (a, b) {
            if (a.rank !== b.rank) return a.rank - b.rank;
            return String(a.student.code || '').localeCompare(String(b.student.code || ''), 'km');
          })
      : [];

    var curThemeId = sc.honorTheme || 'classic_navy';
    var curKingdomFont = sc.honorKingdomFont || HONOR_FONT_CHOICES[0].val;
    var curSubFont = sc.honorSubFont || HONOR_FONT_CHOICES[0].val;

    var html = '<div class="card">' +
      '<div class="toolbar">' +
      '<div class="field"><label>ថ្នាក់រៀន</label><select id="honClassSel">' + buildClassOptionsHtml(classId) + '</select></div>' +
      '<div class="field"><label>ប្រភេទ / ដំណាក់កាល</label><select id="honModeSel">' + buildPeriodOptionsHtml(mode, true) + '</select></div>' +
      '<div class="field"><label>ម៉ូតតារាងកិត្តិយស (' + Defaults.toKhmerDigits(HONOR_THEMES.length) + ' ម៉ូត)</label><select id="honThemeSel">' +
      HONOR_THEMES.map(function (t) {
        return '<option value="' + esc(t.id) + '"' + (curThemeId === t.id ? ' selected' : '') + '>' + esc(t.name) + '</option>';
      }).join('') +
      '</select></div>' +
      '<div class="field"><label>ចំនួនសិស្សកិត្តិយស</label><select id="honTopSel">' +
      '<option value="3"' + (topN === 3 ? ' selected' : '') + '>កំពូល ៣ នាក់ (លេខ ១–៣)</option>' +
      '<option value="5"' + (topN === 5 ? ' selected' : '') + '>កំពូល ៥ នាក់ (លេខ ១–៥)</option>' +
      '<option value="10"' + (topN === 10 ? ' selected' : '') + '>កំពូល ១០ នាក់ (លេខ ១–១០)</option>' +
      '<option value="999"' + (topN >= 999 ? ' selected' : '') + '>សិស្សជាប់ទាំងអស់</option>' +
      '</select></div>' +
      '<div class="field"><label>Font ព្រះរាជាណាចក្រកម្ពុជា & បាវចនា</label><select id="honKingdomFontSel">' +
      HONOR_FONT_CHOICES.map(function (f) {
        return '<option value="' + esc(f.val) + '"' + (curKingdomFont === f.val ? ' selected' : '') + '>' + esc(f.label) + '</option>';
      }).join('') +
      '</select></div>' +
      '<div class="field"><label>Font លទ្ធផលប្រចាំខែ</label><select id="honSubFontSel">' +
      HONOR_FONT_CHOICES.map(function (f) {
        return '<option value="' + esc(f.val) + '"' + (curSubFont === f.val ? ' selected' : '') + '>' + esc(f.label) + '</option>';
      }).join('') +
      '</select></div>' +
      '<div class="field"><label>កាលបរិច្ឆេទបោះពុម្ព</label><div style="display:flex;gap:4px;"><input type="date" id="honPrintDate" value="' + esc(getToolbarDateIso()) + '"><button type="button" class="btn btn-secondary btn-sm" id="honDateTodayBtn">ថ្ងៃនេះ</button></div></div>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">' +
      '<label class="btn btn-secondary btn-sm" style="cursor:pointer;">🖼️ ដាក់/ប្ដូរ Logo<input type="file" id="honLogoInput" accept="image/*" style="display:none;"></label>' +
      (sc.honorLogoImg ? '<button type="button" class="btn btn-secondary btn-sm" id="honLogoResetBtn">↺ Logo ដើម</button>' : '') +
      '<label style="display:flex;align-items:center;gap:4px;font-size:12.5px;cursor:pointer;"><input type="checkbox" id="honShowLogoChk"' + (!sc.honorLogoHide ? ' checked' : '') + '> បង្ហាញ Logo</label>' +
      '<label style="display:flex;align-items:center;gap:4px;font-size:12.5px;cursor:pointer;"><input type="checkbox" id="honShowAvgChk"' + (uiState.honorShowAvg ? ' checked' : '') + '> បង្ហាញមធ្យមភាគ</label>' +
      '<button class="btn btn-primary btn-sm" id="printHonorBtn">🖨️ បោះពុម្ពតារាងកិត្តិយស (Print A4)</button>' +
      '</div></div>' +
      '<div style="font-size:12px;font-weight:700;color:var(--primary-dark);margin-top:8px;">🏆 ជ្រើសរើសម៉ូតតារាងកិត្តិយស (' + Defaults.toKhmerDigits(HONOR_THEMES.length) + ' ម៉ូត — រមូរក្រដាស ក្បាច់អង្គរ រលក ផ្កាយ VIP)៖</div>' +
      '<div class="aw-theme-strip">' +
      HONOR_THEMES.map(function (t) {
        return '<button type="button" class="aw-theme-card' + (curThemeId === t.id ? ' active' : '') + '" data-hon-theme="' + esc(t.id) + '">' +
          '<span class="aw-theme-swatch" style="background:linear-gradient(135deg,' + t.primary + ' 0%,' + t.gold + ' 65%,' + t.bg + ' 100%);border-color:' + t.primary + ';"></span>' +
          '<span>' + esc(t.name) + '</span></button>';
      }).join('') +
      '</div>' +
      '<div style="font-size:12.5px;color:var(--text-muted);margin-top:6px;">💡 គន្លឹះ៖ ចុចលើរង្វង់រូបថតសិស្សលេខ ១–៥ ឬចុចលើ Logo ខាងលើឆ្វេង ដើម្បីបញ្ចូល/ប្ដូររូបថតដោយផ្ទាល់ (រូប Logo ផ្ទៃពណ៌សនឹងត្រូវកាត់ថ្លាស្វ័យប្រវត្តិ)។</div>' +
      '<input type="file" id="honorStuPhotoInput" accept="image/*" style="display:none;">' +
      '</div>';

    if (topRows.length === 0) {
      html += '<div class="notice notice-warn" style="margin-bottom:14px;">មិនទាន់មានទិន្នន័យពិន្ទុក្នុង ' + esc(cls ? cls.name : 'ថ្នាក់នេះ') + ' សម្រាប់ ' + esc(getPeriodLabel(mode)) + ' នៅឡើយទេ — ខាងក្រោមនេះជាគំរូទម្រង់ត្រៀមរួចជាស្រេច។</div>';
    }

    html += buildHonorRollBodyHtml(year, cls, topRows, mode, topN, false);
    container.innerHTML = html;

    document.getElementById('honClassSel').addEventListener('change', function (e) {
      uiState.selectedClassId = e.target.value;
      render();
    });
    document.getElementById('honModeSel').addEventListener('change', function (e) {
      uiState.resultMode = e.target.value;
      render();
    });
    document.getElementById('honThemeSel').addEventListener('change', function (e) {
      if (!appState.school) appState.school = {};
      appState.school.honorTheme = e.target.value;
      schedulePersist();
      render();
    });
    container.querySelectorAll('[data-hon-theme]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (!appState.school) appState.school = {};
        appState.school.honorTheme = btn.getAttribute('data-hon-theme');
        schedulePersist();
        render();
      });
    });
    document.getElementById('honKingdomFontSel').addEventListener('change', function (e) {
      if (!appState.school) appState.school = {};
      appState.school.honorKingdomFont = e.target.value;
      schedulePersist();
      render();
    });
    document.getElementById('honSubFontSel').addEventListener('change', function (e) {
      if (!appState.school) appState.school = {};
      appState.school.honorSubFont = e.target.value;
      schedulePersist();
      render();
    });
    var logoInp = document.getElementById('honLogoInput');
    if (logoInp) {
      logoInp.addEventListener('change', function (e) {
        var file = e.target.files && e.target.files[0];
        if (!file) return;
        appState.school.honorLogoHide = false;
        processSignatureOrStampFile(file, 'honorLogoImg', 'បានបញ្ចូល Logo តារាងកិត្តិយសរួចរាល់', true);
        e.target.value = '';
      });
    }
    var logoSlot = document.getElementById('honLogoClickSlot');
    if (logoSlot && logoInp) {
      logoSlot.addEventListener('click', function () {
        logoInp.click();
      });
    }
    var logoResetBtn = document.getElementById('honLogoResetBtn');
    if (logoResetBtn) {
      logoResetBtn.addEventListener('click', function () {
        appState.school.honorLogoImg = '';
        persistNow(false).then(render);
      });
    }
    document.getElementById('honShowLogoChk').addEventListener('change', function (e) {
      if (!appState.school) appState.school = {};
      appState.school.honorLogoHide = !e.target.checked;
      schedulePersist();
      render();
    });
    document.getElementById('honTopSel').addEventListener('change', function (e) {
      uiState.honorTopN = Number(e.target.value) || 5;
      render();
    });
    document.getElementById('honShowAvgChk').addEventListener('change', function (e) {
      uiState.honorShowAvg = Boolean(e.target.checked);
      render();
    });
    document.getElementById('honPrintDate').addEventListener('change', function (e) {
      uiState.printDateOverride = e.target.value;
      render();
    });
    document.getElementById('honDateTodayBtn').addEventListener('click', function () {
      uiState.printDateOverride = Defaults.getTodayIso();
      render();
    });
    document.getElementById('printHonorBtn').addEventListener('click', function () {
      document.getElementById('printRoot').innerHTML = buildHonorRollBodyHtml(year, cls, topRows, mode, topN, true);
      window.print();
    });

    var photoStuTargetId = '';
    var photoInp = document.getElementById('honorStuPhotoInput');
    container.querySelectorAll('[data-honor-stu-photo]').forEach(function (el) {
      el.addEventListener('click', function () {
        photoStuTargetId = el.getAttribute('data-honor-stu-photo');
        if (photoInp) photoInp.click();
      });
    });
    if (photoInp) {
      photoInp.addEventListener('change', function (e) {
        var file = e.target.files && e.target.files[0];
        if (!file || !photoStuTargetId) return;
        var targetStu = year.students.find(function (s) { return s.id === photoStuTargetId; });
        if (!targetStu) return;
        resizePortraitPhotoFile(file, 280, function (dataUrl) {
          targetStu.photo = dataUrl;
          persistNow(false).then(function () {
            showToast('បានរក្សាទុករូបថតសិស្សរួចរាល់!', 'success');
            render();
          });
        });
        e.target.value = '';
      });
    }
  }

  /* ==================== 4B-2. CERTIFICATE OF APPRECIATION (AWARD 20 THEMES) ==================== */
  var awardSvgSeq = 0;

  var AWARD_THEMES = [
    { id: 'aw_kbach_orange', name: '១. គំរូទី ១ — ស៊ុមក្បាច់ភ្ញីមាស-ទឹកក្រូច (ត្រាកំពូល)', frame: 'kbach_carved', topCenterCrest: true, innerDouble: false, primary: '#c2410c', accent: '#f59e0b', light: '#fef08a', titleColor: '#dc2626', ink: '#1e3a8a', hl: '#dc2626', bg: '#ffffff', innerBorder: '#b45309' },
    { id: 'aw_kbach_gold', name: '២. គំរូទី ២ — ស៊ុមក្បាច់ភ្ញីមាសបុរាណ (ស៊ុមទ្វេខៀវ)', frame: 'kbach_gold', topCenterCrest: false, innerDouble: true, primary: '#854d0e', accent: '#ca8a04', light: '#fef9c3', titleColor: '#dc2626', ink: '#1e3a8a', hl: '#dc2626', bg: '#ffffff', innerBorder: '#1e293b' },
    { id: 'aw_kbach_blue', name: '៣. គំរូទី ៣ — ស៊ុមក្បាច់ផ្កាពណ៌ខៀវទឹកប៊ិច', frame: 'kbach_blue', topCenterCrest: false, innerDouble: true, primary: '#1e3a8a', accent: '#2563eb', light: '#dbeafe', titleColor: '#dc2626', ink: '#1d4ed8', hl: '#dc2626', bg: '#ffffff', innerBorder: '#1d4ed8' },
    { id: 'aw_royal_navy', name: '៤. រាជវាំងខៀវចាស់-មាស (ស៊ុមមុំក្បាច់មាស)', frame: 'royal_corners', topCenterCrest: false, innerDouble: true, primary: '#0f172a', accent: '#d97706', light: '#fef3c7', titleColor: '#b91c1c', ink: '#0f172a', hl: '#b91c1c', bg: '#fffef9', innerBorder: '#d97706' },
    { id: 'aw_imperial_crimson', name: '៥. មាសក្រហមហង្សរុងរឿង', frame: 'kbach_carved', topCenterCrest: true, innerDouble: true, primary: '#991b1b', accent: '#eab308', light: '#fef08a', titleColor: '#991b1b', ink: '#1e293b', hl: '#b91c1c', bg: '#fffdf7', innerBorder: '#991b1b' },
    { id: 'aw_emerald_lotus', name: '៦. មរកតផ្កាឈូកសិរីមង្គល', frame: 'lotus_wreath', topCenterCrest: false, innerDouble: true, primary: '#065f46', accent: '#10b981', light: '#d1fae5', titleColor: '#b91c1c', ink: '#064e3b', hl: '#c2410c', bg: '#f8fffb', innerBorder: '#059669' },
    { id: 'aw_angkor_gold', name: '៧. សុវណ្ណអង្គរភ្លឺថ្លា', frame: 'kbach_gold', topCenterCrest: true, innerDouble: true, primary: '#92400e', accent: '#f59e0b', light: '#fef3c7', titleColor: '#b91c1c', ink: '#78350f', hl: '#dc2626', bg: '#fffdf4', innerBorder: '#b45309' },
    { id: 'aw_purple_scroll', name: '៨. ស្វាយរាជ្យអក្សរសាស្ត្រ', frame: 'guilloche_wave', topCenterCrest: false, innerDouble: true, primary: '#581c87', accent: '#a855f7', light: '#f3e8ff', titleColor: '#9333ea', ink: '#3b0764', hl: '#be123c', bg: '#fdfaff', innerBorder: '#7e22ce' },
    { id: 'aw_cyan_moeys', name: '៩. ខៀវសមុទ្រអប់រំជាតិ', frame: 'diamond_ribbon', topCenterCrest: false, innerDouble: true, primary: '#0369a1', accent: '#06b6d4', light: '#cffafe', titleColor: '#dc2626', ink: '#0c4a6e', hl: '#0284c7', bg: '#f7fcff', innerBorder: '#0284c7' },
    { id: 'aw_teal_jade', name: '១០. បៃតងគជ់ខៀវប្រណីត', frame: 'lotus_wreath', topCenterCrest: true, innerDouble: true, primary: '#0f766e', accent: '#d97706', light: '#ccfbf1', titleColor: '#be123c', ink: '#134e4a', hl: '#0f766e', bg: '#f5fefe', innerBorder: '#0d9488' },
    { id: 'aw_rose_prestige', name: '១១. ផ្កាឈូកមាសសិរី', frame: 'guilloche_wave', topCenterCrest: false, innerDouble: true, primary: '#9d174d', accent: '#f43f5e', light: '#ffe4e6', titleColor: '#be123c', ink: '#500724', hl: '#db2777', bg: '#fff9fb', innerBorder: '#be185d' },
    { id: 'aw_bronze_classic', name: '១២. សំរឹទ្ធបុរាណកេរដំណែល', frame: 'kbach_gold', topCenterCrest: false, innerDouble: true, primary: '#7c2d12', accent: '#b45309', light: '#ffedd5', titleColor: '#9a3412', ink: '#431407', hl: '#c2410c', bg: '#fffcf8', innerBorder: '#9a3412' },
    { id: 'aw_cobalt_ribbon', name: '១៣. ខៀវកូប៉ាល់-ខ្សែបូមាស', frame: 'royal_corners', topCenterCrest: true, innerDouble: true, primary: '#1d4ed8', accent: '#eab308', light: '#dbeafe', titleColor: '#dc2626', ink: '#1e3a8a', hl: '#1d4ed8', bg: '#f8fbff', innerBorder: '#1d4ed8' },
    { id: 'aw_sunrise_warm', name: '១៤. ពន្លឺថ្ងៃរះកុមារភាព', frame: 'diamond_ribbon', topCenterCrest: false, innerDouble: true, primary: '#ea580c', accent: '#f59e0b', light: '#ffedd5', titleColor: '#dc2626', ink: '#7c2d12', hl: '#ea580c', bg: '#fffbf5', innerBorder: '#ea580c' },
    { id: 'aw_forest_amber', name: '១៥. បៃតងព្រៃឈើប្រាសាទ', frame: 'kbach_blue', topCenterCrest: false, innerDouble: true, primary: '#15803d', accent: '#d97706', light: '#dcfce7', titleColor: '#b91c1c', ink: '#14532d', hl: '#15803d', bg: '#f7fef8', innerBorder: '#15803d' },
    { id: 'aw_ruby_diamond', name: '១៦. ត្បូងទទឹម-ពេជ្ររាជ្យ', frame: 'royal_corners', topCenterCrest: false, innerDouble: true, primary: '#be123c', accent: '#f59e0b', light: '#ffe4e6', titleColor: '#9f1239', ink: '#4c0519', hl: '#e11d48', bg: '#fffafa', innerBorder: '#be123c' },
    { id: 'aw_platinum_silver', name: '១៧. ផ្លាទីនប្រាក់ប្រណីត', frame: 'guilloche_wave', topCenterCrest: false, innerDouble: true, primary: '#334155', accent: '#64748b', light: '#e2e8f0', titleColor: '#1e3a8a', ink: '#0f172a', hl: '#b91c1c', bg: '#fcfdff', innerBorder: '#475569' },
    { id: 'aw_midnight_star', name: '១៨. ផ្កាយរាត្រីមាសវិស័យ', frame: 'lotus_wreath', topCenterCrest: true, innerDouble: true, primary: '#312e81', accent: '#eab308', light: '#e0e7ff', titleColor: '#dc2626', ink: '#1e1b4b', hl: '#4338ca', bg: '#fafbff', innerBorder: '#3730a3' },
    { id: 'aw_cherry_blossom', name: '១៩. ស្លាបផ្កាសាគូរ៉ា', frame: 'kbach_blue', topCenterCrest: false, innerDouble: true, primary: '#be185d', accent: '#ec4899', light: '#fce7f3', titleColor: '#be185d', ink: '#831843', hl: '#dc2626', bg: '#fffafd', innerBorder: '#db2777' },
    { id: 'aw_suvannaphum', name: '២០. សុវណ្ណភូមិកិត្តិយសពិសេស', frame: 'kbach_carved', topCenterCrest: true, innerDouble: true, primary: '#a16207', accent: '#facc15', light: '#fef9c3', titleColor: '#b91c1c', ink: '#1e3a8a', hl: '#dc2626', bg: '#fffef6', innerBorder: '#a16207' },
    { id: 'aw_green_brackets', name: '២១. ម៉ូតផ្ដេក — កែងបៃតងចាស់ & ត្រាមាស (ផ្ដេក)', frame: 'modern_brackets', topCenterCrest: false, innerDouble: false, primary: '#1b5e20', accent: '#eab308', light: '#dcfce7', titleColor: '#1b5e20', ink: '#111827', hl: '#1b5e20', bg: '#ffffff', innerBorder: '#1b5e20' },
    { id: 'aw_sage_modern', name: '២២. ម៉ូតផ្ដេក — ស៊ុមទ្វេបៃតងស្រស់ & ជ្រុងទំនើប (ផ្ដេក)', frame: 'sage_rounded', topCenterCrest: false, innerDouble: false, primary: '#166534', accent: '#22c55e', light: '#dcfce7', titleColor: '#14532d', ink: '#0f172a', hl: '#15803d', bg: '#ffffff', innerBorder: '#16a34a' },
    { id: 'aw_wave_blue_filigree', name: '២៣. ម៉ូតផ្ដេក — រលកខៀវ-ក្បាច់មាស & មេដាយខៀវ (ផ្ដេក)', frame: 'wave_blue_filigree', topCenterCrest: false, innerDouble: false, primary: '#0b57a4', accent: '#d97706', light: '#fef3c7', titleColor: '#0b57a4', ink: '#1e3a8a', hl: '#0b57a4', bg: '#ffffff', innerBorder: '#ca8a04' },
    { id: 'aw_wave_navy_crimson', name: '២៤. ម៉ូតផ្ដេក — រលកខៀវចាស់-មាស & មេដាយក្រហម (ផ្ដេក)', frame: 'wave_navy_crimson', topCenterCrest: false, innerDouble: false, primary: '#0f1f4b', accent: '#ca8a04', light: '#fee2e2', titleColor: '#0f1f4b', ink: '#0f1f4b', hl: '#991b1b', bg: '#ffffff', innerBorder: '#0f1f4b' },
    { id: 'aw_laurel_navy_dual', name: '២៥. ម៉ូតផ្ដេក — ជ្រុងទ្វេខៀវមាស & កម្រងជ័យ (ផ្ដេក)', frame: 'laurel_dual_slice', topCenterCrest: false, innerDouble: false, primary: '#102a54', accent: '#c59b38', light: '#fef9c3', titleColor: '#102a54', ink: '#1e293b', hl: '#b45309', bg: '#ffffff', innerBorder: '#c59b38' },
    { id: 'aw_ribbon_sunrise', name: '២៦. ម៉ូតផ្ដេក — ក្រដាសមាស-ខ្សែបូខៀវ & បដា (ផ្ដេក)', frame: 'ribbon_sunrise', topCenterCrest: true, innerDouble: false, primary: '#0b2545', accent: '#d4a017', light: '#fef3c7', titleColor: '#ffffff', ink: '#111827', hl: '#0b2545', bg: '#fdf9ee', innerBorder: '#d4a017' },
    { id: 'aw_portrait_gala', name: '២៧. ម៉ូតបញ្ឈរ — មួកបញ្ចប់ការសិក្សា & រាត្រីមាស (បញ្ឈរ)', frame: 'portrait_gala', portrait: true, topCenterCrest: false, innerDouble: false, primary: '#081b3d', accent: '#eab308', light: '#fef08a', titleColor: '#081b3d', ink: '#0f172a', hl: '#b45309', bg: '#081b3d', innerBorder: '#d4a017' },
    { id: 'aw_portrait_floral_photo', name: '២៨. ម៉ូតបញ្ឈរ — ផ្ទៃខៀវក្បាច់ផ្កា & រូបថតសិស្ស (បញ្ឈរ)', frame: 'portrait_floral_photo', portrait: true, hasStudentPhoto: true, topCenterCrest: true, innerDouble: false, primary: '#0a3a82', accent: '#d4a017', light: '#fef08a', titleColor: '#1e293b', ink: '#1e3a8a', hl: '#991b1b', bg: '#0a3a82', innerBorder: '#c59b38' }
  ];

  function getAwardTheme(id) {
    return AWARD_THEMES.find(function (t) { return t.id === id; }) || AWARD_THEMES[0];
  }

  function buildAwardSealSvg(outerColor, ribbonColor, innerText) {
    return '<svg viewBox="0 0 80 96" width="66" height="80" aria-hidden="true">' +
      '<polygon points="22,48 12,92 28,80 36,92 38,52" fill="' + ribbonColor + '" stroke="#92400e" stroke-width="1.2"/>' +
      '<polygon points="58,48 68,92 52,80 44,92 42,52" fill="' + outerColor + '" stroke="#92400e" stroke-width="1.2"/>' +
      '<circle cx="40" cy="34" r="28" fill="' + outerColor + '" stroke="#ffffff" stroke-width="2" stroke-dasharray="5 3"/>' +
      '<circle cx="40" cy="34" r="21" fill="#facc15" stroke="#92400e" stroke-width="2"/>' +
      '<circle cx="40" cy="34" r="16" fill="#fef08a" stroke="#b45309" stroke-width="1"/>' +
      '<text x="40" y="39" text-anchor="middle" font-size="13" font-weight="800" fill="#7c2d12">' + esc(innerText || '★') + '</text>' +
      '</svg>';
  }

  function buildAwardBorderSvg(th) {
    var uid = 'aw' + (++awardSvgSeq);
    var p = th.primary;
    var a = th.accent;
    var l = th.light;

    if (th.portrait) {
      var PW = 794;
      var PH = 1122;
      if (th.frame === 'portrait_gala') {
        return '<svg class="aw-border-svg" viewBox="0 0 ' + PW + ' ' + PH + '" preserveAspectRatio="none" aria-hidden="true">' +
          '<defs><linearGradient id="' + uid + '_bg" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0%" stop-color="#050e24"/><stop offset="50%" stop-color="#0a1f47"/><stop offset="100%" stop-color="#050e24"/>' +
          '</linearGradient></defs>' +
          '<rect width="' + PW + '" height="' + PH + '" fill="url(#' + uid + '_bg)"/>' +
          '<path d="M0,1040 Q220,975 430,1035 T794,1005 L794,1122 L0,1122 Z" fill="' + a + '" fill-opacity="0.32"/>' +
          '<path d="M0,1065 Q250,1005 510,1060 T794,1035 L794,1122 L0,1122 Z" fill="' + a + '" fill-opacity="0.65"/>' +
          '<circle cx="95" cy="82" r="2.5" fill="' + l + '"/><circle cx="695" cy="70" r="3" fill="' + l + '"/>' +
          '<circle cx="145" cy="145" r="2" fill="' + a + '"/><circle cx="655" cy="142" r="2.2" fill="' + a + '"/>' +
          '</svg>';
      }
      // portrait_floral_photo (Image 8)
      return '<svg class="aw-border-svg" viewBox="0 0 ' + PW + ' ' + PH + '" preserveAspectRatio="none" aria-hidden="true">' +
        '<defs><pattern id="' + uid + '_fl" width="70" height="70" patternUnits="userSpaceOnUse">' +
        '<rect width="70" height="70" fill="' + p + '"/>' +
        '<path d="M35,6 C45,16 55,14 64,8 C58,20 58,28 66,38 C52,36 46,44 42,60 C37,48 33,48 28,60 C24,44 18,36 4,38 C12,28 12,20 6,8 C15,14 25,16 35,6 Z" fill="none" stroke="#60a5fa" stroke-opacity="0.45" stroke-width="1.6"/>' +
        '<circle cx="35" cy="34" r="6" fill="none" stroke="#93c5fd" stroke-opacity="0.35" stroke-width="1.4"/>' +
        '</pattern></defs>' +
        '<rect width="' + PW + '" height="' + PH + '" fill="url(#' + uid + '_fl)"/>' +
        '<rect x="0" y="210" width="' + PW + '" height="545" fill="#061e47" fill-opacity="0.95"/>' +
        '<line x1="0" y1="210" x2="' + PW + '" y2="210" stroke="' + a + '" stroke-width="4"/>' +
        '<line x1="0" y1="755" x2="' + PW + '" y2="755" stroke="' + a + '" stroke-width="4"/>' +
        '</svg>';
    }

    var W = 1122;
    var H = 794;
    if (th.frame === 'modern_brackets') {
      return '<svg class="aw-border-svg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">' +
        '<rect width="' + W + '" height="' + H + '" fill="#ffffff"/>' +
        '<rect x="86" y="74" width="964" height="642" fill="none" stroke="' + p + '" stroke-width="3"/>' +
        '<path d="M560,18 L1106,18 L1106,542 L1048,542 L1048,74 L560,74 Z" fill="' + p + '"/>' +
        '<path d="M16,252 L74,252 L74,716 L562,716 L562,776 L16,776 Z" fill="' + p + '"/>' +
        '<polyline points="700,114 1012,114 1012,310" fill="none" stroke="' + p + '" stroke-width="14"/>' +
        '<polyline points="106,455 106,680 420,680" fill="none" stroke="' + p + '" stroke-width="14"/>' +
        '</svg>';
    }
    if (th.frame === 'sage_rounded') {
      return '<svg class="aw-border-svg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">' +
        '<rect width="' + W + '" height="' + H + '" fill="#f0fdf4"/>' +
        '<polygon points="0,0 275,0 0,185" fill="' + p + '"/>' +
        '<polygon points="1122,794 875,794 1122,565" fill="' + p + '"/>' +
        '<polygon points="1122,0 925,0 1122,190" fill="' + a + '" fill-opacity="0.35"/>' +
        '<polygon points="0,794 185,794 0,595" fill="' + a + '" fill-opacity="0.35"/>' +
        '<rect x="34" y="34" width="' + (W - 68) + '" height="' + (H - 68) + '" rx="18" fill="#ffffff" fill-opacity="0.93" stroke="' + p + '" stroke-width="3.5"/>' +
        '<rect x="64" y="64" width="' + (W - 128) + '" height="' + (H - 128) + '" rx="12" fill="none" stroke="' + a + '" stroke-width="4"/>' +
        '</svg>';
    }
    if (th.frame === 'wave_blue_filigree') {
      return '<svg class="aw-border-svg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">' +
        '<rect width="' + W + '" height="' + H + '" fill="#ffffff"/>' +
        '<path d="M0,0 L495,0 Q245,95 0,210 Z" fill="' + p + '"/>' +
        '<path d="M0,216 Q255,102 515,0" fill="none" stroke="' + a + '" stroke-width="8"/>' +
        '<path d="M1122,794 L625,794 Q885,680 1122,520 Z" fill="' + p + '"/>' +
        '<path d="M605,794 Q875,672 1122,505" fill="none" stroke="' + a + '" stroke-width="8"/>' +
        '<rect x="44" y="42" width="' + (W - 88) + '" height="' + (H - 84) + '" fill="none" stroke="' + a + '" stroke-width="3"/>' +
        '<path d="M845,42 C915,40 995,75 1078,165 C1025,115 965,90 895,95 C965,55 1030,68 1068,118" fill="none" stroke="' + a + '" stroke-width="3.2"/>' +
        '<path d="M44,630 C85,715 155,750 255,752 C185,730 135,695 108,635 C155,695 205,715 245,705" fill="none" stroke="' + a + '" stroke-width="3.2"/>' +
        '</svg>';
    }
    if (th.frame === 'wave_navy_crimson') {
      return '<svg class="aw-border-svg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">' +
        '<rect width="' + W + '" height="' + H + '" fill="#ffffff"/>' +
        '<rect x="34" y="34" width="' + (W - 68) + '" height="' + (H - 68) + '" fill="none" stroke="' + p + '" stroke-width="4"/>' +
        '<rect x="46" y="46" width="' + (W - 92) + '" height="' + (H - 92) + '" fill="none" stroke="' + p + '" stroke-width="1.8"/>' +
        '<path d="M640,0 L1122,0 L1122,295 C945,235 760,175 640,0 Z" fill="' + p + '"/>' +
        '<path d="M610,0 C735,195 935,255 1122,312 L1122,280 C935,225 760,165 642,0 Z" fill="' + a + '"/>' +
        '<path d="M0,490 C185,625 460,670 860,794 L0,794 Z" fill="' + p + '"/>' +
        '<path d="M0,468 C195,605 475,650 895,794 L835,794 C450,655 175,610 0,488 Z" fill="' + a + '"/>' +
        '</svg>';
    }
    if (th.frame === 'laurel_dual_slice') {
      return '<svg class="aw-border-svg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">' +
        '<rect width="' + W + '" height="' + H + '" fill="#ffffff"/>' +
        '<polygon points="495,0 1122,0 1122,125" fill="' + p + '"/>' +
        '<polygon points="620,0 1122,102 1122,135 555,0" fill="' + a + '"/>' +
        '<polygon points="0,665 0,794 635,794" fill="' + p + '"/>' +
        '<polygon points="0,645 585,794 655,794 0,680" fill="' + a + '"/>' +
        '<rect x="34" y="34" width="' + (W - 68) + '" height="' + (H - 68) + '" fill="none" stroke="' + a + '" stroke-width="3"/>' +
        '<rect x="44" y="44" width="' + (W - 88) + '" height="' + (H - 88) + '" fill="none" stroke="' + p + '" stroke-width="1.2"/>' +
        '</svg>';
    }
    if (th.frame === 'ribbon_sunrise') {
      return '<svg class="aw-border-svg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">' +
        '<rect width="' + W + '" height="' + H + '" fill="#fdf9ee"/>' +
        '<path d="M0,0 L285,0 C175,65 110,165 0,275 Z" fill="' + p + '"/>' +
        '<path d="M285,0 C180,68 112,168 0,282 L0,305 C128,180 198,78 312,0 Z" fill="' + a + '"/>' +
        '<path d="M0,744 C340,776 760,764 1122,708 L1122,794 L0,794 Z" fill="' + p + '"/>' +
        '<path d="M0,730 C340,762 760,748 1122,692 L1122,710 C760,766 340,778 0,746 Z" fill="' + a + '"/>' +
        '<rect x="26" y="24" width="' + (W - 52) + '" height="' + (H - 48) + '" fill="none" stroke="' + a + '" stroke-width="2.5"/>' +
        '<rect x="74" y="24" width="110" height="450" fill="' + p + '" stroke="' + a + '" stroke-width="3"/>' +
        '<polygon points="74,474 129,516 184,474 184,450 74,450" fill="' + p + '" stroke="' + a + '" stroke-width="3"/>' +
        '</svg>';
    }

    var m = 44;
    var patDef = '';
    if (th.frame === 'kbach_carved') {
      patDef = '<linearGradient id="' + uid + '_g" x1="0" y1="0" x2="1" y2="1">' +
        '<stop offset="0%" stop-color="' + p + '"/><stop offset="50%" stop-color="' + a + '"/><stop offset="100%" stop-color="' + l + '"/>' +
        '</linearGradient>' +
        '<pattern id="' + uid + '_p" width="44" height="44" patternUnits="userSpaceOnUse">' +
        '<rect width="44" height="44" fill="' + p + '" fill-opacity="0.14"/>' +
        '<path d="M22,3 C29,9 32,16 26,22 C33,19 41,22 41,31 C41,38 34,41 28,37 C25,35 23,31 22,27 C21,31 19,35 16,37 C10,41 3,38 3,31 C3,22 11,19 18,22 C12,16 15,9 22,3 Z" fill="url(#' + uid + '_g)" stroke="' + p + '" stroke-width="1.3"/>' +
        '<circle cx="22" cy="22" r="4.5" fill="' + l + '" stroke="' + p + '" stroke-width="1.2"/>' +
        '<circle cx="6" cy="6" r="2.2" fill="' + a + '"/><circle cx="38" cy="6" r="2.2" fill="' + a + '"/>' +
        '<circle cx="6" cy="38" r="2.2" fill="' + a + '"/><circle cx="38" cy="38" r="2.2" fill="' + a + '"/>' +
        '</pattern>';
    } else if (th.frame === 'kbach_gold') {
      patDef = '<pattern id="' + uid + '_p" width="42" height="42" patternUnits="userSpaceOnUse">' +
        '<rect width="42" height="42" fill="#fffdf5"/>' +
        '<path d="M21,4 C27,9 28,16 21,21 C28,17 37,20 37,28 C37,35 30,37 25,33 C22,30 22,26 21,23 C20,26 20,30 17,33 C12,37 5,35 5,28 C5,20 14,17 21,21 C14,16 15,9 21,4 Z" fill="' + l + '" stroke="' + p + '" stroke-width="1.35"/>' +
        '<path d="M4,21 C9,14 14,14 17,21 C14,28 9,28 4,21 Z" fill="none" stroke="' + a + '" stroke-width="1"/>' +
        '<path d="M38,21 C33,14 28,14 25,21 C28,28 33,28 38,21 Z" fill="none" stroke="' + a + '" stroke-width="1"/>' +
        '<circle cx="21" cy="21" r="3" fill="' + a + '"/>' +
        '</pattern>';
    } else if (th.frame === 'kbach_blue') {
      patDef = '<pattern id="' + uid + '_p" width="40" height="40" patternUnits="userSpaceOnUse">' +
        '<rect width="40" height="40" fill="#ffffff"/>' +
        '<path d="M20,3 C24,10 29,12 36,10 C32,16 33,21 37,27 C30,26 26,30 24,37 C21,31 19,31 16,37 C14,30 10,26 3,27 C7,21 8,16 4,10 C11,12 16,10 20,3 Z" fill="' + l + '" fill-opacity="0.55" stroke="' + p + '" stroke-width="1.2"/>' +
        '<circle cx="20" cy="20" r="4" fill="' + a + '" fill-opacity="0.3" stroke="' + p + '" stroke-width="1.1"/>' +
        '<circle cx="20" cy="20" r="1.6" fill="' + p + '"/>' +
        '</pattern>';
    } else if (th.frame === 'lotus_wreath') {
      patDef = '<pattern id="' + uid + '_p" width="38" height="38" patternUnits="userSpaceOnUse">' +
        '<rect width="38" height="38" fill="' + l + '" fill-opacity="0.35"/>' +
        '<path d="M19,4 C25,11 25,19 19,26 C13,19 13,11 19,4 Z" fill="' + a + '" fill-opacity="0.7" stroke="' + p + '" stroke-width="1.2"/>' +
        '<path d="M4,19 C11,13 19,13 26,19 C19,25 11,25 4,19 Z" fill="' + p + '" fill-opacity="0.22" stroke="' + p + '" stroke-width="1.1"/>' +
        '<path d="M34,19 C27,13 19,13 12,19 C19,25 27,25 34,19 Z" fill="' + p + '" fill-opacity="0.22" stroke="' + p + '" stroke-width="1.1"/>' +
        '<circle cx="19" cy="19" r="3.2" fill="#fff" stroke="' + p + '" stroke-width="1.3"/>' +
        '</pattern>';
    } else if (th.frame === 'guilloche_wave') {
      patDef = '<pattern id="' + uid + '_p" width="36" height="36" patternUnits="userSpaceOnUse">' +
        '<rect width="36" height="36" fill="' + l + '" fill-opacity="0.32"/>' +
        '<circle cx="18" cy="18" r="14" fill="none" stroke="' + p + '" stroke-width="1.1"/>' +
        '<circle cx="0" cy="18" r="14" fill="none" stroke="' + a + '" stroke-width="1"/>' +
        '<circle cx="36" cy="18" r="14" fill="none" stroke="' + a + '" stroke-width="1"/>' +
        '<circle cx="18" cy="0" r="14" fill="none" stroke="' + a + '" stroke-width="1"/>' +
        '<circle cx="18" cy="36" r="14" fill="none" stroke="' + a + '" stroke-width="1"/>' +
        '<circle cx="18" cy="18" r="3" fill="' + p + '"/>' +
        '</pattern>';
    } else if (th.frame === 'diamond_ribbon') {
      patDef = '<pattern id="' + uid + '_p" width="36" height="36" patternUnits="userSpaceOnUse">' +
        '<rect width="36" height="36" fill="' + l + '" fill-opacity="0.45"/>' +
        '<polygon points="18,2 34,18 18,34 2,18" fill="' + a + '" fill-opacity="0.4" stroke="' + p + '" stroke-width="1.4"/>' +
        '<polygon points="18,9 27,18 18,27 9,18" fill="#ffffff" stroke="' + a + '" stroke-width="1.2"/>' +
        '<circle cx="18" cy="18" r="2.6" fill="' + p + '"/>' +
        '</pattern>';
    } else {
      // royal_corners
      patDef = '<pattern id="' + uid + '_p" width="34" height="34" patternUnits="userSpaceOnUse">' +
        '<rect width="34" height="34" fill="' + p + '"/>' +
        '<rect x="5" y="5" width="24" height="24" fill="none" stroke="' + a + '" stroke-width="1.4"/>' +
        '<polygon points="17,7 27,17 17,27 7,17" fill="' + a + '" fill-opacity="0.35" stroke="' + l + '" stroke-width="1"/>' +
        '</pattern>';
    }

    function cornerMedallion(cx, cy) {
      return '<g transform="translate(' + cx + ',' + cy + ')">' +
        '<rect x="-24" y="-24" width="48" height="48" rx="8" fill="' + p + '" stroke="' + l + '" stroke-width="2"/>' +
        '<polygon points="0,-20 6,-6 20,0 6,6 0,20 -6,6 -20,0 -6,-6" fill="' + a + '" stroke="' + l + '" stroke-width="1.2"/>' +
        '<circle cx="0" cy="0" r="6" fill="' + l + '" stroke="' + p + '" stroke-width="1.5"/>' +
        '</g>';
    }

    return '<svg class="aw-border-svg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">' +
      '<defs>' + patDef + '</defs>' +
      '<rect x="0" y="0" width="' + W + '" height="' + m + '" fill="url(#' + uid + '_p)"/>' +
      '<rect x="0" y="' + (H - m) + '" width="' + W + '" height="' + m + '" fill="url(#' + uid + '_p)"/>' +
      '<rect x="0" y="' + m + '" width="' + m + '" height="' + (H - m * 2) + '" fill="url(#' + uid + '_p)"/>' +
      '<rect x="' + (W - m) + '" y="' + m + '" width="' + m + '" height="' + (H - m * 2) + '" fill="url(#' + uid + '_p)"/>' +
      '<rect x="2" y="2" width="' + (W - 4) + '" height="' + (H - 4) + '" fill="none" stroke="' + p + '" stroke-width="3"/>' +
      '<rect x="' + m + '" y="' + m + '" width="' + (W - m * 2) + '" height="' + (H - m * 2) + '" fill="none" stroke="' + a + '" stroke-width="2.2"/>' +
      cornerMedallion(22, 22) + cornerMedallion(W - 22, 22) + cornerMedallion(22, H - 22) + cornerMedallion(W - 22, H - 22) +
      '</svg>';
  }

  function getAwardPeriodPhrase(mode) {
    if (mode === 'sem1') return 'ប្រចាំ ឆមាសទី ១';
    if (mode === 'sem2') return 'ប្រចាំ ឆមាសទី ២';
    if (mode === 'annual') return 'ប្រចាំឆ្នាំ';
    var p = (appState.gradingConfig.periods || []).find(function (item) { return item.id === mode; });
    if (p && p.type === 'month') return 'ប្រចាំ ខែ ' + p.name;
    if (p) return 'ប្រចាំ ' + p.name;
    return 'ប្រចាំឆ្នាំ';
  }

  function buildAwardDirectorBoxHtml(sc) {
    var showMedia = sc.showStampOnPrint !== false;
    var hasSig = showMedia && Boolean(sc.signatureImage);
    var hasStamp = showMedia && Boolean(sc.stampImage);
    var stampHtml = hasStamp ? '<img class="stamp-overlay-img" src="' + esc(sc.stampImage) + '" alt="ត្រាសាលា" />' : '';
    var sigHtml = hasSig ? '<img class="sig-overlay-img" src="' + esc(sc.signatureImage) + '" alt="ហត្ថលេខានាយក" />' : '';
    var agreeText = (sc.awardLeftAgreeText && sc.awardLeftAgreeText.trim()) ? sc.awardLeftAgreeText.trim() : 'បានឃើញ និងឯកភាព';
    var roleText = (sc.awardLeftRoleText && sc.awardLeftRoleText.trim()) ? sc.awardLeftRoleText.trim() : (sc.directorTitle || 'នាយក/នាយិកាសាលា');
    var nameText = (sc.awardLeftNameText && sc.awardLeftNameText.trim()) ? sc.awardLeftNameText.trim() : (sc.directorName || '................................');
    var posMode = sc.namePosition || 'beside';
    var isBeside = posMode === 'beside' && (hasSig || hasStamp);
    var nameCls = isBeside ? 'sig-person-name is-beside' : 'sig-person-name';

    return '<div class="sign-box">' +
      '<div>' + esc(agreeText) + '</div>' +
      '<div class="sig-block-wrap' + (isBeside ? ' has-name-beside' : '') + '">' +
      '<div class="signature-title">' + esc(roleText) + '</div>' +
      '<div class="signature-space" style="min-height:56px;">' + sigHtml + '</div>' +
      '<div class="' + nameCls + '">' + esc(nameText) + '</div>' +
      stampHtml +
      '</div></div>';
  }

  function buildAwardDateHtml(sc, overrideIso) {
    if (sc.awardCustomDateLines && sc.awardCustomDateLines.trim()) {
      var customLines = String(sc.awardCustomDateLines).split(/\r?\n/).filter(function (ln) { return ln.trim(); });
      return '<div class="kh-date-lines">' + customLines.map(function (ln) {
        return '<div>' + esc(ln.trim()) + '</div>';
      }).join('') + '</div>';
    }
    var effectiveSc = sc;
    if (sc.awardPlaceText && sc.awardPlaceText.trim()) {
      effectiveSc = Object.assign({}, sc, { placeName: sc.awardPlaceText.trim() });
    }
    return getEffectivePrintDateHtml(effectiveSc, overrideIso);
  }

  function attachPreviewDragHandlers(container, outerSelector, dragSpec, onAfterDrag) {
    var tracker = { justDragged: false };
    container.querySelectorAll('[data-aw-drag]').forEach(function (el) {
      el.addEventListener('mousedown', function (ev) {
        if (ev.button !== 0) return;
        var key = el.getAttribute('data-aw-drag');
        var spec = dragSpec[key];
        if (!spec) return;
        ev.preventDefault();
        ev.stopPropagation();
        var outerEl = el.closest(outerSelector);
        if (!outerEl) return;
        var startMouseX = ev.clientX;
        var startMouseY = ev.clientY;
        var baseX = Number((appState.school && appState.school[spec.xProp]) || 0);
        var baseY = Number((appState.school && appState.school[spec.yProp]) || 0);
        var minX = spec.minX !== undefined ? spec.minX : -220;
        var maxX = spec.maxX !== undefined ? spec.maxX : 220;
        var minY = spec.minY !== undefined ? spec.minY : -160;
        var maxY = spec.maxY !== undefined ? spec.maxY : 160;
        var moved = false;

        function onMove(mv) {
          var dx = Math.round(mv.clientX - startMouseX);
          var dy = Math.round(mv.clientY - startMouseY);
          if (!moved && (Math.abs(dx) > 4 || Math.abs(dy) > 4)) moved = true;
          if (!moved) return;
          var nx = Math.max(minX, Math.min(maxX, baseX + dx));
          var ny = Math.max(minY, Math.min(maxY, baseY + dy));
          if (!appState.school) appState.school = {};
          appState.school[spec.xProp] = nx;
          appState.school[spec.yProp] = ny;
          outerEl.style.setProperty(spec.xVar, nx + 'px');
          outerEl.style.setProperty(spec.yVar, ny + 'px');
          if (spec.xRng) {
            var xr = document.getElementById(spec.xRng);
            var xv = document.getElementById(spec.xVal);
            if (xr) xr.value = nx;
            if (xv) xv.textContent = nx + 'px';
          }
          if (spec.yRng) {
            var yr = document.getElementById(spec.yRng);
            var yv = document.getElementById(spec.yVal);
            if (yr) yr.value = ny;
            if (yv) yv.textContent = ny + 'px';
          }
        }

        function onUp() {
          document.removeEventListener('mousemove', onMove);
          document.removeEventListener('mouseup', onUp);
          if (moved) {
            tracker.justDragged = true;
            setTimeout(function () { tracker.justDragged = false; }, 120);
            if (onAfterDrag) onAfterDrag();
          }
        }

        document.addEventListener('mousemove', onMove);
        document.addEventListener('mouseup', onUp);
      });
    });
    return tracker;
  }

  function buildAwardSignRowHtml(sc, rightRoleText, rightNameText, rightSigGap, mvCls, dragTitle, forPrint, extraStyle) {
    return '<div class="aw-sign-row"' + (extraStyle || '') + '>' +
      '<div class="aw-left-sig-wrap' + mvCls + '"' + (!forPrint ? ' data-aw-drag="leftSig"' + dragTitle : '') + '>' +
      buildAwardDirectorBoxHtml(sc) +
      '</div>' +
      '<div class="sign-box aw-right-sig-wrap' + mvCls + '"' + (!forPrint ? ' data-aw-drag="rightSig"' + dragTitle : '') + '>' +
      buildAwardDateHtml(sc, uiState.printDateOverride) +
      '<div class="signature-title">' + esc(rightRoleText) + '</div>' +
      '<div class="sign-space" style="height:' + rightSigGap + 'px;"></div>' +
      '<div class="sig-person-name"><strong>' + esc(rightNameText) + '</strong></div>' +
      '</div></div>';
  }

  function buildAwardCertificateHtml(year, cls, row, mode, forPrint, singleOverrides) {
    var sc = appState.school || {};
    var th = getAwardTheme(sc.awardTheme || 'aw_kbach_orange');
    var tFont = sc.awardTitleFont || HONOR_FONT_CHOICES[0].val;
    var bFont = sc.awardBodyFont || HONOR_FONT_CHOICES[6].val;
    var logoSize = Number(sc.awardLogoSize) || 66;
    var logoX = Number(sc.awardLogoX) || 0;
    var logoY = Number(sc.awardLogoY) || 0;
    var metaX = Number(sc.awardMetaX) || 0;
    var metaY = Number(sc.awardMetaY) || 0;
    var kingdomX = Number(sc.awardKingdomX) || 0;
    var kingdomY = Number(sc.awardKingdomY) || 0;
    var titleSize = Number(sc.awardTitleSize) || 33;
    var titleX = Number(sc.awardTitleX) || 0;
    var titleY = Number(sc.awardTitleY) || 0;
    var bodySize = Number(sc.awardBodySize) || 16.5;
    var bodyX = Number(sc.awardBodyX) || 0;
    var bodyY = Number(sc.awardBodyY) || 0;
    var leftSigX = Number(sc.awardLeftSigX) || 0;
    var leftSigY = Number(sc.awardLeftSigY) || 0;
    var rightSigX = Number(sc.awardRightSigX) || 0;
    var rightSigY = Number(sc.awardRightSigY) || 0;
    var rightSigGap = sc.awardRightSigGap !== undefined ? Number(sc.awardRightSigGap) : 48;
    var signY = Number(sc.awardSignY) || 0;
    var stuPhotoSize = Number(sc.awardStuPhotoSize) || 128;
    var stuPhotoX = Number(sc.awardStuPhotoX) || 0;
    var stuPhotoY = Number(sc.awardStuPhotoY) || 0;

    var wrapCls = (forPrint ? 'paper-sheet award-cert-sheet' : 'award-cert-sheet') + (th.portrait ? ' is-portrait' : '');
    var outerCls = 'award-cert-outer' + (th.innerDouble ? ' has-inner-double' : '') + (th.portrait ? ' is-portrait' : '') + (th.frame === 'ribbon_sunrise' ? ' is-ribbon-sunrise' : '');
    var styleVars = '--aw-bg:' + th.bg + ';--aw-ink:' + th.ink + ';--aw-title-color:' + th.titleColor +
      ';--aw-hl-color:' + th.hl + ';--aw-inner-border:' + th.innerBorder +
      ';--aw-title-font:' + tFont + ';--aw-body-font:' + bFont +
      ';--aw-logo-size:' + logoSize + 'px;--aw-logo-x:' + logoX + 'px;--aw-logo-y:' + logoY + 'px' +
      ';--aw-meta-x:' + metaX + 'px;--aw-meta-y:' + metaY + 'px' +
      ';--aw-kingdom-x:' + kingdomX + 'px;--aw-kingdom-y:' + kingdomY + 'px' +
      ';--aw-title-size:' + titleSize + 'px;--aw-title-x:' + titleX + 'px;--aw-title-y:' + titleY + 'px' +
      ';--aw-body-size:' + bodySize + 'px;--aw-body-x:' + bodyX + 'px;--aw-body-y:' + bodyY + 'px' +
      ';--aw-lsig-x:' + leftSigX + 'px;--aw-lsig-y:' + leftSigY + 'px' +
      ';--aw-rsig-x:' + rightSigX + 'px;--aw-rsig-y:' + rightSigY + 'px' +
      ';--aw-sign-y:' + signY + 'px' +
      ';--aw-stuphoto-size:' + stuPhotoSize + 'px;--aw-stuphoto-x:' + stuPhotoX + 'px;--aw-stuphoto-y:' + stuPhotoY + 'px;';

    var dragTitle = !forPrint ? ' title="ចាប់ទាញដើម្បីប្ដូរទីតាំង"' : '';
    var mvCls = !forPrint ? ' aw-movable' : '';
    var logoPosMode = sc.awardLogoPos || 'auto';
    var useTopCenter = logoPosMode === 'top_center' || (logoPosMode === 'auto' && th.topCenterCrest);
    var logoSrc = sc.awardLogoImg || 'attendance/cover_emblem.png';
    var topCrestHtml = (!sc.awardLogoHide && useTopCenter)
      ? '<div class="aw-top-crest-center' + mvCls + '"' + (!forPrint ? ' data-aw-drag="logo" data-aw-logo-click="1" title="ចុចដើម្បីប្ដូរ Logo ឬចាប់ទាញដើម្បីរំកិលទីតាំង"' : '') + '><img src="' + esc(logoSrc) + '" alt="Logo" onerror="this.style.display=\'none\'"></div>'
      : '';
    var leftCrestHtml = (!sc.awardLogoHide && !useTopCenter)
      ? '<div class="aw-left-crest' + mvCls + '"' + (!forPrint ? ' data-aw-drag="logo" data-aw-logo-click="1" title="ចុចដើម្បីប្ដូរ Logo ឬចាប់ទាញដើម្បីរំកិលទីតាំង"' : '') + '><img src="' + esc(logoSrc) + '" alt="Logo" onerror="this.style.display=\'none\'"></div>'
      : '';

    var ov = singleOverrides || {};
    var stu = (row && row.student) || { name: '................................', gender: 'M' };
    var stuNameVal = (ov.name && ov.name.trim()) ? ov.name.trim() : stu.name;
    var stuGenderCode = (ov.gender && ov.gender !== 'auto') ? ov.gender : stu.gender;
    var genderLabel = stuGenderCode === 'F' ? 'ស្រី' : 'ប្រុស';
    var defaultClassName = cls ? String(cls.name || '').replace(/^ថ្នាក់ទី\s*/, '').trim() : '......';
    var rawClassName = (ov.className && ov.className.trim()) ? ov.className.trim() : defaultClassName;
    var rankVal = (ov.rank && String(ov.rank).trim())
      ? String(ov.rank).trim()
      : (row && row.rank ? Defaults.toKhmerDigits(row.rank) : '......');

    var districtText = (sc.awardDistrictText && sc.awardDistrictText.trim()) ? sc.awardDistrictText.trim() : sc.district;
    var schoolNameClean = (sc.awardSchoolText && sc.awardSchoolText.trim()) ? sc.awardSchoolText.trim() : String(sc.schoolName || 'សាលាបឋមសិក្សា').trim();
    var docNoText = (sc.awardDocNo && sc.awardDocNo.trim()) ? sc.awardDocNo.trim() : '........................';
    var mainTitleText = (sc.awardMainTitle && sc.awardMainTitle.trim()) ? sc.awardMainTitle.trim() : 'ប័ណ្ណសរសើរ';

    var dirTitleRaw = String(sc.directorTitle || '');
    var dirPrefix = (dirTitleRaw.indexOf('នាយិកា') !== -1 && dirTitleRaw.indexOf('នាយក') === -1) ? 'នាយិកា' : 'នាយក';
    var defaultIssuer = schoolNameClean.indexOf('សាលា') === 0 ? (dirPrefix + schoolNameClean) : (dirPrefix + ' ' + schoolNameClean);
    var issuerText = (sc.awardIssuerText && sc.awardIssuerText.trim()) ? sc.awardIssuerText.trim() : defaultIssuer;

    var introText = (sc.awardBodyIntro && sc.awardBodyIntro.trim()) ? sc.awardBodyIntro.trim() : 'អបអរសាទរនិងកោតសរសើរចំពោះសិស្សឈ្មោះ';
    var citationText = (sc.awardCitationText && sc.awardCitationText.trim()) ? sc.awardCitationText.trim() : 'ដែលរៀនបានលទ្ធផលល្អ និងសីលធម៌ល្អ ហើយទទួលបានចំណាត់ថ្នាក់លេខ';
    var periodPhrase = (sc.awardPeriodText && sc.awardPeriodText.trim()) ? sc.awardPeriodText.trim() : getAwardPeriodPhrase(mode);
    var yearText = (sc.awardYearText && sc.awardYearText.trim()) ? sc.awardYearText.trim() : year.label;
    var rightRoleText = (sc.awardRightRoleText && sc.awardRightRoleText.trim()) ? sc.awardRightRoleText.trim() : 'គ្រូប្រចាំថ្នាក់';
    var rightNameText = (sc.awardRightNameText && sc.awardRightNameText.trim()) ? sc.awardRightNameText.trim() : ((cls && cls.teacher) || '................................');
    var galaBadgeText = (sc.awardGalaBadgeText && sc.awardGalaBadgeText.trim()) ? sc.awardGalaBadgeText.trim() : '✦ ស្នាដៃឆ្នើមប្រចាំឆ្នាំ ✦';

    if (th.frame === 'portrait_gala') {
      // Portrait Design 1 (Image 7): Midnight navy starry frame + graduation cap crown + inner gold-bordered panel + gold footer banner
      var capCrownSvg = '<svg viewBox="0 0 240 88" width="210" height="78" aria-hidden="true">' +
        '<path d="M55,75 C32,58 28,32 45,14 C40,36 46,56 68,68" fill="none" stroke="#eab308" stroke-width="3" stroke-linecap="round"/>' +
        '<path d="M185,75 C208,58 212,32 195,14 C200,36 194,56 172,68" fill="none" stroke="#eab308" stroke-width="3" stroke-linecap="round"/>' +
        '<polygon points="120,8 176,26 120,44 64,26" fill="#0f172a" stroke="#eab308" stroke-width="2"/>' +
        '<path d="M84,32 L84,52 Q120,62 156,52 L156,32" fill="#1e293b" stroke="#eab308" stroke-width="1.5"/>' +
        '<rect x="78" y="60" width="84" height="16" rx="8" fill="#fef3c7" stroke="#eab308" stroke-width="2"/>' +
        '<polygon points="108,56 132,56 125,78 120,72 115,78" fill="#eab308"/>' +
        '</svg>';

      return '<div class="' + wrapCls + '"><div class="' + outerCls + '" style="' + styleVars + '">' +
        buildAwardBorderSvg(th) +
        '<div class="aw-p-crown-wrap">' + capCrownSvg + '</div>' +
        '<div style="text-align:center;color:#fef08a;font-family:var(--aw-title-font);font-size:17px;margin-bottom:8px;position:relative;z-index:3;">' + esc(galaBadgeText) + '</div>' +
        '<div class="aw-p-panel-card">' +
        '<svg class="aw-decor-overlay" viewBox="0 0 680 760" preserveAspectRatio="none" aria-hidden="true">' +
        '<path d="M0,0 L285,0 Q135,90 0,185 Z" fill="#081b3d"/><path d="M0,188 Q145,92 300,0" fill="none" stroke="#d4a017" stroke-width="7"/>' +
        '<path d="M680,760 L395,760 Q545,670 680,575 Z" fill="#081b3d"/><path d="M380,760 Q535,668 680,572" fill="none" stroke="#d4a017" stroke-width="7"/>' +
        '</svg>' +
        '<div style="position:relative;z-index:2;display:flex;justify-content:space-between;align-items:flex-start;">' +
        '<div class="aw-meta-left" style="min-width:190px;">' + leftCrestHtml +
        '<div class="aw-meta-lines' + mvCls + '" style="font-size:12px;"' + (!forPrint ? ' data-aw-drag="meta"' + dragTitle : '') + '><div>' + esc(districtText) + '</div><div><strong>' + esc(schoolNameClean) + '</strong></div><div>លេខ៖ ' + esc(docNoText) + '</div></div></div>' +
        '<div class="aw-kingdom-right' + mvCls + '" style="min-width:210px;"' + (!forPrint ? ' data-aw-drag="kingdom"' + dragTitle : '') + '>' +
        '<div class="aw-kingdom-main" style="font-size:13.5px;">ព្រះរាជាណាចក្រកម្ពុជា</div>' +
        '<div class="aw-kingdom-motto" style="font-size:12.5px;">ជាតិ&nbsp;&nbsp;សាសនា&nbsp;&nbsp;ព្រះមហាក្សត្រ</div>' +
        '</div></div>' +
        '<div class="aw-center-hero' + mvCls + '" style="position:relative;z-index:2;margin:8px 0;"' + (!forPrint ? ' data-aw-drag="hero"' + dragTitle : '') + '>' +
        '<div class="aw-main-title" style="color:#081b3d;">' + esc(mainTitleText) + '</div>' +
        '<div class="aw-issuer-line" style="font-size:15px;">' + esc(issuerText) + '</div>' +
        '</div>' +
        '<div class="aw-body-para' + mvCls + '" style="position:relative;z-index:2;"' + (!forPrint ? ' data-aw-drag="body"' + dragTitle : '') + '>' +
        esc(introText) + '<br><span class="aw-hl aw-hl-name" style="font-size:21px;color:#b45309;">' + esc(stuNameVal) + '</span> ' +
        'ភេទ <span class="aw-hl">' + esc(genderLabel) + '</span><br>' +
        'រៀនថ្នាក់ទី <span class="aw-hl">' + esc(rawClassName) + '</span> ' + esc(citationText) + ' ' +
        '<span class="aw-hl">' + esc(rankVal) + '</span> <span class="aw-hl">' + esc(periodPhrase) + '</span><br>' +
        'សម្រាប់ឆ្នាំសិក្សា <strong>' + esc(yearText) + '</strong> ។' +
        '</div>' +
        buildAwardSignRowHtml(sc, rightRoleText, rightNameText, rightSigGap, mvCls, dragTitle, forPrint, ' style="position:relative;z-index:2;"') +
        '</div>' +
        '<div style="text-align:center;margin-top:12px;position:relative;z-index:3;">' +
        '<span style="display:inline-block;background:linear-gradient(90deg,#b45309,#facc15,#b45309);color:#0f172a;font-weight:800;padding:5px 26px;border-radius:6px;font-size:13px;font-family:var(--aw-title-font);">' + esc(schoolNameClean + ' • ' + yearText) + '</span>' +
        '</div></div></div>';
    }

    if (th.frame === 'portrait_floral_photo') {
      // Portrait Design 2 (Image 8): Royal blue floral frame + white panel + overlapping emblem & school ribbon + centered Student Photo circle + Rank badge
      var stuPhotoImgHtml = (row && row.student && row.student.photo)
        ? '<img src="' + esc(row.student.photo) + '" alt="' + esc(stuNameVal) + '">'
        : '<div style="text-align:center;color:#64748b;font-size:12px;padding:8px;">📷 ចុចដាក់រូបសិស្ស<br><small>(៣×៤)</small></div>';
      var stuPhotoClickAttr = !forPrint ? ' data-aw-drag="stuPhoto" data-aw-stu-photo="1" title="ចុចដើម្បីដាក់រូបថត ឬចាប់ទាញដើម្បីរំកិលទីតាំង"' : '';

      return '<div class="' + wrapCls + '"><div class="' + outerCls + '" style="' + styleVars + '">' +
        buildAwardBorderSvg(th) +
        topCrestHtml +
        '<div style="flex:1;background:#ffffff;border:3px solid #d4a017;outline:1.5px solid #c59b38;outline-offset:-8px;padding:24px 28px 20px;display:flex;flex-direction:column;justify-content:space-between;position:relative;z-index:2;">' +
        '<div class="aw-meta-lines' + mvCls + '" style="text-align:center;margin-top:16px;"' + (!forPrint ? ' data-aw-drag="meta"' + dragTitle : '') + '>' +
        '<div style="display:inline-block;background:linear-gradient(90deg,#f8fafc,#fef3c7,#f8fafc);border:1.5px solid #d4a017;border-radius:999px;padding:4px 24px;font-family:var(--aw-title-font);font-size:13.5px;color:#0a3a82;font-weight:700;">' + esc(schoolNameClean) + '</div>' +
        '<div style="font-size:11.5px;color:#475569;margin-top:3px;">' + esc(districtText + ' • លេខ៖ ' + docNoText) + '</div>' +
        '</div>' +

        '<div class="aw-center-hero' + mvCls + '" style="margin:4px 0;"' + (!forPrint ? ' data-aw-drag="hero"' + dragTitle : '') + '>' +
        '<div class="aw-kingdom-right' + mvCls + '" style="text-align:center;font-family:var(--aw-title-font);font-size:13px;color:#1e3a8a;"' + (!forPrint ? ' data-aw-drag="kingdom"' + dragTitle : '') + '>ព្រះរាជាណាចក្រកម្ពុជា • ជាតិ សាសនា ព្រះមហាក្សត្រ</div>' +
        '<div class="aw-main-title" style="margin-top:4px;color:#dc2626;">' + esc(mainTitleText) + '</div>' +
        '<div class="aw-issuer-line" style="font-size:14.5px;">' + esc(issuerText) + '</div>' +
        '</div>' +

        '<div class="aw-body-para' + mvCls + '" style="margin-top:0;"' + (!forPrint ? ' data-aw-drag="body"' + dragTitle : '') + '>' +
        esc(introText) + ' <span class="aw-hl aw-hl-name">' + esc(stuNameVal) + '</span> ភេទ <span class="aw-hl">' + esc(genderLabel) + '</span><br>' +
        'រៀនថ្នាក់ទី <span class="aw-hl">' + esc(rawClassName) + '</span> ' + esc(citationText) + ' <span class="aw-hl">' + esc(rankVal) + '</span> <span class="aw-hl">' + esc(periodPhrase) + '</span><br>' +
        'សម្រាប់ឆ្នាំសិក្សា <strong>' + esc(yearText) + '</strong> ។' +
        '</div>' +

        '<div class="aw-p-stu-photo-wrap' + mvCls + '"' + stuPhotoClickAttr + '>' +
        '<div class="aw-p-stu-photo-inner">' + stuPhotoImgHtml + '</div>' +
        '<div class="aw-p-rank-seal" title="ចំណាត់ថ្នាក់">' + esc(rankVal) + '</div>' +
        '</div>' +

        buildAwardSignRowHtml(sc, rightRoleText, rightNameText, rightSigGap, mvCls, dragTitle, forPrint, ' style="margin-top:12px;position:relative;z-index:2;"') +
        '</div>' +
        '<div style="text-align:center;color:#e0f2fe;font-size:11px;font-weight:700;margin-top:6px;position:relative;z-index:2;">' + esc(schoolNameClean + ' • ' + districtText) + '</div>' +
        '</div></div>';
    }

    var cornerDecorBadgeHtml = '';
    if (th.frame === 'wave_blue_filigree') {
      cornerDecorBadgeHtml = '<div style="position:absolute;top:24px;left:28px;z-index:3;">' + buildAwardSealSvg('#1d4ed8', '#0284c7', Defaults.toKhmerDigits(row && row.rank ? row.rank : 1)) + '</div>';
    } else if (th.frame === 'wave_navy_crimson') {
      cornerDecorBadgeHtml = '<div style="position:absolute;top:24px;right:28px;z-index:3;">' + buildAwardSealSvg('#b91c1c', '#991b1b', Defaults.toKhmerDigits(row && row.rank ? row.rank : 1)) + '</div>';
    } else if (th.frame === 'laurel_dual_slice') {
      cornerDecorBadgeHtml = '<div style="position:absolute;top:42px;left:24px;z-index:3;">' + buildAwardSealSvg('#d97706', '#b45309', '★') + '</div>';
    } else if (th.frame === 'modern_brackets' || th.frame === 'sage_rounded') {
      cornerDecorBadgeHtml = '<div style="position:absolute;bottom:24px;left:50%;transform:translateX(-50%);z-index:3;">' + buildAwardSealSvg('#ca8a04', '#b45309', '★') + '</div>';
    }

    var extraFramePadding = th.frame === 'ribbon_sunrise' ? ' style="padding:10px 26px 26px 142px;"' : '';
    var titleBadgeWrapStart = th.frame === 'ribbon_sunrise'
      ? '<div style="display:inline-block;background:linear-gradient(135deg,#0b2545,#1e3a8a);padding:7px 42px 9px;border-radius:7px;border:2px solid #d4a017;box-shadow:0 4px 10px rgba(0,0,0,0.18);">'
      : '';
    var titleBadgeWrapEnd = th.frame === 'ribbon_sunrise' ? '</div>' : '';

    return '<div class="' + wrapCls + '"><div class="' + outerCls + '" style="' + styleVars + '">' +
      buildAwardBorderSvg(th) +
      cornerDecorBadgeHtml +
      topCrestHtml +
      '<div class="aw-inner-frame"' + extraFramePadding + '>' +
      '<div class="aw-header-row">' +
      '<div class="aw-meta-left">' +
      leftCrestHtml +
      '<div class="aw-meta-lines' + mvCls + '"' + (!forPrint ? ' data-aw-drag="meta"' + dragTitle : '') + '>' +
      '<div>' + esc(districtText) + '</div>' +
      '<div><strong>' + esc(schoolNameClean) + '</strong></div>' +
      '<div>លេខ៖ ' + esc(docNoText) + '</div>' +
      '</div></div>' +
      '<div class="aw-kingdom-right' + mvCls + '"' + (!forPrint ? ' data-aw-drag="kingdom"' + dragTitle : '') + '>' +
      '<div class="aw-kingdom-main">ព្រះរាជាណាចក្រកម្ពុជា</div>' +
      '<div class="aw-kingdom-motto">ជាតិ&nbsp;&nbsp;&nbsp;សាសនា&nbsp;&nbsp;&nbsp;ព្រះមហាក្សត្រ</div>' +
      '<div class="kh-ornament" aria-hidden="true">' +
      '<svg viewBox="0 0 220 18" width="165" height="14">' +
      '<line x1="8" y1="9" x2="72" y2="9" stroke="' + th.ink + '" stroke-width="1.2"/>' +
      '<circle cx="75" cy="9" r="1.5" fill="' + th.ink + '"/>' +
      '<path d="M81,9 C84,4 89,4 91,9 C89,14 84,14 81,9 Z" fill="none" stroke="' + th.ink + '" stroke-width="1.15"/>' +
      '<path d="M96,9 L103,3 L110,9 L103,15 Z" fill="none" stroke="' + th.ink + '" stroke-width="1.2"/>' +
      '<path d="M110,9 L117,3 L124,9 L117,15 Z" fill="none" stroke="' + th.ink + '" stroke-width="1.2"/>' +
      '<circle cx="110" cy="9" r="2.2" fill="' + th.ink + '"/>' +
      '<path d="M129,9 C131,4 136,4 139,9 C136,14 131,14 129,9 Z" fill="none" stroke="' + th.ink + '" stroke-width="1.15"/>' +
      '<circle cx="145" cy="9" r="1.5" fill="' + th.ink + '"/>' +
      '<line x1="148" y1="9" x2="212" y2="9" stroke="' + th.ink + '" stroke-width="1.2"/>' +
      '</svg></div></div>' +
      '</div>' +

      '<div class="aw-center-hero' + mvCls + '"' + (!forPrint ? ' data-aw-drag="hero"' + dragTitle : '') + '>' +
      titleBadgeWrapStart + '<div class="aw-main-title">' + esc(mainTitleText) + '</div>' + titleBadgeWrapEnd +
      '<div class="aw-issuer-line">' + esc(issuerText) + '</div>' +
      '</div>' +

      '<div class="aw-body-para' + mvCls + '"' + (!forPrint ? ' data-aw-drag="body"' + dragTitle : '') + '>' +
      esc(introText) + ' <span class="aw-hl aw-hl-name">' + esc(stuNameVal) + '</span> ' +
      'ភេទ <span class="aw-hl">' + esc(genderLabel) + '</span><br>' +
      'រៀនថ្នាក់ទី <span class="aw-hl">' + esc(rawClassName) + '</span> ' +
      esc(citationText) + ' <span class="aw-hl">' + esc(rankVal) + '</span> ' +
      '<span class="aw-hl">' + esc(periodPhrase) + '</span><br>' +
      'សម្រាប់ឆ្នាំសិក្សា <span style="font-weight:700;">' + esc(yearText) + '</span> ។' +
      '</div>' +

      buildAwardSignRowHtml(sc, rightRoleText, rightNameText, rightSigGap, mvCls, dragTitle, forPrint, '') +
      '</div></div></div>';
  }

  function renderAwardView(container) {
    var year = activeYear();
    var sc = appState.school || {};
    var classId = uiState.selectedClassId;
    var mode = uiState.resultMode;
    var cls = year.classes.find(function (c) { return c.id === classId; });
    var ranking = classId ? Calc.buildClassRanking(year, classId, mode, appState.gradingConfig) : null;

    var sortedRows = ranking ? ranking.rows.slice().sort(function (a, b) {
      if (a.rank === null && b.rank === null) return String(a.student.code || '').localeCompare(String(b.student.code || ''), 'km');
      if (a.rank === null) return 1;
      if (b.rank === null) return -1;
      if (a.rank !== b.rank) return a.rank - b.rank;
      return String(a.student.code || '').localeCompare(String(b.student.code || ''), 'km');
    }) : [];

    var selectedRow = sortedRows.find(function (r) { return r.student.id === uiState.awardStudentId; }) || sortedRows[0] || null;
    if (selectedRow) uiState.awardStudentId = selectedRow.student.id;

    var currentTheme = sc.awardTheme || 'aw_kbach_orange';
    var curTitleFont = sc.awardTitleFont || HONOR_FONT_CHOICES[0].val;
    var curBodyFont = sc.awardBodyFont || HONOR_FONT_CHOICES[6].val;
    var batchTopN = Number(uiState.awardBatchTopN) || 5;
    var edOpen = uiState.awardEditorOpen !== false;
    var edTab = uiState.awardEditorTab === 'layout' ? 'layout' : 'content';
    var orientFilter = uiState.awardOrientFilter || 'all';
    var filteredAwardThemes = AWARD_THEMES.filter(function (t) {
      if (orientFilter === 'portrait') return Boolean(t.portrait);
      if (orientFilter === 'landscape') return !t.portrait;
      return true;
    });
    var activeAwTheme = getAwardTheme(currentTheme);
    var isPortraitMode = Boolean(activeAwTheme.portrait);

    function getSingleOverrides() {
      return {
        name: uiState.awardStuNameOverride || '',
        gender: uiState.awardStuGenderOverride || 'auto',
        className: uiState.awardClassOverride || '',
        rank: uiState.awardRankOverride || ''
      };
    }

    var html = '<div class="card">' +
      '<div class="toolbar">' +
      '<div class="field"><label>ថ្នាក់រៀន</label><select id="awClassSel">' + buildClassOptionsHtml(classId) + '</select></div>' +
      '<div class="field"><label>ប្រភេទលទ្ធផល</label><select id="awModeSel">' + buildPeriodOptionsHtml(mode, true) + '</select></div>' +
      '<div class="field"><label>ជ្រើសរើសសិស្ស</label><select id="awStuSel">' +
      (sortedRows.length
        ? sortedRows.map(function (r) {
            var rkTxt = r.rank ? ('លេខ ' + Defaults.toKhmerDigits(r.rank) + ' — ') : '';
            return '<option value="' + esc(r.student.id) + '"' + (selectedRow && r.student.id === selectedRow.student.id ? ' selected' : '') + '>' +
              esc(rkTxt + r.student.name) + '</option>';
          }).join('')
        : '<option value="">-- គ្មានសិស្ស --</option>') +
      '</select></div>' +
      '<div class="field"><label>ម៉ូតបណ្ណសរសើរ (២៨ ម៉ូត)</label><select id="awThemeSel">' +
      AWARD_THEMES.map(function (t) {
        return '<option value="' + esc(t.id) + '"' + (t.id === currentTheme ? ' selected' : '') + '>' + esc(t.name) + '</option>';
      }).join('') +
      '</select></div>' +
      '<div class="field"><label>Font ចំណងជើង</label><select id="awTitleFontSel">' +
      HONOR_FONT_CHOICES.map(function (f) {
        return '<option value="' + esc(f.val) + '"' + (f.val === curTitleFont ? ' selected' : '') + '>' + esc(f.label) + '</option>';
      }).join('') +
      '</select></div>' +
      '<div class="field"><label>Font ខ្លឹមសារ</label><select id="awBodyFontSel">' +
      HONOR_FONT_CHOICES.map(function (f) {
        return '<option value="' + esc(f.val) + '"' + (f.val === curBodyFont ? ' selected' : '') + '>' + esc(f.label) + '</option>';
      }).join('') +
      '</select></div>' +
      '<div class="field"><label>កាលបរិច្ឆេទ</label><div style="display:flex;gap:4px;"><input type="date" id="awPrintDate" value="' + esc(getToolbarDateIso()) + '"><button type="button" class="btn btn-secondary btn-sm" id="awDateTodayBtn">ថ្ងៃនេះ</button></div></div>' +
      '<div class="field"><label>បោះពុម្ពជាឈុត</label><select id="awBatchTopSel">' +
      '<option value="3"' + (batchTopN === 3 ? ' selected' : '') + '>Top ៣ នាក់</option>' +
      '<option value="5"' + (batchTopN === 5 ? ' selected' : '') + '>Top ៥ នាក់</option>' +
      '<option value="10"' + (batchTopN === 10 ? ' selected' : '') + '>Top ១០ នាក់</option>' +
      '<option value="999"' + (batchTopN === 999 ? ' selected' : '') + '>ទាំងអស់មានចំណាត់ថ្នាក់</option>' +
      '</select></div>' +
      '<div style="margin-left:auto;display:flex;gap:8px;flex-wrap:wrap;">' +
      '<button type="button" class="btn btn-secondary btn-sm" id="awToggleEditorBtn">' + (edOpen ? '▲ បង្រួមប្រអប់កែប្រែ' : '✏️ កែអត្ថន័យ និងទីតាំង') + '</button>' +
      '<button class="btn btn-primary btn-sm" id="printOneAwardBtn">បោះពុម្ពបណ្ណនេះ (' + (isPortraitMode ? 'Print A4 បញ្ឈរ' : 'Print A4 ផ្ដេក') + ')</button>' +
      '<button class="btn btn-secondary btn-sm" id="printBatchAwardBtn">បោះពុម្ពជាឈុត (A4)</button>' +
      '</div></div>' +
      '<input type="file" id="awLogoInput" accept="image/*" style="display:none;">' +
      '<input type="file" id="awStuPhotoInput" accept="image/*" style="display:none;">';

    if (edOpen) {
      html += '<div class="aw-editor-box">' +
        '<div class="aw-editor-tabs">' +
        '<div class="aw-editor-tab-group">' +
        '<button type="button" class="aw-editor-tab-btn' + (edTab === 'content' ? ' active' : '') + '" data-aw-edtab="content">📝 កែអត្ថន័យ និងទិន្នន័យសិស្ស</button>' +
        '<button type="button" class="aw-editor-tab-btn' + (edTab === 'layout' ? ' active' : '') + '" data-aw-edtab="layout">📍 កែទីតាំង Logo កាលបរិច្ឆេទ និងហត្ថលេខា</button>' +
        '</div>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">' +
        '<button type="button" class="btn btn-secondary btn-sm" id="awUploadLogoBtn">🖼️ ប្ដូរ Logo</button>' +
        (sc.awardLogoImg ? '<button type="button" class="btn btn-secondary btn-sm" id="awResetLogoBtn">លំនាំដើម Logo</button>' : '') +
        '<label style="display:inline-flex;align-items:center;gap:4px;font-size:12px;"><input type="checkbox" id="awShowLogoChk"' + (sc.awardLogoHide ? '' : ' checked') + '> បង្ហាញ Logo</label>' +
        '<button type="button" class="btn btn-secondary btn-sm" id="awResetFieldsBtn">↺ កំណត់អូតូដើមវិញ</button>' +
        '</div></div>';

      if (edTab === 'content') {
        html += '<div class="aw-editor-grid">' +
          '<div class="field"><label>ចំណងជើងធំ (ឧ. ប័ណ្ណសរសើរ)</label><input type="text" id="awMainTitleInp" value="' + esc(sc.awardMainTitle || 'ប័ណ្ណសរសើរ') + '"></div>' +
          '<div class="field"><label>បន្ទាត់អ្នកចេញ (ទទេ = អូតូ)</label><input type="text" id="awIssuerInp" value="' + esc(sc.awardIssuerText || '') + '" placeholder="ឧ. នាយកសាលាបឋមសិក្សា ជំនីក"></div>' +
          '<div class="field"><label>ការិយាល័យ / ស្ថាប័នលើ (ទទេ = អូតូ)</label><input type="text" id="awDistrictInp" value="' + esc(sc.awardDistrictText || '') + '" placeholder="' + esc(sc.district) + '"></div>' +
          '<div class="field"><label>ឈ្មោះសាលាលើ (ទទេ = អូតូ)</label><input type="text" id="awSchoolInp" value="' + esc(sc.awardSchoolText || '') + '" placeholder="' + esc(sc.schoolName) + '"></div>' +
          '<div class="field"><label>លេខលិខិត</label><input type="text" id="awDocNoInp" value="' + esc(sc.awardDocNo || '') + '" placeholder="ឧ. ០១/២៦"></div>' +
          '<div class="field"><label>ឈ្មោះសិស្សលើបណ្ណ (ទទេ = អូតូ)</label><input type="text" id="awStuNameInp" value="' + esc(uiState.awardStuNameOverride || '') + '" placeholder="' + esc(selectedRow ? selectedRow.student.name : '') + '"></div>' +
          '<div class="field"><label>ភេទលើបណ្ណ</label><select id="awStuGenderSel">' +
          '<option value="auto"' + ((uiState.awardStuGenderOverride || 'auto') === 'auto' ? ' selected' : '') + '>ស្វ័យប្រវត្តិ</option>' +
          '<option value="M"' + (uiState.awardStuGenderOverride === 'M' ? ' selected' : '') + '>ប្រុស</option>' +
          '<option value="F"' + (uiState.awardStuGenderOverride === 'F' ? ' selected' : '') + '>ស្រី</option>' +
          '</select></div>' +
          '<div class="field"><label>ថ្នាក់ទី (ទទេ = អូតូ)</label><input type="text" id="awClassOverrideInp" value="' + esc(uiState.awardClassOverride || '') + '" placeholder="' + esc(cls ? cls.name.replace(/^ថ្នាក់ទី\s*/, '') : '') + '"></div>' +
          '<div class="field span-2"><label>ឃ្លាផ្ដើម</label><input type="text" id="awBodyIntroInp" value="' + esc(sc.awardBodyIntro || 'អបអរសាទរនិងកោតសរសើរចំពោះសិស្សឈ្មោះ') + '"></div>' +
          '<div class="field span-2"><label>អត្ថន័យសរសើរ</label><input type="text" id="awCitationInp" value="' + esc(sc.awardCitationText || 'ដែលរៀនបានលទ្ធផលល្អ និងសីលធម៌ល្អ ហើយទទួលបានចំណាត់ថ្នាក់លេខ') + '"></div>' +
          '<div class="field"><label>ចំណាត់ថ្នាក់ / លេខ</label><input type="text" id="awRankOverrideInp" value="' + esc(uiState.awardRankOverride || '') + '" placeholder="ស្វ័យប្រវត្តិ"></div>' +
          '<div class="field"><label>ឃ្លាពេលវេលា (ទទេ = អូតូ)</label><input type="text" id="awPeriodInp" value="' + esc(sc.awardPeriodText || '') + '" placeholder="' + esc(getAwardPeriodPhrase(mode)) + '"></div>' +
          '<div class="field"><label>ឆ្នាំសិក្សា (ទទេ = អូតូ)</label><input type="text" id="awYearInp" value="' + esc(sc.awardYearText || '') + '" placeholder="' + esc(year.label) + '"></div>' +
          '<div class="field"><label>ឃ្លាសម្គាល់កំពូល (ម៉ូតបញ្ឈរ #២៧)</label><input type="text" id="awGalaBadgeInp" value="' + esc(sc.awardGalaBadgeText || '✦ ស្នាដៃឆ្នើមប្រចាំឆ្នាំ ✦') + '"></div>' +
          '</div>';
      } else {
        html += '<div class="aw-editor-grid">' +
          '<div class="field"><label>ទីតាំងចេញបណ្ណ (ឧ. ជំនីក)</label><input type="text" id="awPlaceInp" value="' + esc(sc.awardPlaceText || '') + '" placeholder="' + esc(sc.placeName || 'ជំនីក') + '"></div>' +
          '<div class="field span-2"><label>កាលបរិច្ឆេទសរសេរផ្ទាល់ (២ បន្ទាត់ បើចង់កែអូតូ)</label><textarea id="awCustomDateInp" rows="2" placeholder="ទទេ = ប្រើចន្ទគតិ/សុរិយគតិអូតូតាមទីតាំងខាងឆ្វេង">' + esc(sc.awardCustomDateLines || '') + '</textarea></div>' +
          '<div class="field"><label>ឃ្លាលើខាងឆ្វេង</label><input type="text" id="awLeftAgreeInp" value="' + esc(sc.awardLeftAgreeText || 'បានឃើញ និងឯកភាព') + '"></div>' +
          '<div class="field"><label>តួនាទីខាងឆ្វេង (ទទេ = អូតូ)</label><input type="text" id="awLeftRoleInp" value="' + esc(sc.awardLeftRoleText || '') + '" placeholder="' + esc(sc.directorTitle || 'នាយកសាលា') + '"></div>' +
          '<div class="field"><label>ឈ្មោះនាយក/នាយិកា (ទទេ = អូតូ)</label><input type="text" id="awLeftNameInp" value="' + esc(sc.awardLeftNameText || '') + '" placeholder="' + esc(sc.directorName || '') + '"></div>' +
          '<div class="field"><label>តួនាទីខាងស្ដាំ</label><input type="text" id="awRightRoleInp" value="' + esc(sc.awardRightRoleText || 'គ្រូប្រចាំថ្នាក់') + '"></div>' +
          '<div class="field"><label>ឈ្មោះគ្រូខាងស្ដាំ (ទទេ = អូតូ)</label><input type="text" id="awRightNameInp" value="' + esc(sc.awardRightNameText || '') + '" placeholder="' + esc((cls && cls.teacher) || '') + '"></div>' +
          '<div class="field"><label>ទីតាំងដាក់ Logo</label><select id="awLogoPosSel">' +
          '<option value="auto"' + ((sc.awardLogoPos || 'auto') === 'auto' ? ' selected' : '') + '>ស្វ័យប្រវត្តិតាមម៉ូត</option>' +
          '<option value="top_center"' + (sc.awardLogoPos === 'top_center' ? ' selected' : '') + '>កំពូលកណ្ដាលស៊ុម</option>' +
          '<option value="top_left"' + (sc.awardLogoPos === 'top_left' ? ' selected' : '') + '>ខាងឆ្វេងផ្នែកខាងលើ</option>' +
          '</select></div>' +
          '</div>' +
          '<div class="aw-slider-row">' +
          '<div><label><span>ទំហំ Logo</span><span id="awLogoSizeVal">' + (Number(sc.awardLogoSize) || 66) + 'px</span></label><input type="range" id="awLogoSizeRng" min="36" max="110" value="' + (Number(sc.awardLogoSize) || 66) + '"></div>' +
          '<div><label><span>Logo (ឆ្វេង-ស្ដាំ X)</span><span id="awLogoXVal">' + (Number(sc.awardLogoX) || 0) + 'px</span></label><input type="range" id="awLogoXRng" min="-160" max="160" value="' + (Number(sc.awardLogoX) || 0) + '"></div>' +
          '<div><label><span>Logo (លើ-ក្រោម Y)</span><span id="awLogoYVal">' + (Number(sc.awardLogoY) || 0) + 'px</span></label><input type="range" id="awLogoYRng" min="-60" max="100" value="' + (Number(sc.awardLogoY) || 0) + '"></div>' +
          '<div><label><span>ទំហំចំណងជើង</span><span id="awTitleSizeVal">' + (Number(sc.awardTitleSize) || 33) + 'px</span></label><input type="range" id="awTitleSizeRng" min="22" max="46" value="' + (Number(sc.awardTitleSize) || 33) + '"></div>' +
          '<div><label><span>ប័ណ្ណសរសើរ (លើ-ក្រោម Y)</span><span id="awTitleYVal">' + (Number(sc.awardTitleY) || 0) + 'px</span></label><input type="range" id="awTitleYRng" min="-70" max="70" value="' + (Number(sc.awardTitleY) || 0) + '"></div>' +
          '<div><label><span>ទំហំអត្ថន័យ</span><span id="awBodySizeVal">' + (Number(sc.awardBodySize) || 16.5) + 'px</span></label><input type="range" id="awBodySizeRng" min="13" max="22" step="0.5" value="' + (Number(sc.awardBodySize) || 16.5) + '"></div>' +
          '<div><label><span>អត្ថន័យ (លើ-ក្រោម Y)</span><span id="awBodyYVal">' + (Number(sc.awardBodyY) || 0) + 'px</span></label><input type="range" id="awBodyYRng" min="-60" max="60" value="' + (Number(sc.awardBodyY) || 0) + '"></div>' +
          '<div><label><span>ហត្ថលេខានាយក (លើ-ក្រោម Y)</span><span id="awLeftSigYVal">' + (Number(sc.awardLeftSigY) || 0) + 'px</span></label><input type="range" id="awLeftSigYRng" min="-80" max="60" value="' + (Number(sc.awardLeftSigY) || 0) + '"></div>' +
          '<div><label><span>គ្រូប្រចាំថ្នាក់ (លើ-ក្រោម Y)</span><span id="awRightSigYVal">' + (Number(sc.awardRightSigY) || 0) + 'px</span></label><input type="range" id="awRightSigYRng" min="-80" max="60" value="' + (Number(sc.awardRightSigY) || 0) + '"></div>' +
          '<div><label><span>គម្លាតឈ្មោះគ្រូប្រចាំថ្នាក់</span><span id="awRightSigGapVal">' + (sc.awardRightSigGap !== undefined ? Number(sc.awardRightSigGap) : 48) + 'px</span></label><input type="range" id="awRightSigGapRng" min="16" max="88" value="' + (sc.awardRightSigGap !== undefined ? Number(sc.awardRightSigGap) : 48) + '"></div>' +
          '<div><label><span>រំកិលជួរហត្ថលេខាទាំងមូល</span><span id="awSignYVal">' + (Number(sc.awardSignY) || 0) + 'px</span></label><input type="range" id="awSignYRng" min="-60" max="40" value="' + (Number(sc.awardSignY) || 0) + '"></div>' +
          '<div><label><span>ទំហំរូបថតសិស្ស (ម៉ូតបញ្ឈរ #២៨)</span><span id="awStuPhotoSizeVal">' + (Number(sc.awardStuPhotoSize) || 128) + 'px</span></label><input type="range" id="awStuPhotoSizeRng" min="88" max="172" value="' + (Number(sc.awardStuPhotoSize) || 128) + '"></div>' +
          '<div><label><span>រូបសិស្ស #២៨ (ឆ្វេង-ស្ដាំ X)</span><span id="awStuPhotoXVal">' + (Number(sc.awardStuPhotoX) || 0) + 'px</span></label><input type="range" id="awStuPhotoXRng" min="-160" max="160" value="' + (Number(sc.awardStuPhotoX) || 0) + '"></div>' +
          '<div><label><span>រូបសិស្ស #២៨ (លើ-ក្រោម Y)</span><span id="awStuPhotoYVal">' + (Number(sc.awardStuPhotoY) || 0) + 'px</span></label><input type="range" id="awStuPhotoYRng" min="-100" max="100" value="' + (Number(sc.awardStuPhotoY) || 0) + '"></div>' +
          '</div>' +
          '<div style="font-size:11.5px;color:#1d4ed8;font-weight:700;margin-top:8px;">💡 គន្លឹះ៖ បងអាចប្រើ Slider ខាងលើ ឬ <strong>ចុច-ទាញ (Drag) អក្សរ Logo និងហត្ថលេខាដោយផ្ទាល់នៅលើបណ្ណ</strong> ដើម្បីរំកិលទីតាំងភ្លាមៗបាន!</div>';
      }
      html += '</div>';
    }

    html += '<div class="aw-orient-bar">' +
      '<div style="font-size:12px;font-weight:700;color:var(--primary-dark);">🎨 ជ្រើសរើសម៉ូតបណ្ណសរសើរ (' + Defaults.toKhmerDigits(AWARD_THEMES.length) + ' ម៉ូត — ផ្ដេក ' + Defaults.toKhmerDigits(AWARD_THEMES.filter(function (t) { return !t.portrait; }).length) + ' / បញ្ឈរ ' + Defaults.toKhmerDigits(AWARD_THEMES.filter(function (t) { return Boolean(t.portrait); }).length) + ')៖</div>' +
      '<div class="aw-orient-pills">' +
      '<button type="button" class="aw-orient-pill' + (orientFilter === 'all' ? ' active' : '') + '" data-aw-orient="all">ទាំងអស់ (' + Defaults.toKhmerDigits(AWARD_THEMES.length) + ')</button>' +
      '<button type="button" class="aw-orient-pill' + (orientFilter === 'landscape' ? ' active' : '') + '" data-aw-orient="landscape">🖼️ ម៉ូតផ្ដេក (' + Defaults.toKhmerDigits(AWARD_THEMES.filter(function (t) { return !t.portrait; }).length) + ')</button>' +
      '<button type="button" class="aw-orient-pill' + (orientFilter === 'portrait' ? ' active' : '') + '" data-aw-orient="portrait">📜 ម៉ូតបញ្ឈរ (' + Defaults.toKhmerDigits(AWARD_THEMES.filter(function (t) { return Boolean(t.portrait); }).length) + ')</button>' +
      '</div></div>' +
      '<div class="aw-theme-strip">' +
      filteredAwardThemes.map(function (t) {
        var oBadge = t.portrait ? '<span class="aw-badge-orient is-p">បញ្ឈរ</span>' : '<span class="aw-badge-orient is-l">ផ្ដេក</span>';
        return '<button type="button" class="aw-theme-card' + (t.id === currentTheme ? ' active' : '') + '" data-aw-theme="' + esc(t.id) + '">' +
          '<span class="aw-theme-swatch" style="background:linear-gradient(135deg,' + t.primary + ' 0%,' + t.accent + ' 60%,' + t.light + ' 100%);border-color:' + t.primary + ';"></span>' +
          '<span>' + esc(t.name) + '</span>' + oBadge + '</button>';
      }).join('') +
      '</div></div>';

    html += '<div id="awLivePreviewWrap">';
    if (!cls || !selectedRow) {
      html += '<div class="card"><div class="notice notice-warn">មិនទាន់មានសិស្សក្នុងថ្នាក់នេះទេ។ សូមជ្រើសរើសថ្នាក់រៀន ឬបញ្ចូលឈ្មោះសិស្សជាមុនសិន។</div></div>';
    } else {
      html += buildAwardCertificateHtml(year, cls, selectedRow, mode, false, getSingleOverrides());
    }
    html += '</div>';

    container.innerHTML = html;

    function refreshLiveCertificate() {
      var wrap = document.getElementById('awLivePreviewWrap');
      if (!wrap || !cls || !selectedRow) return;
      wrap.innerHTML = buildAwardCertificateHtml(year, cls, selectedRow, mode, false, getSingleOverrides());
      bindLogoClickTrigger();
    }

    function bindSchoolLiveInput(elId, propName, trimVal) {
      var el = document.getElementById(elId);
      if (!el) return;
      el.addEventListener('input', function () {
        if (!appState.school) appState.school = {};
        appState.school[propName] = trimVal ? el.value.trim() : el.value;
        schedulePersist();
        refreshLiveCertificate();
      });
    }

    function bindUiLiveInput(elId, propName) {
      var el = document.getElementById(elId);
      if (!el) return;
      el.addEventListener('input', function () {
        uiState[propName] = el.value;
        refreshLiveCertificate();
      });
    }

    function bindSliderLive(elId, valId, propName) {
      var el = document.getElementById(elId);
      if (!el) return;
      el.addEventListener('input', function () {
        if (!appState.school) appState.school = {};
        appState.school[propName] = Number(el.value);
        var valEl = document.getElementById(valId);
        if (valEl) valEl.textContent = el.value + 'px';
        schedulePersist();
        refreshLiveCertificate();
      });
    }

    document.getElementById('awClassSel').addEventListener('change', function (e) {
      uiState.selectedClassId = e.target.value;
      uiState.awardStudentId = '';
      render();
    });
    document.getElementById('awModeSel').addEventListener('change', function (e) {
      uiState.resultMode = e.target.value;
      render();
    });
    document.getElementById('awStuSel').addEventListener('change', function (e) {
      uiState.awardStudentId = e.target.value;
      uiState.awardStuNameOverride = '';
      uiState.awardStuGenderOverride = 'auto';
      uiState.awardRankOverride = '';
      render();
    });
    document.getElementById('awThemeSel').addEventListener('change', function (e) {
      if (!appState.school) appState.school = {};
      appState.school.awardTheme = e.target.value;
      schedulePersist();
      render();
    });
    container.querySelectorAll('[data-aw-theme]').forEach(function (cardBtn) {
      cardBtn.addEventListener('click', function () {
        if (!appState.school) appState.school = {};
        appState.school.awardTheme = cardBtn.getAttribute('data-aw-theme');
        schedulePersist();
        render();
      });
    });
    document.getElementById('awTitleFontSel').addEventListener('change', function (e) {
      if (!appState.school) appState.school = {};
      appState.school.awardTitleFont = e.target.value;
      schedulePersist();
      refreshLiveCertificate();
    });
    document.getElementById('awBodyFontSel').addEventListener('change', function (e) {
      if (!appState.school) appState.school = {};
      appState.school.awardBodyFont = e.target.value;
      schedulePersist();
      refreshLiveCertificate();
    });
    document.getElementById('awToggleEditorBtn').addEventListener('click', function () {
      uiState.awardEditorOpen = !(uiState.awardEditorOpen !== false);
      render();
    });
    container.querySelectorAll('[data-aw-edtab]').forEach(function (tabBtn) {
      tabBtn.addEventListener('click', function () {
        uiState.awardEditorTab = tabBtn.getAttribute('data-aw-edtab');
        render();
      });
    });

    var awLogoInp = document.getElementById('awLogoInput');
    var awStuPhotoInp = document.getElementById('awStuPhotoInput');
    var awDragState = { justDragged: false };
    var AW_DRAG_SPEC = {
      logo: { xProp: 'awardLogoX', yProp: 'awardLogoY', xVar: '--aw-logo-x', yVar: '--aw-logo-y', xRng: 'awLogoXRng', xVal: 'awLogoXVal', yRng: 'awLogoYRng', yVal: 'awLogoYVal' },
      meta: { xProp: 'awardMetaX', yProp: 'awardMetaY', xVar: '--aw-meta-x', yVar: '--aw-meta-y' },
      kingdom: { xProp: 'awardKingdomX', yProp: 'awardKingdomY', xVar: '--aw-kingdom-x', yVar: '--aw-kingdom-y' },
      hero: { xProp: 'awardTitleX', yProp: 'awardTitleY', xVar: '--aw-title-x', yVar: '--aw-title-y', yRng: 'awTitleYRng', yVal: 'awTitleYVal' },
      body: { xProp: 'awardBodyX', yProp: 'awardBodyY', xVar: '--aw-body-x', yVar: '--aw-body-y', yRng: 'awBodyYRng', yVal: 'awBodyYVal' },
      leftSig: { xProp: 'awardLeftSigX', yProp: 'awardLeftSigY', xVar: '--aw-lsig-x', yVar: '--aw-lsig-y', yRng: 'awLeftSigYRng', yVal: 'awLeftSigYVal' },
      rightSig: { xProp: 'awardRightSigX', yProp: 'awardRightSigY', xVar: '--aw-rsig-x', yVar: '--aw-rsig-y', yRng: 'awRightSigYRng', yVal: 'awRightSigYVal' },
      stuPhoto: { xProp: 'awardStuPhotoX', yProp: 'awardStuPhotoY', xVar: '--aw-stuphoto-x', yVar: '--aw-stuphoto-y', xRng: 'awStuPhotoXRng', xVal: 'awStuPhotoXVal', yRng: 'awStuPhotoYRng', yVal: 'awStuPhotoYVal', minX: -160, maxX: 160, minY: -100, maxY: 100 }
    };

    function bindLogoClickTrigger() {
      container.querySelectorAll('[data-aw-logo-click]').forEach(function (el) {
        el.addEventListener('click', function () {
          if (awDragState.justDragged) return;
          if (awLogoInp) awLogoInp.click();
        });
      });
      container.querySelectorAll('[data-aw-stu-photo]').forEach(function (el) {
        el.addEventListener('click', function () {
          if (awDragState.justDragged) return;
          if (awStuPhotoInp) awStuPhotoInp.click();
        });
      });
      awDragState = attachPreviewDragHandlers(container, '.award-cert-outer', AW_DRAG_SPEC, schedulePersist);
    }
    bindLogoClickTrigger();

    container.querySelectorAll('[data-aw-orient]').forEach(function (pill) {
      pill.addEventListener('click', function () {
        uiState.awardOrientFilter = pill.getAttribute('data-aw-orient');
        render();
      });
    });

    if (awStuPhotoInp) {
      awStuPhotoInp.addEventListener('change', function (e) {
        var file = e.target.files && e.target.files[0];
        if (!file || !selectedRow || !selectedRow.student) return;
        resizePortraitPhotoFile(file, 280, function (dataUrl) {
          selectedRow.student.photo = dataUrl;
          persistNow(false).then(function () {
            showToast('បានរក្សាទុករូបថតសិស្សរួចរាល់!', 'success');
            render();
          });
        });
        e.target.value = '';
      });
    }

    var awUploadBtn = document.getElementById('awUploadLogoBtn');
    if (awUploadBtn) {
      awUploadBtn.addEventListener('click', function () {
        if (awLogoInp) awLogoInp.click();
      });
    }
    if (awLogoInp) {
      awLogoInp.addEventListener('change', function (e) {
        var file = e.target.files && e.target.files[0];
        if (!file) return;
        appState.school.awardLogoHide = false;
        processSignatureOrStampFile(file, 'awardLogoImg', 'បានបញ្ចូល Logo បណ្ណសរសើររួចរាល់', true);
        e.target.value = '';
      });
    }
    var awResetBtn = document.getElementById('awResetLogoBtn');
    if (awResetBtn) {
      awResetBtn.addEventListener('click', function () {
        appState.school.awardLogoImg = '';
        persistNow(false).then(render);
      });
    }
    var awShowChk = document.getElementById('awShowLogoChk');
    if (awShowChk) {
      awShowChk.addEventListener('change', function (e) {
        if (!appState.school) appState.school = {};
        appState.school.awardLogoHide = !e.target.checked;
        schedulePersist();
        refreshLiveCertificate();
      });
    }
    var awResetFieldsBtn = document.getElementById('awResetFieldsBtn');
    if (awResetFieldsBtn) {
      awResetFieldsBtn.addEventListener('click', function () {
        if (!appState.school) appState.school = {};
        appState.school.awardMainTitle = 'ប័ណ្ណសរសើរ';
        appState.school.awardDistrictText = '';
        appState.school.awardSchoolText = '';
        appState.school.awardIssuerText = '';
        appState.school.awardDocNo = '';
        appState.school.awardBodyIntro = 'អបអរសាទរនិងកោតសរសើរចំពោះសិស្សឈ្មោះ';
        appState.school.awardCitationText = 'ដែលរៀនបានលទ្ធផលល្អ និងសីលធម៌ល្អ ហើយទទួលបានចំណាត់ថ្នាក់លេខ';
        appState.school.awardPeriodText = '';
        appState.school.awardYearText = '';
        appState.school.awardPlaceText = '';
        appState.school.awardCustomDateLines = '';
        appState.school.awardLeftAgreeText = 'បានឃើញ និងឯកភាព';
        appState.school.awardLeftRoleText = '';
        appState.school.awardLeftNameText = '';
        appState.school.awardRightRoleText = 'គ្រូប្រចាំថ្នាក់';
        appState.school.awardRightNameText = '';
        appState.school.awardLogoPos = 'auto';
        appState.school.awardLogoSize = 66;
        appState.school.awardLogoX = 0;
        appState.school.awardLogoY = 0;
        appState.school.awardMetaX = 0;
        appState.school.awardMetaY = 0;
        appState.school.awardKingdomX = 0;
        appState.school.awardKingdomY = 0;
        appState.school.awardTitleSize = 33;
        appState.school.awardTitleX = 0;
        appState.school.awardTitleY = 0;
        appState.school.awardBodySize = 16.5;
        appState.school.awardBodyX = 0;
        appState.school.awardBodyY = 0;
        appState.school.awardLeftSigX = 0;
        appState.school.awardLeftSigY = 0;
        appState.school.awardRightSigX = 0;
        appState.school.awardRightSigY = 0;
        appState.school.awardRightSigGap = 48;
        appState.school.awardSignY = 0;
        appState.school.awardGalaBadgeText = '✦ ស្នាដៃឆ្នើមប្រចាំឆ្នាំ ✦';
        appState.school.awardStuPhotoSize = 128;
        appState.school.awardStuPhotoX = 0;
        appState.school.awardStuPhotoY = 0;
        uiState.awardStuNameOverride = '';
        uiState.awardStuGenderOverride = 'auto';
        uiState.awardClassOverride = '';
        uiState.awardRankOverride = '';
        persistNow(false).then(function () {
          showToast('បានកំណត់អត្ថន័យ និងទីតាំងលំនាំដើមឡើងវិញ!', 'success');
          render();
        });
      });
    }

    // Bind Content Tab Inputs (live update)
    bindSchoolLiveInput('awMainTitleInp', 'awardMainTitle', false);
    bindSchoolLiveInput('awIssuerInp', 'awardIssuerText', false);
    bindSchoolLiveInput('awDistrictInp', 'awardDistrictText', false);
    bindSchoolLiveInput('awSchoolInp', 'awardSchoolText', false);
    bindSchoolLiveInput('awDocNoInp', 'awardDocNo', false);
    bindUiLiveInput('awStuNameInp', 'awardStuNameOverride');
    var stuGenderSel = document.getElementById('awStuGenderSel');
    if (stuGenderSel) {
      stuGenderSel.addEventListener('change', function () {
        uiState.awardStuGenderOverride = stuGenderSel.value;
        refreshLiveCertificate();
      });
    }
    bindUiLiveInput('awClassOverrideInp', 'awardClassOverride');
    bindSchoolLiveInput('awBodyIntroInp', 'awardBodyIntro', false);
    bindSchoolLiveInput('awCitationInp', 'awardCitationText', false);
    bindUiLiveInput('awRankOverrideInp', 'awardRankOverride');
    bindSchoolLiveInput('awPeriodInp', 'awardPeriodText', false);
    bindSchoolLiveInput('awYearInp', 'awardYearText', false);
    bindSchoolLiveInput('awGalaBadgeInp', 'awardGalaBadgeText', false);

    // Bind Location & Position Tab Inputs (live update)
    bindSchoolLiveInput('awPlaceInp', 'awardPlaceText', false);
    bindSchoolLiveInput('awCustomDateInp', 'awardCustomDateLines', false);
    bindSchoolLiveInput('awLeftAgreeInp', 'awardLeftAgreeText', false);
    bindSchoolLiveInput('awLeftRoleInp', 'awardLeftRoleText', false);
    bindSchoolLiveInput('awLeftNameInp', 'awardLeftNameText', false);
    bindSchoolLiveInput('awRightRoleInp', 'awardRightRoleText', false);
    bindSchoolLiveInput('awRightNameInp', 'awardRightNameText', false);
    var logoPosSel = document.getElementById('awLogoPosSel');
    if (logoPosSel) {
      logoPosSel.addEventListener('change', function () {
        if (!appState.school) appState.school = {};
        appState.school.awardLogoPos = logoPosSel.value;
        schedulePersist();
        refreshLiveCertificate();
      });
    }
    bindSliderLive('awLogoSizeRng', 'awLogoSizeVal', 'awardLogoSize');
    bindSliderLive('awLogoXRng', 'awLogoXVal', 'awardLogoX');
    bindSliderLive('awLogoYRng', 'awLogoYVal', 'awardLogoY');
    bindSliderLive('awTitleSizeRng', 'awTitleSizeVal', 'awardTitleSize');
    bindSliderLive('awTitleYRng', 'awTitleYVal', 'awardTitleY');
    bindSliderLive('awBodySizeRng', 'awBodySizeVal', 'awardBodySize');
    bindSliderLive('awBodyYRng', 'awBodyYVal', 'awardBodyY');
    bindSliderLive('awLeftSigYRng', 'awLeftSigYVal', 'awardLeftSigY');
    bindSliderLive('awRightSigYRng', 'awRightSigYVal', 'awardRightSigY');
    bindSliderLive('awRightSigGapRng', 'awRightSigGapVal', 'awardRightSigGap');
    bindSliderLive('awSignYRng', 'awSignYVal', 'awardSignY');
    bindSliderLive('awStuPhotoSizeRng', 'awStuPhotoSizeVal', 'awardStuPhotoSize');
    bindSliderLive('awStuPhotoXRng', 'awStuPhotoXVal', 'awardStuPhotoX');
    bindSliderLive('awStuPhotoYRng', 'awStuPhotoYVal', 'awardStuPhotoY');

    document.getElementById('awPrintDate').addEventListener('change', function (e) {
      uiState.printDateOverride = e.target.value;
      refreshLiveCertificate();
    });
    document.getElementById('awDateTodayBtn').addEventListener('click', function () {
      uiState.printDateOverride = Defaults.getTodayIso();
      var inp = document.getElementById('awPrintDate');
      if (inp) inp.value = uiState.printDateOverride;
      refreshLiveCertificate();
    });
    document.getElementById('awBatchTopSel').addEventListener('change', function (e) {
      uiState.awardBatchTopN = Number(e.target.value) || 5;
    });
    document.getElementById('printOneAwardBtn').addEventListener('click', function () {
      if (!cls || !selectedRow) return;
      document.getElementById('printRoot').innerHTML = buildAwardCertificateHtml(year, cls, selectedRow, mode, true, getSingleOverrides());
      window.print();
    });
    document.getElementById('printBatchAwardBtn').addEventListener('click', function () {
      var ranked = sortedRows.filter(function (r) { return r.rank !== null; });
      var list = (ranked.length ? ranked : sortedRows).slice(0, Number(uiState.awardBatchTopN) || 5);
      if (!cls || list.length === 0) {
        showToast('មិនទាន់មានសិស្សសម្រាប់បោះពុម្ពទេ!', 'error');
        return;
      }
      document.getElementById('printRoot').innerHTML = list.map(function (r) {
        return buildAwardCertificateHtml(year, cls, r, mode, true, null);
      }).join('');
      window.print();
    });
  }

  /* ==================== 4B-3. STUDENT ID CARDS (KHMER TEMPLATES) ==================== */
  var ID_CARD_THEMES = [
    { id: 'idc_blue_wave', name: '១. ម៉ូតបញ្ឈរ ១ — រលកខៀវទំនើប', layout: 'wave', primary: '#0b2c78', dark: '#071d54', accent: '#60a5fa', light: '#eff6ff', bg: '#ffffff', text: '#ffffff', titleColor: '#0b2c78' },
    { id: 'idc_teal_gold', name: '២. ម៉ូតបញ្ឈរ ២ — ផ្ទៃក្រែម-ខៀវបៃតង និងក្បាច់ត្រីកោណ', layout: 'ribbon', primary: '#0b464d', dark: '#062c30', accent: '#eab308', light: '#dcfce7', bg: '#fbf9f3', text: '#ffffff', titleColor: '#0b464d' },
    { id: 'idc_black_gold', name: '៣. ម៉ូតបញ្ឈរ ៣ — ខ្មៅ-មាសប្រណីត', layout: 'dark', primary: '#111214', dark: '#050507', accent: '#eab308', light: '#fef08a', bg: '#111214', text: '#f8fafc', titleColor: '#eab308' },
    { id: 'idc_crimson_wave', name: '៤. ម៉ូតបញ្ឈរ ៤ — រលកក្រហមហង្ស-ស', layout: 'wave', primary: '#991b1b', dark: '#6b0f0f', accent: '#fca5a5', light: '#fef2f2', bg: '#ffffff', text: '#ffffff', titleColor: '#991b1b' },
    { id: 'idc_emerald_wave', name: '៥. ម៉ូតបញ្ឈរ ៥ — រលកបៃតងមរកត-ស', layout: 'wave', primary: '#065f46', dark: '#022c22', accent: '#34d399', light: '#ecfdf5', bg: '#ffffff', text: '#ffffff', titleColor: '#065f46' },
    { id: 'idc_navy_gold_ribbon', name: '៦. ម៉ូតបញ្ឈរ ៦ — ខៀវរាជ្យ-ខ្សែបូមាស', layout: 'ribbon', primary: '#1e3a8a', dark: '#0f172a', accent: '#f59e0b', light: '#dbeafe', bg: '#f8fbff', text: '#ffffff', titleColor: '#1e3a8a' },
    { id: 'idc_purple_gold_dark', name: '៧. ម៉ូតបញ្ឈរ ៧ — ស្វាយមង្ឃុត-មាសប្រណីត', layout: 'dark', primary: '#2e1065', dark: '#170638', accent: '#facc15', light: '#f3e8ff', bg: '#1e0b44', text: '#f8fafc', titleColor: '#facc15' },
    { id: 'idc_ruby_gold_dark', name: '៨. ម៉ូតបញ្ឈរ ៨ — ត្បូងទទឹម-មាសរុងរឿង', layout: 'dark', primary: '#4c0519', dark: '#27020c', accent: '#f59e0b', light: '#ffe4e6', bg: '#380514', text: '#fff1f2', titleColor: '#fbbf24' },
    { id: 'idc_h_royal_purple', name: '៩. ម៉ូតផ្ដេក ១ — ស្វាយរាជ្យ-អក្សរសាស្ត្រ (ផ្ដេក)', layout: 'h_purple', horizontal: true, primary: '#2e1065', dark: '#1e0b44', accent: '#f59e0b', light: '#f3e8ff', bg: '#2e1065', text: '#ffffff', titleColor: '#ffffff' },
    { id: 'idc_h_dark_gold', name: '១០. ម៉ូតផ្ដេក ២ — ខ្មៅមាសប្រណីត & QR (ផ្ដេក)', layout: 'h_dark', horizontal: true, primary: '#111827', dark: '#030712', accent: '#eab308', light: '#fef3c7', bg: '#111827', text: '#f8fafc', titleColor: '#eab308' },
    { id: 'idc_h_emerald_clean', name: '១១. ម៉ូតផ្ដេក ៣ — បៃតង-ស & បាកូដ (ផ្ដេក)', layout: 'h_clean', horizontal: true, primary: '#064e3b', dark: '#022c22', accent: '#059669', light: '#ecfdf5', bg: '#ffffff', text: '#0f172a', titleColor: '#064e3b' },
    { id: 'idc_h_blue_ribbon', name: '១២. ម៉ូតផ្ដេក ៤ — ខៀវសមុទ្រ-មាសអប់រំជាតិ (ផ្ដេក)', layout: 'h_purple', horizontal: true, primary: '#0f3c7e', dark: '#082654', accent: '#f59e0b', light: '#dbeafe', bg: '#0f3c7e', text: '#ffffff', titleColor: '#ffffff' },
    { id: 'idc_h_maroon_gold', name: '១៣. ម៉ូតផ្ដេក ៥ — ក្រហមឈាមជ្រូក-មាស & QR (ផ្ដេក)', layout: 'h_dark', horizontal: true, primary: '#3b0a18', dark: '#21040c', accent: '#fbbf24', light: '#ffe4e6', bg: '#3b0a18', text: '#fff1f2', titleColor: '#fbbf24' },
    { id: 'idc_h_sky_clean', name: '១៤. ម៉ូតផ្ដេក ៦ — ខៀវស្រទន់-ស & បាកូដ (ផ្ដេក)', layout: 'h_clean', horizontal: true, primary: '#0369a1', dark: '#0c4a6e', accent: '#0284c7', light: '#e0f2fe', bg: '#ffffff', text: '#0f172a', titleColor: '#0369a1' }
  ];

  function getIdCardTheme(id) {
    return ID_CARD_THEMES.find(function (t) { return t.id === id; }) || ID_CARD_THEMES[0];
  }

  function buildIdCardMiniQrSvg(seedStr) {
    var seed = String(seedStr || '001');
    var h = 7;
    for (var i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) % 99991;
    var rects = '<rect width="42" height="42" fill="#ffffff"/>';
    function finder(x, y) {
      return '<rect x="' + x + '" y="' + y + '" width="10" height="10" fill="#111827"/>' +
        '<rect x="' + (x + 2) + '" y="' + (y + 2) + '" width="6" height="6" fill="#ffffff"/>' +
        '<rect x="' + (x + 3.5) + '" y="' + (y + 3.5) + '" width="3" height="3" fill="#111827"/>';
    }
    rects += finder(2, 2) + finder(30, 2) + finder(2, 30);
    for (var r = 0; r < 9; r++) {
      for (var c = 0; c < 9; c++) {
        var inCorner = (r < 3 && c < 3) || (r < 3 && c > 5) || (r > 5 && c < 3);
        if (!inCorner && ((h + r * 17 + c * 29 + r * c) % 3 === 0)) {
          rects += '<rect x="' + (3 + c * 4) + '" y="' + (3 + r * 4) + '" width="3.2" height="3.2" fill="#111827"/>';
        }
      }
    }
    return '<svg viewBox="0 0 42 42" width="100%" height="100%" aria-hidden="true">' + rects + '</svg>';
  }

  function buildIdCardBarcodeSvg(codeStr, color) {
    var seed = String(codeStr || '001');
    var h = 13;
    for (var i = 0; i < seed.length; i++) h = (h * 37 + seed.charCodeAt(i)) % 65521;
    var bars = '';
    var x = 2;
    for (var k = 0; k < 28 && x < 174; k++) {
      var w = ((h + k * 7) % 3) + 1.2;
      bars += '<rect x="' + x.toFixed(1) + '" y="0" width="' + w.toFixed(1) + '" height="24" fill="' + (color || '#111827') + '"/>';
      x += w + (((h + k * 11) % 2) ? 2.2 : 4.0);
    }
    return '<svg viewBox="0 0 180 24" width="100%" height="22" preserveAspectRatio="none" aria-hidden="true">' + bars + '</svg>';
  }

  function buildIdCardBgSvg(th) {
    if (th.horizontal) {
      var HW = 456;
      var HH = 286;
      if (th.layout === 'h_purple') {
        return '<svg class="idc-bg-svg" viewBox="0 0 ' + HW + ' ' + HH + '" preserveAspectRatio="none" aria-hidden="true">' +
          '<defs><linearGradient id="idch_' + th.id + '" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0%" stop-color="' + th.primary + '"/><stop offset="100%" stop-color="' + th.dark + '"/>' +
          '</linearGradient></defs>' +
          '<rect width="' + HW + '" height="' + HH + '" fill="url(#idch_' + th.id + ')"/>' +
          '<polygon points="385,0 456,0 456,74 366,74" fill="#ffffff"/>' +
          '<polyline points="385,0 366,74 456,74" fill="none" stroke="' + th.accent + '" stroke-width="2"/>' +
          '<path d="M0,74 L366,74 L385,0" fill="none" stroke="' + th.accent + '" stroke-opacity="0.7" stroke-width="1.2"/>' +
          '<polygon points="0,78 58,125 0,255" fill="' + th.light + '" fill-opacity="0.16"/>' +
          '<path d="M 185,78 C 125,130 140,220 205,286 L 0,286 L 0,78 Z" fill="' + th.accent + '" fill-opacity="0.1"/>' +
          '</svg>';
      }
      if (th.layout === 'h_dark') {
        return '<svg class="idc-bg-svg" viewBox="0 0 ' + HW + ' ' + HH + '" preserveAspectRatio="none" aria-hidden="true">' +
          '<rect width="' + HW + '" height="' + HH + '" fill="' + th.bg + '"/>' +
          '<circle cx="430" cy="40" r="95" fill="' + th.accent + '" fill-opacity="0.06"/>' +
          '<circle cx="30" cy="240" r="85" fill="' + th.accent + '" fill-opacity="0.05"/>' +
          '<line x1="20" y1="74" x2="275" y2="74" stroke="' + th.accent + '" stroke-opacity="0.45" stroke-width="1"/>' +
          '</svg>';
      }
      // h_clean (Image 4)
      return '<svg class="idc-bg-svg" viewBox="0 0 ' + HW + ' ' + HH + '" preserveAspectRatio="none" aria-hidden="true">' +
        '<rect width="' + HW + '" height="' + HH + '" fill="' + th.bg + '"/>' +
        '<polygon points="0,0 232,0 204,68 0,68" fill="' + th.primary + '"/>' +
        '<line x1="210" y1="48" x2="456" y2="48" stroke="' + th.primary + '" stroke-width="2.5"/>' +
        '<rect x="0" y="276" width="' + HW + '" height="10" fill="' + th.primary + '"/>' +
        '</svg>';
    }

    var W = 340;
    var H = 510;
    if (th.layout === 'wave') {
      // Shallow center curve ending at y=184 so school name at y=200 sits 100% on solid dark navy
      return '<svg class="idc-bg-svg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">' +
        '<rect width="' + W + '" height="' + H + '" fill="' + th.bg + '"/>' +
        '<circle cx="15" cy="90" r="44" fill="' + th.accent + '" fill-opacity="0.14"/>' +
        '<circle cx="48" cy="36" r="22" fill="' + th.accent + '" fill-opacity="0.1"/>' +
        '<circle cx="322" cy="70" r="40" fill="' + th.accent + '" fill-opacity="0.14"/>' +
        '<path d="M 0,148 Q 62,120 112,162 C 148,190 192,190 228,162 Q 278,120 340,148 L 340,510 L 0,510 Z" fill="' + th.primary + '" fill-opacity="0.22"/>' +
        '<path d="M 0,162 Q 62,134 114,174 C 148,198 192,198 226,174 Q 278,134 340,162 L 340,510 L 0,510 Z" fill="' + th.primary + '"/>' +
        '</svg>';
    }
    if (th.layout === 'ribbon') {
      var triLeft = '';
      var triRight = '';
      var colors = [th.primary, th.accent, '#10b981', '#0f172a'];
      for (var i = 0; i < 7; i++) {
        var y = i * 24;
        var c1 = colors[i % colors.length];
        var c2 = colors[(i + 1) % colors.length];
        triLeft += '<polygon points="0,' + y + ' 16,' + (y + 12) + ' 0,' + (y + 24) + '" fill="' + c1 + '"/>' +
          '<polygon points="16,' + (y + 12) + ' 0,' + (y + 24) + ' 16,' + (y + 24) + '" fill="' + c2 + '" fill-opacity="0.35"/>';
        triRight += '<polygon points="340,' + y + ' 324,' + (y + 12) + ' 340,' + (y + 24) + '" fill="' + c1 + '"/>' +
          '<polygon points="324,' + (y + 12) + ' 340,' + (y + 24) + ' 324,' + (y + 24) + '" fill="' + c2 + '" fill-opacity="0.35"/>';
      }
      return '<svg class="idc-bg-svg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">' +
        '<rect width="' + W + '" height="' + H + '" fill="' + th.bg + '"/>' +
        '<polygon points="0,172 170,228 340,172 340,510 0,510" fill="' + th.primary + '"/>' +
        '<polyline points="0,172 170,228 340,172" fill="none" stroke="' + th.accent + '" stroke-width="3"/>' +
        triLeft + triRight +
        '</svg>';
    }
    // dark prestige
    return '<svg class="idc-bg-svg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">' +
      '<rect width="' + W + '" height="' + H + '" fill="' + th.bg + '"/>' +
      '<path d="M0,0 L70,0 Q26,42 0,58 Z" fill="' + th.accent + '"/>' +
      '<path d="M225,0 Q265,30 340,16 L340,0 Z" fill="' + th.accent + '" fill-opacity="0.88"/>' +
      '<path d="M0,335 Q45,380 0,435 Z" fill="' + th.accent + '" fill-opacity="0.88"/>' +
      '<path d="M165,510 Q255,478 340,468 L340,510 Z" fill="' + th.accent + '"/>' +
      '</svg>';
  }

  function buildSingleIdCardHtml(year, cls, stu, forPrint, singleOverrides) {
    var sc = appState.school || {};
    var th = getIdCardTheme(sc.idCardTheme || 'idc_blue_wave');
    var tFont = sc.idCardTitleFont || HONOR_FONT_CHOICES[0].val;
    var bFont = sc.idCardBodyFont || HONOR_FONT_CHOICES[6].val;
    var cardTitle = (sc.idCardTitle && sc.idCardTitle.trim()) ? sc.idCardTitle.trim() : 'កាតសម្គាល់ខ្លួនសិស្ស';
    var cardSub = (sc.idCardSubtitle && sc.idCardSubtitle.trim()) ? sc.idCardSubtitle.trim() : ('ឆ្នាំសិក្សា ' + year.label);
    var cardNote = (sc.idCardNote && sc.idCardNote.trim()) ? sc.idCardNote.trim() : 'សូមពាក់កាតនេះជានិច្ចពេលចូលសាលារៀន';
    var logoSrc = sc.idCardLogoImg || 'attendance/cover_emblem.png';
    var showLogo = !sc.idCardLogoHide;

    var ov = singleOverrides || {};
    var schoolName = (sc.idCardSchoolText && sc.idCardSchoolText.trim()) ? sc.idCardSchoolText.trim() : (sc.schoolName || 'សាលាបឋមសិក្សា ជំនីក');
    var districtText = (sc.idCardDistrictText && sc.idCardDistrictText.trim()) ? sc.idCardDistrictText.trim() : (sc.district || 'ការិយាល័យអប់រំ យុវជន និងកីឡា');
    var directorText = (sc.idCardDirectorText && sc.idCardDirectorText.trim()) ? sc.idCardDirectorText.trim() : (sc.directorName || 'នាយកសាលា');
    var stuNameVal = (ov.name && ov.name.trim()) ? ov.name.trim() : stu.name;
    var stuCodeVal = (ov.code && String(ov.code).trim()) ? String(ov.code).trim() : (stu.code || '—');
    var stuGenderCode = (ov.gender && ov.gender !== 'auto') ? ov.gender : stu.gender;
    var genderKh = stuGenderCode === 'F' ? 'ស្រី' : 'ប្រុស';
    var dobKh = (ov.dob && ov.dob.trim()) ? ov.dob.trim() : (stu.dob ? Defaults.formatKhmerDob(stu.dob) : '—');
    var clsName = (ov.className && ov.className.trim()) ? ov.className.trim() : (cls ? cls.name : '—');
    var phoneVal = (ov.phone && ov.phone.trim()) ? ov.phone.trim() : (stu.phone || '—');
    var guardianVal = (ov.guardian && ov.guardian.trim()) ? ov.guardian.trim() : (stu.guardian || stu.fatherName || stu.motherName || '—');
    var addressVal = (ov.currentPlace && ov.currentPlace.trim()) ? ov.currentPlace.trim() : (stu.currentPlace || '');
    var dateObj = uiState.printDateOverride ? new Date(uiState.printDateOverride + 'T00:00:00') : new Date();
    var khIssueDate = (sc.idCardIssueDateText && sc.idCardIssueDateText.trim())
      ? sc.idCardIssueDateText.trim()
      : Defaults.getKhmerLunarInfo(isNaN(dateObj.getTime()) ? new Date() : dateObj).line2;

    var logoSize = Number(sc.idCardLogoSize) || 34;
    var logoX = Number(sc.idCardLogoX) || 0;
    var logoY = Number(sc.idCardLogoY) || 0;
    var hdrX = Number(sc.idCardHeaderX) || 0;
    var hdrY = Number(sc.idCardHeaderY) || 0;
    var photoScale = Number(sc.idCardPhotoScale) || 100;
    var photoX = Number(sc.idCardPhotoX) || 0;
    var photoY = Number(sc.idCardPhotoY) || 0;
    var titleSize = Number(sc.idCardTitleSize) || 15;
    var titleX = Number(sc.idCardTitleX) || 0;
    var titleY = Number(sc.idCardTitleY) || 0;
    var bodySize = Number(sc.idCardBodySize) || 11.5;
    var bodyX = Number(sc.idCardBodyX) || 0;
    var bodyY = Number(sc.idCardBodyY) || 0;
    var ftrX = Number(sc.idCardFooterX) || 0;
    var ftrY = Number(sc.idCardFooterY) || 0;

    var styleVars = '--idc-bg:' + th.bg + ';--idc-primary:' + th.primary + ';--idc-dark:' + th.dark +
      ';--idc-accent:' + th.accent + ';--idc-text:' + th.text + ';--idc-ring:' + th.primary +
      ';--idc-title-font:' + tFont + ';--idc-body-font:' + bFont +
      ';--idc-logo-size:' + logoSize + 'px;--idc-logo-x:' + logoX + 'px;--idc-logo-y:' + logoY + 'px' +
      ';--idc-hdr-x:' + hdrX + 'px;--idc-hdr-y:' + hdrY + 'px' +
      ';--idc-photo-scale:' + (photoScale / 100) + ';--idc-photo-x:' + photoX + 'px;--idc-photo-y:' + photoY + 'px' +
      ';--idc-title-size:' + titleSize + 'px;--idc-title-x:' + titleX + 'px;--idc-title-y:' + titleY + 'px' +
      ';--idc-body-size:' + bodySize + 'px;--idc-body-x:' + bodyX + 'px;--idc-body-y:' + bodyY + 'px' +
      ';--idc-ftr-x:' + ftrX + 'px;--idc-ftr-y:' + ftrY + 'px;';

    var mvCls = !forPrint ? ' aw-movable' : '';
    var dragTitle = !forPrint ? ' title="ចាប់ទាញដើម្បីប្ដូរទីតាំង"' : '';
    var photoHtml = stu.photo
      ? '<img src="' + esc(stu.photo) + '" alt="' + esc(stuNameVal) + '">'
      : '<div class="idc-photo-placeholder">📷 រូបសិស្ស<br><small>៣×៤</small></div>';
    var photoAttrs = !forPrint
      ? ' data-aw-drag="photo" data-idc-stu-photo="' + esc(stu.id) + '" title="ចុចដើម្បីដាក់ ឬប្ដូររូបថតសិស្ស (ឬចាប់ទាញដើម្បីរំកិល)"'
      : '';
    var photoEditTag = !forPrint ? '<span class="idc-photo-edit-tag">ប្ដូររូប</span>' : '';
    var logoAttrs = !forPrint ? ' data-aw-drag="logo" data-idc-logo-click="1" title="ចុចដើម្បីប្ដូរ Logo សាលា (ឬចាប់ទាញដើម្បីរំកិល)"' : '';

    var cardCls = 'idc-card' + (th.horizontal ? ' is-horizontal' : '');
    var innerHtml = '';
    var outerExtraHtml = '';

    if (th.layout === 'wave') {
      innerHtml =
        '<div style="width:100%;display:flex;align-items:center;justify-content:center;gap:8px;min-height:30px;color:' + th.titleColor + ';">' +
        (showLogo ? '<div class="idc-mv-logo' + mvCls + '"' + logoAttrs + '><img src="' + esc(logoSrc) + '" style="width:30px;height:30px;object-fit:contain;display:block;" onerror="this.style.display=\'none\'"></div>' : '') +
        '<div class="idc-mv-header' + mvCls + '" style="font-size:11px;font-weight:700;text-align:center;"' + (!forPrint ? ' data-aw-drag="header"' + dragTitle : '') + '>' + esc(districtText) + '</div>' +
        '</div>' +
        '<div class="idc-photo-ring idc-mv-photo' + mvCls + '" style="width:128px;height:128px;margin-top:6px;border-color:' + th.primary + ';"' + photoAttrs + '>' +
        photoHtml + photoEditTag +
        '</div>' +
        '<div class="idc-mv-title' + mvCls + '" style="width:100%;display:flex;flex-direction:column;align-items:center;"' + (!forPrint ? ' data-aw-drag="title"' + dragTitle : '') + '>' +
        '<div class="idc-card-title" style="margin-top:26px;font-size:15.5px;color:#ffffff;text-shadow:0 1px 2px rgba(0,0,0,0.45);">' + esc(schoolName) + '</div>' +
        '<div class="idc-pill-banner">' + esc(cardTitle) + '</div>' +
        '</div>' +
        '<div class="idc-mv-body' + mvCls + '" style="width:100%;"' + (!forPrint ? ' data-aw-drag="body"' + dragTitle : '') + '>' +
        '<div class="idc-kv-table">' +
        '<div class="idc-kv-row"><span class="idc-kv-lbl">ឈ្មោះសិស្ស</span><span>:</span><span class="idc-kv-val" style="font-size:1.15em;">' + esc(stuNameVal) + '</span></div>' +
        '<div class="idc-kv-row"><span class="idc-kv-lbl">អត្តលេខ</span><span>:</span><span class="idc-kv-val">' + esc(stuCodeVal) + '</span></div>' +
        '<div class="idc-kv-row"><span class="idc-kv-lbl">ភេទ / កំណើត</span><span>:</span><span class="idc-kv-val">' + esc(genderKh + ' • ' + dobKh) + '</span></div>' +
        '<div class="idc-kv-row"><span class="idc-kv-lbl">ថ្នាក់រៀន</span><span>:</span><span class="idc-kv-val">' + esc(clsName + ' (' + cardSub + ')') + '</span></div>' +
        '<div class="idc-kv-row"><span class="idc-kv-lbl">អាណាព្យាបាល</span><span>:</span><span class="idc-kv-val">' + esc(guardianVal) + '</span></div>' +
        '<div class="idc-kv-row"><span class="idc-kv-lbl">ទូរស័ព្ទ</span><span>:</span><span class="idc-kv-val">' + esc(phoneVal) + '</span></div>' +
        (addressVal ? '<div class="idc-kv-row"><span class="idc-kv-lbl">ទីលំនៅ</span><span>:</span><span class="idc-kv-val">' + esc(addressVal) + '</span></div>' : '') +
        '</div></div>' +
        '<div class="idc-card-note idc-mv-footer' + mvCls + '" style="margin-top:auto;"' + (!forPrint ? ' data-aw-drag="footer"' + dragTitle : '') + '>' + esc(cardNote) + '</div>';
    } else if (th.layout === 'ribbon') {
      innerHtml =
        '<div class="idc-logo-top" style="color:' + th.titleColor + ';">' +
        (showLogo ? '<div class="idc-mv-logo' + mvCls + '"' + logoAttrs + '><img src="' + esc(logoSrc) + '" onerror="this.style.display=\'none\'"></div>' : '') +
        '<div class="idc-school-sub idc-mv-header' + mvCls + '"' + (!forPrint ? ' data-aw-drag="header"' + dragTitle : '') + '>' + esc(schoolName) + '</div>' +
        '</div>' +
        '<div class="idc-mv-title' + mvCls + '" style="text-align:center;"' + (!forPrint ? ' data-aw-drag="title"' + dragTitle : '') + '>' +
        '<div class="idc-card-title" style="font-size:16px;color:' + th.titleColor + ';margin-top:2px;">' + esc(cardTitle) + '</div>' +
        '<div style="font-size:10.5px;font-weight:700;letter-spacing:0.3px;color:#475569;margin-bottom:4px;">' + esc(cardSub) + '</div>' +
        '</div>' +
        '<div class="idc-photo-ring is-gold idc-mv-photo' + mvCls + '" style="width:120px;height:120px;"' + photoAttrs + '>' +
        photoHtml + photoEditTag +
        '</div>' +
        '<div class="idc-mv-body' + mvCls + '" style="width:100%;"' + (!forPrint ? ' data-aw-drag="body"' + dragTitle : '') + '>' +
        '<div class="idc-card-title" style="margin-top:24px;font-size:1.3em;color:#ffffff;text-shadow:0 1px 2px rgba(0,0,0,0.4);">' + esc(stuNameVal) + '</div>' +
        '<div style="text-align:center;color:' + th.accent + ';font-weight:700;">' + esc(clsName + ' • អត្តលេខ៖ ' + stuCodeVal) + '</div>' +
        '<div style="line-height:1.58;text-align:center;margin-top:6px;padding:0 10px;color:#f1f5f9;">' +
        'ភេទ៖ <strong>' + esc(genderKh) + '</strong> • ថ្ងៃកំណើត៖ <strong>' + esc(dobKh) + '</strong><br>' +
        'អាណាព្យាបាល៖ <strong>' + esc(guardianVal) + '</strong><br>' +
        'ទូរស័ព្ទទំនាក់ទំនង៖ <strong>' + esc(phoneVal) + '</strong>' +
        (addressVal ? ('<br>ទីលំនៅ៖ <strong>' + esc(addressVal) + '</strong>') : '') +
        '</div></div>' +
        '<div class="idc-card-footer idc-mv-footer' + mvCls + '"' + (!forPrint ? ' data-aw-drag="footer"' + dragTitle : '') + '>' +
        '<div class="idc-mini-sign"><div class="idc-mini-sign-line">' + esc(directorText) + '</div></div>' +
        '<div style="font-size:18px;color:' + th.accent + ';">✦</div>' +
        '<div class="idc-mini-sign"><div style="font-size:9.5px;opacity:0.9;">' + esc(khIssueDate) + '</div><div style="border-top:1px solid currentColor;padding-top:2px;font-weight:700;">កាលបរិច្ឆេទ</div></div>' +
        '</div>';
    } else if (th.layout === 'dark') {
      innerHtml =
        '<div class="idc-dark-frame-box"></div>' +
        (showLogo ? '<div class="idc-logo-top is-crest-lg idc-mv-logo' + mvCls + '" style="margin-top:4px;"' + logoAttrs + '><img src="' + esc(logoSrc) + '" onerror="this.style.display=\'none\'"></div>' : '') +
        '<div class="idc-mv-header' + mvCls + '" style="font-size:10px;font-weight:700;color:' + th.accent + ';text-align:center;margin-top:2px;line-height:1.4;"' + (!forPrint ? ' data-aw-drag="header"' + dragTitle : '') + '>' +
        esc(districtText) + '<br><strong>' + esc(schoolName) + '</strong>' +
        '</div>' +
        '<div class="idc-mv-title' + mvCls + '"' + (!forPrint ? ' data-aw-drag="title"' + dragTitle : '') + '>' +
        '<div class="idc-card-title" style="font-size:17.5px;color:' + th.titleColor + ';margin:4px 0 8px;">' + esc(cardTitle) + '</div>' +
        '</div>' +
        '<div class="idc-photo-ring is-gold idc-mv-photo' + mvCls + '" style="width:124px;height:124px;"' + photoAttrs + '>' +
        photoHtml + photoEditTag +
        '</div>' +
        '<div class="idc-mv-body' + mvCls + '" style="width:100%;"' + (!forPrint ? ' data-aw-drag="body"' + dragTitle : '') + '>' +
        '<div class="idc-card-title idc-gold-underline" style="margin-top:10px;font-size:1.3em;color:#ffffff;">' + esc(stuNameVal) + '</div>' +
        '<div style="font-weight:700;color:' + th.accent + ';margin-top:2px;text-align:center;">' + esc(clsName + ' • ' + cardSub) + '</div>' +
        '<div style="line-height:1.62;text-align:center;margin-top:6px;padding:0 12px;color:#e2e8f0;">' +
        'អត្តលេខ៖ <strong>' + esc(stuCodeVal) + '</strong> • ភេទ៖ <strong>' + esc(genderKh) + '</strong><br>' +
        'ថ្ងៃខែឆ្នាំកំណើត៖ <strong>' + esc(dobKh) + '</strong><br>' +
        'អាណាព្យាបាល៖ <strong>' + esc(guardianVal) + '</strong> • ទូរស័ព្ទ៖ <strong>' + esc(phoneVal) + '</strong>' +
        (addressVal ? ('<br>ទីលំនៅ៖ ' + esc(addressVal)) : '') +
        '</div></div>' +
        '<div class="idc-mv-footer' + mvCls + '" style="margin-top:auto;display:flex;align-items:center;gap:8px;padding-bottom:2px;"' + (!forPrint ? ' data-aw-drag="footer"' + dragTitle : '') + '>' +
        '<span style="display:inline-block;width:24px;height:24px;border-radius:999px;border:2px dashed ' + th.accent + ';"></span>' +
        '<span style="font-size:10px;color:' + th.accent + ';font-weight:700;">' + esc(cardNote) + '</span>' +
        '</div>';
    } else if (th.layout === 'h_purple') {
      // Horizontal Template 1 (Image 2 style - Royal Purple / Cobalt)
      innerHtml =
        '<div class="idc-h-top">' +
        '<div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1;">' +
        (showLogo ? '<div class="idc-h-crest-circle idc-mv-logo' + mvCls + '"' + logoAttrs + '><img src="' + esc(logoSrc) + '" onerror="this.style.display=\'none\'"></div>' : '') +
        '<div class="idc-mv-header' + mvCls + '" style="min-width:0;flex:1;"' + (!forPrint ? ' data-aw-drag="header"' + dragTitle : '') + '>' +
        '<div class="idc-mv-title' + mvCls + '"' + (!forPrint ? ' data-aw-drag="title"' + dragTitle : '') + '><div class="idc-card-title" style="text-align:left;font-size:15px;color:#ffffff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(schoolName) + '</div></div>' +
        '<div style="border-top:1px solid ' + th.accent + ';margin:2px 0;opacity:0.75;"></div>' +
        '<div style="font-size:10.5px;color:#f1f5f9;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(cardTitle + ' • ' + districtText) + '</div>' +
        '</div></div>' +
        '<div class="idc-mv-logo' + mvCls + '" style="width:68px;height:56px;display:flex;align-items:center;justify-content:center;flex-shrink:0;"' + logoAttrs + '>' +
        (showLogo ? '<img src="' + esc(logoSrc) + '" style="width:42px;height:42px;object-fit:contain;" onerror="this.style.display=\'none\'">' : '') +
        '</div>' +
        '</div>' +

        '<div class="idc-h-main">' +
        '<div class="idc-h-photo-wrap idc-mv-photo' + mvCls + '"' + photoAttrs + '>' +
        photoHtml + photoEditTag +
        '<div class="idc-h-photo-id-bar">អត្តលេខ៖ ' + esc(stuCodeVal) + '</div>' +
        '</div>' +
        '<div class="idc-h-info-col">' +
        '<div class="idc-h-kv-list idc-mv-body' + mvCls + '"' + (!forPrint ? ' data-aw-drag="body"' + dragTitle : '') + '>' +
        '<div class="idc-h-kv-row"><span class="idc-kv-lbl">ឈ្មោះសិស្ស</span><span>:</span><span class="idc-kv-val" style="font-size:1.15em;color:' + th.light + ';">' + esc(stuNameVal) + '</span></div>' +
        '<div class="idc-h-kv-row"><span class="idc-kv-lbl">ភេទ / កំណើត</span><span>:</span><span class="idc-kv-val">' + esc(genderKh + ' • ' + dobKh) + '</span></div>' +
        '<div class="idc-h-kv-row"><span class="idc-kv-lbl">ថ្នាក់រៀន</span><span>:</span><span class="idc-kv-val">' + esc(clsName + ' (' + cardSub + ')') + '</span></div>' +
        '<div class="idc-h-kv-row"><span class="idc-kv-lbl">អាណាព្យាបាល</span><span>:</span><span class="idc-kv-val">' + esc(guardianVal) + '</span></div>' +
        '<div class="idc-h-kv-row"><span class="idc-kv-lbl">ទូរស័ព្ទ</span><span>:</span><span class="idc-kv-val">' + esc(phoneVal) + '</span></div>' +
        (addressVal ? '<div class="idc-h-kv-row"><span class="idc-kv-lbl">ទីលំនៅ</span><span>:</span><span class="idc-kv-val">' + esc(addressVal) + '</span></div>' : '') +
        '</div>' +
        '<div class="idc-h-footer-bar idc-mv-footer' + mvCls + '"' + (!forPrint ? ' data-aw-drag="footer"' + dragTitle : '') + '>' +
        '<div style="font-size:10px;color:' + th.accent + ';font-weight:700;">' + esc(cardNote) + '</div>' +
        '<div style="text-align:right;min-width:110px;">' +
        '<div style="font-size:9px;color:' + th.accent + ';text-transform:uppercase;">ហត្ថលេខានាយកសាលា</div>' +
        '<div style="font-size:11px;font-weight:700;color:#ffffff;border-bottom:1px solid ' + th.accent + ';padding-bottom:1px;">' + esc(directorText) + '</div>' +
        '</div></div>' +
        '</div></div>';
    } else if (th.layout === 'h_dark') {
      // Horizontal Template 2 (Image 3 style - Obsidian Navy & Gold with QR)
      innerHtml =
        '<div style="display:flex;align-items:stretch;gap:14px;flex:1;">' +
        '<div style="flex:1;display:flex;flex-direction:column;justify-content:space-between;min-width:0;">' +
        '<div style="display:flex;align-items:center;gap:10px;">' +
        (showLogo ? '<div class="idc-mv-logo' + mvCls + '"' + logoAttrs + '><img src="' + esc(logoSrc) + '" style="width:42px;height:42px;object-fit:contain;flex-shrink:0;display:block;" onerror="this.style.display=\'none\'"></div>' : '') +
        '<div class="idc-mv-header' + mvCls + '" style="min-width:0;"' + (!forPrint ? ' data-aw-drag="header"' + dragTitle : '') + '>' +
        '<div class="idc-card-title" style="text-align:left;font-size:14px;color:' + th.titleColor + ';">' + esc(schoolName) + '</div>' +
        '<div style="font-size:10px;color:#cbd5e1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(districtText + ' • ' + cardSub) + '</div>' +
        '</div></div>' +

        '<div class="idc-mv-title' + mvCls + '" style="margin-top:6px;"' + (!forPrint ? ' data-aw-drag="title"' + dragTitle : '') + '>' +
        '<div class="idc-card-title" style="text-align:left;font-size:18px;color:#ffffff;">' + esc(stuNameVal) + '</div>' +
        '<div style="font-size:11px;color:' + th.accent + ';font-weight:700;margin-top:1px;">' + esc(clsName + ' • ' + cardTitle) + '</div>' +
        '</div>' +

        '<div class="idc-mv-body' + mvCls + '" style="display:grid;grid-template-columns:1fr 1fr;gap:6px 10px;font-size:11px;margin-top:4px;"' + (!forPrint ? ' data-aw-drag="body"' + dragTitle : '') + '>' +
        '<div><div style="font-size:0.85em;color:' + th.accent + ';font-weight:700;">អត្តលេខសិស្ស</div><div style="font-weight:700;color:#ffffff;">' + esc(stuCodeVal) + '</div></div>' +
        '<div><div style="font-size:0.85em;color:' + th.accent + ';font-weight:700;">ភេទ / ថ្ងៃកំណើត</div><div style="font-weight:700;color:#ffffff;">' + esc(genderKh + ' • ' + dobKh) + '</div></div>' +
        '<div><div style="font-size:0.85em;color:' + th.accent + ';font-weight:700;">អាណាព្យាបាល</div><div style="font-weight:700;color:#ffffff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(guardianVal) + '</div></div>' +
        '<div><div style="font-size:0.85em;color:' + th.accent + ';font-weight:700;">លេខទូរស័ព្ទ</div><div style="font-weight:700;color:#ffffff;">' + esc(phoneVal) + '</div></div>' +
        '</div>' +
        '</div>' +

        '<div style="width:118px;display:flex;flex-direction:column;align-items:center;justify-content:space-between;flex-shrink:0;">' +
        '<div class="idc-h-photo-wrap idc-mv-photo' + mvCls + '" style="width:106px;border-color:' + th.accent + ';"' + photoAttrs + '>' +
        photoHtml + photoEditTag +
        '</div>' +
        '<div class="idc-mv-footer' + mvCls + '" style="display:flex;align-items:center;gap:6px;width:100%;justify-content:flex-end;margin-top:4px;"' + (!forPrint ? ' data-aw-drag="footer"' + dragTitle : '') + '>' +
        '<div class="idc-h-qr-box">' + buildIdCardMiniQrSvg((stuCodeVal || '') + stuNameVal) + '</div>' +
        '<div style="font-size:9px;line-height:1.35;color:#cbd5e1;text-align:right;">' +
        '<div style="color:' + th.accent + ';font-weight:700;">ចេញថ្ងៃ</div><div>' + esc(khIssueDate) + '</div>' +
        '</div></div></div>' +
        '</div>';
      outerExtraHtml = '<div class="idc-h-gold-strip"><span>🪪 ' + esc(cardTitle) + '</span><span>' + esc(cardNote) + '</span></div>';
    } else {
      // h_clean (Image 4 style - Crisp White with Slanted Green/Sky Header & Barcode)
      innerHtml =
        '<div class="idc-h-top" style="align-items:center;">' +
        '<div style="display:flex;align-items:center;gap:8px;width:210px;color:#ffffff;">' +
        (showLogo ? '<div class="idc-mv-logo' + mvCls + '"' + logoAttrs + '><img src="' + esc(logoSrc) + '" style="width:36px;height:36px;object-fit:contain;flex-shrink:0;display:block;" onerror="this.style.display=\'none\'"></div>' : '') +
        '<div class="idc-mv-header' + mvCls + '" style="min-width:0;"' + (!forPrint ? ' data-aw-drag="header"' + dragTitle : '') + '>' +
        '<div class="idc-card-title" style="text-align:left;font-size:12.5px;color:#ffffff;line-height:1.35;">' + esc(schoolName) + '</div>' +
        '<div style="font-size:9.5px;color:#e2e8f0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(cardSub) + '</div>' +
        '</div></div>' +
        '<div class="idc-mv-title' + mvCls + '"' + (!forPrint ? ' data-aw-drag="title"' + dragTitle : '') + '><div class="idc-card-title" style="font-size:14px;color:' + th.titleColor + ';padding-bottom:14px;">' + esc(cardTitle) + '</div></div>' +
        '</div>' +

        '<div class="idc-h-main" style="margin-top:12px;">' +
        '<div class="idc-h-photo-wrap idc-mv-photo' + mvCls + '" style="border-color:#cbd5e1;width:110px;"' + photoAttrs + '>' +
        photoHtml + photoEditTag +
        '</div>' +
        '<div class="idc-h-info-col" style="justify-content:space-between;color:#0f172a;">' +
        '<div class="idc-mv-body' + mvCls + '"' + (!forPrint ? ' data-aw-drag="body"' + dragTitle : '') + '>' +
        '<div class="idc-card-title" style="text-align:left;font-size:1.35em;color:#0f172a;margin-bottom:2px;">' + esc(stuNameVal) + '</div>' +
        '<div class="idc-h-rule-row"><span style="color:' + th.primary + ';font-weight:700;">អត្តលេខ</span><span style="font-weight:700;">' + esc(stuCodeVal) + ' • ភេទ ' + esc(genderKh) + '</span></div>' +
        '<div class="idc-h-rule-row"><span style="color:' + th.primary + ';font-weight:700;">ថ្នាក់រៀន</span><span style="font-weight:700;">' + esc(clsName) + ' • កំណើត ' + esc(dobKh) + '</span></div>' +
        '<div class="idc-h-rule-row"><span style="color:' + th.primary + ';font-weight:700;">ទំនាក់ទំនង</span><span style="font-weight:700;">' + esc(guardianVal + (phoneVal !== '—' ? (' (' + phoneVal + ')') : '')) + '</span></div>' +
        '</div>' +
        '<div class="idc-mv-footer' + mvCls + '" style="margin-top:6px;"' + (!forPrint ? ' data-aw-drag="footer"' + dragTitle : '') + '>' +
        buildIdCardBarcodeSvg((stuCodeVal || '001') + stuNameVal, '#0f172a') +
        '<div style="text-align:center;font-size:9.5px;font-weight:700;letter-spacing:1.5px;color:#475569;">ID ' + esc(stuCodeVal === '—' ? '001' : stuCodeVal) + ' • ' + esc(cardNote) + '</div>' +
        '</div></div></div>';
    }

    return '<div class="' + cardCls + '" style="' + styleVars + '">' +
      buildIdCardBgSvg(th) +
      '<div class="idc-layer">' + innerHtml + '</div>' +
      outerExtraHtml +
      '</div>';
  }

  function renderIdCardsView(container) {
    var year = activeYear();
    var sc = appState.school || {};
    var classId = uiState.selectedClassId;
    var cls = year.classes.find(function (c) { return c.id === classId; });
    var classStudents = year.students
      .filter(function (s) { return s.classId === classId; })
      .slice()
      .sort(function (a, b) {
        return String(a.code || '').localeCompare(String(b.code || ''), 'km');
      });

    var selectedStu = classStudents.find(function (s) { return s.id === uiState.idCardStudentId; }) || classStudents[0] || null;
    if (selectedStu) uiState.idCardStudentId = selectedStu.id;

    var curTheme = sc.idCardTheme || 'idc_blue_wave';
    var curTitleFont = sc.idCardTitleFont || HONOR_FONT_CHOICES[0].val;
    var curBodyFont = sc.idCardBodyFont || HONOR_FONT_CHOICES[6].val;
    var edOpen = uiState.idCardEditorOpen !== false;
    var edTab = uiState.idCardEditorTab === 'layout' ? 'layout' : 'content';

    function getIdCardOverrides() {
      return {
        name: uiState.idcNameOverride || '',
        code: uiState.idcCodeOverride || '',
        gender: uiState.idcGenderOverride || 'auto',
        dob: uiState.idcDobOverride || '',
        className: uiState.idcClassOverride || '',
        guardian: uiState.idcGuardianOverride || '',
        phone: uiState.idcPhoneOverride || '',
        currentPlace: uiState.idcAddressOverride || ''
      };
    }

    var html = '<div class="card">' +
      '<div class="toolbar">' +
      '<div class="field"><label>ថ្នាក់រៀន</label><select id="idcClassSel">' + buildClassOptionsHtml(classId) + '</select></div>' +
      '<div class="field"><label>ជ្រើសរើសសិស្ស</label><select id="idcStuSel">' +
      (classStudents.length
        ? classStudents.map(function (s) {
            return '<option value="' + esc(s.id) + '"' + (selectedStu && s.id === selectedStu.id ? ' selected' : '') + '>' +
              esc((s.code ? s.code + ' — ' : '') + s.name) + '</option>';
          }).join('')
        : '<option value="">-- គ្មានសិស្ស --</option>') +
      '</select></div>' +
      '<div class="field"><label>គំរូកាត (១៤ ម៉ូត បញ្ឈរ/ផ្ដេក)</label><select id="idcThemeSel">' +
      ID_CARD_THEMES.map(function (t) {
        return '<option value="' + esc(t.id) + '"' + (t.id === curTheme ? ' selected' : '') + '>' + esc(t.name) + '</option>';
      }).join('') +
      '</select></div>' +
      '<div class="field"><label>Font ចំណងជើង</label><select id="idcTitleFontSel">' +
      HONOR_FONT_CHOICES.map(function (f) {
        return '<option value="' + esc(f.val) + '"' + (f.val === curTitleFont ? ' selected' : '') + '>' + esc(f.label) + '</option>';
      }).join('') +
      '</select></div>' +
      '<div class="field"><label>Font ខ្លឹមសារ</label><select id="idcBodyFontSel">' +
      HONOR_FONT_CHOICES.map(function (f) {
        return '<option value="' + esc(f.val) + '"' + (f.val === curBodyFont ? ' selected' : '') + '>' + esc(f.label) + '</option>';
      }).join('') +
      '</select></div>' +
      '<div style="margin-left:auto;display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end;">' +
      '<button type="button" class="btn btn-secondary btn-sm" id="idcToggleEditorBtn">' + (edOpen ? '🔽 លាក់ផ្ទាំងកែទិន្នន័យ/ទីតាំង' : '✏️ កែទិន្នន័យ និងទីតាំងលើកាត') + '</button>' +
      '<button class="btn btn-primary btn-sm" id="printOneIdCardBtn">បោះពុម្ពកាតសិស្សនេះ (A4)</button>' +
      '<button class="btn btn-secondary btn-sm" id="printAllIdCardsBtn">បោះពុម្ពទាំងអស់ក្នុងថ្នាក់ (' + (getIdCardTheme(curTheme).horizontal ? '៦ កាត/សន្លឹក A4' : '៤ កាត/សន្លឹក A4') + ')</button>' +
      '</div></div>' +
      '<input type="file" id="idcLogoInput" accept="image/*" style="display:none;">' +
      '<input type="file" id="idcStuPhotoInput" accept="image/*" style="display:none;">';

    if (edOpen) {
      html += '<div class="aw-editor-panel">' +
        '<div class="aw-editor-head">' +
        '<div class="aw-editor-tabs">' +
        '<button type="button" class="aw-edtab-btn' + (edTab === 'content' ? ' active' : '') + '" data-idc-edtab="content">📝 កែអត្ថន័យ និងព័ត៌មានសិស្ស</button>' +
        '<button type="button" class="aw-edtab-btn' + (edTab === 'layout' ? ' active' : '') + '" data-idc-edtab="layout">📍 កែទីតាំង និងទំហំ (ឬចាប់ទាញផ្ទាល់)</button>' +
        '</div>' +
        '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">' +
        '<button type="button" class="btn btn-secondary btn-sm" id="idcUploadLogoBtn">🖼️ ប្ដូរ Logo</button>' +
        (sc.idCardLogoImg ? '<button type="button" class="btn btn-secondary btn-sm" id="idcResetLogoBtn">លំនាំដើម Logo</button>' : '') +
        '<label style="display:inline-flex;align-items:center;gap:4px;font-size:12px;"><input type="checkbox" id="idcShowLogoChk"' + (sc.idCardLogoHide ? '' : ' checked') + '> បង្ហាញ Logo</label>' +
        '<button type="button" class="btn btn-secondary btn-sm" id="idcResetFieldsBtn">↺ កំណត់អូតូដើមវិញ</button>' +
        '</div></div>';

      if (edTab === 'content') {
        html += '<div class="aw-editor-grid">' +
          '<div class="field"><label>ចំណងជើងលើកាត</label><input type="text" id="idcTitleInp" value="' + esc(sc.idCardTitle || 'កាតសម្គាល់ខ្លួនសិស្ស') + '"></div>' +
          '<div class="field"><label>ចំណងជើងរង (ទទេ = អូតូ)</label><input type="text" id="idcSubInp" value="' + esc(sc.idCardSubtitle || '') + '" placeholder="ឆ្នាំសិក្សា ' + esc(year.label) + '"></div>' +
          '<div class="field"><label>ឈ្មោះសាលាលើកាត (ទទេ = អូតូ)</label><input type="text" id="idcSchoolInp" value="' + esc(sc.idCardSchoolText || '') + '" placeholder="' + esc(sc.schoolName || '') + '"></div>' +
          '<div class="field"><label>ការិយាល័យ / ស្ថាប័នលើ (ទទេ = អូតូ)</label><input type="text" id="idcDistrictInp" value="' + esc(sc.idCardDistrictText || '') + '" placeholder="' + esc(sc.district || '') + '"></div>' +
          '<div class="field"><label>ឈ្មោះនាយក/នាយិកាលើកាត (ទទេ = អូតូ)</label><input type="text" id="idcDirectorInp" value="' + esc(sc.idCardDirectorText || '') + '" placeholder="' + esc(sc.directorName || '') + '"></div>' +
          '<div class="field"><label>កាលបរិច្ឆេទចេញកាត (ទទេ = អូតូ)</label><input type="text" id="idcIssueDateInp" value="' + esc(sc.idCardIssueDateText || '') + '" placeholder="ថ្ងៃ ខែ ឆ្នាំ"></div>' +
          '<div class="field span-2"><label>ពាក្យសម្គាល់ក្រោមកាត</label><input type="text" id="idcNoteInp" value="' + esc(sc.idCardNote || 'សូមពាក់កាតនេះជានិច្ចពេលចូលសាលារៀន') + '"></div>' +
          '<div class="field"><label>ឈ្មោះសិស្សលើកាត (ទទេ = អូតូ)</label><input type="text" id="idcStuNameInp" value="' + esc(uiState.idcNameOverride || '') + '" placeholder="' + esc(selectedStu ? selectedStu.name : '') + '"></div>' +
          '<div class="field"><label>អត្តលេខ (ទទេ = អូតូ)</label><input type="text" id="idcStuCodeInp" value="' + esc(uiState.idcCodeOverride || '') + '" placeholder="' + esc(selectedStu ? (selectedStu.code || '') : '') + '"></div>' +
          '<div class="field"><label>ភេទលើកាត</label><select id="idcStuGenderSel">' +
          '<option value="auto"' + ((uiState.idcGenderOverride || 'auto') === 'auto' ? ' selected' : '') + '>ស្វ័យប្រវត្តិ</option>' +
          '<option value="M"' + (uiState.idcGenderOverride === 'M' ? ' selected' : '') + '>ប្រុស</option>' +
          '<option value="F"' + (uiState.idcGenderOverride === 'F' ? ' selected' : '') + '>ស្រី</option>' +
          '</select></div>' +
          '<div class="field"><label>ថ្ងៃខែឆ្នាំកំណើត (ទទេ = អូតូ)</label><input type="text" id="idcStuDobInp" value="' + esc(uiState.idcDobOverride || '') + '" placeholder="' + esc(selectedStu && selectedStu.dob ? Defaults.formatKhmerDob(selectedStu.dob) : '—') + '"></div>' +
          '<div class="field"><label>ថ្នាក់រៀនលើកាត (ទទេ = អូតូ)</label><input type="text" id="idcStuClassInp" value="' + esc(uiState.idcClassOverride || '') + '" placeholder="' + esc(cls ? cls.name : '') + '"></div>' +
          '<div class="field"><label>អាណាព្យាបាល (ទទេ = អូតូ)</label><input type="text" id="idcStuGuardianInp" value="' + esc(uiState.idcGuardianOverride || '') + '" placeholder="' + esc(selectedStu ? (selectedStu.guardian || selectedStu.fatherName || selectedStu.motherName || '') : '') + '"></div>' +
          '<div class="field"><label>លេខទូរស័ព្ទ (ទទេ = អូតូ)</label><input type="text" id="idcStuPhoneInp" value="' + esc(uiState.idcPhoneOverride || '') + '" placeholder="' + esc(selectedStu ? (selectedStu.phone || '') : '') + '"></div>' +
          '<div class="field"><label>ទីលំនៅបច្ចុប្បន្ន (ទទេ = អូតូ)</label><input type="text" id="idcStuAddrInp" value="' + esc(uiState.idcAddressOverride || '') + '" placeholder="' + esc(selectedStu ? (selectedStu.currentPlace || '') : '') + '"></div>' +
          '</div>' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-top:8px;">' +
          '<span style="font-size:11.5px;color:#475569;">💡 ការកែឈ្មោះសាលា/ចំណងជើង អនុវត្តលើគ្រប់កាត។ ការកែព័ត៌មានសិស្សផ្ដល់ភាពងាយស្រួលភ្លាមៗ ឬចុចរក្សាទុកចូលបញ្ជីសិស្ស។</span>' +
          (selectedStu ? '<button type="button" class="btn btn-primary btn-sm" id="idcSaveStuBtn">💾 រក្សាទុកព័ត៌មានសិស្សនេះចូលបញ្ជី</button>' : '') +
          '</div>';
      } else {
        html += '<div class="aw-slider-row">' +
          '<div><label><span>ទំហំ Logo</span><span id="idcLogoSizeVal">' + (Number(sc.idCardLogoSize) || 34) + 'px</span></label><input type="range" id="idcLogoSizeRng" min="22" max="64" value="' + (Number(sc.idCardLogoSize) || 34) + '"></div>' +
          '<div><label><span>Logo (ឆ្វេង-ស្ដាំ X)</span><span id="idcLogoXVal">' + (Number(sc.idCardLogoX) || 0) + 'px</span></label><input type="range" id="idcLogoXRng" min="-120" max="120" value="' + (Number(sc.idCardLogoX) || 0) + '"></div>' +
          '<div><label><span>Logo (លើ-ក្រោម Y)</span><span id="idcLogoYVal">' + (Number(sc.idCardLogoY) || 0) + 'px</span></label><input type="range" id="idcLogoYRng" min="-120" max="120" value="' + (Number(sc.idCardLogoY) || 0) + '"></div>' +
          '<div><label><span>ក្បាលកាត (ឆ្វេង-ស្ដាំ X)</span><span id="idcHeaderXVal">' + (Number(sc.idCardHeaderX) || 0) + 'px</span></label><input type="range" id="idcHeaderXRng" min="-120" max="120" value="' + (Number(sc.idCardHeaderX) || 0) + '"></div>' +
          '<div><label><span>ក្បាលកាត (លើ-ក្រោម Y)</span><span id="idcHeaderYVal">' + (Number(sc.idCardHeaderY) || 0) + 'px</span></label><input type="range" id="idcHeaderYRng" min="-120" max="120" value="' + (Number(sc.idCardHeaderY) || 0) + '"></div>' +
          '<div><label><span>ទំហំរូបថតសិស្ស</span><span id="idcPhotoScaleVal">' + (Number(sc.idCardPhotoScale) || 100) + '%</span></label><input type="range" id="idcPhotoScaleRng" min="70" max="135" value="' + (Number(sc.idCardPhotoScale) || 100) + '"></div>' +
          '<div><label><span>រូបសិស្ស (ឆ្វេង-ស្ដាំ X)</span><span id="idcPhotoXVal">' + (Number(sc.idCardPhotoX) || 0) + 'px</span></label><input type="range" id="idcPhotoXRng" min="-120" max="120" value="' + (Number(sc.idCardPhotoX) || 0) + '"></div>' +
          '<div><label><span>រូបសិស្ស (លើ-ក្រោម Y)</span><span id="idcPhotoYVal">' + (Number(sc.idCardPhotoY) || 0) + 'px</span></label><input type="range" id="idcPhotoYRng" min="-120" max="120" value="' + (Number(sc.idCardPhotoY) || 0) + '"></div>' +
          '<div><label><span>ទំហំចំណងជើង</span><span id="idcTitleSizeVal">' + (Number(sc.idCardTitleSize) || 15) + 'px</span></label><input type="range" id="idcTitleSizeRng" min="11" max="22" step="0.5" value="' + (Number(sc.idCardTitleSize) || 15) + '"></div>' +
          '<div><label><span>ចំណងជើង (ឆ្វេង-ស្ដាំ X)</span><span id="idcTitleXVal">' + (Number(sc.idCardTitleX) || 0) + 'px</span></label><input type="range" id="idcTitleXRng" min="-120" max="120" value="' + (Number(sc.idCardTitleX) || 0) + '"></div>' +
          '<div><label><span>ចំណងជើង (លើ-ក្រោម Y)</span><span id="idcTitleYVal">' + (Number(sc.idCardTitleY) || 0) + 'px</span></label><input type="range" id="idcTitleYRng" min="-120" max="120" value="' + (Number(sc.idCardTitleY) || 0) + '"></div>' +
          '<div><label><span>ទំហំអក្សរព័ត៌មាន</span><span id="idcBodySizeVal">' + (Number(sc.idCardBodySize) || 11.5) + 'px</span></label><input type="range" id="idcBodySizeRng" min="9" max="16" step="0.5" value="' + (Number(sc.idCardBodySize) || 11.5) + '"></div>' +
          '<div><label><span>ព័ត៌មានសិស្ស (ឆ្វេង-ស្ដាំ X)</span><span id="idcBodyXVal">' + (Number(sc.idCardBodyX) || 0) + 'px</span></label><input type="range" id="idcBodyXRng" min="-120" max="120" value="' + (Number(sc.idCardBodyX) || 0) + '"></div>' +
          '<div><label><span>ព័ត៌មានសិស្ស (លើ-ក្រោម Y)</span><span id="idcBodyYVal">' + (Number(sc.idCardBodyY) || 0) + 'px</span></label><input type="range" id="idcBodyYRng" min="-120" max="120" value="' + (Number(sc.idCardBodyY) || 0) + '"></div>' +
          '<div><label><span>បាតកាត/ហត្ថលេខា X</span><span id="idcFooterXVal">' + (Number(sc.idCardFooterX) || 0) + 'px</span></label><input type="range" id="idcFooterXRng" min="-120" max="120" value="' + (Number(sc.idCardFooterX) || 0) + '"></div>' +
          '<div><label><span>បាតកាត/ហត្ថលេខា Y</span><span id="idcFooterYVal">' + (Number(sc.idCardFooterY) || 0) + 'px</span></label><input type="range" id="idcFooterYRng" min="-120" max="120" value="' + (Number(sc.idCardFooterY) || 0) + '"></div>' +
          '</div>' +
          '<div style="font-size:11.5px;color:#1d4ed8;font-weight:700;margin-top:8px;">💡 គន្លឹះ៖ បងអាចប្រើ Slider ខាងលើ ឬ <strong>ចុច-ទាញ (Drag) Logo រូបសិស្ស ចំណងជើង ព័ត៌មាន និងបាតកាតដោយផ្ទាល់នៅលើកាត</strong> គ្រប់ម៉ូតទាំងបញ្ឈរ និងផ្ដេក!</div>';
      }
      html += '</div>';
    }

    html += '<div style="font-size:12px;font-weight:700;color:var(--primary-dark);margin-top:8px;">🪪 ជ្រើសរើសម៉ូតកាតសម្គាល់ខ្លួនសិស្ស (' + Defaults.toKhmerDigits(ID_CARD_THEMES.length) + ' ម៉ូត — បញ្ឈរ ' + Defaults.toKhmerDigits(ID_CARD_THEMES.filter(function (t) { return !t.horizontal; }).length) + ' / ផ្ដេក ' + Defaults.toKhmerDigits(ID_CARD_THEMES.filter(function (t) { return Boolean(t.horizontal); }).length) + ')៖</div>' +
      '<div class="aw-theme-strip">' +
      ID_CARD_THEMES.map(function (t) {
        var oBadge = t.horizontal ? '<span class="aw-badge-orient is-l">ផ្ដេក</span>' : '<span class="aw-badge-orient is-p">បញ្ឈរ</span>';
        return '<button type="button" class="aw-theme-card' + (t.id === curTheme ? ' active' : '') + '" data-idc-theme="' + esc(t.id) + '">' +
          '<span class="aw-theme-swatch" style="background:linear-gradient(135deg,' + t.primary + ' 0%,' + t.accent + ' 70%,' + t.light + ' 100%);border-color:' + t.primary + ';"></span>' +
          '<span>' + esc(t.name) + '</span>' + oBadge + '</button>';
      }).join('') +
      '</div></div>';

    html += '<div id="idcLivePreviewWrap">';
    if (!cls || !selectedStu) {
      html += '<div class="card"><div class="notice notice-warn">មិនទាន់មានសិស្សក្នុងថ្នាក់នេះទេ។ សូមជ្រើសរើសថ្នាក់រៀន ឬបញ្ចូលឈ្មោះសិស្សជាមុនសិន។</div></div>';
    } else {
      html += '<div class="idc-preview-stage">' + buildSingleIdCardHtml(year, cls, selectedStu, false, getIdCardOverrides()) + '</div>';
    }
    html += '</div>';

    container.innerHTML = html;

    function refreshLiveIdCard() {
      var wrap = document.getElementById('idcLivePreviewWrap');
      if (!wrap || !cls || !selectedStu) return;
      wrap.innerHTML = '<div class="idc-preview-stage">' + buildSingleIdCardHtml(year, cls, selectedStu, false, getIdCardOverrides()) + '</div>';
      bindCardInteractions();
    }

    var stuPhotoInp = document.getElementById('idcStuPhotoInput');
    var logoInp = document.getElementById('idcLogoInput');
    var idcDragState = { justDragged: false };
    var IDC_DRAG_SPEC = {
      logo: { xProp: 'idCardLogoX', yProp: 'idCardLogoY', xVar: '--idc-logo-x', yVar: '--idc-logo-y', xRng: 'idcLogoXRng', xVal: 'idcLogoXVal', yRng: 'idcLogoYRng', yVal: 'idcLogoYVal', minX: -120, maxX: 120, minY: -120, maxY: 120 },
      header: { xProp: 'idCardHeaderX', yProp: 'idCardHeaderY', xVar: '--idc-hdr-x', yVar: '--idc-hdr-y', xRng: 'idcHeaderXRng', xVal: 'idcHeaderXVal', yRng: 'idcHeaderYRng', yVal: 'idcHeaderYVal', minX: -120, maxX: 120, minY: -120, maxY: 120 },
      photo: { xProp: 'idCardPhotoX', yProp: 'idCardPhotoY', xVar: '--idc-photo-x', yVar: '--idc-photo-y', xRng: 'idcPhotoXRng', xVal: 'idcPhotoXVal', yRng: 'idcPhotoYRng', yVal: 'idcPhotoYVal', minX: -120, maxX: 120, minY: -120, maxY: 120 },
      title: { xProp: 'idCardTitleX', yProp: 'idCardTitleY', xVar: '--idc-title-x', yVar: '--idc-title-y', xRng: 'idcTitleXRng', xVal: 'idcTitleXVal', yRng: 'idcTitleYRng', yVal: 'idcTitleYVal', minX: -120, maxX: 120, minY: -120, maxY: 120 },
      body: { xProp: 'idCardBodyX', yProp: 'idCardBodyY', xVar: '--idc-body-x', yVar: '--idc-body-y', xRng: 'idcBodyXRng', xVal: 'idcBodyXVal', yRng: 'idcBodyYRng', yVal: 'idcBodyYVal', minX: -120, maxX: 120, minY: -120, maxY: 120 },
      footer: { xProp: 'idCardFooterX', yProp: 'idCardFooterY', xVar: '--idc-ftr-x', yVar: '--idc-ftr-y', xRng: 'idcFooterXRng', xVal: 'idcFooterXVal', yRng: 'idcFooterYRng', yVal: 'idcFooterYVal', minX: -120, maxX: 120, minY: -120, maxY: 120 }
    };

    function bindCardInteractions() {
      container.querySelectorAll('[data-idc-stu-photo]').forEach(function (el) {
        el.addEventListener('click', function () {
          if (idcDragState.justDragged) return;
          if (stuPhotoInp) stuPhotoInp.click();
        });
      });
      container.querySelectorAll('[data-idc-logo-click]').forEach(function (el) {
        el.addEventListener('click', function () {
          if (idcDragState.justDragged) return;
          if (logoInp) logoInp.click();
        });
      });
      idcDragState = attachPreviewDragHandlers(container, '.idc-card', IDC_DRAG_SPEC, schedulePersist);
    }
    bindCardInteractions();

    function clearIdcStudentOverrides() {
      uiState.idcNameOverride = '';
      uiState.idcCodeOverride = '';
      uiState.idcGenderOverride = 'auto';
      uiState.idcDobOverride = '';
      uiState.idcClassOverride = '';
      uiState.idcGuardianOverride = '';
      uiState.idcPhoneOverride = '';
      uiState.idcAddressOverride = '';
    }

    document.getElementById('idcClassSel').addEventListener('change', function (e) {
      uiState.selectedClassId = e.target.value;
      uiState.idCardStudentId = '';
      clearIdcStudentOverrides();
      render();
    });
    document.getElementById('idcStuSel').addEventListener('change', function (e) {
      uiState.idCardStudentId = e.target.value;
      clearIdcStudentOverrides();
      render();
    });
    document.getElementById('idcThemeSel').addEventListener('change', function (e) {
      if (!appState.school) appState.school = {};
      appState.school.idCardTheme = e.target.value;
      schedulePersist();
      render();
    });
    container.querySelectorAll('[data-idc-theme]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (!appState.school) appState.school = {};
        appState.school.idCardTheme = btn.getAttribute('data-idc-theme');
        schedulePersist();
        render();
      });
    });
    document.getElementById('idcTitleFontSel').addEventListener('change', function (e) {
      if (!appState.school) appState.school = {};
      appState.school.idCardTitleFont = e.target.value;
      schedulePersist();
      refreshLiveIdCard();
    });
    document.getElementById('idcBodyFontSel').addEventListener('change', function (e) {
      if (!appState.school) appState.school = {};
      appState.school.idCardBodyFont = e.target.value;
      schedulePersist();
      refreshLiveIdCard();
    });
    document.getElementById('idcToggleEditorBtn').addEventListener('click', function () {
      uiState.idCardEditorOpen = !(uiState.idCardEditorOpen !== false);
      render();
    });
    container.querySelectorAll('[data-idc-edtab]').forEach(function (tabBtn) {
      tabBtn.addEventListener('click', function () {
        uiState.idCardEditorTab = tabBtn.getAttribute('data-idc-edtab');
        render();
      });
    });

    [
      ['idcTitleInp', 'idCardTitle'],
      ['idcSubInp', 'idCardSubtitle'],
      ['idcSchoolInp', 'idCardSchoolText'],
      ['idcDistrictInp', 'idCardDistrictText'],
      ['idcDirectorInp', 'idCardDirectorText'],
      ['idcIssueDateInp', 'idCardIssueDateText'],
      ['idcNoteInp', 'idCardNote']
    ].forEach(function (pair) {
      var el = document.getElementById(pair[0]);
      if (el) {
        el.addEventListener('input', function () {
          if (!appState.school) appState.school = {};
          appState.school[pair[1]] = el.value;
          schedulePersist();
          refreshLiveIdCard();
        });
      }
    });

    [
      ['idcStuNameInp', 'idcNameOverride'],
      ['idcStuCodeInp', 'idcCodeOverride'],
      ['idcStuDobInp', 'idcDobOverride'],
      ['idcStuClassInp', 'idcClassOverride'],
      ['idcStuGuardianInp', 'idcGuardianOverride'],
      ['idcStuPhoneInp', 'idcPhoneOverride'],
      ['idcStuAddrInp', 'idcAddressOverride']
    ].forEach(function (pair) {
      var el = document.getElementById(pair[0]);
      if (el) {
        el.addEventListener('input', function () {
          uiState[pair[1]] = el.value;
          refreshLiveIdCard();
        });
      }
    });
    var idcStuGenderSel = document.getElementById('idcStuGenderSel');
    if (idcStuGenderSel) {
      idcStuGenderSel.addEventListener('change', function () {
        uiState.idcGenderOverride = idcStuGenderSel.value;
        refreshLiveIdCard();
      });
    }

    var idcSaveStuBtn = document.getElementById('idcSaveStuBtn');
    if (idcSaveStuBtn && selectedStu) {
      idcSaveStuBtn.addEventListener('click', function () {
        if (uiState.idcNameOverride && uiState.idcNameOverride.trim()) {
          var spIdc = Defaults.splitKhmerName(uiState.idcNameOverride.trim());
          selectedStu.lastName = spIdc.lastName;
          selectedStu.firstName = spIdc.firstName;
          selectedStu.name = spIdc.fullName;
        }
        if (uiState.idcCodeOverride && uiState.idcCodeOverride.trim()) selectedStu.code = uiState.idcCodeOverride.trim();
        if (uiState.idcGenderOverride && uiState.idcGenderOverride !== 'auto') selectedStu.gender = uiState.idcGenderOverride;
        if (uiState.idcGuardianOverride && uiState.idcGuardianOverride.trim()) selectedStu.guardian = uiState.idcGuardianOverride.trim();
        if (uiState.idcPhoneOverride && uiState.idcPhoneOverride.trim()) selectedStu.phone = uiState.idcPhoneOverride.trim();
        if (uiState.idcAddressOverride && uiState.idcAddressOverride.trim()) selectedStu.currentPlace = uiState.idcAddressOverride.trim();
        clearIdcStudentOverrides();
        persistNow(false).then(function () {
          showToast('បានរក្សាទុកព័ត៌មានសិស្សចូលបញ្ជីរួចរាល់!', 'success');
          render();
        });
      });
    }

    function bindIdcSlider(elId, valId, propName, unitStr) {
      var el = document.getElementById(elId);
      if (!el) return;
      el.addEventListener('input', function () {
        if (!appState.school) appState.school = {};
        appState.school[propName] = Number(el.value);
        var valEl = document.getElementById(valId);
        if (valEl) valEl.textContent = el.value + unitStr;
        schedulePersist();
        refreshLiveIdCard();
      });
    }
    bindIdcSlider('idcLogoSizeRng', 'idcLogoSizeVal', 'idCardLogoSize', 'px');
    bindIdcSlider('idcLogoXRng', 'idcLogoXVal', 'idCardLogoX', 'px');
    bindIdcSlider('idcLogoYRng', 'idcLogoYVal', 'idCardLogoY', 'px');
    bindIdcSlider('idcHeaderXRng', 'idcHeaderXVal', 'idCardHeaderX', 'px');
    bindIdcSlider('idcHeaderYRng', 'idcHeaderYVal', 'idCardHeaderY', 'px');
    bindIdcSlider('idcPhotoScaleRng', 'idcPhotoScaleVal', 'idCardPhotoScale', '%');
    bindIdcSlider('idcPhotoXRng', 'idcPhotoXVal', 'idCardPhotoX', 'px');
    bindIdcSlider('idcPhotoYRng', 'idcPhotoYVal', 'idCardPhotoY', 'px');
    bindIdcSlider('idcTitleSizeRng', 'idcTitleSizeVal', 'idCardTitleSize', 'px');
    bindIdcSlider('idcTitleXRng', 'idcTitleXVal', 'idCardTitleX', 'px');
    bindIdcSlider('idcTitleYRng', 'idcTitleYVal', 'idCardTitleY', 'px');
    bindIdcSlider('idcBodySizeRng', 'idcBodySizeVal', 'idCardBodySize', 'px');
    bindIdcSlider('idcBodyXRng', 'idcBodyXVal', 'idCardBodyX', 'px');
    bindIdcSlider('idcBodyYRng', 'idcBodyYVal', 'idCardBodyY', 'px');
    bindIdcSlider('idcFooterXRng', 'idcFooterXVal', 'idCardFooterX', 'px');
    bindIdcSlider('idcFooterYRng', 'idcFooterYVal', 'idCardFooterY', 'px');

    var idcResetFieldsBtn = document.getElementById('idcResetFieldsBtn');
    if (idcResetFieldsBtn) {
      idcResetFieldsBtn.addEventListener('click', function () {
        if (!appState.school) appState.school = {};
        appState.school.idCardTitle = 'កាតសម្គាល់ខ្លួនសិស្ស';
        appState.school.idCardSubtitle = '';
        appState.school.idCardNote = 'សូមពាក់កាតនេះជានិច្ចពេលចូលសាលារៀន';
        appState.school.idCardSchoolText = '';
        appState.school.idCardDistrictText = '';
        appState.school.idCardDirectorText = '';
        appState.school.idCardIssueDateText = '';
        appState.school.idCardLogoSize = 34;
        appState.school.idCardLogoX = 0;
        appState.school.idCardLogoY = 0;
        appState.school.idCardHeaderX = 0;
        appState.school.idCardHeaderY = 0;
        appState.school.idCardPhotoScale = 100;
        appState.school.idCardPhotoX = 0;
        appState.school.idCardPhotoY = 0;
        appState.school.idCardTitleSize = 15;
        appState.school.idCardTitleX = 0;
        appState.school.idCardTitleY = 0;
        appState.school.idCardBodySize = 11.5;
        appState.school.idCardBodyX = 0;
        appState.school.idCardBodyY = 0;
        appState.school.idCardFooterX = 0;
        appState.school.idCardFooterY = 0;
        clearIdcStudentOverrides();
        persistNow(false).then(function () {
          showToast('បានកំណត់អត្ថន័យ និងទីតាំងកាតឡើងវិញ!', 'success');
          render();
        });
      });
    }

    var idcUploadLogoBtn = document.getElementById('idcUploadLogoBtn');
    if (idcUploadLogoBtn) {
      idcUploadLogoBtn.addEventListener('click', function () {
        if (logoInp) logoInp.click();
      });
    }
    if (logoInp) {
      logoInp.addEventListener('change', function (e) {
        var file = e.target.files && e.target.files[0];
        if (!file) return;
        appState.school.idCardLogoHide = false;
        processSignatureOrStampFile(file, 'idCardLogoImg', 'បានបញ្ចូល Logo កាតសិស្សរួចរាល់', true);
        e.target.value = '';
      });
    }
    var resetLogoBtn = document.getElementById('idcResetLogoBtn');
    if (resetLogoBtn) {
      resetLogoBtn.addEventListener('click', function () {
        appState.school.idCardLogoImg = '';
        persistNow(false).then(render);
      });
    }
    var idcShowLogoChk = document.getElementById('idcShowLogoChk');
    if (idcShowLogoChk) {
      idcShowLogoChk.addEventListener('change', function (e) {
        if (!appState.school) appState.school = {};
        appState.school.idCardLogoHide = !e.target.checked;
        schedulePersist();
        refreshLiveIdCard();
      });
    }

    if (stuPhotoInp) {
      stuPhotoInp.addEventListener('change', function (e) {
        var file = e.target.files && e.target.files[0];
        if (!file || !selectedStu) return;
        resizePortraitPhotoFile(file, 280, function (dataUrl) {
          selectedStu.photo = dataUrl;
          persistNow(false).then(function () {
            showToast('បានរក្សាទុករូបថតសិស្សរួចរាល់!', 'success');
            render();
          });
        });
        e.target.value = '';
      });
    }

    document.getElementById('printOneIdCardBtn').addEventListener('click', function () {
      if (!cls || !selectedStu) return;
      var activeTh = getIdCardTheme((appState.school && appState.school.idCardTheme) || 'idc_blue_wave');
      var pageCls = 'idc-batch-page' + (activeTh.horizontal ? ' is-horizontal-batch' : '');
      document.getElementById('printRoot').innerHTML =
        '<div class="' + pageCls + '">' + buildSingleIdCardHtml(year, cls, selectedStu, true, getIdCardOverrides()) + '</div>';
      window.print();
    });
    document.getElementById('printAllIdCardsBtn').addEventListener('click', function () {
      if (!cls || classStudents.length === 0) {
        showToast('មិនទាន់មានសិស្សសម្រាប់បោះពុម្ពទេ!', 'error');
        return;
      }
      var activeTh = getIdCardTheme((appState.school && appState.school.idCardTheme) || 'idc_blue_wave');
      var perPage = activeTh.horizontal ? 6 : 4;
      var pageCls = 'idc-batch-page' + (activeTh.horizontal ? ' is-horizontal-batch' : '');
      var pagesHtml = '';
      for (var i = 0; i < classStudents.length; i += perPage) {
        var chunk = classStudents.slice(i, i + perPage);
        pagesHtml += '<div class="' + pageCls + '">' +
          chunk.map(function (s) { return buildSingleIdCardHtml(year, cls, s, true); }).join('') +
          '</div>';
      }
      document.getElementById('printRoot').innerHTML = pagesHtml;
      window.print();
    });
  }

  /* ==================== 4C. CLASSROOM ADMINISTRATION (GRADES 1-6) ==================== */
  var KH_WEEKDAYS = ['ចន្ទ', 'អង្គារ', 'ពុធ', 'ព្រហស្បតិ៍', 'សុក្រ', 'សៅរ៍'];

  function createDefaultScheduleRows() {
    return [
      { time: '៧:០០–៨:០០', days: ['ភាសាខ្មែរ', 'គណិតវិទ្យា', 'ភាសាខ្មែរ', 'គណិតវិទ្យា', 'ភាសាខ្មែរ', 'គណិតវិទ្យា'] },
      { time: '៨:០០–៩:០០', days: ['គណិតវិទ្យា', 'ភាសាខ្មែរ', 'វិទ្យាសាស្ត្រ', 'ភាសាខ្មែរ', 'សិក្សាសង្គម', 'ភាសាខ្មែរ'] },
      { time: '៩:១៥–១០:១៥', days: ['វិទ្យាសាស្ត្រ', 'សិក្សាសង្គម', 'គណិតវិទ្យា', 'វិទ្យាសាស្ត្រ', 'គណិតវិទ្យា', 'អប់រំសុខភាព-កីឡា'] },
      { time: '១០:១៥–១១:០០', days: ['អប់រំបំណិនជីវិត', 'ភាសាបរទេស', 'សិក្សាសង្គម', 'ភាសាបរទេស', 'អប់រំសិល្បៈ', 'ប្រជុំថ្នាក់/អនាម័យ'] }
    ];
  }

  function ensureClassAdminRecord(year, classId) {
    if (!year.classAdminData || typeof year.classAdminData !== 'object') {
      year.classAdminData = {};
    }
    if (!year.classAdminData[classId]) {
      year.classAdminData[classId] = {
        teacherPhone: '',
        monitor: '',
        viceMonitor1: '',
        viceMonitor2: '',
        desks: '',
        chairs: '',
        motto: 'ព្យាយាមគង់បានសម្រេច • វិន័យ សីលធម៌ ចំណេះដឹង',
        studentRoles: {},
        scheduleRows: createDefaultScheduleRows(),
        dutyGroups: KH_WEEKDAYS.map(function (d, i) {
          return { day: 'ថ្ងៃ' + d, groupName: 'ក្រុមទី ' + Defaults.toKhmerDigits(i + 1), members: '' };
        })
      };
    }
    var rec = year.classAdminData[classId];
    if (!rec.studentRoles) rec.studentRoles = {};
    if (!Array.isArray(rec.scheduleRows) || rec.scheduleRows.length === 0) {
      rec.scheduleRows = createDefaultScheduleRows();
    }
    if (!Array.isArray(rec.dutyGroups)) rec.dutyGroups = [];
    while (rec.dutyGroups.length < KH_WEEKDAYS.length) {
      var di = rec.dutyGroups.length;
      rec.dutyGroups.push({
        day: 'ថ្ងៃ' + KH_WEEKDAYS[di],
        groupName: 'ក្រុមទី ' + Defaults.toKhmerDigits(di + 1),
        members: ''
      });
    }
    return rec;
  }

  function computeStudentAgeText(dobIso) {
    if (!dobIso || !/^\d{4}-\d{2}-\d{2}$/.test(String(dobIso).trim())) return '—';
    var birth = new Date(dobIso + 'T00:00:00');
    var now = new Date();
    if (isNaN(birth.getTime()) || birth > now) return '—';
    var age = now.getFullYear() - birth.getFullYear();
    var mDiff = now.getMonth() - birth.getMonth();
    if (mDiff < 0 || (mDiff === 0 && now.getDate() < birth.getDate())) age--;
    return Defaults.toKhmerDigits(Math.max(0, age)) + ' ឆ្នាំ';
  }

  function getDutyStudentFullName(stu) {
    if (!stu) return '';
    var parts = getStudentNameParts(stu);
    return (parts && parts.fullName) ? parts.fullName.trim() : String(stu.name || '').trim();
  }

  function resolveDutyLeaderInfo(adminRec, classStudents, key) {
    var roleMeta = {
      monitor: { label: 'ប្រធានថ្នាក់', roles: ['ប្រធានថ្នាក់'], isCenter: true },
      viceMonitor1: { label: 'អនុប្រធានទី១', roles: ['អនុប្រធានទី ១', 'អនុប្រធានទី១'], isCenter: false },
      viceMonitor2: { label: 'អនុប្រធានទី២', roles: ['អនុប្រធានទី ២', 'អនុប្រធានទី២'], isCenter: false }
    }[key] || { label: '', roles: [], isCenter: false };

    var name = ((adminRec && adminRec[key]) || '').trim();
    var roleMatched = null;
    if (adminRec && adminRec.studentRoles) {
      roleMatched = classStudents.find(function (s) {
        var r = (adminRec.studentRoles[s.id] || '').trim();
        return roleMeta.roles.indexOf(r) >= 0;
      }) || null;
    }
    var wasCleared = adminRec && adminRec._clearedLeaders && adminRec._clearedLeaders[key];
    if (!name && roleMatched && !wasCleared) {
      name = getDutyStudentFullName(roleMatched);
    }
    var matchedStu = name ? classStudents.find(function (s) {
      return getDutyStudentFullName(s) === name || (s.name || '').trim() === name;
    }) : null;
    if (!matchedStu) matchedStu = roleMatched;

    var fallbackPhoto = (adminRec && adminRec.leaderPhotos && adminRec.leaderPhotos[key]) || '';
    var photo = (matchedStu && matchedStu.photo) || fallbackPhoto || '';

    return {
      key: key,
      label: roleMeta.label,
      name: name,
      photo: photo,
      matchedStu: matchedStu,
      isCenter: roleMeta.isCenter
    };
  }

  function extractCleanDutyNames(rawText) {
    return String(rawText || '').split(/[\r\n,、|]+/).map(function (s) {
      return s.trim()
        .replace(/^[០-៩0-9]+\s*[\.\)]\s*/, '')
        .replace(/\s*(?:[-–—]|\()?\s*(?:ប្រធាន|អនុប្រធាន|សមាជិក)\s*\)?\s*$/, '')
        .trim();
    }).filter(Boolean);
  }

  function getAssignedDutyNamesSet(adminRec, classStudents, excludeLeaderKey) {
    var used = {};
    ['viceMonitor1', 'monitor', 'viceMonitor2'].forEach(function (k) {
      if (excludeLeaderKey && k === excludeLeaderKey) return;
      var info = resolveDutyLeaderInfo(adminRec, classStudents, k);
      var nm = (info && info.name || '').trim();
      if (nm) used[nm] = true;
    });
    KH_WEEKDAYS.forEach(function (dName, dIdx) {
      var dg = (adminRec.dutyGroups && adminRec.dutyGroups[dIdx]) || {};
      extractCleanDutyNames(dg.members || '').forEach(function (nm) {
        if (nm) used[nm] = true;
      });
    });
    return used;
  }

  function buildDutyDayStudentOptionsHtml(adminRec, classStudents) {
    var usedSet = getAssignedDutyNamesSet(adminRec, classStudents, '');
    var remaining = [];
    classStudents.forEach(function (stu, sIdx) {
      var nm = getDutyStudentFullName(stu);
      if (nm && !usedSet[nm]) {
        remaining.push({ name: nm, num: sIdx + 1 });
      }
    });
    var headLabel = remaining.length > 0
      ? '+ ជ្រើសរើសសិស្ស (នៅសល់ ' + Defaults.toKhmerDigits(remaining.length) + ' នាក់)...'
      : '✓ បានជ្រើសរើសសិស្សអស់ហើយ';
    var opts = '<option value="">' + esc(headLabel) + '</option>';
    remaining.forEach(function (item) {
      var label = Defaults.toKhmerDigits(item.num) + '. ' + item.name;
      opts += '<option value="' + esc(item.name) + '">' + esc(label) + '</option>';
    });
    return opts;
  }

  function buildDutyLeaderSelectOptions(adminRec, classStudents, leaderKey, currentName) {
    var cur = (currentName || '').trim();
    var usedElsewhere = getAssignedDutyNamesSet(adminRec, classStudents, leaderKey);
    var opts = '<option value="">-- ជ្រើសរើសពីសិស្សក្នុងថ្នាក់ --</option>';
    classStudents.forEach(function (stu, sIdx) {
      var nm = getDutyStudentFullName(stu);
      if (!nm) return;
      if (nm !== cur && usedElsewhere[nm]) return;
      var selAttr = nm === cur ? ' selected' : '';
      opts += '<option value="' + esc(nm) + '"' + selAttr + '>' +
        esc(Defaults.toKhmerDigits(sIdx + 1) + '. ' + nm + (stu.gender === 'F' ? ' (ស)' : ' (ប)')) +
        '</option>';
    });
    return opts;
  }

  function getDutyMemberRoleMeta(rowIdx) {
    if (rowIdx === 0) return { label: 'ប្រធាន', cls: 'is-chief' };
    if (rowIdx === 1) return { label: 'អនុប្រធាន', cls: 'is-deputy' };
    return { label: 'សមាជិក', cls: 'is-member' };
  }

  function parseDutyMembersList(rawText) {
    var txt = String(rawText || '').trim();
    if (!txt) return [];
    var parts = txt.split(/[\r\n,、|]+/).map(function (s) {
      return s.trim().replace(/\s*(?:[-–—]|\()?\s*(?:ប្រធាន|អនុប្រធាន|សមាជិក)\s*\)?\s*$/, '').trim();
    }).filter(Boolean);
    return parts.map(function (item, idx) {
      if (/^[០-៩0-9]+\s*[\.\)]/.test(item)) return item;
      return Defaults.toKhmerDigits(idx + 1) + '. ' + item;
    });
  }

  function getDutyLogoSrc(sc) {
    sc = sc || appState.school || {};
    var mode = sc.dutyLogoMode || '';
    if (mode === 'honor' && sc.honorLogoImg) return sc.honorLogoImg;
    if (mode === 'school_icon') return 'attendance/app_icon.png';
    if (mode === 'custom' && sc.dutyLogoImg) return sc.dutyLogoImg;
    if (!mode && sc.dutyLogoImg) return sc.dutyLogoImg;
    return 'attendance/cover_emblem.png';
  }

  function buildCleaningDutyPosterHtml(year, cls, adminRec, classStudents, forPrint) {
    var sc = appState.school || {};
    var logoSrc = getDutyLogoSrc(sc);
    var leaderKeys = ['viceMonitor1', 'monitor', 'viceMonitor2'];
    var leadersHtml = leaderKeys.map(function (k) {
      var info = resolveDutyLeaderInfo(adminRec, classStudents, k);
      var photoContent = info.photo
        ? '<img src="' + esc(info.photo) + '" alt="' + esc(info.label) + '">'
        : '<div class="duty-leader-photo-empty">📷 រូបថត</div>';
      var editChip = forPrint ? '' : '<span class="duty-leader-edit-badge">ប្តូររូប</span>';
      var photoAttr = forPrint ? '' : ' data-duty-photo-key="' + esc(k) + '" title="ចុចដើម្បីប្តូរ ឬបញ្ចូលរូបថត"';
      return '<div class="duty-leader-card' + (info.isCenter ? ' is-center' : '') + '">' +
        '<div class="duty-leader-role">' + esc(info.label) + '</div>' +
        '<div class="duty-leader-photo-box"' + photoAttr + '>' + photoContent + editChip + '</div>' +
        '<div class="duty-leader-name">' + esc(info.name || '................................') + '</div>' +
        '</div>';
    }).join('');

    var thRow = KH_WEEKDAYS.map(function (day, idx) {
      return '<th class="duty-day-th-' + idx + '">' + esc(day) + '</th>';
    }).join('');

    var tdRow = KH_WEEKDAYS.map(function (day, idx) {
      var dg = (adminRec.dutyGroups && adminRec.dutyGroups[idx]) || {};
      var items = parseDutyMembersList(dg.members || '');
      var body = items.length
        ? items.map(function (line, rIdx) {
            var roleInfo = getDutyMemberRoleMeta(rIdx);
            return '<div class="duty-member-item" title="' + esc(line + ' (' + roleInfo.label + ')') + '">' +
              '<span class="duty-member-name">' + esc(line) + '</span>' +
              '<span class="duty-member-role ' + roleInfo.cls + '">' + esc(roleInfo.label) + '</span>' +
              '</div>';
          }).join('')
        : '<div style="color:#94a3b8;font-size:11px;text-align:center;margin-top:20px;">—</div>';
      return '<td>' + body + '</td>';
    }).join('');

    var watermarkHtml = sc.dutyWatermarkHide
      ? ''
      : '<img class="duty-watermark" src="' + esc(logoSrc) + '" alt="" onerror="this.style.display=\'none\'">';
    var emblemHtml = sc.dutyLogoHide
      ? ''
      : '<div class="duty-hdr-emblem-wrap"' + (!forPrint ? ' id="dutyLogoClickSlot" title="ចុចដើម្បីជ្រើសរើស ឬប្ដូរ Logo"' : '') + '>' +
        '<img class="duty-hdr-emblem" src="' + esc(logoSrc) + '" alt="Logo" onerror="this.style.display=\'none\'">' +
        (!forPrint ? '<span class="duty-logo-hover-chip">ប្ដូរ Logo</span>' : '') +
        '</div>';

    return '<div class="duty-poster-sheet">' +
      watermarkHtml +
      '<div class="duty-content-layer">' +
      '<div class="duty-header-row">' +
      '<div class="duty-hdr-left">' +
      emblemHtml +
      (sc.district ? '<div>' + esc(sc.district) + '</div>' : '') +
      (sc.province ? '<div>' + esc(sc.province) + '</div>' : '') +
      '<div><strong>' + esc(sc.schoolName || '') + '</strong></div>' +
      '<div><strong>' + esc((cls && cls.name) || '') + '</strong></div>' +
      '</div>' +
      '<div class="duty-hdr-right">' +
      '<div class="duty-hdr-kingdom">ព្រះរាជាណាចក្រកម្ពុជា<br>ជាតិ សាសនា ព្រះមហាក្សត្រ</div>' +
      '<div class="duty-hdr-ornament">~*~*~*~</div>' +
      '</div>' +
      '</div>' +
      '<div class="duty-title-block">' +
      '<div class="duty-main-title">តារាងវេនសម្អាតប្រចាំសប្តាហ៍</div><br>' +
      '<div class="duty-sub-year">ឆ្នាំសិក្សា ' + esc((year && year.label) || '') + '</div>' +
      '</div>' +
      '<div class="duty-leaders-row">' + leadersHtml + '</div>' +
      '<table class="duty-week-table"><thead><tr>' + thRow + '</tr></thead><tbody><tr>' + tdRow + '</tr></tbody></table>' +
      '</div>' +
      '<div class="duty-footer-row" style="position:relative;z-index:1;">' +
      '<div class="duty-footer-left">' + buildDirectorSignBoxHtml(sc, true) + '</div>' +
      '<div class="duty-footer-right">' +
      getEffectivePrintDateHtml(sc, uiState.printDateOverride) +
      '<div style="margin-top:8px;"><strong>គ្រូប្រចាំថ្នាក់</strong></div>' +
      '<div style="height:48px;"></div>' +
      '<div><strong>' + esc((cls && cls.teacher) || '') + '</strong></div>' +
      '</div>' +
      '</div>' +
      '</div>';
  }

  function buildClassAdminPrintHtml(year, cls, adminRec, classStudents, subTab) {
    if (subTab === 'duty') {
      return buildCleaningDutyPosterHtml(year, cls, adminRec, classStudents, true);
    }
    var sc = appState.school;
    var femaleCount = classStudents.filter(function (s) { return s.gender === 'F'; }).length;
    var maleCount = classStudents.length - femaleCount;
    var titleMap = {
      roster: 'បញ្ជីរដ្ឋបាលថ្នាក់រៀន និងតួនាទីសិស្ស',
      schedule: 'កាលវិភាគសិក្សាប្រចាំសប្តាហ៍',
      duty: 'តារាងបែងចែកវេនសម្អាតថ្នាក់រៀន'
    };

    var html = '<div class="paper-sheet' + (subTab === 'roster' ? ' landscape' : '') + '">' +
      '<div class="kh-formal-header">' +
      '<div class="kh-school-meta">' +
      '<div>' + esc(sc.province) + '</div>' +
      '<div>' + esc(sc.district) + '</div>' +
      '<div><strong>' + esc(sc.schoolName) + '</strong></div>' +
      '</div>' +
      buildKingdomBlockHtml() +
      '</div>' +
      '<div class="kh-doc-title">' + esc(titleMap[subTab] || titleMap.roster) + '</div>' +
      '<div class="kh-doc-subtitle">បន្ទប់៖ <strong>' + esc(cls.name) + '</strong> • ឆ្នាំសិក្សា <strong>' + esc(year.label) + '</strong> • គ្រូបន្ទុកថ្នាក់៖ <strong>' + esc(cls.teacher || '................') + '</strong> • សិស្ស <strong>' + Defaults.toKhmerDigits(classStudents.length) + '</strong> នាក់ (ស្រី <strong>' + Defaults.toKhmerDigits(femaleCount) + '</strong> នាក់ / ប្រុស <strong>' + Defaults.toKhmerDigits(maleCount) + '</strong> នាក់)</div>';

    if (subTab === 'roster') {
      html += '<div style="margin-bottom:8px;font-size:12px;">' +
        'ប្រធានថ្នាក់៖ <strong>' + esc(adminRec.monitor || '................') + '</strong> &nbsp;|&nbsp; ' +
        'អនុប្រធានទី១៖ <strong>' + esc(adminRec.viceMonitor1 || '................') + '</strong> &nbsp;|&nbsp; ' +
        'អនុប្រធានទី២៖ <strong>' + esc(adminRec.viceMonitor2 || '................') + '</strong> &nbsp;|&nbsp; ' +
        'តុ៖ <strong>' + esc(adminRec.desks || '—') + '</strong> &nbsp;|&nbsp; កៅអី៖ <strong>' + esc(adminRec.chairs || '—') + '</strong>' +
        '</div>' +
        '<table class="data-table register-print-table"><thead><tr>' +
        '<th>ល.រ</th><th>អត្តលេខ</th><th>គោត្តនាម</th><th>នាម</th><th>ភេទ</th><th>ថ្ងៃខែឆ្នាំកំណើត</th><th>អាយុ</th><th>តួនាទីក្នុងថ្នាក់</th><th>អាណាព្យាបាល</th><th>លេខទូរស័ព្ទ</th>' +
        '</tr></thead><tbody>';
      classStudents.forEach(function (stu, idx) {
        var role = (adminRec.studentRoles && adminRec.studentRoles[stu.id]) || 'សិស្ស';
        var np = getStudentNameParts(stu);
        html += '<tr>' +
          '<td class="text-center">' + Defaults.toKhmerDigits(idx + 1) + '</td>' +
          '<td class="text-center">' + esc(stu.code || '') + '</td>' +
          '<td><strong>' + esc(np.lastName) + '</strong></td>' +
          '<td><strong>' + esc(np.firstName) + '</strong></td>' +
          '<td class="text-center">' + (stu.gender === 'F' ? 'ស' : 'ប') + '</td>' +
          '<td class="text-center">' + esc(Defaults.formatKhmerDob(stu.dob)) + '</td>' +
          '<td class="text-center">' + esc(computeStudentAgeText(stu.dob)) + '</td>' +
          '<td class="text-center">' + esc(role) + '</td>' +
          '<td>' + esc(stu.guardian || '') + '</td>' +
          '<td class="text-center">' + esc(stu.phone || '') + '</td>' +
          '</tr>';
      });
      html += '</tbody></table>';
    } else if (subTab === 'schedule') {
      html += '<table class="data-table"><thead><tr><th>ម៉ោងសិក្សា</th>' +
        KH_WEEKDAYS.map(function (d) { return '<th>ថ្ងៃ' + d + '</th>'; }).join('') +
        '</tr></thead><tbody>';
      adminRec.scheduleRows.forEach(function (row) {
        html += '<tr><td class="text-center nowrap"><strong>' + esc(row.time || '') + '</strong></td>' +
          row.days.map(function (subj) { return '<td class="text-center">' + esc(subj || '') + '</td>'; }).join('') +
          '</tr>';
      });
      html += '</tbody></table>';
    } else {
      html += '<table class="data-table"><thead><tr><th>ថ្ងៃសិក្សា</th><th>ឈ្មោះក្រុម</th><th>បញ្ជីឈ្មោះសិស្សទទួលខុសត្រូវ</th></tr></thead><tbody>';
      adminRec.dutyGroups.forEach(function (dg) {
        html += '<tr><td class="text-center nowrap"><strong>' + esc(dg.day || '') + '</strong></td>' +
          '<td class="text-center nowrap">' + esc(dg.groupName || '') + '</td>' +
          '<td>' + esc(dg.members || '—') + '</td></tr>';
      });
      html += '</tbody></table>';
    }

    html += '<div class="sign-row" style="margin-top:16px;">' +
      buildDirectorSignBoxHtml(sc, true) +
      '<div class="sign-box">' + getEffectivePrintDateHtml(sc, uiState.printDateOverride) +
      '<div><strong>គ្រូបន្ទុកថ្នាក់</strong></div><div class="sign-space" style="height:68px;"></div>' +
      '<div><strong>' + esc((cls && cls.teacher) || '................................') + '</strong></div></div>' +
      '</div></div>';
    return html;
  }

  function renderClassAdminView(container) {
    var year = activeYear();
    var students = year.students || [];
    var sortedClasses = Defaults.sortClasses(year.classes.slice());

    // Pick initial grade based on active classes if not explicitly chosen yet
    var gradeNum = Number(uiState.classAdminGrade) || 0;
    if (gradeNum < 1 || gradeNum > 6) {
      var activeCls = sortedClasses.find(function (c) {
        return students.some(function (s) { return s.classId === c.id; }) || (c.teacher && c.teacher.trim());
      }) || sortedClasses[0];
      gradeNum = activeCls ? Number(activeCls.grade) : 1;
      uiState.classAdminGrade = gradeNum;
    }

    var gradeClasses = sortedClasses.filter(function (c) { return Number(c.grade) === gradeNum; });
    var roomId = uiState.classAdminRoomId;
    var cls = gradeClasses.find(function (c) { return c.id === roomId; });
    if (!cls) {
      cls = gradeClasses.find(function (c) {
        return students.some(function (s) { return s.classId === c.id; }) || (c.teacher && c.teacher.trim());
      }) || gradeClasses[0];
      if (cls) uiState.classAdminRoomId = cls.id;
    }

    var gradeGrads = { 1: 'grad-1', 2: 'grad-5', 3: 'grad-9', 4: 'grad-6', 5: 'grad-3', 6: 'grad-7' };
    var gradeButtonsHtml = '<div class="grade-pill-bar">';
    for (var g = 1; g <= 6; g++) {
      var gStuCount = students.filter(function (s) {
        var scCls = year.classes.find(function (c) { return c.id === s.classId; });
        return scCls && Number(scCls.grade) === g;
      }).length;
      gradeButtonsHtml += '<button type="button" class="grade-pill-btn ' + gradeGrads[g] + (gradeNum === g ? ' active' : '') + '" data-admin-grade="' + g + '">' +
        '<span>🏫 ថ្នាក់ទី ' + Defaults.toKhmerDigits(g) + '</span>' +
        '<span class="grade-pill-badge">' + Defaults.toKhmerDigits(gStuCount) + ' នាក់</span>' +
        '</button>';
    }
    gradeButtonsHtml += '</div>';

    if (!cls) {
      container.innerHTML = '<div class="card">' + gradeButtonsHtml +
        '<div class="notice notice-warn">មិនទាន់មានបន្ទប់សម្រាប់ថ្នាក់ទី ' + Defaults.toKhmerDigits(gradeNum) + ' នៅឡើយទេ។</div></div>';
      container.querySelectorAll('[data-admin-grade]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          uiState.classAdminGrade = Number(btn.getAttribute('data-admin-grade'));
          uiState.classAdminRoomId = '';
          render();
        });
      });
      return;
    }

    var adminRec = ensureClassAdminRecord(year, cls.id);
    var classStudents = students
      .filter(function (s) { return s.classId === cls.id; })
      .slice()
      .sort(function (a, b) {
        return String(a.code || '').localeCompare(String(b.code || ''), 'km');
      });
    var femaleCount = classStudents.filter(function (s) { return s.gender === 'F'; }).length;
    var maleCount = classStudents.length - femaleCount;
    var subTab = uiState.classAdminTab || 'roster';

    var html = '<div class="card">' +
      '<div class="card-header"><h2 class="card-title">📋 តារាងរដ្ឋបាលថ្នាក់រៀន — ជ្រើសរើសកម្រិតថ្នាក់ (ទី ១ ដល់ ទី ៦)</h2></div>' +
      gradeButtonsHtml +
      '<div class="toolbar">' +
      '<div class="field"><label>បន្ទប់ក្នុងថ្នាក់ទី ' + Defaults.toKhmerDigits(gradeNum) + '</label><select id="admRoomSel">' +
      gradeClasses.map(function (c) {
        var cnt = students.filter(function (s) { return s.classId === c.id; }).length;
        var suffix = cnt > 0 ? ' (' + Defaults.toKhmerDigits(cnt) + ' នាក់)' : '';
        return '<option value="' + esc(c.id) + '"' + (c.id === cls.id ? ' selected' : '') + '>' + esc(c.name + suffix) + '</option>';
      }).join('') +
      '</select></div>' +
      '<div class="field"><label>កាលបរិច្ឆេទបោះពុម្ព</label><div style="display:flex;gap:4px;"><input type="date" id="admPrintDate" value="' + esc(getToolbarDateIso()) + '"><button type="button" class="btn btn-secondary btn-sm" id="admDateTodayBtn">ថ្ងៃនេះ</button></div></div>' +
      '<div style="margin-left:auto;display:flex;gap:8px;flex-wrap:wrap;">' +
      '<button class="btn btn-primary btn-sm" id="printClassAdminBtn">🖨️ បោះពុម្ពតារាងរដ្ឋបាល (Print A4)</button>' +
      '</div></div>' +

      '<div class="stats-grid" style="margin-bottom:14px;">' +
      '<div class="stat-card"><div class="stat-label">បន្ទប់កំពុងមើល</div><div class="stat-value" style="font-size:20px;">' + esc(cls.name) + '</div><div class="stat-sub">គ្រូបន្ទុក៖ ' + esc(cls.teacher || 'មិនទាន់កំណត់') + '</div></div>' +
      '<div class="stat-card"><div class="stat-label">សិស្សសរុប</div><div class="stat-value">' + Defaults.toKhmerDigits(classStudents.length) + '</div><div class="stat-sub">នាក់</div></div>' +
      '<div class="stat-card"><div class="stat-label">ប្រុស</div><div class="stat-value">' + Defaults.toKhmerDigits(maleCount) + '</div><div class="stat-sub">នាក់</div></div>' +
      '<div class="stat-card"><div class="stat-label">ស្រី</div><div class="stat-value">' + Defaults.toKhmerDigits(femaleCount) + '</div><div class="stat-sub">នាក់</div></div>' +
      '</div>' +

      '<div class="admin-subtabs">' +
      '<button type="button" class="admin-subtab-btn' + (subTab === 'roster' ? ' active' : '') + '" data-admin-tab="roster">📊 ព័ត៌មានរដ្ឋបាល និងតួនាទីសិស្ស</button>' +
      '<button type="button" class="admin-subtab-btn' + (subTab === 'schedule' ? ' active' : '') + '" data-admin-tab="schedule">🗓️ កាលវិភាគប្រចាំសប្តាហ៍</button>' +
      '<button type="button" class="admin-subtab-btn' + (subTab === 'duty' ? ' active' : '') + '" data-admin-tab="duty">🧹 តារាងវេនសម្អាត</button>' +
      '</div>';

    if (subTab === 'roster') {
      var stuNameOpts = classStudents.map(function (s) {
        return '<option value="' + esc(s.name) + '">';
      }).join('');
      var teacherOpts = (appState.teachers || []).map(function (t) {
        var full = ((t.lastName || '') + ' ' + (t.firstName || '')).trim();
        return full ? '<option value="' + esc(full) + '">' : '';
      }).join('');

      html += '<div class="subject-box" style="margin-bottom:14px;background:#f8fbff;">' +
        '<div style="font-weight:700;font-size:13.5px;color:var(--primary-dark);margin-bottom:10px;">ព័ត៌មានទូទៅរដ្ឋបាលប្រចាំបន្ទប់ ' + esc(cls.name) + '</div>' +
        '<div class="grid-3">' +
        '<div class="field"><label>គ្រូបន្ទុកថ្នាក់</label><input type="text" id="admTeacherName" list="dlAdmTeachers" value="' + esc(cls.teacher || '') + '" placeholder="វាយ ឬជ្រើសឈ្មោះគ្រូ"><datalist id="dlAdmTeachers">' + teacherOpts + '</datalist></div>' +
        '<div class="field"><label>លេខទូរស័ព្ទគ្រូបន្ទុក</label><input type="text" id="admTeacherPhone" value="' + esc(adminRec.teacherPhone || '') + '" placeholder="ឧ. 012 345 678"></div>' +
        '<div class="field"><label>ប្រធានថ្នាក់</label><input type="text" id="admMonitor" list="dlAdmStudents" value="' + esc(adminRec.monitor || '') + '" placeholder="ជ្រើស ឬវាយឈ្មោះសិស្ស"><datalist id="dlAdmStudents">' + stuNameOpts + '</datalist></div>' +
        '<div class="field"><label>អនុប្រធានថ្នាក់ទី ១</label><input type="text" id="admVice1" list="dlAdmStudents" value="' + esc(adminRec.viceMonitor1 || '') + '" placeholder="ជ្រើស ឬវាយឈ្មោះសិស្ស"></div>' +
        '<div class="field"><label>អនុប្រធានថ្នាក់ទី ២</label><input type="text" id="admVice2" list="dlAdmStudents" value="' + esc(adminRec.viceMonitor2 || '') + '" placeholder="ជ្រើស ឬវាយឈ្មោះសិស្ស"></div>' +
        '<div class="field"><label>សម្ភារៈថ្នាក់ (តុ / កៅអី)</label><div style="display:flex;gap:6px;"><input type="text" id="admDesks" value="' + esc(adminRec.desks || '') + '" placeholder="តុ (ឧ. ១៥)"><input type="text" id="admChairs" value="' + esc(adminRec.chairs || '') + '" placeholder="កៅអី (ឧ. ៣០)"></div></div>' +
        '</div>' +
        '<div style="margin-top:10px;display:flex;justify-content:flex-end;">' +
        '<button type="button" class="btn btn-primary btn-sm" id="saveAdmInfoBtn">💾 រក្សាទុកព័ត៌មានរដ្ឋបាលថ្នាក់</button>' +
        '</div></div>';

      html += '<div class="table-wrap"><table class="data-table">' +
        '<thead><tr><th>ល.រ</th><th>អត្តលេខ</th><th>គោត្តនាម</th><th>នាម</th><th>ភេទ</th><th>ថ្ងៃខែឆ្នាំកំណើត</th><th>អាយុ</th><th>តួនាទីក្នុងថ្នាក់</th><th>អាណាព្យាបាល</th><th>លេខទូរស័ព្ទ</th></tr></thead><tbody>';
      if (classStudents.length === 0) {
        html += '<tr><td colspan="10" class="text-center">មិនទាន់មានសិស្សក្នុង ' + esc(cls.name) + ' នៅឡើយទេ។ សូមចូល «បញ្ជីឈ្មោះសិស្ស» ដើម្បីបន្ថែមសិស្ស។</td></tr>';
      } else {
        var roleChoices = ['សិស្ស', 'ប្រធានថ្នាក់', 'អនុប្រធានទី ១', 'អនុប្រធានទី ២', 'ប្រធានក្រុម', 'សណ្តាប់ធ្នាប់ / អនាម័យ'];
        classStudents.forEach(function (stu, idx) {
          var curRole = (adminRec.studentRoles && adminRec.studentRoles[stu.id]) || 'សិស្ស';
          var np = getStudentNameParts(stu);
          html += '<tr>' +
            '<td class="text-center">' + Defaults.toKhmerDigits(idx + 1) + '</td>' +
            '<td class="text-center">' + esc(stu.code || '—') + '</td>' +
            '<td>' + esc(np.lastName) + '</td>' +
            '<td><strong>' + esc(np.firstName) + '</strong></td>' +
            '<td class="text-center">' + (stu.gender === 'F' ? 'ស្រី' : 'ប្រុស') + '</td>' +
            '<td class="text-center nowrap">' + esc(Defaults.formatKhmerDob(stu.dob)) + '</td>' +
            '<td class="text-center nowrap">' + esc(computeStudentAgeText(stu.dob)) + '</td>' +
            '<td class="text-center"><select data-stu-role="' + esc(stu.id) + '" style="padding:3px 6px;">' +
            roleChoices.map(function (rc) {
              return '<option value="' + esc(rc) + '"' + (curRole === rc ? ' selected' : '') + '>' + esc(rc) + '</option>';
            }).join('') +
            '</select></td>' +
            '<td>' + esc(stu.guardian || '—') + '</td>' +
            '<td class="text-center">' + esc(stu.phone || '—') + '</td>' +
            '</tr>';
        });
      }
      html += '</tbody></table></div>';
    } else if (subTab === 'schedule') {
      html += '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px;">' +
        '<div style="font-size:13px;color:var(--text-muted);">កែប្រែម៉ោង និងមុខវិជ្ជាតាមថ្ងៃនីមួយៗសម្រាប់ ' + esc(cls.name) + ' រួចចុច «រក្សាទុកកាលវិភាគ»។</div>' +
        '<div style="display:flex;gap:8px;">' +
        '<button type="button" class="btn btn-secondary btn-sm" id="addScheduleRowBtn">+ បន្ថែមម៉ោង</button>' +
        '<button type="button" class="btn btn-primary btn-sm" id="saveScheduleBtn">💾 រក្សាទុកកាលវិភាគ</button>' +
        '</div></div>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>ម៉ោងសិក្សា</th>' +
        KH_WEEKDAYS.map(function (d) { return '<th>ថ្ងៃ' + d + '</th>'; }).join('') +
        '</tr></thead><tbody>';
      adminRec.scheduleRows.forEach(function (row, rIdx) {
        html += '<tr><td><input type="text" data-sch-time="' + rIdx + '" value="' + esc(row.time || '') + '" style="width:110px;"></td>' +
          row.days.map(function (subj, dIdx) {
            return '<td><input type="text" data-sch-cell="' + rIdx + ':' + dIdx + '" value="' + esc(subj || '') + '" style="width:100%;min-width:95px;"></td>';
          }).join('') +
          '</tr>';
      });
      html += '</tbody></table></div>';
    } else {
      var scDuty = appState.school || {};
      var dutyLogoMode = scDuty.dutyLogoMode || (scDuty.dutyLogoImg ? 'custom' : 'default');
      var monInfo = resolveDutyLeaderInfo(adminRec, classStudents, 'monitor');
      var v1Info = resolveDutyLeaderInfo(adminRec, classStudents, 'viceMonitor1');
      var v2Info = resolveDutyLeaderInfo(adminRec, classStudents, 'viceMonitor2');

      var initialUsedDutyNames = getAssignedDutyNamesSet(adminRec, classStudents, '');
      html += '<datalist id="dutyStudentsDatalist">' +
        classStudents.map(function (s) {
          var nm = getDutyStudentFullName(s);
          return (nm && !initialUsedDutyNames[nm]) ? '<option value="' + esc(nm) + '">' : '';
        }).join('') +
        '</datalist>' +
        '<input type="file" id="dutyLeaderPhotoInput" accept="image/*" style="display:none">' +
        '<input type="file" id="dutyLogoFileInput" accept="image/*" style="display:none">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px;">' +
        '<div style="font-size:13px;color:var(--text-muted);">ជ្រើសរើសសិស្សក្នុងថ្នាក់ដាក់តាមថ្ងៃ ចន្ទ–សៅរ៍ ឬជ្រើសរើសប្រធាន/អនុប្រធាន និង Logo ក្បាលទំព័រ៖</div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
        '<button type="button" class="btn btn-secondary btn-sm" id="autoAssignDutyBtn">✨ បែងចែកសិស្សជាក្រុមអូតូ</button>' +
        '<button type="button" class="btn btn-primary btn-sm" id="saveDutyBtn">💾 រក្សាទុកវេនសម្អាត</button>' +
        '<button type="button" class="btn btn-primary btn-sm" id="printDutyDirectBtn" style="background:linear-gradient(135deg,#0f766e,#14b8a6);border:none;">🖨️ បោះពុម្ពតារាងវេនសម្អាត (A4)</button>' +
        '</div></div>' +
        '<div class="duty-logo-bar">' +
        '<span style="font-size:12.5px;font-weight:700;color:#1e293b;">🏅 ជ្រើសរើស Logo៖</span>' +
        '<select id="dutyLogoModeSel" style="min-width:210px;">' +
        '<option value="default"' + (dutyLogoMode === 'default' ? ' selected' : '') + '>សញ្ញាក្រសួងអប់រំ (លំនាំដើម)</option>' +
        '<option value="school_icon"' + (dutyLogoMode === 'school_icon' ? ' selected' : '') + '>រូបសញ្ញាបឋមសិក្សា</option>' +
        (scDuty.honorLogoImg ? '<option value="honor"' + (dutyLogoMode === 'honor' ? ' selected' : '') + '>Logo ដូចតារាងកិត្តិយស</option>' : '') +
        (scDuty.dutyLogoImg ? '<option value="custom"' + (dutyLogoMode === 'custom' ? ' selected' : '') + '>Logo ផ្ទាល់ខ្លួន (ដែលបានដាក់)</option>' : '') +
        '</select>' +
        '<button type="button" class="btn btn-secondary btn-sm" id="dutyLogoUploadBtn">🖼️ ដាក់/ប្ដូររូប Logo</button>' +
        ((scDuty.dutyLogoImg || dutyLogoMode !== 'default') ? '<button type="button" class="btn btn-secondary btn-sm" id="dutyLogoResetBtn">↺ Logo ដើម</button>' : '') +
        '<label style="display:inline-flex;align-items:center;gap:4px;font-size:12.5px;cursor:pointer;"><input type="checkbox" id="dutyLogoShowChk"' + (!scDuty.dutyLogoHide ? ' checked' : '') + '> បង្ហាញ Logo</label>' +
        '<label style="display:inline-flex;align-items:center;gap:4px;font-size:12.5px;cursor:pointer;"><input type="checkbox" id="dutyWatermarkShowChk"' + (!scDuty.dutyWatermarkHide ? ' checked' : '') + '> បង្ហាញ Watermark ខាងក្រោយ</label>' +
        '</div>' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;margin-bottom:12px;">' +
        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:8px 10px;">' +
        '<label style="font-size:12px;font-weight:700;color:#2563eb;display:block;margin-bottom:4px;">អនុប្រធានទី១</label>' +
        '<select data-duty-leader-sel="viceMonitor1" style="width:100%;margin-bottom:5px;">' + buildDutyLeaderSelectOptions(adminRec, classStudents, 'viceMonitor1', v1Info.name) + '</select>' +
        '<input type="text" list="dutyStudentsDatalist" data-duty-leader="viceMonitor1" value="' + esc(v1Info.name || '') + '" placeholder="ឬវាយឈ្មោះដោយដៃ..." style="width:100%;">' +
        '</div>' +
        '<div style="background:#fef2f2;border:1px solid #fca5a5;border-radius:10px;padding:8px 10px;">' +
        '<label style="font-size:12px;font-weight:700;color:#dc2626;display:block;margin-bottom:4px;">ប្រធានថ្នាក់</label>' +
        '<select data-duty-leader-sel="monitor" style="width:100%;margin-bottom:5px;">' + buildDutyLeaderSelectOptions(adminRec, classStudents, 'monitor', monInfo.name) + '</select>' +
        '<input type="text" list="dutyStudentsDatalist" data-duty-leader="monitor" value="' + esc(monInfo.name || '') + '" placeholder="ឬវាយឈ្មោះដោយដៃ..." style="width:100%;">' +
        '</div>' +
        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:8px 10px;">' +
        '<label style="font-size:12px;font-weight:700;color:#2563eb;display:block;margin-bottom:4px;">អនុប្រធានទី២</label>' +
        '<select data-duty-leader-sel="viceMonitor2" style="width:100%;margin-bottom:5px;">' + buildDutyLeaderSelectOptions(adminRec, classStudents, 'viceMonitor2', v2Info.name) + '</select>' +
        '<input type="text" list="dutyStudentsDatalist" data-duty-leader="viceMonitor2" value="' + esc(v2Info.name || '') + '" placeholder="ឬវាយឈ្មោះដោយដៃ..." style="width:100%;">' +
        '</div></div>' +
        '<div class="duty-editor-grid" style="margin-bottom:14px;">';
      KH_WEEKDAYS.forEach(function (day, idx) {
        var dg = adminRec.dutyGroups[idx] || { day: 'ថ្ងៃ' + day, groupName: '', members: '' };
        html += '<div class="duty-day-editor-card">' +
          '<div class="duty-day-editor-head duty-day-th-' + idx + '"><span>' + esc(day) + '</span><button type="button" class="duty-day-clear-btn" data-duty-clear="' + idx + '" title="សម្អាតបញ្ជីថ្ងៃនេះ">✕</button></div>' +
          '<select data-duty-add-stu="' + idx + '">' + buildDutyDayStudentOptionsHtml(adminRec, classStudents) + '</select>' +
          '<textarea data-duty-mem="' + idx + '" placeholder="១. ឈ្មោះសិស្ស&#10;២. ឈ្មោះសិស្ស">' + esc(dg.members || '') + '</textarea>' +
          '</div>';
      });
      html += '</div>' +
        '<div id="dutyPosterPreviewWrap">' + buildCleaningDutyPosterHtml(year, cls, adminRec, classStudents, false) + '</div>';
    }

    html += '</div>';
    container.innerHTML = html;

    container.querySelectorAll('[data-admin-grade]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        uiState.classAdminGrade = Number(btn.getAttribute('data-admin-grade'));
        uiState.classAdminRoomId = '';
        render();
      });
    });
    document.getElementById('admRoomSel').addEventListener('change', function (e) {
      uiState.classAdminRoomId = e.target.value;
      render();
    });
    document.getElementById('admPrintDate').addEventListener('change', function (e) {
      uiState.printDateOverride = e.target.value;
      render();
    });
    document.getElementById('admDateTodayBtn').addEventListener('click', function () {
      uiState.printDateOverride = Defaults.getTodayIso();
      render();
    });
    container.querySelectorAll('[data-admin-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        uiState.classAdminTab = btn.getAttribute('data-admin-tab');
        render();
      });
    });
    document.getElementById('printClassAdminBtn').addEventListener('click', function () {
      document.getElementById('printRoot').innerHTML = buildClassAdminPrintHtml(year, cls, adminRec, classStudents, subTab);
      window.print();
    });

    if (subTab === 'roster') {
      function syncAdmRosterFromDom() {
        var tEl = document.getElementById('admTeacherName');
        var pEl = document.getElementById('admTeacherPhone');
        var mEl = document.getElementById('admMonitor');
        var v1El = document.getElementById('admVice1');
        var v2El = document.getElementById('admVice2');
        var dEl = document.getElementById('admDesks');
        var cEl = document.getElementById('admChairs');
        if (tEl) cls.teacher = tEl.value.trim();
        if (pEl) adminRec.teacherPhone = pEl.value.trim();
        if (mEl) adminRec.monitor = mEl.value.trim();
        if (v1El) adminRec.viceMonitor1 = v1El.value.trim();
        if (v2El) adminRec.viceMonitor2 = v2El.value.trim();
        if (dEl) adminRec.desks = dEl.value.trim();
        if (cEl) adminRec.chairs = cEl.value.trim();
      }
      ['admTeacherName', 'admTeacherPhone', 'admMonitor', 'admVice1', 'admVice2', 'admDesks', 'admChairs'].forEach(function (fid) {
        var el = document.getElementById(fid);
        if (el) {
          el.addEventListener('input', function () {
            syncAdmRosterFromDom();
            schedulePersist();
          });
        }
      });
      document.getElementById('saveAdmInfoBtn').addEventListener('click', function () {
        syncAdmRosterFromDom();
        persistNow(false).then(render);
      });
      container.querySelectorAll('[data-stu-role]').forEach(function (sel) {
        sel.addEventListener('change', function () {
          var sid = sel.getAttribute('data-stu-role');
          adminRec.studentRoles[sid] = sel.value;
          persistNow(true);
        });
      });
    } else if (subTab === 'schedule') {
      container.querySelectorAll('[data-sch-time]').forEach(function (inp) {
        inp.addEventListener('input', function () {
          var r = Number(inp.getAttribute('data-sch-time'));
          if (adminRec.scheduleRows[r]) {
            adminRec.scheduleRows[r].time = inp.value;
            schedulePersist();
          }
        });
      });
      container.querySelectorAll('[data-sch-cell]').forEach(function (inp) {
        inp.addEventListener('input', function () {
          var parts = inp.getAttribute('data-sch-cell').split(':');
          var r = Number(parts[0]), d = Number(parts[1]);
          if (adminRec.scheduleRows[r]) {
            adminRec.scheduleRows[r].days[d] = inp.value;
            schedulePersist();
          }
        });
      });
      document.getElementById('addScheduleRowBtn').addEventListener('click', function () {
        adminRec.scheduleRows.push({ time: 'ម៉ោងថ្មី', days: ['', '', '', '', '', ''] });
        persistNow(true).then(render);
      });
      document.getElementById('saveScheduleBtn').addEventListener('click', function () {
        container.querySelectorAll('[data-sch-time]').forEach(function (inp) {
          var r = Number(inp.getAttribute('data-sch-time'));
          if (adminRec.scheduleRows[r]) adminRec.scheduleRows[r].time = inp.value.trim();
        });
        container.querySelectorAll('[data-sch-cell]').forEach(function (inp) {
          var parts = inp.getAttribute('data-sch-cell').split(':');
          var r = Number(parts[0]), d = Number(parts[1]);
          if (adminRec.scheduleRows[r]) adminRec.scheduleRows[r].days[d] = inp.value.trim();
        });
        persistNow(false).then(render);
      });
    } else {
      var dutyPhotoTargetKey = '';
      var dutyPhotoInput = document.getElementById('dutyLeaderPhotoInput');
      var dutyLogoFileInput = document.getElementById('dutyLogoFileInput');
      var dutyPreviewWrap = document.getElementById('dutyPosterPreviewWrap');

      function refreshAllDutyStudentPickers() {
        var dayOptsHtml = buildDutyDayStudentOptionsHtml(adminRec, classStudents);
        container.querySelectorAll('[data-duty-add-stu]').forEach(function (sel) {
          sel.innerHTML = dayOptsHtml;
          sel.value = '';
        });
        container.querySelectorAll('[data-duty-leader-sel]').forEach(function (sel) {
          var key = sel.getAttribute('data-duty-leader-sel');
          var cur = resolveDutyLeaderInfo(adminRec, classStudents, key).name;
          sel.innerHTML = buildDutyLeaderSelectOptions(adminRec, classStudents, key, cur);
        });
        var dl = document.getElementById('dutyStudentsDatalist');
        if (dl) {
          var used = getAssignedDutyNamesSet(adminRec, classStudents, '');
          dl.innerHTML = classStudents.map(function (s) {
            var nm = getDutyStudentFullName(s);
            return (nm && !used[nm]) ? '<option value="' + esc(nm) + '">' : '';
          }).join('');
        }
      }

      function refreshDutyPreviewOnly() {
        if (!dutyPreviewWrap) return;
        dutyPreviewWrap.innerHTML = buildCleaningDutyPosterHtml(year, cls, adminRec, classStudents, false);
        bindDutyPreviewClicks();
      }

      function bindDutyPreviewClicks() {
        if (!dutyPreviewWrap) return;
        dutyPreviewWrap.querySelectorAll('[data-duty-photo-key]').forEach(function (box) {
          box.addEventListener('click', function () {
            dutyPhotoTargetKey = box.getAttribute('data-duty-photo-key') || '';
            if (dutyPhotoInput) {
              dutyPhotoInput.value = '';
              dutyPhotoInput.click();
            }
          });
        });
        var logoSlot = dutyPreviewWrap.querySelector('#dutyLogoClickSlot');
        if (logoSlot && dutyLogoFileInput) {
          logoSlot.addEventListener('click', function () {
            dutyLogoFileInput.value = '';
            dutyLogoFileInput.click();
          });
        }
      }
      bindDutyPreviewClicks();

      var dutyLogoUploadBtn = document.getElementById('dutyLogoUploadBtn');
      if (dutyLogoUploadBtn && dutyLogoFileInput) {
        dutyLogoUploadBtn.addEventListener('click', function () {
          dutyLogoFileInput.value = '';
          dutyLogoFileInput.click();
        });
      }

      if (dutyLogoFileInput) {
        dutyLogoFileInput.addEventListener('change', function (e) {
          var file = e.target.files && e.target.files[0];
          if (!file) return;
          appState.school.dutyLogoMode = 'custom';
          appState.school.dutyLogoHide = false;
          processSignatureOrStampFile(file, 'dutyLogoImg', 'បានបញ្ចូល Logo តារាងវេនសម្អាតរួចរាល់', true);
        });
      }

      var dutyLogoModeSel = document.getElementById('dutyLogoModeSel');
      if (dutyLogoModeSel) {
        dutyLogoModeSel.addEventListener('change', function () {
          appState.school.dutyLogoMode = dutyLogoModeSel.value;
          appState.school.dutyLogoHide = false;
          persistNow(true).then(render);
        });
      }

      var dutyLogoResetBtn = document.getElementById('dutyLogoResetBtn');
      if (dutyLogoResetBtn) {
        dutyLogoResetBtn.addEventListener('click', function () {
          appState.school.dutyLogoMode = 'default';
          appState.school.dutyLogoImg = '';
          appState.school.dutyLogoHide = false;
          persistNow(true).then(render);
        });
      }

      var dutyLogoShowChk = document.getElementById('dutyLogoShowChk');
      if (dutyLogoShowChk) {
        dutyLogoShowChk.addEventListener('change', function () {
          appState.school.dutyLogoHide = !dutyLogoShowChk.checked;
          persistNow(true).then(refreshDutyPreviewOnly);
        });
      }

      var dutyWatermarkShowChk = document.getElementById('dutyWatermarkShowChk');
      if (dutyWatermarkShowChk) {
        dutyWatermarkShowChk.addEventListener('change', function () {
          appState.school.dutyWatermarkHide = !dutyWatermarkShowChk.checked;
          persistNow(true).then(refreshDutyPreviewOnly);
        });
      }

      if (dutyPhotoInput) {
        dutyPhotoInput.addEventListener('change', function () {
          var file = dutyPhotoInput.files && dutyPhotoInput.files[0];
          if (!file || !dutyPhotoTargetKey) return;
          resizePortraitPhotoFile(file, 280, function (dataUrl) {
            if (!adminRec.leaderPhotos || typeof adminRec.leaderPhotos !== 'object') {
              adminRec.leaderPhotos = {};
            }
            adminRec.leaderPhotos[dutyPhotoTargetKey] = dataUrl;
            var info = resolveDutyLeaderInfo(adminRec, classStudents, dutyPhotoTargetKey);
            if (info.matchedStu) {
              info.matchedStu.photo = dataUrl;
            }
            persistNow(true).then(refreshDutyPreviewOnly);
          }, function (errMsg) {
            showToast(errMsg || 'មិនអាចបញ្ចូលរូបថតបានទេ!', 'error');
          });
        });
      }

      container.querySelectorAll('[data-duty-leader-sel]').forEach(function (sel) {
        sel.addEventListener('change', function () {
          var key = sel.getAttribute('data-duty-leader-sel');
          if (!adminRec._clearedLeaders || typeof adminRec._clearedLeaders !== 'object') {
            adminRec._clearedLeaders = {};
          }
          adminRec[key] = sel.value;
          adminRec._clearedLeaders[key] = !sel.value;
          var txtInp = container.querySelector('[data-duty-leader="' + key + '"]');
          if (txtInp) txtInp.value = sel.value;
          refreshAllDutyStudentPickers();
          refreshDutyPreviewOnly();
          schedulePersist();
        });
      });

      container.querySelectorAll('[data-duty-leader]').forEach(function (inp) {
        inp.addEventListener('input', function () {
          var key = inp.getAttribute('data-duty-leader');
          if (!adminRec._clearedLeaders || typeof adminRec._clearedLeaders !== 'object') {
            adminRec._clearedLeaders = {};
          }
          adminRec[key] = inp.value;
          adminRec._clearedLeaders[key] = !inp.value.trim();
          refreshAllDutyStudentPickers();
          refreshDutyPreviewOnly();
          schedulePersist();
        });
      });

      container.querySelectorAll('[data-duty-add-stu]').forEach(function (sel) {
        sel.addEventListener('change', function () {
          var idx = Number(sel.getAttribute('data-duty-add-stu'));
          var chosen = (sel.value || '').trim();
          sel.value = '';
          if (!chosen || !adminRec.dutyGroups[idx]) return;
          var existingNames = extractCleanDutyNames(adminRec.dutyGroups[idx].members || '');
          if (existingNames.indexOf(chosen) < 0) {
            existingNames.push(chosen);
          } else {
            showToast('សិស្ស «' + chosen + '» មានក្នុងថ្ងៃ' + KH_WEEKDAYS[idx] + ' រួចហើយ', 'info');
            refreshAllDutyStudentPickers();
            return;
          }
          var formatted = existingNames.map(function (nm, nIdx) {
            return Defaults.toKhmerDigits(nIdx + 1) + '. ' + nm;
          }).join('\n');
          adminRec.dutyGroups[idx].members = formatted;
          var ta = container.querySelector('[data-duty-mem="' + idx + '"]');
          if (ta) ta.value = formatted;
          refreshAllDutyStudentPickers();
          refreshDutyPreviewOnly();
          schedulePersist();
        });
      });

      container.querySelectorAll('[data-duty-clear]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var idx = Number(btn.getAttribute('data-duty-clear'));
          if (!adminRec.dutyGroups[idx]) return;
          adminRec.dutyGroups[idx].members = '';
          var ta = container.querySelector('[data-duty-mem="' + idx + '"]');
          if (ta) ta.value = '';
          refreshAllDutyStudentPickers();
          refreshDutyPreviewOnly();
          schedulePersist();
        });
      });

      container.querySelectorAll('[data-duty-mem]').forEach(function (ta) {
        ta.addEventListener('input', function () {
          var idx = Number(ta.getAttribute('data-duty-mem'));
          if (adminRec.dutyGroups[idx]) {
            adminRec.dutyGroups[idx].members = ta.value;
          }
          refreshAllDutyStudentPickers();
          refreshDutyPreviewOnly();
          schedulePersist();
        });
      });

      document.getElementById('autoAssignDutyBtn').addEventListener('click', function () {
        if (classStudents.length === 0) {
          showToast('មិនទាន់មានសិស្សក្នុងថ្នាក់សម្រាប់បែងចែកទេ!', 'error');
          return;
        }
        var leaderUsed = {};
        ['viceMonitor1', 'monitor', 'viceMonitor2'].forEach(function (k) {
          var nm = resolveDutyLeaderInfo(adminRec, classStudents, k).name;
          if (nm) leaderUsed[nm] = true;
        });
        var pool = classStudents.filter(function (s) {
          return !leaderUsed[getDutyStudentFullName(s)];
        });
        if (pool.length === 0) pool = classStudents;
        var buckets = [[], [], [], [], [], []];
        pool.forEach(function (s, idx) {
          buckets[idx % 6].push(getDutyStudentFullName(s));
        });
        adminRec.dutyGroups.forEach(function (dg, idx) {
          var list = buckets[idx] || [];
          dg.members = list.map(function (name, i) {
            return Defaults.toKhmerDigits(i + 1) + '. ' + name;
          }).join('\n');
        });
        persistNow(true).then(render);
      });

      document.getElementById('saveDutyBtn').addEventListener('click', function () {
        container.querySelectorAll('[data-duty-leader]').forEach(function (inp) {
          var key = inp.getAttribute('data-duty-leader');
          adminRec[key] = inp.value.trim();
        });
        container.querySelectorAll('[data-duty-mem]').forEach(function (ta) {
          var idx = Number(ta.getAttribute('data-duty-mem'));
          if (adminRec.dutyGroups[idx]) adminRec.dutyGroups[idx].members = ta.value.trim();
        });
        persistNow(true).then(render);
      });

      var printDutyDirectBtn = document.getElementById('printDutyDirectBtn');
      if (printDutyDirectBtn) {
        printDutyDirectBtn.addEventListener('click', function () {
          triggerPrint(buildCleaningDutyPosterHtml(year, cls, adminRec, classStudents, true));
        });
      }
    }
  }

  /* ==================== 4D. SCHOOL HEALTH (សុខភាពសិក្សា) ==================== */
  function ensureSchoolHealthRecords(year, classId) {
    if (!year.schoolHealth || typeof year.schoolHealth !== 'object') {
      year.schoolHealth = {};
    }
    if (!year.schoolHealth[classId] || typeof year.schoolHealth[classId] !== 'object') {
      year.schoolHealth[classId] = {};
    }
    return year.schoolHealth[classId];
  }

  function buildSchoolHealthPrintHtml(year, cls, healthMap, classStudents, subTab) {
    var sc = appState.school || {};
    var presentCnt = 0;
    var normalCnt = 0;
    var dewormCnt = 0;
    classStudents.forEach(function (s) {
      var rec = healthMap[s.id] || {};
      if ((rec.present || 'present') === 'present') presentCnt++;
      if ((rec.status || 'ធម្មតា (ល្អ)') === 'ធម្មតា (ល្អ)') normalCnt++;
      if (rec.deworm === 'បានលេប') dewormCnt++;
    });

    var title = subTab === 'report'
      ? 'របាយការណ៍សុខភាពសិក្សាប្រចាំថ្នាក់'
      : 'បញ្ជីវត្តមាន និងពិនិត្យសុខភាពសិក្សា';

    var html = '<div class="paper-sheet">' +
      '<div class="kh-formal-header">' +
      '<div class="kh-school-meta">' +
      '<div>' + esc(sc.province) + '</div>' +
      '<div>' + esc(sc.district) + '</div>' +
      '<div><strong>' + esc(sc.schoolName) + '</strong></div>' +
      '</div>' +
      buildKingdomBlockHtml() +
      '</div>' +
      '<div class="kh-doc-title">' + esc(title) + '</div>' +
      '<div class="kh-doc-subtitle">ថ្នាក់រៀន៖ <strong>' + esc(cls.name) + '</strong> • ឆ្នាំសិក្សា <strong>' + esc(year.label) + '</strong> • មានវត្តមាន <strong>' + Defaults.toKhmerDigits(presentCnt) + '/' + Defaults.toKhmerDigits(classStudents.length) + '</strong> នាក់ • លេបថ្នាំទម្លាក់ព្រូន <strong>' + Defaults.toKhmerDigits(dewormCnt) + '</strong> នាក់</div>';

    if (subTab === 'report') {
      html += '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:12px;padding:10px;border:1px solid #cbd5e1;border-radius:6px;background:#f8fafc;font-size:12.5px;">' +
        '<div>សិស្សសរុប៖ <strong>' + Defaults.toKhmerDigits(classStudents.length) + ' នាក់</strong></div>' +
        '<div>បានពិនិត្យ៖ <strong>' + Defaults.toKhmerDigits(presentCnt) + ' នាក់</strong></div>' +
        '<div>សុខភាពធម្មតា៖ <strong>' + Defaults.toKhmerDigits(normalCnt) + ' នាក់</strong></div>' +
        '<div>ទម្លាក់ព្រូន៖ <strong>' + Defaults.toKhmerDigits(dewormCnt) + ' នាក់</strong></div>' +
        '</div>';
    }

    html += '<table class="data-table"><thead><tr>' +
      '<th>ល.រ</th><th>អត្តលេខ</th><th>គោត្តនាម-នាម</th><th>ភេទ</th><th>វត្តមាន</th><th>កម្ពស់ (cm)</th><th>ទម្ងន់ (kg)</th><th>ស្ថានភាពសុខភាព</th><th>ទម្លាក់ព្រូន</th><th>កំណត់សម្គាល់</th>' +
      '</tr></thead><tbody>';

    if (classStudents.length === 0) {
      html += '<tr><td colspan="10" class="text-center">មិនទាន់មានទិន្នន័យសិស្សក្នុងថ្នាក់នេះទេ។</td></tr>';
    } else {
      classStudents.forEach(function (stu, idx) {
        var rec = healthMap[stu.id] || {};
        var pres = (rec.present || 'present') === 'present' ? 'មាន' : 'អវត្តមាន';
        html += '<tr>' +
          '<td class="text-center">' + Defaults.toKhmerDigits(idx + 1) + '</td>' +
          '<td class="text-center">' + esc(stu.code || '') + '</td>' +
          '<td><strong>' + esc(getDutyStudentFullName(stu)) + '</strong></td>' +
          '<td class="text-center">' + (stu.gender === 'F' ? 'ស' : 'ប') + '</td>' +
          '<td class="text-center">' + esc(pres) + '</td>' +
          '<td class="text-center">' + esc(rec.height || '—') + '</td>' +
          '<td class="text-center">' + esc(rec.weight || '—') + '</td>' +
          '<td class="text-center">' + esc(rec.status || 'ធម្មតា (ល្អ)') + '</td>' +
          '<td class="text-center">' + esc(rec.deworm || 'មិនទាន់') + '</td>' +
          '<td>' + esc(rec.note || '') + '</td>' +
          '</tr>';
      });
    }
    html += '</tbody></table>';

    html += '<div class="sign-row" style="margin-top:16px;">' +
      buildDirectorSignBoxHtml(sc, true) +
      '<div class="sign-box">' + getEffectivePrintDateHtml(sc, uiState.printDateOverride) +
      '<div><strong>គ្រូបន្ទុកថ្នាក់ / អ្នកទទួលបន្ទុកសុខភាព</strong></div><div class="sign-space" style="height:64px;"></div>' +
      '<div><strong>' + esc((cls && cls.teacher) || '................................') + '</strong></div></div>' +
      '</div></div>';

    return html;
  }

  function ensureHealthDocConfig(year) {
    var sc = appState.school || {};
    if (!year.healthDocConfig || typeof year.healthDocConfig !== 'object') {
      year.healthDocConfig = {
        projectTitle: 'គម្រោងកាត់បន្ថយជំងឺមិនឆ្លងនៅកម្ពុជា',
        stuActivityTitle: 'បញ្ជីវត្តមានសិស្សចូលរួមសកម្មភាពការតាំងពិព័រណ៌តាមសាលារៀន',
        parentActivityTitle: 'បញ្ជីវត្តមានអាណាព្យាបាលសិស្សចូលរួមសកម្មភាពសុខភាពសិក្សា',
        locationText: sc.schoolName || 'សាលាបឋមសិក្សា ជំនីក',
        fromText: 'បឋម . ជំនីក',
        preparedBy: sc.directorName || 'ជា ង៉ែត',
        preparedRole: 'នាយកសាលា',
        verifiedBy: 'Moeun Anrany',
        verifiedRole: 'Project Officer'
      };
    }
    return year.healthDocConfig;
  }

  function computeAgeNumText(dobIso) {
    if (!dobIso || !/^\d{4}-\d{2}-\d{2}$/.test(String(dobIso).trim())) return '—';
    var birth = new Date(dobIso + 'T00:00:00');
    var now = new Date();
    if (isNaN(birth.getTime()) || birth > now) return '—';
    var age = now.getFullYear() - birth.getFullYear();
    var mDiff = now.getMonth() - birth.getMonth();
    if (mDiff < 0 || (mDiff === 0 && now.getDate() < birth.getDate())) age--;
    return String(Math.max(0, age));
  }

  function buildHealthProjectAttendanceHtml(year, cls, cfg, targetStudents, isParent, forPrint) {
    var sc = appState.school || {};
    var actTitle = isParent ? cfg.parentActivityTitle : cfg.stuActivityTitle;
    var dateHtml = getEffectivePrintDateHtml(sc, uiState.printDateOverride);
    var femaleCnt = 0;
    targetStudents.forEach(function (s) {
      if (!isParent && s.gender === 'F') femaleCnt++;
    });

    var html = '<div class="paper-sheet" style="margin-top:10px;">' +
      '<div style="text-align:center;font-family:var(--font-muol);font-size:15px;font-weight:700;margin-bottom:4px;">' + esc(cfg.projectTitle) + '</div>' +
      '<div style="text-align:center;font-family:var(--font-muol);font-size:13.5px;font-weight:700;margin-bottom:10px;">' + esc(actTitle) + '</div>' +
      '<div style="font-size:12.5px;line-height:1.7;margin-bottom:8px;">' +
      '<div>កាលបរិច្ឆេទ៖ ' + dateHtml + '</div>' +
      '<div>ទីកន្លែង៖ <strong>' + esc(cfg.locationText || sc.schoolName || '') + '</strong>' + (cls ? ' • ថ្នាក់៖ <strong>' + esc(cls.name) + '</strong>' : '') + '</div>' +
      '</div>' +
      '<table class="data-table"><thead><tr>' +
      '<th>លរ</th>' +
      (isParent ? '<th colspan="2">ឈ្មោះអាណាព្យាបាល (និងឈ្មោះសិស្ស)</th>' : '<th colspan="2">ឈ្មោះ (គោត្តនាម - នាម)</th>') +
      '<th>ភេទ</th><th>អាយុ</th><th>តួនាទី</th><th>មកពី</th><th>លេខទូរស័ព្ទ</th><th>ហត្ថលេខា</th>' +
      '</tr></thead><tbody>';

    if (targetStudents.length === 0) {
      html += '<tr><td colspan="9" class="text-center">មិនទាន់មានទិន្នន័យសិស្សទេ។</td></tr>';
    } else {
      targetStudents.forEach(function (stu, idx) {
        var np = getStudentNameParts(stu);
        var ageTxt = computeAgeNumText(stu.dob);
        var colName1 = isParent ? (stu.guardian || '—') : np.lastName;
        var colName2 = isParent ? ('(' + getDutyStudentFullName(stu) + ')') : np.firstName;
        var genderTxt = isParent ? '—' : (stu.gender === 'F' ? 'ស្រី' : 'ប្រុស');
        var roleTxt = isParent ? 'អាណាព្យាបាល' : 'សិស្ស';
        var phoneTxt = (stu.phone && stu.phone.trim()) ? stu.phone.trim() : 'គ្មាន';
        var sigTxt = isParent ? '' : 'សិស្ស';
        html += '<tr>' +
          '<td class="text-center">' + (idx + 1) + '</td>' +
          '<td><strong>' + esc(colName1) + '</strong></td>' +
          '<td><strong>' + esc(colName2) + '</strong></td>' +
          '<td class="text-center">' + esc(genderTxt) + '</td>' +
          '<td class="text-center">' + esc(isParent ? '—' : ageTxt) + '</td>' +
          '<td class="text-center">' + esc(roleTxt) + '</td>' +
          '<td class="text-center">' + esc(cfg.fromText || 'បឋម . ជំនីក') + '</td>' +
          '<td class="text-center">' + esc(phoneTxt) + '</td>' +
          '<td class="text-center">' + esc(sigTxt) + '</td>' +
          '</tr>';
      });
    }

    html += '</tbody></table>' +
      '<div style="margin-top:8px;font-size:12.5px;font-weight:600;">បញ្ឈប់បញ្ជីត្រឹមលេខរៀង <strong>' + Defaults.toKhmerDigits(targetStudents.length) + '</strong> នាក់' +
      (isParent ? ' ។' : (' ក្នុងនោះស្រី <strong>' + Defaults.toKhmerDigits(femaleCnt) + '</strong> នាក់ ។')) +
      '</div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:16px;font-size:12.5px;line-height:1.7;">' +
      '<div>' +
      '<div>រៀបចំដោយ៖ <strong>' + esc(cfg.preparedBy || '') + '</strong></div>' +
      '<div style="margin-top:4px;">ហត្ថលេខា៖</div>' +
      '<div style="height:44px;"></div>' +
      '<div>តួនាទី៖ <strong>' + esc(cfg.preparedRole || 'នាយកសាលា') + '</strong></div>' +
      '<div>កាលបរិច្ឆេទ៖ ' + dateHtml + '</div>' +
      '</div>' +
      '<div>' +
      '<div>ផ្ទៀងផ្ទាត់ដោយ៖ <strong>' + esc(cfg.verifiedBy || '') + '</strong></div>' +
      '<div style="margin-top:4px;">ហត្ថលេខា៖</div>' +
      '<div style="height:44px;"></div>' +
      '<div>តួនាទី៖ <strong>' + esc(cfg.verifiedRole || 'Project Officer') + '</strong></div>' +
      '<div>កាលបរិច្ឆេទ៖ ' + dateHtml + '</div>' +
      '</div>' +
      '</div></div>';

    return html;
  }

  function renderSchoolHealthView(container) {
    var year = activeYear();
    var students = year.students || [];
    var sortedClasses = Defaults.sortClasses((year.classes || []).slice());
    var curCls = sortedClasses.find(function (c) { return c.id === uiState.selectedClassId; }) || sortedClasses[0] || null;
    if (curCls) uiState.selectedClassId = curCls.id;
    var curGrade = Number(curCls ? curCls.grade : 1) || 1;
    var gradeClasses = sortedClasses.filter(function (c) { return Number(c.grade) === curGrade; });
    var subTab = uiState.healthTab || 'attendance';

    var gradeButtonsHtml = '<div class="grade-pill-row" style="margin-bottom:12px;">' +
      [1, 2, 3, 4, 5, 6].map(function (g) {
        var gIds = {};
        sortedClasses.filter(function (c) { return Number(c.grade) === g; }).forEach(function (c) { gIds[c.id] = true; });
        var cnt = students.filter(function (s) { return Boolean(gIds[s.classId]); }).length;
        return '<button type="button" class="grade-pill-btn grad-' + g + (curGrade === g ? ' active' : '') + '" data-hl-grade="' + g + '">' +
          '<span>🏫 ថ្នាក់ទី ' + Defaults.toKhmerDigits(g) + '</span>' +
          '<span class="grade-pill-badge">' + Defaults.toKhmerDigits(cnt) + ' នាក់</span>' +
          '</button>';
      }).join('') +
      '</div>';

    if (!curCls) {
      container.innerHTML = '<div class="card">' + gradeButtonsHtml + '<div class="notice notice-warn">មិនទាន់មានថ្នាក់រៀនទេ។</div></div>';
      return;
    }

    var classStudents = students
      .filter(function (s) { return s.classId === curCls.id; })
      .slice()
      .sort(function (a, b) {
        return String(a.code || '').localeCompare(String(b.code || ''), 'km');
      });
    var healthMap = ensureSchoolHealthRecords(year, curCls.id);
    var healthCfg = ensureHealthDocConfig(year);
    var attSubTab = uiState.healthAttSubTab || 'stu_att';

    var html = '<div class="card">' +
      '<div class="card-header"><h2 class="card-title">🩺 សុខភាពសិក្សា — តាមដានវត្តមាន និងរបាយការណ៍សុខភាពសិស្ស</h2></div>' +
      gradeButtonsHtml +
      '<div class="toolbar">' +
      '<div class="field"><label>បន្ទប់ថ្នាក់ទី ' + Defaults.toKhmerDigits(curGrade) + '</label><select id="hlRoomSel">' +
      gradeClasses.map(function (c) {
        var cnt = students.filter(function (s) { return s.classId === c.id; }).length;
        return '<option value="' + esc(c.id) + '"' + (c.id === curCls.id ? ' selected' : '') + '>' +
          esc(c.name + (cnt > 0 ? ' (' + Defaults.toKhmerDigits(cnt) + ' នាក់)' : '')) + '</option>';
      }).join('') +
      '</select></div>' +
      '<div class="field"><label>កាលបរិច្ឆេទបោះពុម្ព</label><div style="display:flex;gap:4px;"><input type="date" id="hlPrintDate" value="' + esc(getToolbarDateIso()) + '"><button type="button" class="btn btn-secondary btn-sm" id="hlDateTodayBtn">ថ្ងៃនេះ</button></div></div>' +
      '<div style="margin-left:auto;display:flex;gap:8px;flex-wrap:wrap;">' +
      '<button class="btn btn-primary btn-sm" id="printHealthBtn">🖨️ បោះពុម្ព (Print A4)</button>' +
      '</div></div>' +

      '<div class="admin-subtabs" style="grid-template-columns:repeat(auto-fit,minmax(240px,1fr));">' +
      '<button type="button" class="admin-subtab-btn' + (subTab === 'attendance' ? ' active' : '') + '" data-admin-tab="duty" data-hl-tab="attendance" style="background:linear-gradient(135deg,#059669 0%,#0d9488 55%,#0284c7 100%);">📋 បញ្ជីវត្តមាន (សុខភាពសិក្សា)</button>' +
      '<button type="button" class="admin-subtab-btn' + (subTab === 'report' ? ' active' : '') + '" data-admin-tab="roster" data-hl-tab="report" style="background:linear-gradient(135deg,#2563eb 0%,#6366f1 55%,#7c3aed 100%);">📊 របាយការណ៍ (សុខភាពសិក្សា)</button>' +
      '</div>';

    if (subTab === 'attendance') {
      html += '<div class="admin-subtabs" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr));margin-bottom:12px;">' +
        '<button type="button" class="admin-subtab-btn' + (attSubTab === 'stu_att' ? ' active' : '') + '" data-admin-tab="duty" data-hl-att-sub="stu_att" style="background:linear-gradient(135deg,#0284c7 0%,#2563eb 100%);">👨‍🎓 បញ្ជីវត្តមានសិស្ស</button>' +
        '<button type="button" class="admin-subtab-btn' + (attSubTab === 'parent_att' ? ' active' : '') + '" data-admin-tab="schedule" data-hl-att-sub="parent_att" style="background:linear-gradient(135deg,#ea580c 0%,#db2777 100%);">👪 បញ្ជីវត្តមានអាណាព្យាបាលសិស្ស</button>' +
        '</div>' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:8px;padding:10px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;margin-bottom:12px;">' +
        '<div class="field"><label>ឈ្មោះគម្រោង</label><input type="text" data-hl-cfg="projectTitle" value="' + esc(healthCfg.projectTitle) + '"></div>' +
        '<div class="field"><label>កម្មវិធី / ចំណងជើង</label><input type="text" data-hl-cfg="' + (attSubTab === 'parent_att' ? 'parentActivityTitle' : 'stuActivityTitle') + '" value="' + esc(attSubTab === 'parent_att' ? healthCfg.parentActivityTitle : healthCfg.stuActivityTitle) + '"></div>' +
        '<div class="field"><label>ទីកន្លែង</label><input type="text" data-hl-cfg="locationText" value="' + esc(healthCfg.locationText) + '"></div>' +
        '<div class="field"><label>មកពី</label><input type="text" data-hl-cfg="fromText" value="' + esc(healthCfg.fromText) + '"></div>' +
        '<div class="field"><label>រៀបចំដោយ</label><input type="text" data-hl-cfg="preparedBy" value="' + esc(healthCfg.preparedBy) + '"></div>' +
        '<div class="field"><label>តួនាទីអ្នករៀបចំ</label><input type="text" data-hl-cfg="preparedRole" value="' + esc(healthCfg.preparedRole) + '"></div>' +
        '<div class="field"><label>ផ្ទៀងផ្ទាត់ដោយ</label><input type="text" data-hl-cfg="verifiedBy" value="' + esc(healthCfg.verifiedBy) + '"></div>' +
        '<div class="field"><label>តួនាទីអ្នកផ្ទៀងផ្ទាត់</label><input type="text" data-hl-cfg="verifiedRole" value="' + esc(healthCfg.verifiedRole) + '"></div>' +
        '</div>' +
        '<div id="hlDocPreviewWrap">' +
        buildHealthProjectAttendanceHtml(year, curCls, healthCfg, classStudents, attSubTab === 'parent_att', false) +
        '</div>';
    } else {
      var presentCnt = 0, absentCnt = 0, normalCnt = 0, issueCnt = 0, dewormCnt = 0;
      classStudents.forEach(function (s) {
        var r = healthMap[s.id] || {};
        if ((r.present || 'present') === 'present') presentCnt++; else absentCnt++;
        if ((r.status || 'ធម្មតា (ល្អ)') === 'ធម្មតា (ល្អ)') normalCnt++; else issueCnt++;
        if (r.deworm === 'បានលេប') dewormCnt++;
      });
      html += '<div class="stats-grid">' +
        '<div class="stat-card"><div class="stat-head"><div class="stat-label">សិស្សសរុប</div><span class="stat-icon-badge">👥</span></div><div class="stat-value">' + Defaults.toKhmerDigits(classStudents.length) + '</div><div class="stat-sub">មានវត្តមាន៖ ' + Defaults.toKhmerDigits(presentCnt) + ' • អវត្តមាន៖ ' + Defaults.toKhmerDigits(absentCnt) + '</div></div>' +
        '<div class="stat-card"><div class="stat-head"><div class="stat-label">សុខភាពធម្មតា</div><span class="stat-icon-badge">💚</span></div><div class="stat-value">' + Defaults.toKhmerDigits(normalCnt) + '</div><div class="stat-sub">នាក់</div></div>' +
        '<div class="stat-card"><div class="stat-head"><div class="stat-label">មានបញ្ហាសុខភាព</div><span class="stat-icon-badge">🩺</span></div><div class="stat-value">' + Defaults.toKhmerDigits(issueCnt) + '</div><div class="stat-sub">នាក់</div></div>' +
        '<div class="stat-card"><div class="stat-head"><div class="stat-label">លេបថ្នាំទម្លាក់ព្រូន</div><span class="stat-icon-badge">💊</span></div><div class="stat-value">' + Defaults.toKhmerDigits(dewormCnt) + '</div><div class="stat-sub">នាក់</div></div>' +
        '</div>' +
        buildSchoolHealthPrintHtml(year, curCls, healthMap, classStudents, 'report');
    }

    html += '</div>';
    container.innerHTML = html;

    container.querySelectorAll('[data-hl-grade]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var g = Number(btn.getAttribute('data-hl-grade')) || 1;
        var gRooms = sortedClasses.filter(function (c) { return Number(c.grade) === g; });
        var preferred = gRooms.find(function (c) {
          return students.some(function (s) { return s.classId === c.id; }) || (c.teacher && c.teacher.trim());
        }) || gRooms[0];
        if (preferred) uiState.selectedClassId = preferred.id;
        render();
      });
    });
    document.getElementById('hlRoomSel').addEventListener('change', function (e) {
      uiState.selectedClassId = e.target.value;
      render();
    });
    document.getElementById('hlPrintDate').addEventListener('change', function (e) {
      uiState.printDateOverride = e.target.value;
      render();
    });
    document.getElementById('hlDateTodayBtn').addEventListener('click', function () {
      uiState.printDateOverride = Defaults.getTodayIso();
      render();
    });
    container.querySelectorAll('[data-hl-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        uiState.healthTab = btn.getAttribute('data-hl-tab') || 'attendance';
        render();
      });
    });
    container.querySelectorAll('[data-hl-att-sub]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        uiState.healthAttSubTab = btn.getAttribute('data-hl-att-sub') || 'stu_att';
        render();
      });
    });
    container.querySelectorAll('[data-hl-cfg]').forEach(function (inp) {
      inp.addEventListener('input', function () {
        var key = inp.getAttribute('data-hl-cfg');
        healthCfg[key] = inp.value;
        var wrap = document.getElementById('hlDocPreviewWrap');
        if (wrap) {
          wrap.innerHTML = buildHealthProjectAttendanceHtml(year, curCls, healthCfg, classStudents, attSubTab === 'parent_att', false);
        }
        schedulePersist();
      });
    });
    document.getElementById('printHealthBtn').addEventListener('click', function () {
      if (subTab === 'attendance') {
        triggerPrint(buildHealthProjectAttendanceHtml(year, curCls, healthCfg, classStudents, attSubTab === 'parent_att', true));
      } else {
        triggerPrint(buildSchoolHealthPrintHtml(year, curCls, healthMap, classStudents, subTab));
      }
    });
    container.querySelectorAll('[data-hl-sid]').forEach(function (el) {
      var evName = el.tagName === 'SELECT' ? 'change' : 'input';
      el.addEventListener(evName, function () {
        var sid = el.getAttribute('data-hl-sid');
        var field = el.getAttribute('data-hl-field');
        if (!healthMap[sid]) healthMap[sid] = {};
        healthMap[sid][field] = el.value;
        schedulePersist();
      });
    });
  }

  /* ==================== 5. STUDENTS ==================== */
  function renderStudentsView(container) {
    var year = activeYear();
    var classId = uiState.selectedClassId;
    var query = uiState.studentSearch.trim().toLowerCase();

    var students = year.students
      .filter(function (s) {
        if (classId && s.classId !== classId) return false;
        if (uiState.studentGenderFilter !== 'all' && s.gender !== uiState.studentGenderFilter) return false;
        if (query) {
          var hay = [s.code, s.lastName, s.firstName, s.name, s.birthPlace, s.fatherName, s.fatherJob, s.motherName, s.motherJob, s.currentPlace, s.guardian, s.phone].join(' ').toLowerCase();
          if (hay.indexOf(query) === -1) return false;
        }
        return true;
      })
      .slice()
      .sort(function (a, b) {
        return String(a.code || '').localeCompare(String(b.code || ''), 'km');
      });

    var sortedClasses = Defaults.sortClasses((year.classes || []).slice());
    var curCls = sortedClasses.find(function (c) { return c.id === classId; }) || sortedClasses[0] || null;
    var curGrade = Number(curCls ? curCls.grade : 1) || 1;
    var gradeClasses = sortedClasses.filter(function (c) { return Number(c.grade) === curGrade; });
    var stuGradeButtonsHtml = '<div class="grade-pill-row" style="margin-bottom:12px;">' +
      [1, 2, 3, 4, 5, 6].map(function (g) {
        var gClassIds = {};
        sortedClasses.filter(function (c) { return Number(c.grade) === g; }).forEach(function (c) { gClassIds[c.id] = true; });
        var cnt = year.students.filter(function (s) { return Boolean(gClassIds[s.classId]); }).length;
        return '<button type="button" class="grade-pill-btn grad-' + g + (curGrade === g ? ' active' : '') + '" data-stu-grade="' + g + '">' +
          '<span>🏫 ថ្នាក់ទី ' + Defaults.toKhmerDigits(g) + '</span>' +
          '<span class="grade-pill-badge">' + Defaults.toKhmerDigits(cnt) + ' នាក់</span>' +
          '</button>';
      }).join('') +
      '</div>';

    var html = '<div class="card">' +
      stuGradeButtonsHtml +
      '<div class="toolbar">' +
      '<div class="field"><label>បន្ទប់ថ្នាក់ទី ' + Defaults.toKhmerDigits(curGrade) + '</label><select id="stuClassSel">' +
      gradeClasses.map(function (c) {
        var cnt = year.students.filter(function (s) { return s.classId === c.id; }).length;
        return '<option value="' + esc(c.id) + '"' + (c.id === classId ? ' selected' : '') + '>' +
          esc(c.name + (cnt > 0 ? ' (' + Defaults.toKhmerDigits(cnt) + ' នាក់)' : '')) +
          '</option>';
      }).join('') +
      '</select></div>' +
      '<div class="field grow"><label>ស្វែងរកសិស្ស</label><input type="text" id="stuSearchInput" placeholder="ស្វែងរកតាមអត្តលេខ ឬឈ្មោះ..." value="' + esc(uiState.studentSearch) + '"></div>' +
      '<div class="field"><label>ភេទ</label><select id="stuGenderFilter">' +
      '<option value="all"' + (uiState.studentGenderFilter === 'all' ? ' selected' : '') + '>ទាំងអស់</option>' +
      '<option value="M"' + (uiState.studentGenderFilter === 'M' ? ' selected' : '') + '>ប្រុស</option>' +
      '<option value="F"' + (uiState.studentGenderFilter === 'F' ? ' selected' : '') + '>ស្រី</option>' +
      '</select></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
      '<button class="btn btn-primary btn-sm" id="addStudentBtn">+ បន្ថែមសិស្ស</button>' +
      '<button class="btn btn-secondary btn-sm" id="batchStuPhotoBtn" title="ជ្រើសរូបថតច្រើនសន្លឹកដាក់ឈ្មោះឯកសារតាមអត្តលេខ ឬឈ្មោះសិស្ស">📷 បញ្ចូលរូបថតច្រើន</button>' +
      '<button class="btn btn-secondary btn-sm" id="importCsvBtn">នាំចូល CSV</button>' +
      '<button class="btn btn-secondary btn-sm" id="downloadStuTplBtn">គំរូ CSV</button>' +
      '<button class="btn btn-secondary btn-sm" id="exportStuCsvBtn">នាំចេញ CSV</button>' +
      '</div></div>' +
      '<input type="file" id="stuRowPhotoInput" accept="image/*" style="display:none;">' +
      '<input type="file" id="stuBatchPhotoInput" accept="image/*" multiple style="display:none;">';

    html += '<div class="table-wrap"><table class="data-table">' +
      '<thead><tr><th>ល.រ</th><th>រូបថត</th><th>អត្តលេខ</th><th>គោត្តនាម</th><th>នាម</th><th>ភេទ</th><th>ថ្ងៃកំណើត</th><th>ទីកន្លែងកំណើត</th><th>ឈ្មោះឪពុក</th><th>មុខរបរ</th><th>ឈ្មោះម្ដាយ</th><th>មុខរបរ</th><th>ទីកន្លែងបច្ចុប្បន្ន</th><th>អាណាព្យាបាល</th><th>ទូរស័ព្ទ</th><th>សកម្មភាព</th></tr></thead><tbody>';

    if (students.length === 0) {
      html += '<tr><td colspan="16" class="text-center">មិនទាន់មានសិស្សនៅឡើយទេ។ សូមចុច «+ បន្ថែមសិស្ស» ឬ «នាំចូល CSV»។</td></tr>';
    } else {
      students.forEach(function (stu, idx) {
        var np = getStudentNameParts(stu);
        var photoBtnHtml = '<div class="stu-row-photo-wrap">' +
          '<button type="button" class="stu-row-photo-btn' + (stu.photo ? ' has-photo' : '') + '" data-stu-row-photo="' + esc(stu.id) + '" title="' + (stu.photo ? 'ចុចដើម្បីប្ដូររូបថតសិស្ស' : 'ចុចដើម្បីបញ្ចូលរូបថតសិស្ស (៣×៤)') + '">' +
          (stu.photo ? '<img src="' + esc(stu.photo) + '" alt="' + esc(stu.name) + '">' : '📷') +
          '</button>' +
          (stu.photo ? '<button type="button" class="stu-row-photo-clr" data-stu-row-photo-clr="' + esc(stu.id) + '" title="លុបរូបថត">×</button>' : '') +
          '</div>';
        html += '<tr>' +
          '<td class="text-center">' + Defaults.toKhmerDigits(idx + 1) + '</td>' +
          '<td class="text-center">' + photoBtnHtml + '</td>' +
          '<td class="text-center">' + esc(stu.code) + '</td>' +
          '<td><strong>' + esc(np.lastName) + '</strong></td>' +
          '<td><strong>' + esc(np.firstName) + '</strong></td>' +
          '<td class="text-center">' + (stu.gender === 'F' ? 'ស្រី' : 'ប្រុស') + '</td>' +
          '<td class="text-center nowrap">' + esc(Defaults.formatKhmerDob(stu.dob)) + '</td>' +
          '<td>' + esc(stu.birthPlace || '—') + '</td>' +
          '<td>' + esc(stu.fatherName || '—') + '</td>' +
          '<td>' + esc(stu.fatherJob || '—') + '</td>' +
          '<td>' + esc(stu.motherName || '—') + '</td>' +
          '<td>' + esc(stu.motherJob || '—') + '</td>' +
          '<td>' + esc(stu.currentPlace || '—') + '</td>' +
          '<td>' + esc(stu.guardian || '—') + '</td>' +
          '<td>' + esc(stu.phone || '—') + '</td>' +
          '<td class="text-center nowrap">' +
          '<button class="btn btn-secondary btn-sm" data-edit-stu="' + esc(stu.id) + '">កែ</button> ' +
          '<button class="btn btn-danger btn-sm" data-del-stu="' + esc(stu.id) + '">លុប</button>' +
          '</td></tr>';
      });
    }

    html += '</tbody></table></div></div>';
    container.innerHTML = html;

    container.querySelectorAll('[data-stu-grade]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var g = Number(btn.getAttribute('data-stu-grade')) || 1;
        var gRooms = sortedClasses.filter(function (c) { return Number(c.grade) === g; });
        var preferred = gRooms.find(function (c) {
          return year.students.some(function (s) { return s.classId === c.id; }) || (c.teacher && c.teacher.trim());
        }) || gRooms[0];
        if (preferred) uiState.selectedClassId = preferred.id;
        render();
      });
    });

    document.getElementById('stuClassSel').addEventListener('change', function (e) {
      uiState.selectedClassId = e.target.value;
      render();
    });
    document.getElementById('stuSearchInput').addEventListener('input', function (e) {
      uiState.studentSearch = e.target.value;
      render();
      var inp = document.getElementById('stuSearchInput');
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    });
    document.getElementById('stuGenderFilter').addEventListener('change', function (e) {
      uiState.studentGenderFilter = e.target.value;
      render();
    });

    document.getElementById('addStudentBtn').addEventListener('click', function () {
      openStudentModal(null);
    });

    document.getElementById('downloadStuTplBtn').addEventListener('click', function () {
      CSV.downloadCsv('student-template.csv', [
        ['អត្តលេខ', 'គោត្តនាម', 'នាម', 'ភេទ (M/F ឬ ប្រុស/ស្រី)', 'ថ្ងៃកំណើត (YYYY-MM-DD)', 'ទីកន្លែងកំណើត', 'ឈ្មោះឪពុក', 'មុខរបរឪពុក', 'ឈ្មោះម្ដាយ', 'មុខរបរម្ដាយ', 'ទីកន្លែងបច្ចុប្បន្ន', 'អាណាព្យាបាល', 'ទូរស័ព្ទ'],
        ['001', 'សុខ', 'ចាន់ដារ៉ា', 'ប្រុស', '2019-03-14', 'ភូមិជំនីក ឃុំជំនីក', 'សុខ វណ្ណា', 'កសិករ', 'ចាន់ ម៉ាលី', 'មេផ្ទះ', 'ភូមិជំនីក ឃុំជំនីក ស្រុកព្រៃកប្បាស', 'សុខ វណ្ណា', '012 345 678'],
        ['002', 'ចាន់', 'ស្រីល័ក្ខ', 'ស្រី', '2019-06-21', 'ភូមិជំនីក ឃុំជំនីក', 'ចាន់ រតនា', 'គ្រូបង្រៀន', 'លី សុភាព', 'លក់ដូរ', 'ភូមិជំនីក ឃុំជំនីក ស្រុកព្រៃកប្បាស', 'ចាន់ រតនា', '017 889 221']
      ]);
    });

    document.getElementById('exportStuCsvBtn').addEventListener('click', function () {
      var rows = [['អត្តលេខ', 'គោត្តនាម', 'នាម', 'ភេទ', 'ថ្ងៃកំណើត', 'ទីកន្លែងកំណើត', 'ឈ្មោះឪពុក', 'មុខរបរឪពុក', 'ឈ្មោះម្ដាយ', 'មុខរបរម្ដាយ', 'ទីកន្លែងបច្ចុប្បន្ន', 'អាណាព្យាបាល', 'ទូរស័ព្ទ']];
      students.forEach(function (s) {
        var np = getStudentNameParts(s);
        rows.push([
          s.code, np.lastName, np.firstName, s.gender === 'F' ? 'ស្រី' : 'ប្រុស', s.dob || '',
          s.birthPlace || '', s.fatherName || '', s.fatherJob || '',
          s.motherName || '', s.motherJob || '', s.currentPlace || '',
          s.guardian || '', s.phone || ''
        ]);
      });
      CSV.downloadCsv('students-list.csv', rows);
    });

    document.getElementById('importCsvBtn').addEventListener('click', function () {
      openImportStudentsModal();
    });

    var activeRowPhotoStuId = '';
    var stuRowPhotoInp = document.getElementById('stuRowPhotoInput');
    var stuBatchPhotoInp = document.getElementById('stuBatchPhotoInput');
    container.querySelectorAll('[data-stu-row-photo]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeRowPhotoStuId = btn.getAttribute('data-stu-row-photo') || '';
        if (stuRowPhotoInp) stuRowPhotoInp.click();
      });
    });
    container.querySelectorAll('[data-stu-row-photo-clr]').forEach(function (btn) {
      btn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        var id = btn.getAttribute('data-stu-row-photo-clr');
        var stu = year.students.find(function (s) { return s.id === id; });
        if (!stu) return;
        stu.photo = '';
        persistNow(false).then(function () {
          showToast('បានលុបរូបថតសិស្សរួចរាល់', 'success');
          render();
        });
      });
    });
    if (stuRowPhotoInp) {
      stuRowPhotoInp.addEventListener('change', function (e) {
        var file = e.target.files && e.target.files[0];
        var targetStu = year.students.find(function (s) { return s.id === activeRowPhotoStuId; });
        e.target.value = '';
        if (!file || !targetStu) return;
        resizePortraitPhotoFile(file, 280, function (dataUrl) {
          targetStu.photo = dataUrl;
          persistNow(false).then(function () {
            showToast('បានបញ្ចូលរូបថត «' + targetStu.name + '» រួចរាល់!', 'success');
            render();
          });
        });
      });
    }
    var batchPhotoBtn = document.getElementById('batchStuPhotoBtn');
    if (batchPhotoBtn) {
      batchPhotoBtn.addEventListener('click', function () {
        if (stuBatchPhotoInp) stuBatchPhotoInp.click();
      });
    }
    if (stuBatchPhotoInp) {
      stuBatchPhotoInp.addEventListener('change', function (e) {
        var files = Array.prototype.slice.call(e.target.files || []);
        e.target.value = '';
        if (!files.length) return;
        var matchedPairs = [];
        files.forEach(function (f) {
          var base = String(f.name || '').replace(/\.[^.]+$/, '').trim().toLowerCase();
          if (!base) return;
          var baseNoZero = base.replace(/^0+/, '');
          var match = students.find(function (s) {
            var codeNorm = String(s.code || '').trim().toLowerCase();
            var codeNoZero = codeNorm.replace(/^0+/, '');
            var np = getStudentNameParts(s);
            return (codeNorm && (codeNorm === base || (baseNoZero && codeNoZero === baseNoZero))) ||
              (np.fullName && np.fullName.toLowerCase() === base) ||
              (np.firstName && np.firstName.toLowerCase() === base);
          });
          if (match) matchedPairs.push({ file: f, student: match });
        });
        if (!matchedPairs.length) {
          showToast('រកមិនឃើញឈ្មោះឯកសារត្រូវនឹងអត្តលេខ (ឧ. 003.jpg) ឬឈ្មោះសិស្សទេ!', 'error');
          return;
        }
        var doneCount = 0;
        var savedCount = 0;
        function finishOne() {
          doneCount += 1;
          if (doneCount === matchedPairs.length) {
            persistNow(false).then(function () {
              showToast('បានបញ្ចូលរូបថតសិស្សចំនួន ' + savedCount + ' នាក់រួចរាល់!', savedCount > 0 ? 'success' : 'error');
              render();
            });
          }
        }
        matchedPairs.forEach(function (pair) {
          resizePortraitPhotoFile(pair.file, 280, function (dataUrl) {
            pair.student.photo = dataUrl;
            savedCount += 1;
            finishOne();
          }, finishOne);
        });
      });
    }

    container.querySelectorAll('[data-edit-stu]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-edit-stu');
        var stu = year.students.find(function (s) { return s.id === id; });
        if (stu) openStudentModal(stu);
      });
    });

    container.querySelectorAll('[data-del-stu]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-del-stu');
        var stu = year.students.find(function (s) { return s.id === id; });
        if (!stu) return;
        if (!global.confirm('តើបងពិតជាចង់លុបសិស្ស «' + stu.name + '» និងពិន្ទុទាំងអស់របស់គាត់មែនទេ?')) return;
        year.students = year.students.filter(function (s) { return s.id !== id; });
        delete year.scores[id];
        persistNow(false).then(render);
      });
    });
  }

  function openStudentModal(existingStu) {
    var year = activeYear();
    var targetClassId = existingStu ? existingStu.classId : uiState.selectedClassId;
    var nextCode = String(year.students.filter(function (s) { return s.classId === targetClassId; }).length + 1).padStart(3, '0');
    var draftPhoto = (existingStu && existingStu.photo) || '';
    var initParts = getStudentNameParts(existingStu);

    openModal({
      wide: true,
      title: existingStu ? 'កែប្រែព័ត៌មានសិស្ស' : 'បន្ថែមសិស្សថ្មី',
      bodyHtml:
        '<div class="stu-photo-row" style="margin-bottom:12px;">' +
        '<div class="stu-photo-preview" id="mStuPhotoPrev">' + (draftPhoto ? '<img src="' + esc(draftPhoto) + '" alt="រូបសិស្ស">' : '👤') + '</div>' +
        '<div style="display:flex;flex-direction:column;gap:5px;">' +
        '<div style="font-size:12.5px;color:var(--text-muted);">រូបថតសិស្ស (សម្រាប់តារាងកិត្តិយស • ស្រេចចិត្ត)</div>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
        '<label class="btn btn-primary btn-sm" style="cursor:pointer;">📷 ជ្រើសរូបថត<input type="file" id="mStuPhotoInput" accept="image/*" style="display:none;"></label>' +
        '<button type="button" class="btn btn-secondary btn-sm' + (draftPhoto ? '' : ' hidden') + '" id="mStuPhotoClear">លុបរូប</button>' +
        '</div></div></div>' +
        '<datalist id="dlStuParentJobs">' +
        '<option value="កសិករ"><option value="គ្រូបង្រៀន"><option value="មន្ត្រីរាជការ"><option value="កម្មករ"><option value="អាជីវករ / លក់ដូរ"><option value="ជាង"><option value="បុគ្គលិកក្រុមហ៊ុន"><option value="មេផ្ទះ"><option value="ស្លាប់">' +
        '</datalist>' +
        '<div class="grid-2">' +
        '<div class="field"><label>ថ្នាក់រៀន</label><select id="mStuClass">' + buildClassOptionsHtml(targetClassId) + '</select></div>' +
        '<div class="field"><label>អត្តលេខ</label><input type="text" id="mStuCode" value="' + esc(existingStu ? existingStu.code : nextCode) + '"></div>' +
        '<div class="field"><label>គោត្តនាម</label><input type="text" id="mStuLastName" value="' + esc(initParts.lastName) + '" placeholder="ឧ. សុខ"></div>' +
        '<div class="field"><label>នាម *</label><input type="text" id="mStuFirstName" value="' + esc(initParts.firstName) + '" placeholder="ឧ. ចាន់ដារ៉ា"></div>' +
        '<div class="field"><label>ភេទ</label><select id="mStuGender">' +
        '<option value="M"' + (!existingStu || existingStu.gender === 'M' ? ' selected' : '') + '>ប្រុស</option>' +
        '<option value="F"' + (existingStu && existingStu.gender === 'F' ? ' selected' : '') + '>ស្រី</option>' +
        '</select></div>' +
        buildKhmerDatePickerHtml('mStuDob', 'ថ្ងៃខែឆ្នាំកំណើត (ថ្ងៃ / ខែ / ឆ្នាំ)', existingStu ? existingStu.dob : '', 2005, 2027, 'is-blue') +
        '<div class="field"><label>ទីកន្លែងកំណើត</label><input type="text" id="mStuBirthPlace" value="' + esc(existingStu ? (existingStu.birthPlace || '') : '') + '" placeholder="ភូមិ... ឃុំ... ស្រុក... ខេត្ត..."></div>' +
        '<div class="field"><label>ឈ្មោះឪពុក</label><input type="text" id="mStuFatherName" value="' + esc(existingStu ? (existingStu.fatherName || '') : '') + '" placeholder="គោត្តនាម និងនាមឪពុក"></div>' +
        '<div class="field"><label>មុខរបរ (ឪពុក)</label><input type="text" id="mStuFatherJob" list="dlStuParentJobs" value="' + esc(existingStu ? (existingStu.fatherJob || '') : '') + '" placeholder="ឧ. កសិករ, លក់ដូរ..."></div>' +
        '<div class="field"><label>ឈ្មោះម្ដាយ</label><input type="text" id="mStuMotherName" value="' + esc(existingStu ? (existingStu.motherName || '') : '') + '" placeholder="គោត្តនាម និងនាមម្ដាយ"></div>' +
        '<div class="field"><label>មុខរបរ (ម្ដាយ)</label><input type="text" id="mStuMotherJob" list="dlStuParentJobs" value="' + esc(existingStu ? (existingStu.motherJob || '') : '') + '" placeholder="ឧ. កសិករ, មេផ្ទះ..."></div>' +
        '<div class="field"><label>ទីកន្លែងបច្ចុប្បន្ន</label><input type="text" id="mStuCurrentPlace" value="' + esc(existingStu ? (existingStu.currentPlace || '') : '') + '" placeholder="ភូមិ... ឃុំ... ស្រុក... ខេត្ត..."></div>' +
        '<div class="field"><label>ឈ្មោះអាណាព្យាបាល</label><input type="text" id="mStuGuardian" value="' + esc(existingStu ? existingStu.guardian : '') + '" placeholder="ឈ្មោះអ្នកធានា / អាណាព្យាបាល"></div>' +
        '<div class="field"><label>លេខទូរស័ព្ទ</label><input type="text" id="mStuPhone" value="' + esc(existingStu ? existingStu.phone : '') + '" placeholder="ឧ. 012 345 678"></div>' +
        '</div>',
      footerHtml:
        '<button class="btn btn-secondary" id="mCancelBtn">បោះបង់</button>' +
        '<button class="btn btn-primary" id="mSaveStuBtn">រក្សាទុក</button>',
      onMount: function () {
        bindKhmerDatePicker('mStuDob');
        var pInp = document.getElementById('mStuPhotoInput');
        var pPrev = document.getElementById('mStuPhotoPrev');
        var pClr = document.getElementById('mStuPhotoClear');
        if (pInp) {
          pInp.addEventListener('change', function (e) {
            var file = e.target.files && e.target.files[0];
            if (!file) return;
            resizePortraitPhotoFile(file, 280, function (dataUrl) {
              draftPhoto = dataUrl;
              pPrev.innerHTML = '<img src="' + esc(draftPhoto) + '" alt="រូបសិស្ស">';
              if (pClr) pClr.classList.remove('hidden');
            });
          });
        }
        if (pClr) {
          pClr.addEventListener('click', function () {
            draftPhoto = '';
            pPrev.innerHTML = '👤';
            pClr.classList.add('hidden');
          });
        }
        document.getElementById('mCancelBtn').addEventListener('click', closeModal);
        document.getElementById('mSaveStuBtn').addEventListener('click', function () {
          var lastName = document.getElementById('mStuLastName').value.trim();
          var firstName = document.getElementById('mStuFirstName').value.trim();
          var name = [lastName, firstName].filter(Boolean).join(' ');
          var clsId = document.getElementById('mStuClass').value;
          if (!name || !clsId) {
            showToast('សូមបញ្ចូលគោត្តនាម ឬនាមសិស្ស និងជ្រើសរើសថ្នាក់!', 'error');
            return;
          }
          var payload = {
            id: existingStu ? existingStu.id : Defaults.uid('stu'),
            classId: clsId,
            code: document.getElementById('mStuCode').value.trim() || '001',
            lastName: lastName,
            firstName: firstName,
            name: name,
            gender: document.getElementById('mStuGender').value,
            dob: readKhmerDatePickerValue('mStuDob'),
            birthPlace: document.getElementById('mStuBirthPlace').value.trim(),
            fatherName: document.getElementById('mStuFatherName').value.trim(),
            fatherJob: document.getElementById('mStuFatherJob').value.trim(),
            motherName: document.getElementById('mStuMotherName').value.trim(),
            motherJob: document.getElementById('mStuMotherJob').value.trim(),
            currentPlace: document.getElementById('mStuCurrentPlace').value.trim(),
            guardian: document.getElementById('mStuGuardian').value.trim(),
            phone: document.getElementById('mStuPhone').value.trim(),
            photo: draftPhoto
          };
          if (existingStu) {
            Object.assign(existingStu, payload);
          } else {
            year.students.push(payload);
          }
          closeModal();
          persistNow(false).then(render);
        });
      }
    });
  }

  function openImportStudentsModal() {
    var year = activeYear();
    openModal({
      title: 'នាំចូលបញ្ជីឈ្មោះសិស្សពី CSV / Excel',
      bodyHtml:
        '<div class="notice notice-info">អាចជ្រើសរើស File <code>.csv</code> ឬ Copy តារាងពី Excel មកបិទភ្ជាប់ (ទម្រង់៖ អត្តលេខ, គោត្តនាម, នាម, ភេទ, ថ្ងៃកំណើត, ទីកន្លែងកំណើត, ឈ្មោះឪពុក, មុខរបរឪពុក, ឈ្មោះម្ដាយ, មុខរបរម្ដាយ, ទីកន្លែងបច្ចុប្បន្ន, អាណាព្យាបាល, ទូរស័ព្ទ)។</div>' +
        '<div class="field" style="margin-bottom:10px;"><label>នាំចូលទៅថ្នាក់</label><select id="impStuClass">' + buildClassOptionsHtml(uiState.selectedClassId) + '</select></div>' +
        '<div class="field" style="margin-bottom:10px;"><label>ជ្រើសរើស File .csv</label><input type="file" id="impCsvFile" accept=".csv,.txt"></div>' +
        '<div class="field"><label>ឬ Paste ទិន្នន័យ CSV នៅទីនេះ</label><textarea id="impCsvText" rows="6" placeholder="001,សុខ,ចាន់ដារ៉ា,ប្រុស,2019-03-14,ភូមិជំនីក,សុខ វណ្ណា,កសិករ,ចាន់ ម៉ាលី,មេផ្ទះ,ភូមិជំនីក,សុខ វណ្ណា,012345678"></textarea></div>',
      footerHtml:
        '<button class="btn btn-secondary" id="mCancelImp">បោះបង់</button>' +
        '<button class="btn btn-primary" id="mRunImp">នាំចូលសិស្ស</button>',
      onMount: function () {
        document.getElementById('mCancelImp').addEventListener('click', closeModal);
        document.getElementById('impCsvFile').addEventListener('change', function (e) {
          var f = e.target.files[0];
          if (!f) return;
          var reader = new FileReader();
          reader.onload = function () {
            document.getElementById('impCsvText').value = reader.result || '';
          };
          reader.readAsText(f, 'UTF-8');
        });
        document.getElementById('mRunImp').addEventListener('click', function () {
          var clsId = document.getElementById('impStuClass').value;
          var text = document.getElementById('impCsvText').value;
          var parsed = CSV.parseStudentRows(text);
          if (!clsId || parsed.length === 0) {
            showToast('មិនមានទិន្នន័យសិស្សត្រឹមត្រូវសម្រាប់នាំចូលទេ!', 'error');
            return;
          }
          parsed.forEach(function (item) {
            year.students.push({
              id: Defaults.uid('stu'),
              classId: clsId,
              code: item.code,
              lastName: item.lastName || '',
              firstName: item.firstName || '',
              name: item.name,
              gender: item.gender,
              dob: item.dob,
              birthPlace: item.birthPlace || '',
              fatherName: item.fatherName || '',
              fatherJob: item.fatherJob || '',
              motherName: item.motherName || '',
              motherJob: item.motherJob || '',
              currentPlace: item.currentPlace || '',
              guardian: item.guardian,
              phone: item.phone
            });
          });
          uiState.selectedClassId = clsId;
          closeModal();
          persistNow(false).then(function () {
            showToast('បាននាំចូលសិស្សចំនួន ' + parsed.length + ' នាក់', 'success');
            render();
          });
        });
      }
    });
  }

  /* ==================== 6A. CLASSES (SCHOOL PILLAR) ==================== */
  function renderClassesView(container) {
    var year = activeYear();
    var classSummary = getRealClassesSummary(year);
    var realIds = {};
    classSummary.realClasses.forEach(function (c) { realIds[c.id] = true; });
    var rawFilter = uiState.classesGradeFilter || 'auto';
    var gradeFilter = rawFilter === 'auto' ? (classSummary.count > 0 ? 'active' : '1') : rawFilter;
    var visibleClasses = Defaults.sortClasses(year.classes.slice()).filter(function (c) {
      if (gradeFilter === 'active') return Boolean(realIds[c.id]);
      if (gradeFilter === 'all') return true;
      return String(c.grade) === String(gradeFilter);
    });

    var html = '<div class="card">' +
      '<div class="card-header"><h2 class="card-title">គ្រប់គ្រងថ្នាក់រៀន និងគ្រូបន្ទុកថ្នាក់ (ថ្នាក់ទី ១ ដល់ ទី ៦)</h2>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">' +
      '<select id="clsGradeFilterSel">' +
      '<option value="active"' + (gradeFilter === 'active' ? ' selected' : '') + '>ថ្នាក់ជាក់ស្ដែង (' + Defaults.toKhmerDigits(classSummary.count) + ')</option>' +
      [1, 2, 3, 4, 5, 6].map(function (g) {
        return '<option value="' + g + '"' + (String(gradeFilter) === String(g) ? ' selected' : '') + '>ថ្នាក់ទី ' + Defaults.toKhmerDigits(g) + '</option>';
      }).join('') +
      '<option value="all"' + (gradeFilter === 'all' ? ' selected' : '') + '>គ្រប់បន្ទប់ត្រៀម (' + Defaults.toKhmerDigits(year.classes.length) + ')</option>' +
      '</select>' +
      '<button class="btn btn-primary btn-sm" id="addClassBtn">+ បន្ថែមថ្នាក់ថ្មី</button>' +
      '<button class="btn btn-secondary btn-sm" id="batchAddClassBtn">+ បង្កើតបន្ទប់បន្ថែមរហ័ស</button>' +
      '</div></div>' +
      '<div class="table-wrap" style="max-height:66vh;overflow:auto;"><table class="data-table">' +
      '<thead><tr><th>ល.រ</th><th>កម្រិតថ្នាក់</th><th>បន្ទប់</th><th>ឈ្មោះថ្នាក់</th><th>គ្រូបន្ទុកថ្នាក់</th><th>សិស្ស</th><th>មុខវិជ្ជា</th><th>សកម្មភាព</th></tr></thead><tbody>';

    visibleClasses.forEach(function (cls, idx) {
      var hasCustom = Array.isArray(year.classSubjects[cls.id]);
      var stuCount = year.students.filter(function (s) { return s.classId === cls.id; }).length;
      html += '<tr>' +
        '<td class="text-center">' + Defaults.toKhmerDigits(idx + 1) + '</td>' +
        '<td class="text-center">ថ្នាក់ទី ' + Defaults.toKhmerDigits(cls.grade) + '</td>' +
        '<td class="text-center">' + esc(cls.section) + '</td>' +
        '<td><strong>' + esc(cls.name) + '</strong></td>' +
        '<td>' + esc(cls.teacher || '—') + '</td>' +
        '<td class="text-center">' + Defaults.toKhmerDigits(stuCount) + '</td>' +
        '<td class="text-center">' + (hasCustom ? '<span class="badge badge-fair">កំណត់ផ្ទាល់</span>' : '<span class="badge badge-neutral">ស្តង់ដាររួម</span>') + '</td>' +
        '<td class="text-center nowrap">' +
        '<button class="btn btn-secondary btn-sm" data-edit-cls="' + esc(cls.id) + '">កែ</button> ' +
        '<button class="btn btn-danger btn-sm" data-del-cls="' + esc(cls.id) + '">លុប</button>' +
        '</td></tr>';
    });

    html += '</tbody></table></div></div>';
    container.innerHTML = html;

    document.getElementById('clsGradeFilterSel').addEventListener('change', function (e) {
      uiState.classesGradeFilter = e.target.value;
      render();
    });
    document.getElementById('addClassBtn').addEventListener('click', function () {
      openClassModal(null);
    });
    document.getElementById('batchAddClassBtn').addEventListener('click', function () {
      openBatchClassesModal();
    });
    container.querySelectorAll('[data-edit-cls]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var cls = year.classes.find(function (c) { return c.id === btn.getAttribute('data-edit-cls'); });
        if (cls) openClassModal(cls);
      });
    });
    container.querySelectorAll('[data-del-cls]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var cid = btn.getAttribute('data-del-cls');
        var cls = year.classes.find(function (c) { return c.id === cid; });
        if (!cls) return;
        var count = year.students.filter(function (s) { return s.classId === cid; }).length;
        if (!global.confirm('លុបថ្នាក់ «' + cls.name + '»' + (count ? ' (មានសិស្ស ' + count + ' នាក់នឹងត្រូវលុបផងដែរ)' : '') + '?')) return;
        year.classes = year.classes.filter(function (c) { return c.id !== cid; });
        year.students = year.students.filter(function (s) {
          if (s.classId === cid) { delete year.scores[s.id]; return false; }
          return true;
        });
        delete year.classSubjects[cid];
        persistNow(false).then(render);
      });
    });
  }

  /* ==================== 6B. SUBJECTS (SCHOOL PILLAR) ==================== */
  function renderSubjectsView(container) {
    var year = activeYear();
    var scope = uiState.subjectScope;
    var isCustomClassScope = scope !== 'default' && Array.isArray(year.classSubjects[scope]);
    var subjectList = scope === 'default'
      ? year.defaultSubjects
      : (year.classSubjects[scope] || year.defaultSubjects);

    var html = '<div class="card">' +
      '<div class="card-header"><h2 class="card-title">គ្រប់គ្រងមុខវិជ្ជា និងមុខវិជ្ជារង</h2>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">' +
      '<select id="subjScopeSel">' +
      '<option value="default"' + (scope === 'default' ? ' selected' : '') + '>ស្តង់ដាររួមសម្រាប់សាលា</option>' +
      buildClassOptionsHtml(scope === 'default' ? '' : scope) +
      '</select>' +
      (scope !== 'default' && !isCustomClassScope
        ? '<button class="btn btn-warning btn-sm" id="enableCustomSubjBtn">បំបែកមុខវិជ្ជាផ្ទាល់សម្រាប់ថ្នាក់នេះ</button>'
        : '') +
      (scope !== 'default' && isCustomClassScope
        ? '<button class="btn btn-secondary btn-sm" id="revertDefaultSubjBtn">ត្រឡប់ទៅប្រើស្តង់ដាររួម</button>'
        : '') +
      '<button class="btn btn-primary btn-sm" id="addMainSubjBtn">+ បន្ថែមមុខវិជ្ជាគោល</button>' +
      '<button class="btn btn-secondary btn-sm" id="resetDefaultSubjBtn">ស្ដារមុខវិជ្ជាដើមវិញ</button>' +
      '</div></div>';

    if (scope !== 'default' && !isCustomClassScope) {
      html += '<div class="notice notice-info">ថ្នាក់នេះកំពុងប្រើ <strong>ស្តង់ដារមុខវិជ្ជារួម</strong>។ ប្រសិនបើថ្នាក់នេះមានមុខវិជ្ជាខុសពីថ្នាក់ដទៃ (ឧ. ថ្នាក់ទី១ មិនទាន់រៀនភាសាបរទេស) សូមចុច «បំបែកមុខវិជ្ជាផ្ទាល់សម្រាប់ថ្នាក់នេះ»។</div>';
    }

    var editable = scope === 'default' || isCustomClassScope;

    subjectList.forEach(function (subj, sIdx) {
      var hasSubs = subj.subSubjects && subj.subSubjects.length > 0;
      html += '<div class="subject-box">' +
        '<div class="subject-box-head">' +
        '<div><strong>' + Defaults.toKhmerDigits(sIdx + 1) + '. ' + esc(subj.name) + '</strong> ' +
        '<span class="badge badge-neutral">' +
        (hasSubs
          ? (subj.calcMode === 'sum' ? 'បូកសរុបមុខវិជ្ជារង (អតិបរមា ' + Calc.getSubjectEffectiveMax(subj) + ')' : 'មធ្យមភាគមុខវិជ្ជារង (អតិបរមា ' + subj.maxScore + ')')
          : 'ពិន្ទុផ្ទាល់ (អតិបរមា ' + subj.maxScore + ')') +
        '</span></div>';

      if (editable) {
        html += '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
          '<button class="btn btn-secondary btn-sm" data-add-sub="' + esc(subj.id) + '">+ មុខវិជ្ជារង</button>' +
          '<button class="btn btn-secondary btn-sm" data-edit-main="' + esc(subj.id) + '">កែមុខវិជ្ជា</button>' +
          '<button class="btn btn-danger btn-sm" data-del-main="' + esc(subj.id) + '">លុប</button>' +
          '</div>';
      }
      html += '</div>';



      if (hasSubs) {
        html += '<div class="sub-list">';
        subj.subSubjects.forEach(function (ss) {
          html += '<div class="sub-chip">' +
            '<span>' + esc(ss.name) + ' <small style="color:var(--text-muted);">(/' + esc(ss.maxScore) + ')</small></span>' +
            (editable
              ? '<button title="កែ" data-edit-sub="' + esc(subj.id) + ':' + esc(ss.id) + '">✎</button>' +
                '<button title="លុប" data-del-sub="' + esc(subj.id) + ':' + esc(ss.id) + '">✕</button>'
              : '') +
            '</div>';
        });
        html += '</div>';


      }
      html += '</div>';


    });

    html += '</div>';


    container.innerHTML = html;

    // Bind Subject scope
    document.getElementById('subjScopeSel').addEventListener('change', function (e) {
      uiState.subjectScope = e.target.value;
      render();
    });

    var enableCustomBtn = document.getElementById('enableCustomSubjBtn');
    if (enableCustomBtn) {
      enableCustomBtn.addEventListener('click', function () {
        year.classSubjects[scope] = Defaults.clone(year.defaultSubjects);
        persistNow(false).then(render);
      });
    }

    var revertBtn = document.getElementById('revertDefaultSubjBtn');
    if (revertBtn) {
      revertBtn.addEventListener('click', function () {
        if (!global.confirm('ត្រឡប់ថ្នាក់នេះទៅប្រើមុខវិជ្ជាស្តង់ដាររួមរបស់សាលាវិញ?')) return;
        delete year.classSubjects[scope];
        persistNow(false).then(render);
      });
    }

    function getMutableSubjectList() {
      return scope === 'default' ? year.defaultSubjects : year.classSubjects[scope];
    }

    document.getElementById('addMainSubjBtn').addEventListener('click', function () {
      if (!editable) {
        year.classSubjects[scope] = Defaults.clone(year.defaultSubjects);
      }
      openMainSubjectModal(getMutableSubjectList(), null);
    });

    document.getElementById('resetDefaultSubjBtn').addEventListener('click', function () {
      if (!global.confirm('ស្ដារមុខវិជ្ជា និងមុខវិជ្ជារងស្តង់ដារដើមទាំង ៧ ឡើងវិញ?')) return;
      if (scope === 'default') {
        year.defaultSubjects = Defaults.createDefaultSubjects();
      } else {
        year.classSubjects[scope] = Defaults.createDefaultSubjects();
      }
      persistNow(false).then(render);
    });

    container.querySelectorAll('[data-edit-main]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var list = getMutableSubjectList();
        var subj = list.find(function (s) { return s.id === btn.getAttribute('data-edit-main'); });
        if (subj) openMainSubjectModal(list, subj);
      });
    });

    container.querySelectorAll('[data-del-main]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var list = getMutableSubjectList();
        var sid = btn.getAttribute('data-del-main');
        var subj = list.find(function (s) { return s.id === sid; });
        if (!subj || !global.confirm('លុបមុខវិជ្ជា «' + subj.name + '»?')) return;
        var idx = list.indexOf(subj);
        if (idx !== -1) list.splice(idx, 1);
        persistNow(false).then(render);
      });
    });

    container.querySelectorAll('[data-add-sub]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var list = getMutableSubjectList();
        var subj = list.find(function (s) { return s.id === btn.getAttribute('data-add-sub'); });
        if (subj) openSubSubjectModal(subj, null);
      });
    });

    container.querySelectorAll('[data-edit-sub]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var parts = btn.getAttribute('data-edit-sub').split(':');
        var list = getMutableSubjectList();
        var subj = list.find(function (s) { return s.id === parts[0]; });
        var ss = subj && subj.subSubjects.find(function (x) { return x.id === parts[1]; });
        if (subj && ss) openSubSubjectModal(subj, ss);
      });
    });

    container.querySelectorAll('[data-del-sub]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var parts = btn.getAttribute('data-del-sub').split(':');
        var list = getMutableSubjectList();
        var subj = list.find(function (s) { return s.id === parts[0]; });
        if (!subj) return;
        subj.subSubjects = subj.subSubjects.filter(function (x) { return x.id !== parts[1]; });
        persistNow(false).then(render);
      });
    });
  }

  function openClassModal(existing) {
    var year = activeYear();
    var teacherOpts = (appState.teachers || []).map(function (t) {
      var full = ((t.lastName || '') + ' ' + (t.firstName || '')).trim();
      return full ? '<option value="' + esc(full) + '">' : '';
    }).join('');
    openModal({
      title: existing ? 'កែប្រែថ្នាក់រៀន' : 'បន្ថែមថ្នាក់រៀនថ្មី',
      bodyHtml:
        '<div class="grid-2">' +
        '<div class="field"><label>កម្រិតថ្នាក់</label><select id="mClsGrade">' +
        [1, 2, 3, 4, 5, 6].map(function (g) {
          return '<option value="' + g + '"' + (existing && Number(existing.grade) === g ? ' selected' : '') + '>ថ្នាក់ទី ' + Defaults.toKhmerDigits(g) + '</option>';
        }).join('') +
        '</select></div>' +
        '<div class="field"><label>បន្ទប់ (ឧ. ក, ខ, គ)</label><input type="text" id="mClsSection" value="' + esc(existing ? existing.section : 'ក') + '"></div>' +
        '<div class="field"><label>ឈ្មោះបង្ហាញ (ឧ. ថ្នាក់ទី ១ ខ)</label><input type="text" id="mClsName" value="' + esc(existing ? existing.name : '') + '" placeholder="បើទុកទទេ នឹងបង្កើតស្វ័យប្រវត្តិ"></div>' +
        '<div class="field"><label>គ្រូបន្ទុកថ្នាក់</label><input type="text" id="mClsTeacher" list="dlSavedTeachers" value="' + esc(existing ? existing.teacher : '') + '" placeholder="វាយ ឬជ្រើសឈ្មោះគ្រូ"><datalist id="dlSavedTeachers">' + teacherOpts + '</datalist></div>' +
        '</div>',
      footerHtml:
        '<button class="btn btn-secondary" id="mClsCancel">បោះបង់</button>' +
        '<button class="btn btn-primary" id="mClsSave">រក្សាទុក</button>',
      onMount: function () {
        document.getElementById('mClsCancel').addEventListener('click', closeModal);
        document.getElementById('mClsSave').addEventListener('click', function () {
          var grade = parseInt(document.getElementById('mClsGrade').value, 10) || 1;
          var section = document.getElementById('mClsSection').value.trim() || 'ក';
          var name = document.getElementById('mClsName').value.trim() ||
            ('ថ្នាក់ទី ' + Defaults.toKhmerDigits(grade) + ' ' + section);
          var teacher = document.getElementById('mClsTeacher').value.trim();

          if (existing) {
            existing.grade = grade;
            existing.section = section;
            existing.name = name;
            existing.teacher = teacher;
          } else {
            year.classes.push({
              id: Defaults.uid('cls'),
              grade: grade,
              section: section,
              name: name,
              teacher: teacher,
              userCreated: true
            });
          }
          Defaults.sortClasses(year.classes);
          closeModal();
          persistNow(false).then(render);
        });
      }
    });
  }

  function openBatchClassesModal() {
    var year = activeYear();
    var allLetters = Defaults.SECTION_ORDER || ['ក', 'ខ', 'គ', 'ឃ', 'ង', 'ច', 'ឆ', 'ជ', 'ឈ', 'ញ', 'ដ', 'ឋ', 'ឌ', 'ឍ', 'ណ', 'ត', 'ថ', 'ទ', 'ធ', 'ន', 'ប', 'ផ', 'ព', 'ភ', 'ម'];
    openModal({
      title: 'បង្កើតបន្ទប់បន្ថែមរហ័ស (សម្រាប់សាលាមានសិស្សច្រើន)',
      bodyHtml:
        '<div class="notice notice-info">បច្ចុប្បន្នមានបន្ទប់ <strong>ក ដល់ ណ (១៥ បន្ទប់)</strong> ក្នុងមួយកម្រិតថ្នាក់។ ប្រសិនបើសាលាមានសិស្សច្រើនជាងនេះ បងអាចបន្ថែមបន្ទប់ <strong>ត ដល់ ម</strong> (រហូតដល់ ២៥ បន្ទប់ក្នុងមួយកម្រិតថ្នាក់) បានភ្លាមៗ។</div>' +
        '<div class="grid-2">' +
        '<div class="field"><label>សម្រាប់កម្រិតថ្នាក់</label><select id="mBatchGrade">' +
        '<option value="all">គ្រប់កម្រិតថ្នាក់ (ទី ១ – ទី ៦)</option>' +
        [1, 2, 3, 4, 5, 6].map(function (g) {
          return '<option value="' + g + '">តែថ្នាក់ទី ' + Defaults.toKhmerDigits(g) + '</option>';
        }).join('') +
        '</select></div>' +
        '<div class="field"><label>ចំនួនបន្ទប់សរុបក្នុងមួយកម្រិត</label><select id="mBatchCount">' +
        '<option value="18">១៨ បន្ទប់ (ក – ទ)</option>' +
        '<option value="20">២០ បន្ទប់ (ក – ន)</option>' +
        '<option value="25" selected>២៥ បន្ទប់ (ក – ម)</option>' +
        '</select></div>' +
        '</div>',
      footerHtml:
        '<button class="btn btn-secondary" id="mBatchCancel">បោះបង់</button>' +
        '<button class="btn btn-primary" id="mBatchRun">បង្កើតបន្ទប់បន្ថែម</button>',
      onMount: function () {
        document.getElementById('mBatchCancel').addEventListener('click', closeModal);
        document.getElementById('mBatchRun').addEventListener('click', function () {
          var gSel = document.getElementById('mBatchGrade').value;
          var count = parseInt(document.getElementById('mBatchCount').value, 10) || 20;
          var grades = gSel === 'all' ? [1, 2, 3, 4, 5, 6] : [parseInt(gSel, 10)];
          var added = 0;

          grades.forEach(function (grade) {
            for (var i = 0; i < Math.min(count, allLetters.length); i++) {
              var sec = allLetters[i];
              var exists = year.classes.some(function (c) {
                return Number(c.grade) === grade && c.section === sec;
              });
              if (!exists) {
                year.classes.push({
                  id: Defaults.uid('cls'),
                  grade: grade,
                  section: sec,
                  name: 'ថ្នាក់ទី ' + Defaults.toKhmerDigits(grade) + ' ' + sec,
                  teacher: ''
                });
                added++;
              }
            }
          });
          Defaults.sortClasses(year.classes);
          closeModal();
          persistNow(false).then(function () {
            showToast('បានបង្កើតបន្ទប់ថ្មីចំនួន ' + added + ' បន្ទប់', 'success');
            render();
          });
        });
      }
    });
  }

  function openMainSubjectModal(list, existing) {
    openModal({
      title: existing ? 'កែប្រែមុខវិជ្ជាគោល' : 'បន្ថែមមុខវិជ្ជាគោលថ្មី',
      bodyHtml:
        '<div class="field" style="margin-bottom:10px;"><label>ឈ្មោះមុខវិជ្ជា</label><input type="text" id="mSubjName" value="' + esc(existing ? existing.name : '') + '" placeholder="ឧ. ភាសាខ្មែរ"></div>' +
        '<div class="grid-2">' +
        '<div class="field"><label>របៀបគណនាមុខវិជ្ជារង</label><select id="mSubjCalc">' +
        '<option value="average"' + (!existing || existing.calcMode === 'average' ? ' selected' : '') + '>មធ្យមភាគមុខវិជ្ជារង</option>' +
        '<option value="sum"' + (existing && existing.calcMode === 'sum' ? ' selected' : '') + '>បូកសរុបមុខវិជ្ជារង</option>' +
        '</select></div>' +
        '<div class="field"><label>ពិន្ទុអតិបរមាមុខវិជ្ជាគោល</label><input type="number" min="1" step="1" id="mSubjMax" value="' + esc(existing ? existing.maxScore : 10) + '"></div>' +
        '</div>',
      footerHtml:
        '<button class="btn btn-secondary" id="mSubjCancel">បោះបង់</button>' +
        '<button class="btn btn-primary" id="mSubjSave">រក្សាទុក</button>',
      onMount: function () {
        document.getElementById('mSubjCancel').addEventListener('click', closeModal);
        document.getElementById('mSubjSave').addEventListener('click', function () {
          var name = document.getElementById('mSubjName').value.trim();
          if (!name) { showToast('សូមបញ្ចូលឈ្មោះមុខវិជ្ជា!', 'error'); return; }
          var calcMode = document.getElementById('mSubjCalc').value;
          var maxScore = Number(document.getElementById('mSubjMax').value) || 10;
          if (existing) {
            existing.name = name;
            existing.calcMode = calcMode;
            existing.maxScore = maxScore;
          } else {
            list.push({
              id: Defaults.uid('subj'),
              name: name,
              calcMode: calcMode,
              maxScore: maxScore,
              subSubjects: []
            });
          }
          closeModal();
          persistNow(false).then(render);
        });
      }
    });
  }

  function openSubSubjectModal(parentSubj, existingSub) {
    openModal({
      title: (existingSub ? 'កែមុខវិជ្ជារង៖ ' : 'បន្ថែមមុខវិជ្ជារងក្នុង ') + parentSubj.name,
      bodyHtml:
        '<div class="field" style="margin-bottom:10px;"><label>ឈ្មោះមុខវិជ្ជារង</label><input type="text" id="mSsName" value="' + esc(existingSub ? existingSub.name : '') + '" placeholder="ឧ. សមត្ថភាពស្ដាប់"></div>' +
        '<div class="field"><label>ពិន្ទុអតិបរមា</label><input type="number" min="1" step="1" id="mSsMax" value="' + esc(existingSub ? existingSub.maxScore : 10) + '"></div>',
      footerHtml:
        '<button class="btn btn-secondary" id="mSsCancel">បោះបង់</button>' +
        '<button class="btn btn-primary" id="mSsSave">រក្សាទុក</button>',
      onMount: function () {
        document.getElementById('mSsCancel').addEventListener('click', closeModal);
        document.getElementById('mSsSave').addEventListener('click', function () {
          var name = document.getElementById('mSsName').value.trim();
          if (!name) { showToast('សូមបញ្ចូលឈ្មោះមុខវិជ្ជារង!', 'error'); return; }
          var maxScore = Number(document.getElementById('mSsMax').value) || 10;
          if (!parentSubj.subSubjects) parentSubj.subSubjects = [];
          if (existingSub) {
            existingSub.name = name;
            existingSub.maxScore = maxScore;
          } else {
            parentSubj.subSubjects.push({
              id: Defaults.uid('ss'),
              name: name,
              maxScore: maxScore
            });
          }
          closeModal();
          persistNow(false).then(render);
        });
      }
    });
  }

  /* ==================== 6C. ATTENDANCE SYSTEM (EMBEDDED) ==================== */
  function renderAttendanceView(container) {
    container.innerHTML =
      '<div class="attendance-frame-wrap">' +
      '<div class="attendance-frame-bar">' +
      '<div><strong>📅 ប្រព័ន្ធគ្រប់គ្រងវត្តមានមន្ត្រីរាជការ និងបុគ្គលិកអប់រំ (Offline 100%)</strong></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
      '<button class="btn btn-secondary btn-sm" id="reloadAttendanceBtn">↻ ផ្ទុកឡើងវិញ</button>' +
      '<a class="btn btn-primary btn-sm" href="attendance/index.html" target="_blank" style="text-decoration:none;">⛶ បើកពេញអេក្រង់ (ផ្ទាំងថ្មី)</a>' +
      '</div></div>' +
      '<iframe id="attendanceFrame" class="attendance-iframe" src="attendance/index.html" title="ប្រព័ន្ធគ្រប់គ្រងវត្តមានគ្រូ និងបុគ្គលិក"></iframe>' +
      '</div>';

    var reloadBtn = document.getElementById('reloadAttendanceBtn');
    if (reloadBtn) {
      reloadBtn.addEventListener('click', function () {
        var frame = document.getElementById('attendanceFrame');
        if (frame) frame.src = 'attendance/index.html';
      });
    }
  }

  /* ==================== 6D. TEACHERS DIRECTORY (SCHOOL PILLAR) ==================== */
  function classifyTeacherRoleGroup(roleStr) {
    var r = String(roleStr || '').trim();
    if (!r) return 'other';
    if (r.indexOf('នាយករង') !== -1 || r.indexOf('នាយិការង') !== -1) return 'deputy';
    if (r.indexOf('នាយក') !== -1 || r.indexOf('នាយិកា') !== -1) return 'director';
    if (r.indexOf('លេខា') !== -1) return 'secretary';
    if (r.indexOf('ហិរញ្ញ') !== -1) return 'treasurer';
    if (r.indexOf('គ្រូ') !== -1) return 'teacher';
    return 'other';
  }

  /**
   * Resolve director and deputy labels based on the actual leadership staff present at the school.
   * Avoids showing dual-gender labels (e.g. "នាយក/នាយិកា") when only male or only female holders exist.
   */
  function resolveLeadershipLabels(teachers, sc) {
    function pickGenderedTitle(list, maleTok, femTok, maleChip, femChip, bothChip, maleSel, femSel, bothSel, fallbackTitle) {
      var hasMale = false;
      var hasFem = false;
      if (list.length > 0) {
        list.forEach(function (t) {
          var r = String((t && t.role) || '');
          var m = r.indexOf(maleTok) !== -1;
          var f = r.indexOf(femTok) !== -1;
          if (m && !f) hasMale = true;
          else if (f && !m) hasFem = true;
          else if (t && t.gender === 'F') hasFem = true;
          else hasMale = true;
        });
      } else if (fallbackTitle) {
        var fb = String(fallbackTitle);
        var fm = fb.indexOf(maleTok) !== -1;
        var ff = fb.indexOf(femTok) !== -1;
        if (fm && !ff) hasMale = true;
        else if (ff && !fm) hasFem = true;
      }
      if (hasMale && !hasFem) return { chip: maleChip, sel: maleSel };
      if (hasFem && !hasMale) return { chip: femChip, sel: femSel };
      return { chip: bothChip, sel: bothSel };
    }

    var list = Array.isArray(teachers) ? teachers : [];
    var dirList = list.filter(function (t) { return classifyTeacherRoleGroup(t && t.role) === 'director'; });
    var depList = list.filter(function (t) { return classifyTeacherRoleGroup(t && t.role) === 'deputy'; });
    var dirRes = pickGenderedTitle(
      dirList, 'នាយក', 'នាយិកា',
      'នាយកសាលា', 'នាយិកាសាលា', 'នាយក/នាយិកា',
      'នាយកសាលា', 'នាយិកាសាលា', 'នាយក / នាយិកាសាលា',
      sc && sc.directorTitle
    );
    var depRes = pickGenderedTitle(
      depList, 'នាយករង', 'នាយិការង',
      'នាយករង', 'នាយិការង', 'នាយករង/នាយិការង',
      'នាយករង', 'នាយិការង', 'នាយករង / នាយិការង',
      ''
    );
    return {
      dirChipLabel: dirRes.chip,
      dirSelectLabel: dirRes.sel,
      depChipLabel: depRes.chip,
      depSelectLabel: depRes.sel
    };
  }

  /**
   * Check whether a teacher record belongs to the requested staff/role filter category.
   * Contract and labor-agreement teachers are matched across both role and framework fields.
   */
  function matchesTeacherStaffCategory(t, category) {
    if (!t || category === 'all') return true;
    var combined = (String(t.role || '') + ' ' + String(t.framework || '')).trim();
    if (category === 'contract') return combined.indexOf('កិច្ចសន្យា') !== -1;
    if (category === 'agreement') return combined.indexOf('កិច្ចព្រមព្រៀង') !== -1;
    return classifyTeacherRoleGroup(t.role) === category;
  }

  function renderTeachersView(container) {
    if (!Array.isArray(appState.teachers)) appState.teachers = [];
    var allTeachers = appState.teachers;
    var query = (uiState.teacherSearch || '').trim().toLowerCase();
    var gFilter = uiState.teacherGenderFilter || 'all';
    var rFilter = uiState.teacherRoleFilter || 'all';

    var filtered = allTeachers.filter(function (t) {
      if (gFilter !== 'all' && t.gender !== gFilter) return false;
      if (rFilter !== 'all' && !matchesTeacherStaffCategory(t, rFilter)) return false;
      if (query) {
        var hay = [t.code, t.lastName, t.firstName, t.role, t.framework, t.salaryStep, t.lastSalaryDate, t.education, t.diploma, t.specialization, t.currentPlace].join(' ').toLowerCase();
        if (hay.indexOf(query) === -1) return false;
      }
      return true;
    });

    var totalAll = allTeachers.length;
    var femaleAll = allTeachers.filter(function (t) { return t.gender === 'F'; }).length;
    var maleAll = totalAll - femaleAll;
    var dirList = allTeachers.filter(function (t) { return classifyTeacherRoleGroup(t.role) === 'director'; });
    var depList = allTeachers.filter(function (t) { return classifyTeacherRoleGroup(t.role) === 'deputy'; });
    var dirCount = dirList.length;
    var depCount = depList.length;
    var secCount = allTeachers.filter(function (t) { return classifyTeacherRoleGroup(t.role) === 'secretary'; }).length;
    var trsCount = allTeachers.filter(function (t) { return classifyTeacherRoleGroup(t.role) === 'treasurer'; }).length;
    var contractCount = allTeachers.filter(function (t) { return matchesTeacherStaffCategory(t, 'contract'); }).length;
    var agreementCount = allTeachers.filter(function (t) { return matchesTeacherStaffCategory(t, 'agreement'); }).length;

    var roleLabels = resolveLeadershipLabels(allTeachers, appState.school);
    var dirChipLabel = roleLabels.dirChipLabel;
    var depChipLabel = roleLabels.depChipLabel;
    var dirSelectLabel = roleLabels.dirSelectLabel;
    var depSelectLabel = roleLabels.depSelectLabel;

    var html = '<div class="stats-grid">' +
      '<div class="stat-card"><div class="stat-label">គ្រូ និងបុគ្គលិកសរុប</div><div class="stat-value">' + Defaults.toKhmerDigits(totalAll) + '</div><div class="stat-sub">បញ្ជីព័ត៌មានផ្លូវការ</div></div>' +
      '<div class="stat-card"><div class="stat-label">គណៈគ្រប់គ្រង និងរដ្ឋបាលសាលា</div>' +
      '<div class="role-chip-row">' +
      '<button type="button" class="role-chip-btn' + (rFilter === 'director' ? ' active' : '') + '" data-role-chip="director"><span>' + esc(dirChipLabel) + '</span><span>' + Defaults.toKhmerDigits(dirCount) + '</span></button>' +
      '<button type="button" class="role-chip-btn' + (rFilter === 'deputy' ? ' active' : '') + '" data-role-chip="deputy"><span>' + esc(depChipLabel) + '</span><span>' + Defaults.toKhmerDigits(depCount) + '</span></button>' +
      '<button type="button" class="role-chip-btn' + (rFilter === 'secretary' ? ' active' : '') + '" data-role-chip="secretary"><span>លេខាធិការ</span><span>' + Defaults.toKhmerDigits(secCount) + '</span></button>' +
      '<button type="button" class="role-chip-btn' + (rFilter === 'treasurer' ? ' active' : '') + '" data-role-chip="treasurer"><span>ហិរញ្ញិក</span><span>' + Defaults.toKhmerDigits(trsCount) + '</span></button>' +
      '</div></div>' +
      '<div class="stat-card"><div class="stat-label">គ្រូកិច្ចសន្យា និងកិច្ចព្រមព្រៀង</div>' +
      '<div class="role-chip-row is-single-col">' +
      '<button type="button" class="role-chip-btn' + (rFilter === 'contract' ? ' active' : '') + '" data-role-chip="contract"><span>គ្រូបង្រៀនកិច្ចសន្យា</span><span>' + Defaults.toKhmerDigits(contractCount) + ' នាក់</span></button>' +
      '<button type="button" class="role-chip-btn' + (rFilter === 'agreement' ? ' active' : '') + '" data-role-chip="agreement"><span>គ្រូកិច្ចព្រមព្រៀងការងារ</span><span>' + Defaults.toKhmerDigits(agreementCount) + ' នាក់</span></button>' +
      '</div></div>' +
      '<div class="stat-card"><div class="stat-label">ស្ថិតិតាមភេទ</div>' +
      '<div class="gender-stat-split">' +
      '<button type="button" class="gender-stat-pill' + (gFilter === 'M' ? ' active' : '') + '" data-gender-chip="M"><span class="g-lbl">ប្រុស</span><span class="g-val">' + Defaults.toKhmerDigits(maleAll) + '</span></button>' +
      '<button type="button" class="gender-stat-pill' + (gFilter === 'F' ? ' active' : '') + '" data-gender-chip="F"><span class="g-lbl">ស្រី</span><span class="g-val">' + Defaults.toKhmerDigits(femaleAll) + '</span></button>' +
      '</div></div>' +
      '</div>';

    html += '<div class="card">' +
      '<div class="toolbar">' +
      '<div class="field grow"><label>ស្វែងរកគ្រូបង្រៀន</label><input type="text" id="tchrSearchInput" placeholder="ស្វែងរកតាមអត្តលេខ គោត្តនាម នាម តួនាទី ក្របខណ្ឌ..." value="' + esc(uiState.teacherSearch || '') + '"></div>' +
      '<div class="field"><label>តួនាទី / ប្រភេទ</label><select id="tchrRoleSel">' +
      '<option value="all"' + (rFilter === 'all' ? ' selected' : '') + '>គ្រប់តួនាទី</option>' +
      '<option value="director"' + (rFilter === 'director' ? ' selected' : '') + '>' + esc(dirSelectLabel) + '</option>' +
      '<option value="deputy"' + (rFilter === 'deputy' ? ' selected' : '') + '>' + esc(depSelectLabel) + '</option>' +
      '<option value="secretary"' + (rFilter === 'secretary' ? ' selected' : '') + '>លេខាធិការ</option>' +
      '<option value="treasurer"' + (rFilter === 'treasurer' ? ' selected' : '') + '>ហិរញ្ញិក</option>' +
      '<option value="teacher"' + (rFilter === 'teacher' ? ' selected' : '') + '>គ្រូបង្រៀន / គ្រូបន្ទុក</option>' +
      '<option value="contract"' + (rFilter === 'contract' ? ' selected' : '') + '>គ្រូបង្រៀនកិច្ចសន្យា</option>' +
      '<option value="agreement"' + (rFilter === 'agreement' ? ' selected' : '') + '>គ្រូកិច្ចព្រមព្រៀងការងារ</option>' +
      '<option value="other"' + (rFilter === 'other' ? ' selected' : '') + '>បុគ្គលិកផ្សេងៗ</option>' +
      '</select></div>' +
      '<div class="field"><label>ភេទ</label><select id="tchrGenderSel">' +
      '<option value="all"' + (gFilter === 'all' ? ' selected' : '') + '>ទាំងអស់</option>' +
      '<option value="M"' + (gFilter === 'M' ? ' selected' : '') + '>ប្រុស</option>' +
      '<option value="F"' + (gFilter === 'F' ? ' selected' : '') + '>ស្រី</option>' +
      '</select></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
      '<button class="btn btn-primary btn-sm" id="addTeacherBtn">+ បន្ថែមគ្រូបង្រៀន</button>' +
      '<button class="btn btn-secondary btn-sm" id="importTeachersCsvBtn">នាំចូល CSV</button>' +
      '<button class="btn btn-secondary btn-sm" id="tplTeachersCsvBtn">គំរូ CSV</button>' +
      '<button class="btn btn-secondary btn-sm" id="exportTeachersCsvBtn">នាំចេញ Excel (.csv)</button>' +
      '<button class="btn btn-primary btn-sm" id="printTeachersBtn">បោះពុម្ព (Print A4)</button>' +
      '</div></div>';

    html += '<div class="table-wrap"><table class="data-table"><thead><tr>' +
      '<th>ល.រ</th><th>អត្តលេខ</th><th>គោត្តនាម</th><th>នាម</th><th>ភេទ</th>' +
      '<th>ថ្ងៃខែឆ្នាំកំណើត</th><th>តួនាទី</th><th>ក្របខណ្ឌ</th><th>កាំប្រាក់</th><th>ថ្ងៃខែកាំប្រាក់ចុងក្រោយ</th>' +
      '<th>កម្រិតបណ្ដុះបណ្ដាល</th><th>កម្រិតវប្បធម៌</th><th>មុខវិជ្ជាឯកទេស</th><th>ថ្ងៃខែចូលបម្រើការងារ</th><th>ចំនួនបម្រើការងារ (ឆ្នាំ)</th>' +
      '<th>ទីកន្លែងបច្ចុប្បន្ន</th><th>សកម្មភាព</th>' +
      '</tr></thead><tbody>';

    if (filtered.length === 0) {
      html += '<tr><td colspan="17" class="text-center">មិនទាន់មានទិន្នន័យគ្រូបង្រៀននៅឡើយទេ។ សូមចុច «+ បន្ថែមគ្រូបង្រៀន» ឬ «នាំចូល CSV»។</td></tr>';
    } else {
      filtered.forEach(function (t, idx) {
        var svc = Defaults.calculateServiceDuration(t.startDate);
        html += '<tr>' +
          '<td class="text-center">' + Defaults.toKhmerDigits(idx + 1) + '</td>' +
          '<td class="text-center">' + esc(t.code || '—') + '</td>' +
          '<td><strong>' + esc(t.lastName || '') + '</strong></td>' +
          '<td><strong>' + esc(t.firstName || '') + '</strong></td>' +
          '<td class="text-center">' + (t.gender === 'F' ? 'ស្រី' : 'ប្រុស') + '</td>' +
          '<td class="text-center nowrap">' + esc(Defaults.formatKhmerDob(t.dob)) + '</td>' +
          '<td>' + esc(t.role || '—') + '</td>' +
          '<td class="text-center">' + esc(t.framework || '—') + '</td>' +
          '<td class="text-center">' + esc(t.salaryStep || '—') + '</td>' +
          '<td class="text-center nowrap">' + esc(Defaults.formatKhmerDob(t.lastSalaryDate)) + '</td>' +
          '<td class="text-center">' + esc(t.education || '—') + '</td>' +
          '<td class="text-center">' + esc(t.diploma || '—') + '</td>' +
          '<td class="text-center">' + esc(t.specialization || '—') + '</td>' +
          '<td class="text-center nowrap">' + esc(Defaults.formatKhmerDob(t.startDate)) + '</td>' +
          '<td class="text-center nowrap"><span class="badge badge-fair">' + esc(svc.label) + '</span></td>' +
          '<td>' + esc(t.currentPlace || '—') + '</td>' +
          '<td class="text-center nowrap">' +
          '<button class="btn btn-secondary btn-sm" data-edit-tchr="' + esc(t.id) + '">កែ</button> ' +
          '<button class="btn btn-danger btn-sm" data-del-tchr="' + esc(t.id) + '">លុប</button>' +
          '</td></tr>';
      });
    }

    html += '</tbody></table></div></div>';
    container.innerHTML = html;

    container.querySelectorAll('[data-role-chip]').forEach(function (chip) {
      chip.addEventListener('click', function () {
        var val = chip.getAttribute('data-role-chip');
        uiState.teacherRoleFilter = (uiState.teacherRoleFilter === val) ? 'all' : val;
        render();
      });
    });

    container.querySelectorAll('[data-gender-chip]').forEach(function (pill) {
      pill.addEventListener('click', function () {
        var val = pill.getAttribute('data-gender-chip');
        uiState.teacherGenderFilter = (uiState.teacherGenderFilter === val) ? 'all' : val;
        render();
      });
    });

    document.getElementById('tchrSearchInput').addEventListener('input', function (e) {
      uiState.teacherSearch = e.target.value;
      render();
      var inp = document.getElementById('tchrSearchInput');
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    });
    document.getElementById('tchrRoleSel').addEventListener('change', function (e) {
      uiState.teacherRoleFilter = e.target.value;
      render();
    });
    document.getElementById('tchrGenderSel').addEventListener('change', function (e) {
      uiState.teacherGenderFilter = e.target.value;
      render();
    });
    document.getElementById('addTeacherBtn').addEventListener('click', function () {
      openTeacherModal(null);
    });
    document.getElementById('tplTeachersCsvBtn').addEventListener('click', function () {
      CSV.downloadCsv('teachers-template.csv', [
        ['អត្តលេខ', 'គោត្តនាម', 'នាម', 'ភេទ', 'ថ្ងៃខែឆ្នាំកំណើត (YYYY-MM-DD)', 'តួនាទី', 'ក្របខណ្ឌ', 'កាំប្រាក់', 'ថ្ងៃខែកាំប្រាក់ចុងក្រោយ (YYYY-MM-DD)', 'កម្រិតបណ្ដុះបណ្ដាល', 'កម្រិតវប្បធម៌', 'មុខវិជ្ជាឯកទេស', 'ថ្ងៃខែចូលបម្រើការងារ (YYYY-MM-DD)', 'ទីកន្លែងបច្ចុប្បន្ន'],
        ['18012345', 'ណាន់', 'សុខហេង', 'ប្រុស', '1988-05-12', 'នាយករង', 'គ្រូបង្រៀនកម្រិតឧត្តម', 'ក.២.៤', '2024-04-01', 'បរិញ្ញាបត្រ', 'សញ្ញាបត្របរិញ្ញាបត្រ', 'គរុកោសល្យបឋមសិក្សា', '2012-10-01', 'ភូមិជំនីក ឃុំជំនីក'],
        ['18067890', 'គឹម', 'សុខា', 'ស្រី', '1992-08-20', 'គ្រូបន្ទុកថ្នាក់ទី ១ ក', 'គ្រូបង្រៀនកម្រិតមូលដ្ឋាន', 'ខ.១.៣', '2025-04-01', '១២+២', 'វិញ្ញាបនបត្រគរុកោសល្យ', 'អក្សរសាស្ត្រខ្មែរ', '2015-10-01', 'ភូមិជំនីក ឃុំជំនីក']
      ]);
    });
    document.getElementById('exportTeachersCsvBtn').addEventListener('click', function () {
      var rows = [['លេខរៀង', 'អត្តលេខ', 'គោត្តនាម', 'នាម', 'ភេទ', 'ថ្ងៃខែឆ្នាំកំណើត', 'តួនាទី', 'ក្របខណ្ឌ', 'កាំប្រាក់', 'ថ្ងៃខែកាំប្រាក់ចុងក្រោយ', 'កម្រិតបណ្ដុះបណ្ដាល', 'កម្រិតវប្បធម៌', 'មុខវិជ្ជាឯកទេស', 'ថ្ងៃខែចូលបម្រើការងារ', 'ចំនួនបម្រើការងារ (ឆ្នាំ)', 'ទីកន្លែងបច្ចុប្បន្ន']];
      filtered.forEach(function (t, i) {
        var svc = Defaults.calculateServiceDuration(t.startDate);
        rows.push([
          i + 1, t.code || '', t.lastName || '', t.firstName || '',
          t.gender === 'F' ? 'ស្រី' : 'ប្រុស', t.dob || '', t.role || '',
          t.framework || '', t.salaryStep || '', t.lastSalaryDate || '', t.education || '',
          t.diploma || '', t.specialization || '',
          t.startDate || '', svc.label, t.currentPlace || ''
        ]);
      });
      CSV.downloadCsv('teachers-info.csv', rows);
      showToast('បាននាំចេញបញ្ជីព័ត៌មានគ្រូបង្រៀន (.csv) រួចរាល់', 'success');
    });
    document.getElementById('importTeachersCsvBtn').addEventListener('click', openImportTeachersModal);
    document.getElementById('printTeachersBtn').addEventListener('click', function () {
      printTeachersSheet(filtered);
    });
    container.querySelectorAll('[data-edit-tchr]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var tid = btn.getAttribute('data-edit-tchr');
        var t = allTeachers.find(function (x) { return x.id === tid; });
        if (t) openTeacherModal(t);
      });
    });
    container.querySelectorAll('[data-del-tchr]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var tid = btn.getAttribute('data-del-tchr');
        var t = allTeachers.find(function (x) { return x.id === tid; });
        if (!t) return;
        var fullName = ((t.lastName || '') + ' ' + (t.firstName || '')).trim();
        if (!global.confirm('តើបងពិតជាចង់លុបព័ត៌មានគ្រូ «' + fullName + '» មែនទេ?')) return;
        appState.teachers = allTeachers.filter(function (x) { return x.id !== tid; });
        persistNow(false).then(render);
      });
    });
  }

  function buildSalaryStepGroups() {
    var groups = [
      { label: 'ប្រភេទ ក (គ្រូបង្រៀនកម្រិតឧត្តម)', items: [] },
      { label: 'ប្រភេទ ខ (គ្រូបង្រៀនកម្រិតមូលដ្ឋាន)', items: [] },
      { label: 'ប្រភេទ គ (គ្រូបង្រៀនកម្រិតបឋម)', items: [] }
    ];
    ['ក', 'ខ'].forEach(function (p, idx) {
      for (var c = 1; c <= 6; c++) groups[idx].items.push(p + '.១.' + Defaults.toKhmerDigits(c));
      for (var b = 1; b <= 6; b++) groups[idx].items.push(p + '.២.' + Defaults.toKhmerDigits(b));
      for (var a = 1; a <= 10; a++) groups[idx].items.push(p + '.៣.' + Defaults.toKhmerDigits(a));
    });
    for (var g = 1; g <= 20; g++) {
      groups[2].items.push('គ.' + Defaults.toKhmerDigits(g));
    }
    groups.push({ label: 'ផ្សេងៗ', items: ['កិច្ចសន្យា', 'ស្ម័គ្រចិត្ត'] });
    return groups;
  }

  function buildSelectWithCustomField(idPrefix, labelText, groupsOrFlat, currentVal, placeholderText) {
    var allFlat = [];
    var isGrouped = groupsOrFlat.length && typeof groupsOrFlat[0] === 'object' && Array.isArray(groupsOrFlat[0].items);
    if (isGrouped) {
      groupsOrFlat.forEach(function (g) { allFlat = allFlat.concat(g.items); });
    } else {
      allFlat = groupsOrFlat.slice();
    }

    var val = currentVal || '';
    var isCustom = val !== '' && allFlat.indexOf(val) === -1;
    var selectVal = isCustom ? '__custom__' : val;

    var optsHtml = '<option value=""' + (selectVal === '' ? ' selected' : '') + '>-- ជ្រើសរើស --</option>';
    if (isGrouped) {
      optsHtml += groupsOrFlat.map(function (g) {
        return '<optgroup label="' + esc(g.label) + '">' +
          g.items.map(function (it) {
            return '<option value="' + esc(it) + '"' + (selectVal === it ? ' selected' : '') + '>' + esc(it) + '</option>';
          }).join('') +
          '</optgroup>';
      }).join('');
    } else {
      optsHtml += allFlat.map(function (it) {
        return '<option value="' + esc(it) + '"' + (selectVal === it ? ' selected' : '') + '>' + esc(it) + '</option>';
      }).join('');
    }
    optsHtml += '<option value="__custom__"' + (selectVal === '__custom__' ? ' selected' : '') + '>✎ ផ្សេងៗ (វាយបញ្ចូលខ្លួនឯង)...</option>';

    return '<div class="field">' +
      '<label>' + esc(labelText) + '</label>' +
      '<select id="' + esc(idPrefix) + 'Sel">' + optsHtml + '</select>' +
      '<input type="text" id="' + esc(idPrefix) + 'Custom" class="' + (isCustom ? '' : 'hidden') + '" style="margin-top:5px;" value="' + esc(isCustom ? val : '') + '" placeholder="' + esc(placeholderText || 'វាយបញ្ចូល...') + '">' +
      '</div>';
  }

  function openTeacherModal(existing) {
    if (!Array.isArray(appState.teachers)) appState.teachers = [];
    var initSvc = Defaults.calculateServiceDuration(existing ? existing.startDate : '');

    var roleList = [
      'នាយកសាលា',
      'នាយិកាសាលា',
      'នាយករង',
      'នាយិការង',
      'លេខាធិការ',
      'ហិរញ្ញិក',
      'គ្រូបង្រៀន',
      'គ្រូបន្ទុកថ្នាក់',
      'បណ្ណារក្ស',
      'គ្រូអប់រំកាយ និងកីឡា',
      'គ្រូភាសាបរទេស',
      'គ្រូបង្រៀនកិច្ចសន្យា',
      'គ្រូកិច្ចសន្យា',
      'គ្រូកិច្ចព្រមព្រៀងការងារ',
      'មន្ត្រីរដ្ឋបាល',
      'សន្តិសុខ / ឆ្មាំសាលា',
      'អ្នកអនាម័យ'
    ];
    var frameworkList = [
      'គ្រូបង្រៀនកម្រិតឧត្តម',
      'គ្រូបង្រៀនកម្រិតមូលដ្ឋាន',
      'គ្រូបង្រៀនកម្រិតបឋម',
      'គ្រូបង្រៀនកម្រិតមត្តេយ្យ',
      'មន្ត្រីកិច្ចសន្យា',
      'គ្រូបង្រៀនកិច្ចសន្យា',
      'គ្រូកិច្ចព្រមព្រៀងការងារ',
      'គ្រូកិច្ចព្រមព្រៀង២០២៣'
    ];
    var salaryGroups = buildSalaryStepGroups();
    var eduList = [
      'បណ្ឌិត',
      'បរិញ្ញាបត្រជាន់ខ្ពស់',
      'បរិញ្ញាបត្រ',
      'បរិញ្ញាបត្ររង',
      '១២+៤',
      '១២+២',
      '៩+២',
      '៧+៣',
      'មធ្យមសិក្សាទុតិយភូមិ (បាក់ឌុប)',
      'មធ្យមសិក្សាបឋមភូមិ (ឌីប្លូម)'
    ];
    var diplomaList = [
      'សញ្ញាបត្របណ្ឌិត',
      'សញ្ញាបត្រអនុបណ្ឌិត (បរិញ្ញាបត្រជាន់ខ្ពស់)',
      'សញ្ញាបត្របរិញ្ញាបត្រ',
      'សញ្ញាបត្របរិញ្ញាបត្ររង',
      'សញ្ញាបត្របច្ចេកទេស និងវិជ្ជាជីវៈ',
      'វិញ្ញាបនបត្រគរុកោសល្យបឋមសិក្សា',
      'សញ្ញាបត្រមធ្យមសិក្សាទុតិយភូមិ (បាក់ឌុប)',
      'សញ្ញាបត្រមធ្យមសិក្សាបឋមភូមិ (ឌីប្លូម)',
      'គ្មាន'
    ];
    var specList = [
      'គរុកោសល្យបឋមសិក្សា (ទូទៅ)',
      'គរុកោសល្យមត្តេយ្យសិក្សា',
      'អក្សរសាស្ត្រខ្មែរ',
      'គណិតវិទ្យា',
      'រូបវិទ្យា',
      'គីមីវិទ្យា',
      'ជីវវិទ្យា',
      'ផែនដីវិទ្យា',
      'ប្រវត្តិវិទ្យា',
      'ភូមិវិទ្យា',
      'សីលធម៌-ពលរដ្ឋវិទ្យា',
      'ភាសាអង់គ្លេស',
      'ភាសាបារាំង',
      'អប់រំកាយ និងកីឡា',
      'ព័ត៌មានវិទ្យា (IT)',
      'គ្រប់គ្រងអប់រំ',
      'គណនេយ្យ / ហិរញ្ញវត្ថុ',
      'រដ្ឋបាលសាធារណៈ',
      'គ្មាន'
    ];

    openModal({
      wide: true,
      title: existing ? 'កែប្រែព័ត៌មានគ្រូបង្រៀន' : 'បន្ថែមព័ត៌មានគ្រូបង្រៀនថ្មី',
      bodyHtml:
        '<div class="grid-2">' +
        '<div class="field"><label>អត្តលេខ *</label><input type="text" id="mTchrCode" value="' + esc(existing ? existing.code : '') + '" placeholder="ឧ. 18012345"></div>' +
        '<div class="field"><label>ភេទ</label><select id="mTchrGender">' +
        '<option value="M"' + (!existing || existing.gender === 'M' ? ' selected' : '') + '>ប្រុស</option>' +
        '<option value="F"' + (existing && existing.gender === 'F' ? ' selected' : '') + '>ស្រី</option>' +
        '</select></div>' +
        '<div class="field"><label>គោត្តនាម *</label><input type="text" id="mTchrLast" value="' + esc(existing ? existing.lastName : '') + '" placeholder="ឧ. ណាន់"></div>' +
        '<div class="field"><label>នាម *</label><input type="text" id="mTchrFirst" value="' + esc(existing ? existing.firstName : '') + '" placeholder="ឧ. សុខហេង"></div>' +
        buildKhmerDatePickerHtml('mTchrDob', 'ថ្ងៃខែឆ្នាំកំណើត (ថ្ងៃ / ខែ / ឆ្នាំ)', existing ? existing.dob : '', 1955, 2012, 'is-blue') +
        buildSelectWithCustomField('mTchrRole', 'តួនាទី', roleList, existing ? existing.role : 'គ្រូបង្រៀន', 'វាយបញ្ចូលតួនាទីផ្សេងទៀត...') +
        buildSelectWithCustomField('mTchrFramework', 'ក្របខណ្ឌ', frameworkList, existing ? existing.framework : '', 'វាយបញ្ចូលក្របខណ្ឌ...') +
        buildSelectWithCustomField('mTchrSalary', 'កាំប្រាក់', salaryGroups, existing ? existing.salaryStep : '', 'ឧ. ក.១.៤ ឬ ខ.២.៣') +
        buildKhmerDatePickerHtml('mTchrSalaryDate', 'ថ្ងៃខែកាំប្រាក់ចុងក្រោយ (ថ្ងៃ / ខែ / ឆ្នាំ)', existing ? (existing.lastSalaryDate || '') : '', 1985, 2030, 'is-amber') +
        buildSelectWithCustomField('mTchrEdu', 'កម្រិតបណ្ដុះបណ្ដាល', eduList, existing ? existing.education : '', 'វាយបញ្ចូលកម្រិតបណ្ដុះបណ្ដាល...') +
        buildSelectWithCustomField('mTchrDiploma', 'កម្រិតវប្បធម៌', diplomaList, existing ? (existing.diploma || '') : '', 'សរសេរកម្រិតវប្បធម៌ដោយដៃ...') +
        buildSelectWithCustomField('mTchrSpec', 'មុខវិជ្ជាឯកទេស', specList, existing ? (existing.specialization || '') : '', 'សរសេរមុខវិជ្ជាឯកទេសដោយដៃ...') +
        buildKhmerDatePickerHtml('mTchrStart', 'ថ្ងៃខែចូលបម្រើការងារ (ថ្ងៃ / ខែ / ឆ្នាំ)', existing ? existing.startDate : '', 1975, 2030, 'is-green') +
        '<div class="field"><label>ចំនួនបម្រើការងារ (ឆ្នាំ) — គណនាអូតូ</label><input type="text" id="mTchrServicePreview" class="service-auto-box" value="' + esc(initSvc.label) + '" readonly></div>' +
        '<div class="field"><label>ទីកន្លែងបច្ចុប្បន្ន</label><input type="text" id="mTchrPlace" value="' + esc(existing ? (existing.currentPlace || '') : '') + '" placeholder="បំពេញដោយដៃ (ឧ. ភូមិ... ឃុំ... ស្រុក...)"></div>' +
        '</div>',
      footerHtml:
        '<button class="btn btn-secondary" id="mTchrCancel">បោះបង់</button>' +
        '<button class="btn btn-primary" id="mTchrSave">រក្សាទុកព័ត៌មានគ្រូ</button>',
      onMount: function () {
        ['mTchrRole', 'mTchrFramework', 'mTchrSalary', 'mTchrEdu', 'mTchrDiploma', 'mTchrSpec'].forEach(function (prefix) {
          var sel = document.getElementById(prefix + 'Sel');
          var cus = document.getElementById(prefix + 'Custom');
          if (sel && cus) {
            sel.addEventListener('change', function () {
              var showCus = sel.value === '__custom__';
              cus.classList.toggle('hidden', !showCus);
              if (showCus) cus.focus();
            });
          }
        });

        function readSelectOrCustom(prefix) {
          var sel = document.getElementById(prefix + 'Sel');
          var cus = document.getElementById(prefix + 'Custom');
          if (!sel) return '';
          return sel.value === '__custom__' ? (cus ? cus.value.trim() : '') : sel.value;
        }

        var prevEl = document.getElementById('mTchrServicePreview');
        bindKhmerDatePicker('mTchrDob');
        bindKhmerDatePicker('mTchrSalaryDate');
        bindKhmerDatePicker('mTchrStart', function (isoVal) {
          prevEl.value = Defaults.calculateServiceDuration(isoVal).label;
        });

        document.getElementById('mTchrCancel').addEventListener('click', closeModal);
        document.getElementById('mTchrSave').addEventListener('click', function () {
          var lastName = document.getElementById('mTchrLast').value.trim();
          var firstName = document.getElementById('mTchrFirst').value.trim();
          if (!lastName && !firstName) {
            showToast('សូមបញ្ចូលគោត្តនាម និងនាមគ្រូបង្រៀន!', 'error');
            return;
          }
          var payload = {
            id: existing ? existing.id : Defaults.uid('tchr'),
            code: document.getElementById('mTchrCode').value.trim(),
            lastName: lastName,
            firstName: firstName,
            gender: document.getElementById('mTchrGender').value,
            dob: readKhmerDatePickerValue('mTchrDob'),
            role: readSelectOrCustom('mTchrRole'),
            framework: readSelectOrCustom('mTchrFramework'),
            salaryStep: readSelectOrCustom('mTchrSalary'),
            lastSalaryDate: readKhmerDatePickerValue('mTchrSalaryDate'),
            education: readSelectOrCustom('mTchrEdu'),
            diploma: readSelectOrCustom('mTchrDiploma'),
            specialization: readSelectOrCustom('mTchrSpec'),
            startDate: readKhmerDatePickerValue('mTchrStart'),
            currentPlace: document.getElementById('mTchrPlace').value.trim()
          };
          if (existing) {
            Object.assign(existing, payload);
          } else {
            appState.teachers.push(payload);
          }
          closeModal();
          persistNow(false).then(render);
        });
      }
    });
  }

  function openImportTeachersModal() {
    if (!Array.isArray(appState.teachers)) appState.teachers = [];
    openModal({
      title: 'នាំចូលបញ្ជីព័ត៌មានគ្រូបង្រៀនពី CSV / Excel',
      bodyHtml:
        '<div class="notice notice-info">លំដាប់ជួរឈរ៖ <code>អត្តលេខ, គោត្តនាម, នាម, ភេទ, ថ្ងៃកំណើត(YYYY-MM-DD), តួនាទី, ក្របខណ្ឌ, កាំប្រាក់, ថ្ងៃខែកាំប្រាក់ចុងក្រោយ(YYYY-MM-DD), កម្រិតបណ្ដុះបណ្ដាល, កម្រិតវប្បធម៌, មុខវិជ្ជាឯកទេស, ថ្ងៃចូលបម្រើការងារ(YYYY-MM-DD), ទីកន្លែងបច្ចុប្បន្ន</code></div>' +
        '<div class="field" style="margin-bottom:10px;"><label>ជ្រើសរើស File .csv</label><input type="file" id="impTchrCsvFile" accept=".csv,.txt"></div>' +
        '<div class="field"><label>ឬ Paste ទិន្នន័យ CSV នៅទីនេះ</label><textarea id="impTchrCsvText" rows="6" placeholder="18012345,ណាន់,សុខហេង,ប្រុស,1988-05-12,នាយករង,គ្រូបង្រៀនកម្រិតឧត្តម,ក.២.៤,2024-04-01,បរិញ្ញាបត្រ,សញ្ញាបត្របរិញ្ញាបត្រ,គរុកោសល្យបឋមសិក្សា,2012-10-01,ភូមិជំនីក ឃុំជំនីក"></textarea></div>',
      footerHtml:
        '<button class="btn btn-secondary" id="mTchrImpCancel">បោះបង់</button>' +
        '<button class="btn btn-primary" id="mTchrImpRun">នាំចូលព័ត៌មានគ្រូ</button>',
      onMount: function () {
        document.getElementById('mTchrImpCancel').addEventListener('click', closeModal);
        document.getElementById('impTchrCsvFile').addEventListener('change', function (e) {
          var f = e.target.files[0];
          if (!f) return;
          var reader = new FileReader();
          reader.onload = function () {
            document.getElementById('impTchrCsvText').value = reader.result || '';
          };
          reader.readAsText(f, 'UTF-8');
        });
        document.getElementById('mTchrImpRun').addEventListener('click', function () {
          var parsed = CSV.parseTeacherRows(document.getElementById('impTchrCsvText').value);
          if (parsed.length === 0) {
            showToast('មិនមានទិន្នន័យគ្រូត្រឹមត្រូវសម្រាប់នាំចូលទេ!', 'error');
            return;
          }
          parsed.forEach(function (item) {
            appState.teachers.push(Object.assign({ id: Defaults.uid('tchr') }, item));
          });
          closeModal();
          persistNow(false).then(function () {
            showToast('បាននាំចូលគ្រូបង្រៀនចំនួន ' + parsed.length + ' នាក់', 'success');
            render();
          });
        });
      }
    });
  }

  function printTeachersSheet(teachersList) {
    var year = activeYear();
    var sc = appState.school;
    var femaleCount = teachersList.filter(function (t) { return t.gender === 'F'; }).length;
    var printContractCount = teachersList.filter(function (t) { return matchesTeacherStaffCategory(t, 'contract'); }).length;
    var printAgreementCount = teachersList.filter(function (t) { return matchesTeacherStaffCategory(t, 'agreement'); }).length;
    var extraStats = '';
    if (printContractCount > 0) extraStats += ' • កិច្ចសន្យា ' + Defaults.toKhmerDigits(printContractCount) + ' នាក់';
    if (printAgreementCount > 0) extraStats += ' • កិច្ចព្រមព្រៀងការងារ ' + Defaults.toKhmerDigits(printAgreementCount) + ' នាក់';

    var html = '<div class="paper-sheet landscape">' +
      '<div class="kh-formal-header">' +
      '<div class="kh-school-meta">' +
      '<div>' + esc(sc.province) + '</div>' +
      '<div>' + esc(sc.district) + '</div>' +
      '<div><strong>' + esc(sc.schoolName) + '</strong></div>' +
      '</div>' +
      buildKingdomBlockHtml() +
      '</div>' +
      '<div class="kh-doc-title">បញ្ជីស្ថិតិ និងព័ត៌មានគ្រូបង្រៀន</div>' +
      '<div class="kh-doc-subtitle">ឆ្នាំសិក្សា ' + esc(year.label) + ' • សរុប ' + Defaults.toKhmerDigits(teachersList.length) + ' នាក់ (ស្រី ' + Defaults.toKhmerDigits(femaleCount) + ' នាក់)' + extraStats + '</div>';

    html += '<table class="data-table register-print-table"><thead><tr>' +
      '<th>ល.រ</th><th>អត្តលេខ</th><th>គោត្តនាម</th><th>នាម</th><th>ភេទ</th>' +
      '<th>ថ្ងៃខែឆ្នាំកំណើត</th><th>តួនាទី</th><th>ក្របខណ្ឌ</th><th>កាំប្រាក់</th><th>ថ្ងៃខែកាំប្រាក់ចុងក្រោយ</th>' +
      '<th>កម្រិតបណ្ដុះបណ្ដាល</th><th>កម្រិតវប្បធម៌</th><th>មុខវិជ្ជាឯកទេស</th><th>ថ្ងៃចូលបម្រើការងារ</th><th>អតីតភាព</th><th>ទីកន្លែងបច្ចុប្បន្ន</th>' +
      '</tr></thead><tbody>';

    teachersList.forEach(function (t, idx) {
      var svc = Defaults.calculateServiceDuration(t.startDate);
      html += '<tr>' +
        '<td class="text-center">' + Defaults.toKhmerDigits(idx + 1) + '</td>' +
        '<td class="text-center">' + esc(t.code || '') + '</td>' +
        '<td>' + esc(t.lastName || '') + '</td>' +
        '<td>' + esc(t.firstName || '') + '</td>' +
        '<td class="text-center">' + (t.gender === 'F' ? 'ស' : 'ប') + '</td>' +
        '<td class="text-center">' + esc(Defaults.formatKhmerDob(t.dob)) + '</td>' +
        '<td>' + esc(t.role || '') + '</td>' +
        '<td class="text-center">' + esc(t.framework || '') + '</td>' +
        '<td class="text-center">' + esc(t.salaryStep || '') + '</td>' +
        '<td class="text-center">' + esc(Defaults.formatKhmerDob(t.lastSalaryDate)) + '</td>' +
        '<td class="text-center">' + esc(t.education || '') + '</td>' +
        '<td class="text-center">' + esc(t.diploma || '') + '</td>' +
        '<td class="text-center">' + esc(t.specialization || '') + '</td>' +
        '<td class="text-center">' + esc(Defaults.formatKhmerDob(t.startDate)) + '</td>' +
        '<td class="text-center"><strong>' + esc(svc.label) + '</strong></td>' +
        '<td>' + esc(t.currentPlace || '') + '</td>' +
        '</tr>';
    });

    html += '</tbody></table>' +
      '<div class="sign-row" style="margin-top:16px;">' +
      buildDirectorSignBoxHtml(sc, true) +
      buildPreparerSignBoxHtml(sc, 'អ្នកធ្វើតារាង', sc.preparerName || '', getEffectivePrintDateHtml(sc, uiState.printDateOverride), true) +
      '</div></div>';

    document.getElementById('printRoot').innerHTML = html;
    window.print();
  }

  /* ==================== 7. SETTINGS & BACKUP ==================== */
  function renderSettingsView(container) {
    var sc = appState.school;
    var gc = appState.gradingConfig;
    var devId = License ? License.getOrCreateDeviceId() : 'NSK-OFFL-0001';
    var licVer = License ? License.APP_VERSION : '2.1.0';
    var isLicensedSchool = Boolean(activeLicense && activeLicense.valid && activeLicense.schoolName);

    var html = '<div class="card" style="margin-bottom:14px;">' +
      '<div class="card-header"><h2 class="card-title">🔑 ព័ត៌មានសិទ្ធិប្រើប្រាស់កម្មវិធី (License) និងកំណែប្រព័ន្ធ</h2>' +
      '<span class="badge badge-good">កំណែ v' + esc(licVer) + '</span></div>' +
      '<div class="license-info-grid">' +
      '<div><span style="color:var(--text-muted);display:block;font-size:12px;">ឈ្មោះសាលាចុះបញ្ជី</span><strong>' + esc(isLicensedSchool ? activeLicense.schoolName : sc.schoolName) + '</strong></div>' +
      '<div><span style="color:var(--text-muted);display:block;font-size:12px;">លេខសម្គាល់ម៉ាស៊ីន (Device ID)</span><div style="display:flex;align-items:center;gap:6px;margin-top:2px;"><code class="device-code" style="font-size:13px;padding:2px 8px;">' + esc(devId) + '</code><button type="button" class="btn btn-secondary btn-sm" id="setCopyDevBtn">ចម្លង</button></div></div>' +
      '<div><span style="color:var(--text-muted);display:block;font-size:12px;">សុពលភាព</span><strong style="color:var(--success);">' + esc(isLicensedSchool ? activeLicense.expiryLabel : 'មិនទាន់ Activate') + '</strong></div>' +
      '</div>' +
      '<div style="margin-top:10px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;">' +
      '<button type="button" class="btn btn-secondary btn-sm" id="btnChangeLicenseSettings">🔑 ប្ដូរ ឬ បន្ត License Key</button>' +
      '<span style="font-size:12px;color:var(--text-muted);">🔄 ពេលបងចេញកំណែថ្មី គ្រាន់តែរត់ <code>អាប់ដេតប្រព័ន្ធ_ពីZip.bat</code> — ទិន្នន័យ និង License រក្សាទុកដដែល ១០០%</span>' +
      '</div></div>' +
      '<div class="grid-2">';

    // School Info Card
    html += '<div class="card"><div class="card-header"><h2 class="card-title">ព័ត៌មានសាលារៀន ត្រា និងហត្ថលេខានាយកសាលា (សម្រាប់ Print)</h2></div>' +
      '<div class="field" style="margin-bottom:8px;"><label>មន្ទីរអប់រំ យុវជន និងកីឡា</label><input type="text" id="setProvince" value="' + esc(sc.province) + '"></div>' +
      '<div class="field" style="margin-bottom:8px;"><label>ការិយាល័យអប់រំ ក្រុង/ស្រុក</label><input type="text" id="setDistrict" value="' + esc(sc.district) + '"></div>' +
      '<div class="field" style="margin-bottom:8px;"><label>' + (isLicensedSchool ? 'ឈ្មោះសាលាបឋមសិក្សា 🔒 (ចាក់សោតាម License)' : 'ឈ្មោះសាលាបឋមសិក្សា') + '</label><input type="text" id="setSchoolName" value="' + esc(isLicensedSchool ? activeLicense.schoolName : sc.schoolName) + '"' + (isLicensedSchool ? ' readonly style="background:#f1f5f9;color:#475569;"' : '') + '></div>' +
      '<div class="grid-2" style="margin-bottom:8px;">' +
      '<div class="field"><label>តួនាទីអ្នកចុះហត្ថលេខា</label><input type="text" id="setDirectorTitle" value="' + esc(sc.directorTitle || 'នាយក/នាយិកាសាលា') + '" placeholder="ឧ. នាយកសាលា"></div>' +
      '<div class="field"><label>ឈ្មោះនាយក / នាយិកាសាលា</label><input type="text" id="setDirector" value="' + esc(sc.directorName) + '" placeholder="ឧ. ជា ង៉ែត"></div>' +
      '</div>' +
      '<div class="field" style="margin-bottom:8px;"><label>ឈ្មោះអ្នកធ្វើតារាង (សម្រាប់បោះពុម្ពបញ្ជីគ្រូ)</label><input type="text" id="setPreparerName" value="' + esc(sc.preparerName || '') + '" placeholder="ឧ. ណាន់ សុខហេង"></div>' +
      '<div class="subject-box" style="margin-bottom:10px;background:#f8fbff;">' +
      '<div style="font-weight:700;font-size:13px;margin-bottom:8px;color:var(--primary-dark);">ទីកន្លែង និងកាលបរិច្ឆេទ (ប្រើស្វ័យប្រវត្តិគ្រប់របាយការណ៍ Print)</div>' +
      '<div class="grid-2" style="margin-bottom:8px;">' +
      '<div class="field"><label>របៀបកំណត់កាលបរិច្ឆេទ</label><select id="setDateMode">' +
      '<option value="auto_today"' + (sc.dateMode !== 'pick_date' && sc.dateMode !== 'custom_text' ? ' selected' : '') + '>ស្វ័យប្រវត្តិ (ប្រើថ្ងៃខែឆ្នាំបច្ចុប្បន្នជានិច្ច)</option>' +
      '<option value="pick_date"' + (sc.dateMode === 'pick_date' ? ' selected' : '') + '>ជ្រើសរើសថ្ងៃខែឆ្នាំពីប្រតិទិន</option>' +
      '<option value="custom_text"' + (sc.dateMode === 'custom_text' ? ' selected' : '') + '>វាយបញ្ចូលអក្សរដោយផ្ទាល់</option>' +
      '</select></div>' +
      '<div class="field"><label>ទីកន្លែងធ្វើលិខិត (ឧ. ជំនីក)</label><input type="text" id="setPlaceName" value="' + esc(sc.placeName || '') + '" placeholder="ឧ. ជំនីក ឬ ព្រែកក្បាស"></div>' +
      '</div>' +
      '<div id="setPickDateRow" class="' + (sc.dateMode === 'pick_date' ? '' : 'hidden') + '" style="margin-bottom:8px;">' +
      '<div class="field"><label>ជ្រើសរើសថ្ងៃខែឆ្នាំ</label><div style="display:flex;gap:8px;"><input type="date" id="setPickedDate" value="' + esc(sc.pickedDate || Defaults.getTodayIso()) + '"><button type="button" class="btn btn-secondary btn-sm" id="setPickedTodayBtn">ថ្ងៃនេះ</button></div></div>' +
      '</div>' +
      '<div id="setCustomDateRow" class="' + (sc.dateMode === 'custom_text' ? '' : 'hidden') + '" style="margin-bottom:8px;">' +
      '<div class="field"><label>អក្សរកាលបរិច្ឆេទផ្ទាល់ខ្លួន</label><input type="text" id="setLocationDate" value="' + esc(sc.locationDateText) + '"></div>' +
      '</div>' +
      '<div style="display:flex;gap:14px;flex-wrap:wrap;font-size:12.5px;margin-bottom:6px;">' +
      '<label style="display:flex;align-items:center;gap:6px;cursor:pointer;"><input type="checkbox" id="setIncludeLunar"' + (sc.includeLunar !== false ? ' checked' : '') + '><span>បង្ហាញចន្ទគតិខ្មែរ (កើត/រោច ឆ្នាំសត្វ ស័ក)</span></label>' +
      '<label style="display:flex;align-items:center;gap:6px;cursor:pointer;"><input type="checkbox" id="setIncludeWeekday"' + (sc.includeWeekday !== false ? ' checked' : '') + '><span>បង្ហាញឈ្មោះថ្ងៃ</span></label>' +
      '<label style="display:flex;align-items:center;gap:6px;cursor:pointer;"><input type="checkbox" id="setIncludeBE"' + (sc.includeBE !== false ? ' checked' : '') + '><span>បង្ហាញ ព.ស.</span></label>' +
      '</div>' +
      '<div style="font-size:12.5px;padding:8px 10px;border-radius:6px;background:#fff;border:1px solid var(--border);text-align:center;">' +
      '<div style="font-size:11.5px;color:var(--text-muted);margin-bottom:3px;">គំរូបង្ហាញពេល Print៖</div>' +
      '<div id="datePreviewHtml" style="font-weight:600;color:var(--primary-dark);">' + getEffectivePrintDateHtml(sc, '') + '</div>' +
      '</div></div>' +
      '<button class="btn btn-primary" id="saveSchoolInfoBtn">រក្សាទុកព័ត៌មានសាលា</button>' +
      '</div>';

    // Grading Rules Card
    html += '<div class="card"><div class="card-header"><h2 class="card-title">កំណត់រូបមន្តពិន្ទុ និងនិទ្ទេស</h2></div>' +
      '<div class="grid-2" style="margin-bottom:10px;">' +
      '<div class="field"><label>ពិន្ទុជាប់ (មធ្យម)</label><input type="number" step="0.1" id="setPassTh" value="' + esc(gc.passThreshold) + '"></div>' +
      '<div class="field"><label>និទ្ទេស ល្អបង្គួរ</label><input type="number" step="0.1" id="setFairTh" value="' + esc(gc.fairThreshold) + '"></div>' +
      '<div class="field"><label>និទ្ទេស ល្អ</label><input type="number" step="0.1" id="setGoodTh" value="' + esc(gc.goodThreshold) + '"></div>' +
      '<div class="field"><label>និទ្ទេស ល្អប្រសើរ</label><input type="number" step="0.1" id="setExcTh" value="' + esc(gc.excellentThreshold || 9.5) + '"></div>' +
      '<div class="field"><label>រូបមន្តមធ្យមភាគឆមាស</label><select id="setSemFormula">' +
      '<option value="moeys_half"' + (gc.semesterFormula === 'moeys_half' ? ' selected' : '') + '>(មធ្យមភាគខែ + ប្រឡងឆមាស) ÷ ២</option>' +
      '<option value="monthly_only"' + (gc.semesterFormula === 'monthly_only' ? ' selected' : '') + '>មធ្យមភាគប្រចាំខែសុទ្ធ</option>' +
      '</select></div></div>' +
      '<div style="margin-bottom:10px;"><label style="font-size:12.5px;font-weight:600;color:var(--text-muted);">ការបែងចែកខែតាមឆមាស៖</label>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:6px;margin-top:6px;">';
    (gc.periods || []).filter(function (p) { return p.type === 'month'; }).forEach(function (p) {
      html += '<div style="display:flex;align-items:center;justify-content:space-between;border:1px solid var(--border);border-radius:6px;padding:4px 8px;font-size:12.5px;">' +
        '<span>ខែ ' + esc(p.name) + '</span>' +
        '<select data-period-sem="' + esc(p.id) + '" style="padding:2px 4px;">' +
        '<option value="1"' + (Number(p.semester) === 1 ? ' selected' : '') + '>ឆមាស១</option>' +
        '<option value="2"' + (Number(p.semester) === 2 ? ' selected' : '') + '>ឆមាស២</option>' +
        '</select></div>';
    });
    html += '</div></div>' +
      '<button class="btn btn-primary" id="saveGradingCfgBtn">រក្សាទុករូបមន្តពិន្ទុ</button>' +
      '</div>';

    html += '</div>';

    // Signature & Stamp Manager Card (modeled cleanly after Attendance app)
    var nameFonts = [
      { val: "'Khmer OS Siemreap', 'Khmer OS Battambang', sans-serif", label: 'Khmer OS Siemreap (ស្តង់ដារ)' },
      { val: "'Khmer OS Muol Light', 'Khmer OS Muol', serif", label: 'Khmer OS Muol Light (អក្សរមូល)' },
      { val: "'Khmer OS Battambang', 'Khmer OS Siemreap', sans-serif", label: 'Khmer OS Battambang (បាត់ដំបង)' },
      { val: "'Khmer OS Content', 'Khmer OS Siemreap', sans-serif", label: 'Khmer OS Content (ខនធិន)' },
      { val: "'Khmer OS Freehand', 'Khmer OS Siemreap', cursive", label: 'Khmer OS Freehand (សរសេរដៃ)' },
      { val: "'Khmer OS Bokor', 'Khmer OS Muol Light', serif", label: 'Khmer OS Bokor (បូកគោ)' }
    ];
    var curFont = sc.nameFont || "'Khmer OS Muol Light', 'Khmer OS Muol', serif";
    var curColor = sc.nameColor || '#0f172a';
    var stampSize = Number(sc.stampSize) || 104;
    var stampX = sc.stampX !== undefined ? Number(sc.stampX) : 16;
    var stampY = sc.stampY !== undefined ? Number(sc.stampY) : 52;
    var sigSize = Number(sc.sigSize) || 54;
    var sigX = sc.sigX !== undefined ? Number(sc.sigX) : 0;
    var sigY = sc.sigY !== undefined ? Number(sc.sigY) : 2;
    var nameSize = Number(sc.nameSize) || 13.5;
    var nameX = sc.nameX !== undefined ? Number(sc.nameX) : 0;
    var nameY = sc.nameY !== undefined ? Number(sc.nameY) : 0;
    var prepSigSize = Number(sc.prepSigSize) || 48;
    var prepSigX = sc.prepSigX !== undefined ? Number(sc.prepSigX) : 0;
    var prepSigY = sc.prepSigY !== undefined ? Number(sc.prepSigY) : 0;
    var prepNameX = sc.prepNameX !== undefined ? Number(sc.prepNameX) : 0;
    var prepNameY = sc.prepNameY !== undefined ? Number(sc.prepNameY) : 0;

    html += '<div class="card" id="signatureStampCard">' +
      '<div class="card-header"><h2 class="card-title">🖋️ ហត្ថលេខា និងត្រាសាលា (បោះពុម្ពលើឯកសារផ្លូវការ)</h2></div>' +
      '<p style="font-size:13px;color:var(--text-muted);margin-top:0;margin-bottom:12px;">បងអាចបញ្ចូលរូបភាព ហត្ថលេខា ឬត្រាសាលា (PNG ឬរូបថតលើក្រដាសស)។ ប្រព័ន្ធនឹងជួយកាត់ផ្ទៃពណ៌សឱ្យថ្លា និងបង្រួមទំហំឱ្យសមស្របដោយស្វ័យប្រវត្តិ (ដំណើរការ Offline ១០០% និងរក្សាទុកក្នុង JSON Backup)។</p>' +

      '<div class="sig-upload-grid">' +
      '<div class="sig-upload-card">' +
      '<div class="sig-card-title">✍️ ហត្ថលេខា នាយកសាលា</div>' +
      '<div class="sig-preview-box">' + (sc.signatureImage ? '<img src="' + esc(sc.signatureImage) + '" alt="ហត្ថលេខា នាយកសាលា">' : '<span class="muted-label">មិនទាន់មានហត្ថលេខា</span>') + '</div>' +
      '<div class="sig-btn-group">' +
      '<label class="btn btn-primary btn-sm" style="cursor:pointer;">📤 បញ្ចូលរូប<input type="file" id="setSigInput" accept="image/*" style="display:none;"></label>' +
      '<button type="button" class="btn btn-danger btn-sm" id="removeSigBtn">🗑️ លុប</button>' +
      '</div></div>' +

      '<div class="sig-upload-card">' +
      '<div class="sig-card-title">🔴 ត្រាសាលា (ពណ៌ក្រហម/ខៀវ)</div>' +
      '<div class="sig-preview-box">' + (sc.stampImage ? '<img src="' + esc(sc.stampImage) + '" alt="ត្រាសាលា">' : '<span class="muted-label">មិនទាន់មានត្រាសាលា</span>') + '</div>' +
      '<div class="sig-btn-group">' +
      '<label class="btn btn-danger btn-sm" style="cursor:pointer;">📤 បញ្ចូលត្រា<input type="file" id="setStampInput" accept="image/*" style="display:none;"></label>' +
      '<button type="button" class="btn btn-outline btn-sm" id="removeStampBtn">🗑️ លុប</button>' +
      '</div></div>' +

      '<div class="sig-upload-card">' +
      '<div class="sig-card-title">✒️ ហត្ថលេខា អ្នកធ្វើតារាង</div>' +
      '<div class="sig-preview-box">' + (sc.preparerSigImage ? '<img src="' + esc(sc.preparerSigImage) + '" alt="ហត្ថលេខា អ្នកធ្វើតារាង">' : '<span class="muted-label">មិនទាន់មានហត្ថលេខា</span>') + '</div>' +
      '<div class="sig-btn-group">' +
      '<label class="btn btn-success btn-sm" style="cursor:pointer;">📤 បញ្ចូលរូប<input type="file" id="setPrepSigInput" accept="image/*" style="display:none;"></label>' +
      '<button type="button" class="btn btn-outline btn-sm" id="removePrepSigBtn">🗑️ លុប</button>' +
      '</div></div>' +
      '</div>' +

      '<div class="sig-options-row">' +
      '<label><input type="checkbox" id="chkAutoTransparent"' + (sc.autoTransparent !== false ? ' checked' : '') + '> កាត់ផ្ទៃពណ៌សឱ្យថ្លាស្វ័យប្រវត្តិពេលបញ្ចូលរូប</label>' +
      '<label><input type="checkbox" id="setShowStampOnPrint"' + (sc.showStampOnPrint !== false ? ' checked' : '') + '> បង្ហាញហត្ថលេខា និងត្រាលើឯកសារ Print</label>' +
      '</div>' +

      '<div class="sig-sliders-row">' +
      '<div class="sig-field-group"><label for="rangeStampSize">ទំហំត្រាសាលា៖ <strong id="lblStampSize">' + stampSize + 'px</strong></label><input type="range" id="rangeStampSize" min="56" max="180" step="2" value="' + stampSize + '"></div>' +
      '<div class="sig-field-group"><label for="rangeStampX">ត្រាសាលា (ឆ្វេង ↔ ស្តាំ)៖ <strong id="lblStampX">' + stampX + '%</strong></label><input type="range" id="rangeStampX" min="0" max="80" step="1" value="' + stampX + '"></div>' +
      '<div class="sig-field-group"><label for="rangeStampY">ត្រាសាលា (លើ ↕ ក្រោម)៖ <strong id="lblStampY">' + stampY + '%</strong></label><input type="range" id="rangeStampY" min="10" max="90" step="1" value="' + stampY + '"></div>' +
      '<div class="sig-field-group"><label for="rangeSigSize">ទំហំហត្ថលេខា៖ <strong id="lblSigSize">' + sigSize + 'px</strong></label><input type="range" id="rangeSigSize" min="32" max="92" step="2" value="' + sigSize + '"></div>' +
      '<div class="sig-field-group"><label for="rangeSigX">ហត្ថលេខា (ឆ្វេង ↔ ស្តាំ)៖ <strong id="lblSigX">' + sigX + 'px</strong></label><input type="range" id="rangeSigX" min="-60" max="60" step="2" value="' + sigX + '"></div>' +
      '<div class="sig-field-group"><label for="rangeSigY">ហត្ថលេខា (លើ ↕ ក្រោម)៖ <strong id="lblSigY">' + sigY + 'px</strong></label><input type="range" id="rangeSigY" min="-26" max="26" step="1" value="' + sigY + '"></div>' +
      '</div>' +

      '<div class="sig-name-style-box">' +
      '<div class="sig-card-title" style="margin-bottom:8px;">🏷️ រចនាបថ និងទីតាំង «ឈ្មោះនាយកសាលា»</div>' +
      '<div class="sig-control-row">' +
      '<div class="sig-field-group"><label for="selNamePosition">ទីតាំងឈ្មោះ</label><select id="selNamePosition">' +
      '<option value="beside"' + ((sc.namePosition || 'beside') === 'beside' ? ' selected' : '') + '>នៅខាងស្តាំហត្ថលេខា និងត្រា (ដូចគំរូ)</option>' +
      '<option value="below"' + (sc.namePosition === 'below' ? ' selected' : '') + '>នៅខាងក្រោមកណ្តាល</option>' +
      '</select></div>' +
      '<div class="sig-field-group"><label for="selNameFont">ពុម្ពអក្សរ (Font)</label><select id="selNameFont">' +
      nameFonts.map(function (f) { return '<option value="' + esc(f.val) + '"' + (curFont === f.val ? ' selected' : '') + '>' + esc(f.label) + '</option>'; }).join('') +
      '</select></div>' +
      '<div class="sig-field-group"><label for="inpNameColor">ពណ៌អក្សរឈ្មោះ</label><div class="color-picker-row">' +
      '<input type="color" id="inpNameColor" value="' + esc(curColor) + '" title="រើសពណ៌ឈ្មោះ">' +
      '<button type="button" class="color-swatch" data-name-color="#0f172a" style="background:#0f172a;" title="ខ្មៅ"></button>' +
      '<button type="button" class="color-swatch" data-name-color="#1e40af" style="background:#1e40af;" title="ខៀវចាស់"></button>' +
      '<button type="button" class="color-swatch" data-name-color="#2563eb" style="background:#2563eb;" title="ខៀវប៊ិច"></button>' +
      '<button type="button" class="color-swatch" data-name-color="#b91c1c" style="background:#b91c1c;" title="ក្រហម"></button>' +
      '<button type="button" class="color-swatch" data-name-color="#15803d" style="background:#15803d;" title="បៃតង"></button>' +
      '</div></div>' +
      '<div class="sig-field-group"><label for="rangeNameSize">ទំហំអក្សរឈ្មោះ៖ <strong id="lblNameSize">' + nameSize + 'px</strong></label><input type="range" id="rangeNameSize" min="10" max="24" step="0.5" value="' + nameSize + '"></div>' +
      '<div class="sig-field-group"><label for="rangeNameX">រំកិលឈ្មោះ (ឆ្វេង ↔ ស្តាំ)៖ <strong id="lblNameX">' + nameX + 'px</strong></label><input type="range" id="rangeNameX" min="-80" max="140" step="2" value="' + nameX + '"></div>' +
      '<div class="sig-field-group"><label for="rangeNameY">រំកិលឈ្មោះ (លើ ↕ ក្រោម)៖ <strong id="lblNameY">' + nameY + 'px</strong></label><input type="range" id="rangeNameY" min="-45" max="45" step="1" value="' + nameY + '"></div>' +
      '</div>' +
      '<div style="margin-top:8px;"><label style="display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600;color:#334155;cursor:pointer;"><input type="checkbox" id="chkNameBold"' + (sc.nameBold !== false ? ' checked' : '') + '> អក្សរដិត (Bold)</label></div>' +
      '</div>' +

      '<div class="sig-name-style-box">' +
      '<div class="sig-card-title" style="margin-bottom:8px;">✒️ រចនាបថ និងទីតាំង «ហត្ថលេខា & ឈ្មោះអ្នកធ្វើតារាង»</div>' +
      '<div class="sig-control-row">' +
      '<div class="sig-field-group"><label for="selPrepNamePos">ទីតាំងឈ្មោះអ្នកធ្វើតារាង</label><select id="selPrepNamePos">' +
      '<option value="below"' + ((sc.prepNamePosition || 'below') === 'below' ? ' selected' : '') + '>នៅខាងក្រោមហត្ថលេខា (ស្អាតមិនជាន់អក្សរ)</option>' +
      '<option value="beside"' + (sc.prepNamePosition === 'beside' ? ' selected' : '') + '>នៅខាងស្តាំហត្ថលេខា</option>' +
      '</select></div>' +
      '<div class="sig-field-group"><label for="rangePrepSigSize">ទំហំហត្ថលេខាអ្នកធ្វើតារាង៖ <strong id="lblPrepSigSize">' + prepSigSize + 'px</strong></label><input type="range" id="rangePrepSigSize" min="28" max="85" step="2" value="' + prepSigSize + '"></div>' +
      '<div class="sig-field-group"><label for="rangePrepSigX">រំកិលហត្ថលេខា (ឆ្វេង ↔ ស្តាំ)៖ <strong id="lblPrepSigX">' + prepSigX + 'px</strong></label><input type="range" id="rangePrepSigX" min="-60" max="60" step="2" value="' + prepSigX + '"></div>' +
      '<div class="sig-field-group"><label for="rangePrepSigY">រំកិលហត្ថលេខា (លើ ↕ ក្រោម)៖ <strong id="lblPrepSigY">' + prepSigY + 'px</strong></label><input type="range" id="rangePrepSigY" min="-20" max="20" step="1" value="' + prepSigY + '"></div>' +
      '<div class="sig-field-group"><label for="rangePrepNameX">រំកិលឈ្មោះ (ឆ្វេង ↔ ស្តាំ)៖ <strong id="lblPrepNameX">' + prepNameX + 'px</strong></label><input type="range" id="rangePrepNameX" min="-80" max="120" step="2" value="' + prepNameX + '"></div>' +
      '<div class="sig-field-group"><label for="rangePrepNameY">រំកិលឈ្មោះ (លើ ↕ ក្រោម)៖ <strong id="lblPrepNameY">' + prepNameY + 'px</strong></label><input type="range" id="rangePrepNameY" min="-35" max="35" step="1" value="' + prepNameY + '"></div>' +
      '</div></div>' +

      '<div class="sig-live-preview-wrap">' +
      '<div class="sig-live-preview-header">' +
      '<span>👁️ មើលទីតាំងជាក់ស្តែង (ដូចលើក្រដាសបោះពុម្ព)</span>' +
      '<button type="button" class="btn btn-outline btn-sm" id="btnResetSigPositions">↺ កំណត់ទីតាំងដើម</button>' +
      '</div>' +
      '<div id="sigFooterLivePreview" class="sig-live-preview-stage"></div>' +
      '</div>' +
      '</div>';


    // Academic Years & Backup Card
    html += '<div class="grid-2">' +
      '<div class="card"><div class="card-header"><h2 class="card-title">គ្រប់គ្រងឆ្នាំសិក្សា (ប្រើបានរហូត)</h2></div>' +
      '<p style="font-size:13px;color:var(--text-muted);margin-top:0;">ពេលចប់ឆ្នាំសិក្សា ២០២៦–២០២៧ បងអាចបង្កើតឆ្នាំសិក្សាថ្មី (ឧ. ២០២៧–២០២៨) ដោយរក្សាទុកទិន្នន័យឆ្នាំចាស់ទុកមើលវិញបានជារៀងរហូត។</p>' +
      '<div style="display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap;">' +
      '<div class="field"><label>ឈ្មោះឆ្នាំសិក្សាថ្មី</label><input type="text" id="newYearLabel" placeholder="ឧ. ២០២៧–២០២៨"></div>' +
      '<button class="btn btn-primary" id="createNewYearBtn">+ បង្កើតឆ្នាំសិក្សាថ្មី</button>' +
      '</div></div>' +

      '<div class="card"><div class="card-header"><h2 class="card-title">បម្រុងទុក និងស្ដារទិន្នន័យ (Backup / Restore)</h2></div>' +
      '<p style="font-size:13px;color:var(--text-muted);margin-top:0;">ទិន្នន័យត្រូវបានរក្សាទុកក្នុង Browser លើម៉ាស៊ីនផ្ទាល់។ គួរចុចទាញយក File Backup ទុកក្នុង USB ឬ Drive D ម្ដងម្កាលដើម្បីសុវត្ថិភាព។</p>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
      '<button class="btn btn-success" id="settingsBackupBtn">ទាញយក Backup (.json)</button>' +
      '<label class="btn btn-secondary" style="cursor:pointer;">ស្ដារពី Backup (.json)<input type="file" id="restoreBackupInput" accept=".json" style="display:none;"></label>' +
      '<button class="btn btn-secondary" id="settingsDemoBtn">បន្ថែមទិន្នន័យសាកល្បង</button>' +
      '<button class="btn btn-danger" id="settingsResetBtn">លុបទិន្នន័យទាំងអស់</button>' +
      '</div></div></div>';

    var auth = appState.authorInfo || {
      name: 'លោកគ្រូ ណាន់ សុខហេង',
      role: 'នាយករង សាលាបឋមសិក្សា ជំនីក',
      contact: '',
      photo: ''
    };
    html += '<div class="card"><div class="card-header"><h2 class="card-title">ព័ត៌មានអ្នករៀបរៀងប្រព័ន្ធ និងទំនាក់ទំនង</h2></div>' +
      '<div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap;margin-bottom:14px;">' +
      '<div class="settings-photo-preview" id="settingsPhotoPreview">' + renderAvatarInner(getAuthorPhoto(auth), 38) + '</div>' +
      '<div style="display:flex;flex-direction:column;gap:6px;">' +
      '<div style="font-size:13px;color:var(--text-muted);">រូបថតអ្នករៀបរៀង (បង្ហាញលើ Sidebar និងផ្ទាំងគ្រប់គ្រង • រក្សាទុកជាប់ក្នុង Backup)</div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
      '<label class="btn btn-primary btn-sm" style="cursor:pointer;">📷 ជ្រើសរើសរូបថត (.jpg/.png)<input type="file" id="setAuthorPhotoInput" accept="image/*" style="display:none;"></label>' +
      (auth.photo ? '<button class="btn btn-danger btn-sm" id="removeAuthorPhotoBtn">លុបរូបថត</button>' : '') +
      '</div></div></div>' +
      '<div class="grid-2" style="margin-bottom:10px;">' +
      '<div class="field"><label>រៀបរៀងដោយ</label><input type="text" id="setAuthName" value="' + esc(auth.name) + '"></div>' +
      '<div class="field"><label>តួនាទី និងអង្គភាព</label><input type="text" id="setAuthRole" value="' + esc(auth.role) + '"></div>' +
      '<div class="field"><label>លេខទូរស័ព្ទ / Telegram សម្រាប់ជំនួយបច្ចេកទេស (ស្រេចចិត្ត)</label><input type="text" id="setAuthContact" value="' + esc(auth.contact || '') + '" placeholder="ឧ. 012 XXX XXX / Telegram"></div>' +
      '</div>' +
      '<button class="btn btn-primary" id="saveAuthInfoBtn">រក្សាទុកព័ត៌មានអ្នករៀបរៀង</button>' +
      '</div>';

    container.innerHTML = html;

    var setCopyDevBtn = document.getElementById('setCopyDevBtn');
    if (setCopyDevBtn && License) {
      setCopyDevBtn.addEventListener('click', function () {
        var did = License.getOrCreateDeviceId();
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(did).then(function () { showToast('បានចម្លងលេខម៉ាស៊ីន ' + did, 'success'); });
        } else {
          showToast('លេខម៉ាស៊ីន៖ ' + did, 'info');
        }
      });
    }
    var btnChgLic = document.getElementById('btnChangeLicenseSettings');
    if (btnChgLic) {
      btnChgLic.addEventListener('click', function () {
        openMainLicenseGate('');
      });
    }

    document.getElementById('setAuthorPhotoInput').addEventListener('change', function (e) {
      if (e.target.files && e.target.files[0]) {
        processAuthorPhotoFile(e.target.files[0]);
      }
    });

    var remPhotoBtn = document.getElementById('removeAuthorPhotoBtn');
    if (remPhotoBtn) {
      remPhotoBtn.addEventListener('click', function () {
        if (!appState.authorInfo) return;
        appState.authorInfo.photo = '';
        persistNow(false).then(render);
      });
    }

    function syncAuthInfoFromDom() {
      var prevPhoto = (appState.authorInfo && appState.authorInfo.photo) || '';
      appState.authorInfo = {
        name: document.getElementById('setAuthName').value.trim() || 'លោកគ្រូ ណាន់ សុខហេង',
        role: document.getElementById('setAuthRole').value.trim() || 'នាយករង សាលាបឋមសិក្សា ជំនីក',
        contact: document.getElementById('setAuthContact').value.trim(),
        photo: prevPhoto
      };
      var sName = document.getElementById('sidebarAuthorName');
      var sRole = document.getElementById('sidebarAuthorRole');
      if (sName) sName.textContent = appState.authorInfo.name;
      if (sRole) sRole.textContent = appState.authorInfo.role;
    }

    ['setAuthName', 'setAuthRole', 'setAuthContact'].forEach(function (fid) {
      var el = document.getElementById(fid);
      if (el) {
        el.addEventListener('input', function () {
          syncAuthInfoFromDom();
          schedulePersist();
        });
      }
    });

    document.getElementById('saveAuthInfoBtn').addEventListener('click', function () {
      syncAuthInfoFromDom();
      persistNow(false).then(render);
    });

    function refreshSigLivePreview() {
      syncSignatureCssVars(sc);
      var stage = document.getElementById('sigFooterLivePreview');
      if (!stage) return;
      var dirDateHtml = getEffectivePrintDateHtml(sc, '');
      var dirBlock = buildDirectorSignBoxHtml(sc, false);
      var prepBlock = buildPreparerSignBoxHtml(sc, 'អ្នកធ្វើតារាង', sc.preparerName || '', dirDateHtml, false);
      stage.innerHTML = '<div class="sign-row">' + dirBlock + prepBlock + '</div>';
    }
    refreshSigLivePreview();

    function getAutoTransChecked() {
      var chk = document.getElementById('chkAutoTransparent');
      return !chk || chk.checked;
    }

    document.getElementById('setStampInput').addEventListener('change', function (e) {
      if (e.target.files && e.target.files[0]) {
        processSignatureOrStampFile(e.target.files[0], 'stampImage', 'បានរក្សាទុកត្រាសាលារួចរាល់', getAutoTransChecked());
        e.target.value = '';
      }
    });

    var remStampBtn = document.getElementById('removeStampBtn');
    if (remStampBtn) {
      remStampBtn.addEventListener('click', function () {
        sc.stampImage = '';
        persistNow(false).then(render);
      });
    }

    document.getElementById('setSigInput').addEventListener('change', function (e) {
      if (e.target.files && e.target.files[0]) {
        processSignatureOrStampFile(e.target.files[0], 'signatureImage', 'បានរក្សាទុកហត្ថលេខានាយកសាលារួចរាល់', getAutoTransChecked());
        e.target.value = '';
      }
    });

    function wireSigCheckbox(elId, key, redrawPreview) {
      var el = document.getElementById(elId);
      if (!el) return;
      el.addEventListener('change', function () {
        sc[key] = Boolean(el.checked);
        syncSignatureCssVars(sc);
        if (redrawPreview) refreshSigLivePreview();
        schedulePersist();
      });
    }
    wireSigCheckbox('chkAutoTransparent', 'autoTransparent', false);
    wireSigCheckbox('setShowStampOnPrint', 'showStampOnPrint', true);
    wireSigCheckbox('chkNameBold', 'nameBold', false);

    document.getElementById('selNamePosition').addEventListener('change', function (e) {
      sc.namePosition = e.target.value || 'beside';
      refreshSigLivePreview();
      schedulePersist();
    });
    document.getElementById('selPrepNamePos').addEventListener('change', function (e) {
      sc.prepNamePosition = e.target.value || 'below';
      refreshSigLivePreview();
      schedulePersist();
    });
    document.getElementById('selNameFont').addEventListener('change', function (e) {
      sc.nameFont = e.target.value;
      syncSignatureCssVars(sc);
      schedulePersist();
    });

    var inpNameColor = document.getElementById('inpNameColor');
    inpNameColor.addEventListener('input', function () {
      sc.nameColor = inpNameColor.value || '#0f172a';
      syncSignatureCssVars(sc);
    });
    inpNameColor.addEventListener('change', function () {
      persistNow(true);
    });
    container.querySelectorAll('[data-name-color]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var col = btn.getAttribute('data-name-color');
        sc.nameColor = col;
        inpNameColor.value = col;
        syncSignatureCssVars(sc);
        persistNow(true);
      });
    });

    function wireSigRange(elId, lblId, key, unit) {
      var el = document.getElementById(elId);
      var lbl = document.getElementById(lblId);
      if (!el) return;
      el.addEventListener('input', function () {
        var val = Number(el.value);
        sc[key] = val;
        if (lbl) lbl.textContent = val + unit;
        syncSignatureCssVars(sc);
      });
      el.addEventListener('change', function () {
        persistNow(true);
      });
    }
    wireSigRange('rangeStampSize', 'lblStampSize', 'stampSize', 'px');
    wireSigRange('rangeStampX', 'lblStampX', 'stampX', '%');
    wireSigRange('rangeStampY', 'lblStampY', 'stampY', '%');
    wireSigRange('rangeSigSize', 'lblSigSize', 'sigSize', 'px');
    wireSigRange('rangeSigX', 'lblSigX', 'sigX', 'px');
    wireSigRange('rangeSigY', 'lblSigY', 'sigY', 'px');
    wireSigRange('rangeNameSize', 'lblNameSize', 'nameSize', 'px');
    wireSigRange('rangeNameX', 'lblNameX', 'nameX', 'px');
    wireSigRange('rangeNameY', 'lblNameY', 'nameY', 'px');
    wireSigRange('rangePrepSigSize', 'lblPrepSigSize', 'prepSigSize', 'px');
    wireSigRange('rangePrepSigX', 'lblPrepSigX', 'prepSigX', 'px');
    wireSigRange('rangePrepSigY', 'lblPrepSigY', 'prepSigY', 'px');
    wireSigRange('rangePrepNameX', 'lblPrepNameX', 'prepNameX', 'px');
    wireSigRange('rangePrepNameY', 'lblPrepNameY', 'prepNameY', 'px');

    document.getElementById('btnResetSigPositions').addEventListener('click', function () {
      sc.stampSize = 104;
      sc.stampX = 16;
      sc.stampY = 52;
      sc.sigSize = 54;
      sc.sigX = 0;
      sc.sigY = 2;
      sc.namePosition = 'beside';
      sc.nameFont = "'Khmer OS Muol Light', 'Khmer OS Muol', serif";
      sc.nameColor = '#0f172a';
      sc.nameSize = 13.5;
      sc.nameBold = true;
      sc.nameX = 0;
      sc.nameY = 0;
      sc.prepSigSize = 48;
      sc.prepSigX = 0;
      sc.prepSigY = 0;
      sc.prepNamePosition = 'below';
      sc.prepNameX = 0;
      sc.prepNameY = 0;
      persistNow(false).then(function () {
        showToast('បានកំណត់ទីតាំងត្រា និងហត្ថលេខាទៅដើមវិញរួចរាល់!', 'success');
        render();
      });
    });

    function syncSchoolInfoFromDom() {
      sc.province = document.getElementById('setProvince').value.trim();
      sc.district = document.getElementById('setDistrict').value.trim();
      sc.schoolName = (activeLicense && activeLicense.valid && activeLicense.schoolName)
        ? activeLicense.schoolName
        : document.getElementById('setSchoolName').value.trim();
      sc.directorTitle = document.getElementById('setDirectorTitle').value.trim() || 'នាយក/នាយិកាសាលា';
      sc.directorName = document.getElementById('setDirector').value.trim();
      sc.preparerName = document.getElementById('setPreparerName').value.trim();
      sc.dateMode = document.getElementById('setDateMode').value;
      sc.placeName = document.getElementById('setPlaceName').value.trim();
      sc.pickedDate = document.getElementById('setPickedDate').value;
      sc.includeLunar = document.getElementById('setIncludeLunar').checked;
      sc.includeWeekday = document.getElementById('setIncludeWeekday').checked;
      sc.includeBE = document.getElementById('setIncludeBE').checked;
      sc.locationDateText = document.getElementById('setLocationDate').value.trim();
      sc.showStampOnPrint = document.getElementById('setShowStampOnPrint').checked;
      var sbName = document.getElementById('sidebarSchoolName');
      if (sbName) sbName.textContent = sc.schoolName || 'សាលាបឋមសិក្សា';
    }

    ['setDirectorTitle', 'setDirector', 'setPreparerName'].forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('input', function () {
        syncSchoolInfoFromDom();
        refreshSigLivePreview();
        schedulePersist();
      });
    });

    ['setProvince', 'setDistrict', 'setSchoolName', 'setShowStampOnPrint'].forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('input', function () { syncSchoolInfoFromDom(); schedulePersist(); });
      el.addEventListener('change', function () { syncSchoolInfoFromDom(); schedulePersist(); });
    });

    function updateDatePreviewInSettings() {
      syncSchoolInfoFromDom();
      var modeVal = sc.dateMode;
      document.getElementById('setPickDateRow').classList.toggle('hidden', modeVal !== 'pick_date');
      document.getElementById('setCustomDateRow').classList.toggle('hidden', modeVal !== 'custom_text');
      document.getElementById('datePreviewHtml').innerHTML = getEffectivePrintDateHtml(sc, '');
      schedulePersist();
    }

    ['setDateMode', 'setPlaceName', 'setPickedDate', 'setLocationDate', 'setIncludeLunar', 'setIncludeWeekday', 'setIncludeBE'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', updateDatePreviewInSettings);
        el.addEventListener('change', updateDatePreviewInSettings);
      }
    });

    document.getElementById('setPickedTodayBtn').addEventListener('click', function () {
      document.getElementById('setPickedDate').value = Defaults.getTodayIso();
      updateDatePreviewInSettings();
    });

    document.getElementById('saveSchoolInfoBtn').addEventListener('click', function () {
      syncSchoolInfoFromDom();
      uiState.printDateOverride = '';
      persistNow(false).then(render);
    });

    function syncGradingCfgFromDom() {
      gc.passThreshold = Number(document.getElementById('setPassTh').value) || 5.0;
      gc.fairThreshold = Number(document.getElementById('setFairTh').value) || 6.5;
      gc.goodThreshold = Number(document.getElementById('setGoodTh').value) || 8.0;
      gc.excellentThreshold = Number(document.getElementById('setExcTh').value) || 9.5;
      gc.semesterFormula = document.getElementById('setSemFormula').value;
      container.querySelectorAll('[data-period-sem]').forEach(function (sel) {
        var pid = sel.getAttribute('data-period-sem');
        var p = gc.periods.find(function (x) { return x.id === pid; });
        if (p) p.semester = Number(sel.value);
      });
    }

    ['setPassTh', 'setFairTh', 'setGoodTh', 'setExcTh', 'setSemFormula'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', function () { syncGradingCfgFromDom(); schedulePersist(); });
        el.addEventListener('change', function () { syncGradingCfgFromDom(); schedulePersist(); });
      }
    });
    container.querySelectorAll('[data-period-sem]').forEach(function (sel) {
      sel.addEventListener('change', function () { syncGradingCfgFromDom(); schedulePersist(); });
    });

    document.getElementById('saveGradingCfgBtn').addEventListener('click', function () {
      syncGradingCfgFromDom();
      persistNow(false).then(render);
    });

    document.getElementById('createNewYearBtn').addEventListener('click', function () {
      var label = document.getElementById('newYearLabel').value.trim();
      if (!label) { showToast('សូមវាយបញ្ចូលឆ្នាំសិក្សាថ្មី (ឧ. ២០២៧–២០២៨)', 'error'); return; }
      var yId = label.replace(/\s+/g, '-');
      if (appState.years[yId]) { showToast('ឆ្នាំសិក្សានេះមានរួចហើយ!', 'error'); return; }
      var cur = activeYear();
      appState.years[yId] = {
        id: yId,
        label: label,
        classes: Defaults.clone(cur.classes),
        defaultSubjects: Defaults.clone(cur.defaultSubjects),
        classSubjects: Defaults.clone(cur.classSubjects),
        students: [],
        scores: {}
      };
      appState.activeYearId = yId;
      persistNow(false).then(render);
    });

    document.getElementById('settingsBackupBtn').addEventListener('click', function () {
      DB.exportBackupFile(appState);
      showToast('បានទាញយក File Backup រួចរាល់', 'success');
    });

    document.getElementById('restoreBackupInput').addEventListener('change', function (e) {
      var file = e.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var restored = DB.parseBackupFile(reader.result);
          if (!global.confirm('ការស្ដារ Backup នឹងជំនួសទិន្នន័យបច្ចុប្បន្នទាំងអស់។ បន្តដែរឬទេ?')) return;
          appState = restored;
          if (activeLicense && activeLicense.valid && activeLicense.schoolName && appState.school) {
            appState.school.schoolName = activeLicense.schoolName;
          }
          persistNow(false).then(render);
        } catch (err) {
          showToast(err.message || 'File Backup មិនត្រឹមត្រូវ!', 'error');
        }
      };
      reader.readAsText(file, 'UTF-8');
    });

    document.getElementById('settingsDemoBtn').addEventListener('click', function () {
      Defaults.createDemoDataForYear(activeYear());
      persistNow(false).then(render);
    });

    document.getElementById('settingsResetBtn').addEventListener('click', function () {
      if (!global.confirm('តើបងពិតជាចង់លុបទិន្នន័យទាំងអស់ និងត្រឡប់ទៅស្ថានភាពដើមវិញមែនទេ?')) return;
      appState = Defaults.createInitialState();
      if (activeLicense && activeLicense.valid && activeLicense.schoolName && appState.school) {
        appState.school.schoolName = activeLicense.schoolName;
      }
      persistNow(false).then(render);
    });
  }

  /* ==================== BOOTSTRAP ==================== */
  function bindGlobalEvents() {
    document.getElementById('navMenu').addEventListener('click', function (e) {
      var btn = e.target.closest('.nav-item');
      if (!btn) return;
      var pillar = btn.getAttribute('data-pillar');
      if (pillar === 'home') {
        uiState.view = 'home';
      } else if (pillar === 'school') {
        if (getPillarForView(uiState.view) !== 'school') uiState.view = 'dashboard';
      } else if (pillar === 'teacher') {
        if (getPillarForView(uiState.view) !== 'teacher') uiState.view = 'scores';
      }
      document.getElementById('sidebar').classList.remove('open');
      render();
    });

    document.getElementById('activeYearSelect').addEventListener('change', function (e) {
      appState.activeYearId = e.target.value;
      persistNow(true).then(render);
    });

    document.getElementById('mobileMenuBtn').addEventListener('click', function () {
      document.getElementById('sidebar').classList.toggle('open');
    });

    document.getElementById('modalCloseBtn').addEventListener('click', closeModal);
    document.getElementById('modalBackdrop').addEventListener('click', function (e) {
      if (e.target.id === 'modalBackdrop') closeModal();
    });

    function doBackup() {
      DB.exportBackupFile(appState);
      showToast('បានទាញយក File Backup (.json) រួចរាល់', 'success');
    }

    document.getElementById('quickBackupBtn').addEventListener('click', doBackup);
    document.getElementById('topbarBackupBtn').addEventListener('click', doBackup);
    var topThemeBtn = document.getElementById('topbarThemeBtn');
    if (topThemeBtn) topThemeBtn.addEventListener('click', function () { openBgThemeModal('main'); });
    var topUpdateBtn = document.getElementById('topbarUpdateBtn');
    if (topUpdateBtn) topUpdateBtn.addEventListener('click', openUpdateModal);
    var sideThemeBtn = document.getElementById('sidebarThemeBtn');
    if (sideThemeBtn) sideThemeBtn.addEventListener('click', function () { openBgThemeModal('sidebar'); });
    var topFontSel = document.getElementById('topbarFontSel');
    if (topFontSel) {
      topFontSel.addEventListener('change', function () {
        if (!appState.school) appState.school = {};
        appState.school.uiHeaderFont = topFontSel.value;
        applyUiHeaderFont(topFontSel.value);
        persistNow(true);
      });
    }

    function triggerQuickPhotoPick() {
      var inp = document.getElementById('authorPhotoQuickInput');
      if (inp) inp.click();
    }

    document.getElementById('sidebarAuthorAvatarBtn').addEventListener('click', triggerQuickPhotoPick);
    document.getElementById('sidebarUploadPhotoLink').addEventListener('click', triggerQuickPhotoPick);
    document.getElementById('authorPhotoQuickInput').addEventListener('change', function (e) {
      if (e.target.files && e.target.files[0]) {
        processAuthorPhotoFile(e.target.files[0]);
        e.target.value = '';
      }
    });

    global.addEventListener('message', function (e) {
      if (e && e.data && e.data.type === 'SCHOOL_APP_GOTO') {
        uiState.view = e.data.view || 'dashboard';
        render();
      }
    });

    global.addEventListener('beforeunload', flushPendingPersist);
    global.addEventListener('pagehide', flushPendingPersist);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') flushPendingPersist();
    });
  }

  function openMainLicenseGate(errorMsg) {
    if (!License) return;
    var gate = document.getElementById('licenseGate');
    if (!gate) return;
    var devId = License.getOrCreateDeviceId();
    var devEl = document.getElementById('gateDeviceId');
    if (devEl) devEl.textContent = devId;
    var errEl = document.getElementById('gateError');
    if (errEl) {
      if (errorMsg) {
        errEl.textContent = errorMsg;
        errEl.classList.remove('hidden');
      } else {
        errEl.classList.add('hidden');
      }
    }
    var schInp = document.getElementById('gateSchoolName');
    if (schInp && !schInp.value && activeLicense && activeLicense.schoolName) {
      schInp.value = activeLicense.schoolName;
    } else if (schInp && !schInp.value && appState && appState.school && appState.school.schoolName) {
      schInp.value = appState.school.schoolName;
    }
    gate.classList.remove('hidden');
  }

  function bindMainLicenseGateEvents() {
    if (!License) return;
    var devId = License.getOrCreateDeviceId();
    var devEl = document.getElementById('gateDeviceId');
    if (devEl) devEl.textContent = devId;

    var copyBtn = document.getElementById('btnCopyDeviceId');
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(devId).then(function () {
            showToast('បានចម្លងលេខម៉ាស៊ីន៖ ' + devId, 'success');
          });
        } else {
          showToast('លេខម៉ាស៊ីន៖ ' + devId, 'info');
        }
      });
    }

    var form = document.getElementById('licenseForm');
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var schoolInput = document.getElementById('gateSchoolName').value;
        var keyInput = document.getElementById('gateLicenseKey').value;
        var errEl = document.getElementById('gateError');
        var check = License.verifyLicenseKey(devId, schoolInput, keyInput);
        if (!check.valid) {
          if (errEl) {
            if (check.reason === 'expired') {
              errEl.textContent = 'License Key បានផុតកំណត់នៅថ្ងៃទី ' + check.expiryLabel + ' ។ សូមទាក់ទងលោកគ្រូ ណាន់ សុខហេង ដើម្បីបន្តសុពលភាព!';
            } else if (check.reason === 'format') {
              errEl.textContent = 'ទម្រង់ License Key មិនត្រឹមត្រូវទេ (ត្រូវមានទម្រង់ LIFE-XXXX-XXXX-XXXX ឬ DYYYYMMDD-XXXX-XXXX-XXXX)។';
            } else {
              errEl.textContent = 'License Key មិនត្រឹមត្រូវ ឬមិនត្រូវនឹងឈ្មោះសាលា និងលេខម៉ាស៊ីននេះទេ!';
            }
            errEl.classList.remove('hidden');
          }
          return;
        }
        License.saveLicense(check);
        activeLicense = check;
        if (errEl) errEl.classList.add('hidden');
        document.getElementById('licenseGate').classList.add('hidden');
        document.getElementById('gateLicenseKey').value = '';
        if (appState && appState.school) {
          appState.school.schoolName = check.schoolName;
        }
        persistNow(false).then(function () {
          showToast('បានបើកសិទ្ធិប្រើប្រាស់ជូន «' + check.schoolName + '» រួចរាល់!', 'success');
          render();
        });
      });
    }
  }

  var APP_VERSION = '2.2.0';
  var remoteUpdateInfo = null;

  function compareVersions(a, b) {
    var pa = String(a || '0').split('.').map(function (x) { return parseInt(x, 10) || 0; });
    var pb = String(b || '0').split('.').map(function (x) { return parseInt(x, 10) || 0; });
    for (var i = 0; i < Math.max(pa.length, pb.length); i++) {
      var va = pa[i] || 0;
      var vb = pb[i] || 0;
      if (va > vb) return 1;
      if (va < vb) return -1;
    }
    return 0;
  }

  function updateTopbarUpdateBadge() {
    var btn = document.getElementById('topbarUpdateBtn');
    if (!btn) return;
    if (remoteUpdateInfo && compareVersions(remoteUpdateInfo.version, APP_VERSION) > 0) {
      btn.classList.add('has-update');
      btn.textContent = '🔔 មានកំណែថ្មី v' + remoteUpdateInfo.version;
    } else {
      btn.classList.remove('has-update');
      btn.textContent = '🔄 v' + APP_VERSION;
    }
  }

  function checkMasterUpdate(silent) {
    if (typeof fetch !== 'function') return;
    var customUrl = (appState && appState.school && appState.school.customUpdateUrl) || '';
    var urlPromise = customUrl
      ? Promise.resolve(customUrl)
      : fetch('update_url.txt', { cache: 'no-store' })
          .then(function (r) { return r.ok ? r.text() : ''; })
          .then(function (txt) {
            var m = String(txt || '').match(/UPDATE_VERSION_URL\s*=\s*(.+)/);
            return m ? m[1].trim() : '';
          })
          .catch(function () { return ''; });

    urlPromise.then(function (verUrl) {
      if (!verUrl || !/^https?:\/\//i.test(verUrl)) {
        if (!silent) showToast('កំពុងប្រើប្រាស់ Offline (មិនទាន់ភ្ជាប់ Link Update ម៉ាស៊ីនមេទេ)', 'info');
        return;
      }
      return fetch(verUrl, { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (info) {
          if (info && info.version) {
            remoteUpdateInfo = info;
            updateTopbarUpdateBadge();
            if (compareVersions(info.version, APP_VERSION) > 0) {
              showToast('🔔 មានកំណែថ្មី v' + info.version + ' ពីម៉ាស៊ីនមេ! ចុចប៊ូតុងខាងលើដើម្បី Update', 'success');
            } else if (!silent) {
              showToast('ប្រព័ន្ធរបស់អ្នកគឺជាកំណែចុងក្រោយបំផុត (v' + APP_VERSION + ') រួចហើយ!', 'success');
            }
          }
        });
    }).catch(function () {
      if (!silent) showToast('មិនអាចភ្ជាប់ពិនិត្យកំណែថ្មីបានទេ (សូមពិនិត្យ Internet)', 'info');
    });
  }

  function openUpdateModal() {
    var hasNew = remoteUpdateInfo && compareVersions(remoteUpdateInfo.version, APP_VERSION) > 0;
    var curUrl = (appState && appState.school && appState.school.customUpdateUrl) || '';
    openModal({
      title: '🔄 ពិនិត្យ និងអាប់ដេតប្រព័ន្ធ (1-Click Update)',
      bodyHtml:
        '<div style="padding:12px;border-radius:10px;background:' + (hasNew ? '#fef2f2;border:1px solid #fca5a5;' : '#f0fdf4;border:1px solid #86efac;') + 'margin-bottom:12px;">' +
        '<div style="font-weight:700;font-size:14px;color:' + (hasNew ? '#dc2626' : '#15803d') + ';">' +
        (hasNew ? ('🔔 មានកំណែថ្មី v' + esc(remoteUpdateInfo.version) + ' ពីម៉ាស៊ីនមេ!') : ('✅ កំណែបច្ចុប្បន្ន៖ v' + esc(APP_VERSION) + ' (ថ្មីបំផុត)')) +
        '</div>' +
        (hasNew && remoteUpdateInfo.notes ? '<div style="font-size:12.5px;margin-top:4px;color:#334155;">' + esc(remoteUpdateInfo.notes) + '</div>' : '') +
        '</div>' +
        '<div class="field" style="margin-bottom:12px;"><label>Link ម៉ាស៊ីនមេ (version.json URL សម្រាប់គ្រូ)</label>' +
        '<input type="text" id="updCustomUrlInp" value="' + esc(curUrl) + '" placeholder="https://.../version.json">' +
        '</div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">' +
        '<button type="button" class="btn btn-primary btn-sm" id="updCheckNowBtn">🔍 ពិនិត្យកំណែថ្មីឥឡូវ</button>' +
        (hasNew && remoteUpdateInfo.zipUrl ? '<a class="btn btn-success btn-sm" href="' + esc(remoteUpdateInfo.zipUrl) + '" target="_blank" style="text-decoration:none;">⬇️ ទាញយក Update (.zip)</a>' : '') +
        '<button type="button" class="btn btn-secondary btn-sm" id="updBackupFirstBtn">💾 ទាញយក Backup (.json) សិន</button>' +
        '</div>' +
        '<div style="font-size:12px;color:var(--text-muted);line-height:1.6;">' +
        '💡 <strong>របៀប Update អូតូ ១ Click៖</strong> លោកគ្រូ/អ្នកគ្រូ អាចចុច <strong>អាប់ដេតអូតូ_តាមInternet.bat</strong> (ឬ <strong>អាប់ដេតប្រព័ន្ធ_ពីZip.bat</strong>) នៅក្នុង Folder កម្មវិធី — ទិន្នន័យសិស្ស និងពិន្ទុទាំងអស់នឹងរក្សាទុកដដែល ១០០%!</div>',
      footerHtml: '<button class="btn btn-secondary" id="closeUpdModalBtn">បិទ</button>',
      onMount: function () {
        document.getElementById('updCheckNowBtn').addEventListener('click', function () {
          var u = document.getElementById('updCustomUrlInp').value.trim();
          if (!appState.school) appState.school = {};
          appState.school.customUpdateUrl = u;
          persistNow(true);
          checkMasterUpdate(false);
        });
        document.getElementById('updBackupFirstBtn').addEventListener('click', function () {
          DB.exportBackupFile(appState);
          showToast('បានទាញយក File Backup (.json) រួចរាល់!', 'success');
        });
        document.getElementById('closeUpdModalBtn').addEventListener('click', closeModal);
      }
    });
  }

  function init() {
    bindGlobalEvents();
    bindMainLicenseGateEvents();
    DB.loadState().then(function (loaded) {
      appState = loaded;
      updateTopbarUpdateBadge();
      checkMasterUpdate(true);
      if (License) {
        var saved = License.getSavedLicense();
        if (saved && saved.valid) {
          activeLicense = saved;
          if (appState.school && appState.school.schoolName !== saved.schoolName) {
            appState.school.schoolName = saved.schoolName;
            schedulePersist();
          }
          var gate = document.getElementById('licenseGate');
          if (gate) gate.classList.add('hidden');
          render();
        } else if (saved && saved.invalidReason === 'expired') {
          activeLicense = saved;
          openMainLicenseGate('License Key របស់សាលា «' + saved.schoolName + '» បានផុតកំណត់នៅថ្ងៃទី ' + saved.expiryLabel + ' ហើយ។ សូមបញ្ចូលកូដថ្មី ដើម្បីបន្តប្រើប្រាស់!');
        } else {
          openMainLicenseGate('');
        }
      } else {
        render();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
