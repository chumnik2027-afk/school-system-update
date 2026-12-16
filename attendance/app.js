(function () {
  'use strict';

  const STORAGE_KEY = 'chumnik_attendance_app_v1';

  const KHMER_DIGITS = ['០', '១', '២', '៣', '៤', '៥', '៦', '៧', '៨', '៩'];
  const KHMER_MONTHS = [
    'មករា', 'កុម្ភៈ', 'មីនា', 'មេសា', 'ឧសភា', 'មិថុនា',
    'កក្កដា', 'សីហា', 'កញ្ញា', 'តុលា', 'វិច្ឆិកា', 'ធ្នូ'
  ];
  const KHMER_WEEKDAYS = [
    'អាទិត្យ', 'ចន្ទ', 'អង្គារ', 'ពុធ', 'ព្រហស្បតិ៍', 'សុក្រ', 'សៅរ៍'
  ];
  const KHMER_ANIMALS = ['ជូត', 'ឆ្លូវ', 'ខាល', 'ថោះ', 'រោង', 'ម្សាញ់', 'មមី', 'មមែ', 'វក', 'រកា', 'ច', 'កុរ'];
  const KHMER_SAKS = ['សំរឹទ្ធិស័ក', 'ឯកស័ក', 'ទោស័ក', 'ត្រីស័ក', 'ចត្វាស័ក', 'បញ្ចស័ក', 'ឆស័ក', 'សប្តស័ក', 'អដ្ឋស័ក', 'នព្វស័ក'];
  const LEAVE_TYPES = [
    '',
    'ឈប់សម្រាកប្រចាំឆ្នាំ',
    'ឈប់ព្យាបាលជំងឺ',
    'ឈប់លំហែមាតុភាព',
    'កិច្ចការផ្ទាល់ខ្លួន',
    'ពិធីមង្គលការ / បុណ្យទាន',
    'ផ្សេងៗ'
  ];

  // Official Cambodia Public Holidays (Fixed Annual + Sub-Decree 2025, 2026, 2027)
  const FIXED_CAMBODIA_HOLIDAYS = {
    '01-01': 'ទិវាចូលឆ្នាំសកល',
    '01-07': 'ទិវាជ័យជម្នះលើរបបប្រល័យពូជសាសន៍',
    '03-08': 'ទិវាអន្តរជាតិនារី',
    '04-14': 'ពិធីបុណ្យចូលឆ្នាំថ្មីប្រពៃណីជាតិ (ថ្ងៃទី១)',
    '04-15': 'ពិធីបុណ្យចូលឆ្នាំថ្មីប្រពៃណីជាតិ (ថ្ងៃទី២)',
    '04-16': 'ពិធីបុណ្យចូលឆ្នាំថ្មីប្រពៃណីជាតិ (ថ្ងៃទី៣)',
    '05-01': 'ទិវាពលកម្មអន្តរជាតិ',
    '05-14': 'ព្រះរាជពិធីបុណ្យចម្រើនព្រះជន្មព្រះមហាក្សត្រ',
    '06-18': 'ព្រះរាជពិធីបុណ្យចម្រើនព្រះជន្មសម្តេចម៉ែ',
    '09-24': 'ទិវាប្រកាសរដ្ឋធម្មនុញ្ញ',
    '10-15': 'ទិវាគោរពព្រះវិញ្ញាណក្ខន្ធ ព្រះបរមរតនកោដ្ឋ',
    '10-29': 'ព្រះរាជពិធីគ្រងព្រះបរមរាជសម្បត្តិ',
    '11-09': 'ពិធីបុណ្យឯករាជ្យជាតិ',
    '12-29': 'ទិវាសន្តិភាពនៅកម្ពុជា'
  };

  const YEARLY_MOVABLE_HOLIDAYS = {
    2025: {
      '2025-05-11': 'ពិធីបុណ្យវិសាខបូជា',
      '2025-05-15': 'ព្រះរាជពិធីច្រត់ព្រះនង្គ័ល',
      '2025-09-21': 'ពិធីបុណ្យភ្ជុំបិណ្ឌ (ថ្ងៃទី១)',
      '2025-09-22': 'ពិធីបុណ្យភ្ជុំបិណ្ឌ (ថ្ងៃទី២)',
      '2025-09-23': 'ពិធីបុណ្យភ្ជុំបិណ្ឌ (ថ្ងៃទី៣)',
      '2025-11-04': 'ព្រះរាជពិធីបុណ្យអុំទូក (ថ្ងៃទី១)',
      '2025-11-05': 'ព្រះរាជពិធីបុណ្យអុំទូក (ថ្ងៃទី២)',
      '2025-11-06': 'ព្រះរាជពិធីបុណ្យអុំទូក (ថ្ងៃទី៣)'
    },
    2026: {
      '2026-05-01': 'ទិវាពលកម្មអន្តរជាតិ និង វិសាខបូជា',
      '2026-05-05': 'ព្រះរាជពិធីច្រត់ព្រះនង្គ័ល',
      '2026-10-10': 'ពិធីបុណ្យភ្ជុំបិណ្ឌ (ថ្ងៃទី១)',
      '2026-10-11': 'ពិធីបុណ្យភ្ជុំបិណ្ឌ (ថ្ងៃទី២)',
      '2026-10-12': 'ពិធីបុណ្យភ្ជុំបិណ្ឌ (ថ្ងៃទី៣)',
      '2026-11-23': 'ព្រះរាជពិធីបុណ្យអុំទូក (ថ្ងៃទី១)',
      '2026-11-24': 'ព្រះរាជពិធីបុណ្យអុំទូក (ថ្ងៃទី២)',
      '2026-11-25': 'ព្រះរាជពិធីបុណ្យអុំទូក (ថ្ងៃទី៣)'
    },
    2027: {
      '2027-05-20': 'ពិធីបុណ្យវិសាខបូជា',
      '2027-05-24': 'ព្រះរាជពិធីច្រត់ព្រះនង្គ័ល',
      '2027-09-29': 'ពិធីបុណ្យភ្ជុំបិណ្ឌ (ថ្ងៃទី១)',
      '2027-09-30': 'ពិធីបុណ្យភ្ជុំបិណ្ឌ (ថ្ងៃទី២)',
      '2027-10-01': 'ពិធីបុណ្យភ្ជុំបិណ្ឌ (ថ្ងៃទី៣)',
      '2027-11-12': 'ព្រះរាជពិធីបុណ្យអុំទូក (ថ្ងៃទី១)',
      '2027-11-13': 'ព្រះរាជពិធីបុណ្យអុំទូក (ថ្ងៃទី២)',
      '2027-11-14': 'ព្រះរាជពិធីបុណ្យអុំទូក (ថ្ងៃទី៣)'
    }
  };

  const DEFAULT_SETTINGS = {
    district: 'រដ្ឋបាលស្រុកព្រៃកប្បាស',
    cluster: 'កម្រងពាមមង្គលបូរី',
    school: 'សាលាបឋមសិក្សា ជំនីក',
    location: 'ជំនីក',
    refLaw: 'យោងៈ អនុក្រឹត្យលេខ ៥៦ អនក្រ.បក ចុះថ្ងៃទី០១ ខែមេសា ឆ្នាំ២០១៦ ស្ដីពីការគ្រប់គ្រងវត្តមានមន្ត្រីរាជការស៊ីវិល និងមន្ត្រីជាប់កិច្ចសន្យា',
    buddhistYear: '២៥៧០',
    principalTitle: 'នាយកសាលា',
    principalName: 'ជា ង៉ែត',
    schoolSigTitle: '',
    schoolSigName: '',
    schoolSigLocation: '',
    schoolSigScope: 'both',
    preparerName: 'ណាន់ សុខហេង',
    principalSigImg: '',
    schoolStampImg: '',
    preparerSigImg: '',
    showSigStamp: true,
    sigOnBlank: true,
    stampOnSchoolSig: false,
    stampSize: 104,
    stampX: 16,
    stampY: 52,
    sigSize: 54,
    sigX: 0,
    sigY: 2,
    namePosition: 'beside',
    nameFont: "'Khmer OS Siemreap', 'Khmer OS Battambang', sans-serif",
    nameColor: '#0f172a',
    nameSize: 13.5,
    nameBold: true,
    nameX: 0,
    nameY: 0,
    prepSigSize: 48,
    prepSigX: 0,
    prepSigY: 0,
    prepNamePosition: 'below',
    prepNameX: 0,
    prepNameY: 0,
    coverMinistry: 'ក្រសួងអប់រំ យុវជន និងកីឡា',
    coverDept: 'មន្ទីរអប់រំ យុវជន និងកីឡា',
    coverOffice: 'ការិយាល័យអប់រំ យុវជន និងកីឡាស្រុកព្រៃកប្បាស',
    coverAcademicYear: '',
    coverScope: 'teachers',
    coverCustomTitle: '',
    coverSchoolColor: '#7030A0',
    coverTitleColor: '#e11d48',
    coverEmblemOpacity: 0.55,
    coverAcadPos: 'bottom',
    coverAcadStyle: 'pill',
    coverShowYear: false
  };

  const DEFAULT_STAFF = [
    { id: 's1', code: '1822100166', lastName: 'ជា', firstName: 'ង៉ែត', gender: 'ប្រុស', dob: '', role: 'នាយកសាលា', duty: 'ទីចាត់ការ', category: 'ក្របខណ្ឌ', isPrincipal: true },
    { id: 's2', code: '1892100263', lastName: 'ណាន់', firstName: 'សុខហេង', gender: 'ប្រុស', dob: '', role: 'នាយករងសាលា', duty: 'បណ្ណារក្ស', category: 'ក្របខណ្ឌ', isPrincipal: false },
    { id: 's3', code: '1992100046', lastName: 'ខន', firstName: 'សេងលាង', gender: 'ប្រុស', dob: '', role: 'បង្រៀន', duty: 'បង្រៀនទី២"ក"', category: 'ក្របខណ្ឌ', isPrincipal: false },
    { id: 's4', code: '1002100041', lastName: 'ចាន់', firstName: 'សីហា', gender: 'ប្រុស', dob: '', role: 'បង្រៀន', duty: 'បង្រៀនទី១"ក"', category: 'ក្របខណ្ឌ', isPrincipal: false },
    { id: 's5', code: '', lastName: 'ស៊ុ', firstName: 'ចន្ទ្រា', gender: 'ស្រី', dob: '', role: 'កិច្ចសន្យា', duty: 'បង្រៀនមត្តេយ្យចម្រុះ', category: 'កិច្ចសន្យា', isPrincipal: false },
    { id: 's6', code: '', lastName: 'សូត្រ', firstName: 'សុខណា', gender: 'ស្រី', dob: '', role: 'កិច្ចសន្យា', duty: 'បង្រៀនមត្តេយ្យកម្រិតខ្ពស់', category: 'កិច្ចសន្យា', isPrincipal: false },
    { id: 's7', code: '5040800005', lastName: 'ផែន', firstName: 'រក្សា', gender: 'ស្រី', dob: '', role: 'កិច្ចព្រមព្រៀង', duty: 'បង្រៀនទី៤"ក"', category: 'កិច្ចព្រមព្រៀង', isPrincipal: false },
    { id: 's8', code: '5040800003', lastName: 'ឆេង', firstName: 'រស្មី', gender: 'ស្រី', dob: '', role: 'កិច្ចព្រមព្រៀង', duty: 'បង្រៀនទី៣"ក"', category: 'កិច្ចព្រមព្រៀង', isPrincipal: false },
    { id: 's9', code: '5010800011', lastName: 'ពិន', firstName: 'ចននី', gender: 'ប្រុស', dob: '', role: 'កិច្ចព្រមព្រៀង', duty: 'បង្រៀនទី៦"ក"', category: 'កិច្ចព្រមព្រៀង', isPrincipal: false },
    { id: 's10', code: '5030800004', lastName: 'ប៉ាវ', firstName: 'ចាន់ភាវីន', gender: 'ស្រី', dob: '', role: 'កិច្ចព្រមព្រៀង', duty: 'បង្រៀនទី៦"ខ"', category: 'កិច្ចព្រមព្រៀង', isPrincipal: false }
  ];

  // App state
  let state = loadState();
  let activeTab = 'daily';

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function syncFromMainSystem(st) {
    try {
      const mainRaw = localStorage.getItem('school_score_primary_backup_v1');
      if (!mainRaw) return st;
      const mainParsed = JSON.parse(mainRaw);
      if (mainParsed && mainParsed.school) {
        const ms = mainParsed.school;
        if (ms.schoolName) st.settings.school = ms.schoolName;
        if (ms.district) st.settings.district = ms.district;
        if (ms.placeName) st.settings.location = ms.placeName;
        if (ms.directorTitle) st.settings.principalTitle = ms.directorTitle;
        if (ms.directorName) st.settings.principalName = ms.directorName;
        if (ms.preparerName) st.settings.preparerName = ms.preparerName;
        if (ms.sigImage) st.settings.principalSigImg = ms.sigImage;
        if (ms.stampImage) st.settings.schoolStampImg = ms.stampImage;
        if (ms.preparerSigImage) st.settings.preparerSigImg = ms.preparerSigImage;
        if (ms.showStampOnPrint !== undefined) st.settings.showSigStamp = Boolean(ms.showStampOnPrint);
      }
      if (mainParsed && Array.isArray(mainParsed.teachers) && mainParsed.teachers.length > 0) {
        st.staff = mainParsed.teachers.map((t, idx) => {
          const roleStr = String(t.role || '').trim();
          const isDirector = (roleStr.indexOf('នាយក') !== -1 || roleStr.indexOf('នាយិកា') !== -1) && roleStr.indexOf('រង') === -1;
          const genderKh = (t.gender === 'F' || t.gender === 'ស្រី') ? 'ស្រី' : 'ប្រុស';
          return {
            id: t.id || ('t_' + idx),
            code: t.code || '',
            lastName: t.lastName || '',
            firstName: t.firstName || '',
            gender: genderKh,
            dob: t.dob || '',
            role: roleStr || 'គ្រូបង្រៀន',
            duty: roleStr || 'គ្រូបង្រៀន',
            category: t.framework || 'ក្របខណ្ឌ',
            isPrincipal: isDirector
          };
        });
      }
    } catch (e) {
      // ignore sync errors
    }
    return st;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return syncFromMainSystem({
          settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
          staff: Array.isArray(parsed.staff) && parsed.staff.length ? parsed.staff : clone(DEFAULT_STAFF),
          days: parsed.days && typeof parsed.days === 'object' ? parsed.days : {},
          reportNotes: parsed.reportNotes && typeof parsed.reportNotes === 'object' ? parsed.reportNotes : {},
          customHolidays: parsed.customHolidays && typeof parsed.customHolidays === 'object' ? parsed.customHolidays : {},
          disabledHolidays: parsed.disabledHolidays && typeof parsed.disabledHolidays === 'object' ? parsed.disabledHolidays : {}
        });
      }
    } catch (e) {
      console.warn('Could not read localStorage:', e);
    }
    return syncFromMainSystem({
      settings: clone(DEFAULT_SETTINGS),
      staff: clone(DEFAULT_STAFF),
      days: {},
      reportNotes: {},
      customHolidays: {},
      disabledHolidays: {}
    });
  }

  window.addEventListener('storage', (e) => {
    if (e && e.key === 'school_score_primary_backup_v1') {
      state = syncFromMainSystem(state);
      if (typeof render === 'function') render();
    }
  });

  function getBuiltinHolidaysForYear(year) {
    const map = {};
    Object.keys(FIXED_CAMBODIA_HOLIDAYS).forEach((mmdd) => {
      map[`${year}-${mmdd}`] = FIXED_CAMBODIA_HOLIDAYS[mmdd];
    });
    const movable = YEARLY_MOVABLE_HOLIDAYS[year];
    if (movable) {
      Object.keys(movable).forEach((iso) => {
        map[iso] = movable[iso];
      });
    }
    return map;
  }

  function getHolidayName(iso) {
    if (!iso) return null;
    if (state.disabledHolidays && state.disabledHolidays[iso]) return null;
    if (state.customHolidays && state.customHolidays[iso]) return state.customHolidays[iso];
    const parsed = parseIsoDate(iso);
    if (!parsed) return null;
    const builtin = getBuiltinHolidaysForYear(parsed.year);
    return builtin[iso] || null;
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('Could not save localStorage:', e);
    }
  }

  function toKhmerNum(val) {
    return String(val).replace(/\d/g, (d) => KHMER_DIGITS[Number(d)]);
  }

  function escHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function todayIso() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function parseIsoDate(iso) {
    const parts = String(iso || '').split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return null;
    const [year, month, day] = parts;
    const dt = new Date(year, month - 1, day);
    return { year, month, day, weekday: dt.getDay() };
  }

  function defaultWeekOfMonth(day, year, month1to12) {
    if (!year || !month1to12) {
      return Math.min(5, Math.max(1, Math.ceil(day / 7)));
    }
    let w = 1;
    let seenNonSunday = false;
    for (let d = 1; d <= day; d++) {
      const dow = new Date(year, month1to12 - 1, d).getDay();
      if (dow === 0) {
        if (seenNonSunday) {
          w++;
          seenNonSunday = false;
        }
      } else {
        seenNonSunday = true;
      }
    }
    return Math.min(5, Math.max(1, w));
  }

  function getWeekEndDay(year, month1to12, weekNum) {
    const daysInMonth = new Date(year, month1to12, 0).getDate();
    let lastDay = 0;
    for (let d = 1; d <= daysInMonth; d++) {
      if (defaultWeekOfMonth(d, year, month1to12) === weekNum) {
        lastDay = d;
      }
    }
    return lastDay || Math.min(daysInMonth, weekNum * 7);
  }

  function getEffectiveDayWeek(iso, storedDay) {
    const d = storedDay || state.days[iso];
    if (d && d.manualWeek && Number(d.week)) {
      return Math.min(5, Math.max(1, Number(d.week)));
    }
    const p = parseIsoDate(iso);
    if (!p) return 1;
    return defaultWeekOfMonth(p.day, p.year, p.month);
  }

  function getStaffPositionLabel(s) {
    if (s.isPrincipal || s.role === 'នាយកសាលា' || s.role === 'នាយករងសាលា') {
      return s.role;
    }
    return s.duty || s.role || '';
  }

  function filterStaffByScope(scope) {
    if (scope === 'teachers') return state.staff.filter((s) => !s.isPrincipal);
    if (scope === 'principal') return state.staff.filter((s) => s.isPrincipal);
    return state.staff;
  }

  function getDayData(iso) {
    if (!state.days[iso]) {
      const parsed = parseIsoDate(iso);
      state.days[iso] = {
        week: parsed ? defaultWeekOfMonth(parsed.day, parsed.year, parsed.month) : 1,
        records: {}
      };
    }
    return state.days[iso];
  }

  function getStaffDayRecord(iso, staffId) {
    const dayData = state.days[iso];
    const rec = dayData && dayData.records ? dayData.records[staffId] : null;
    return rec || {
      status: 'present',
      morningIn: '',
      morningOut: '',
      afternoonIn: '',
      afternoonOut: '',
      late: false,
      earlyLeave: false,
      cert: '',
      leaveType: '',
      action: '',
      note: ''
    };
  }

  function setStaffDayRecord(iso, staffId, patch) {
    const dayData = getDayData(iso);
    const current = getStaffDayRecord(iso, staffId);
    dayData.records[staffId] = { ...current, ...patch };
    saveState();
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => el.classList.add('hidden'), 2600);
  }

  function renderOfficialTopHeader(opts = {}) {
    const s = state.settings;
    const includeCluster = opts.includeCluster !== false;
    return `
      <div class="doc-kingdom-center">
        <div class="doc-kingdom">ព្រះរាជាណាចក្រកម្ពុជា</div>
        <div class="doc-motto">ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
        <div class="doc-divider">──────────</div>
      </div>
      <div class="doc-admin">
        <div>${escHtml(s.district)}</div>
        ${includeCluster && s.cluster ? `<div>${escHtml(s.cluster)}</div>` : ''}
        <div>${escHtml(s.school)}</div>
      </div>
    `;
  }

  // ==================== KHMER CHHANKITEK (OFFLINE) ====================
  function khAharkun(be) { return Math.floor((be * 292207 + 499) / 800) + 4; }
  function khKromthupul(be) { return 800 - ((be * 292207 + 499) % 800); }
  function khAvoman(be) { return (khAharkun(be) * 11 + 25) % 692; }
  function khBodithey(be) {
    const ah = khAharkun(be);
    return (Math.floor((ah * 11 + 25) / 692) + ah + 29) % 30;
  }
  function khIsSolarLeap(be) { return khKromthupul(be) <= 207; }
  function khIsAdhikameas(be) {
    const b = khBodithey(be);
    const nb = khBodithey(be + 1);
    if (b === 25 && nb === 5) return false;
    return (b === 24 && nb === 5) || b >= 24;
  }
  function khIsChantreathimeas(be) {
    if (khIsAdhikameas(be)) return false;
    const av = khAvoman(be);
    const nav = khAvoman(be + 1);
    if (khIsSolarLeap(be)) return av <= 126;
    if (av === 137 && nav === 0) return false;
    if (khIsSolarLeap(be - 1) && av === 138) return true;
    return av <= 137;
  }
  function khMonthsInBe(be) {
    const adh = khIsAdhikameas(be);
    const chan = khIsChantreathimeas(be);
    const list = [
      ['មិគសិរ', 29], ['បុស្ស', 30], ['មាឃ', 29], ['ផល្គុន', 30],
      ['ចេត្រ', 29], ['ពិសាខ', 30], ['ជេស្ឋ', chan ? 30 : 29]
    ];
    if (adh) {
      list.push(['បឋមាសាឍ', 30], ['ទុតិយាសាឍ', 30]);
    } else {
      list.push(['អាសាឍ', 30]);
    }
    list.push(['ស្រាពណ៍', 29], ['ភទ្របទ', 30], ['អស្សុជ', 29], ['កត្តិក', 30]);
    return list;
  }

  function getKhmerLunarInfo(year, month1to12, day) {
    // Anchor: 2025-11-21 UTC = 1 Kaeut Migasir (cycle BE 2570)
    const targetUtc = Date.UTC(year, month1to12 - 1, day);
    const anchorUtc = Date.UTC(2025, 10, 21);
    let delta = Math.round((targetUtc - anchorUtc) / 86400000);
    let cycleBe = 2570;

    while (delta < 0) {
      cycleBe -= 1;
      const mlist = khMonthsInBe(cycleBe);
      delta += mlist.reduce((sum, m) => sum + m[1], 0);
    }
    let mlist;
    while (true) {
      mlist = khMonthsInBe(cycleBe);
      const ytot = mlist.reduce((sum, m) => sum + m[1], 0);
      if (delta < ytot) break;
      delta -= ytot;
      cycleBe += 1;
    }

    let lunarMonth = 'កត្តិក';
    let dayInMonth = 1;
    let beDisplay = cycleBe;
    for (let i = 0; i < mlist.length; i++) {
      const [mName, mDays] = mlist[i];
      if (delta < mDays) {
        lunarMonth = mName;
        dayInMonth = delta + 1;
        beDisplay = (i > 5 || (i === 5 && dayInMonth >= 16)) ? cycleBe : (cycleBe - 1);
        break;
      }
      delta -= mDays;
    }

    const weekday = new Date(year, month1to12 - 1, day).getDay();
    const phase = dayInMonth <= 15
      ? `${toKhmerNum(dayInMonth)}កើត`
      : `${toKhmerNum(dayInMonth - 15)}រោច`;

    // Traditional animal year & Sak transition at Khmer New Year (~April 14)
    const choulYear = (month1to12 > 4 || (month1to12 === 4 && day >= 14)) ? year : year - 1;
    const animal = KHMER_ANIMALS[(choulYear + 8) % 12];
    const sak = KHMER_SAKS[(choulYear - 638) % 10];

    return {
      weekday: KHMER_WEEKDAYS[weekday],
      phase,
      lunarMonth,
      animal,
      sak,
      be: toKhmerNum(beDisplay),
      fullLine: `ថ្ងៃ${KHMER_WEEKDAYS[weekday]} ${phase} ខែ${lunarMonth} ឆ្នាំ${animal} ${sak} ព.ស. ${toKhmerNum(beDisplay)}`
    };
  }

  function resolveRightSignature(scope) {
    const s = state.settings;
    const baseLocation = (s.location || '').trim();
    const schoolLoc = (s.schoolSigLocation || '').trim();
    const hasSchoolSig = Boolean(
      (s.schoolSigTitle && s.schoolSigTitle.trim()) ||
      (s.schoolSigName && s.schoolSigName.trim())
    );
    const mode = s.schoolSigScope || 'both';
    const scopeMatches = Boolean(scope && scope !== 'teachers' && (mode === 'both' || mode === scope));

    if (scopeMatches) {
      return {
        title: hasSchoolSig ? (s.schoolSigTitle || '') : (s.principalTitle || ''),
        name: hasSchoolSig ? (s.schoolSigName || '') : (s.principalName || ''),
        location: schoolLoc || baseLocation,
        isSchoolOverride: hasSchoolSig
      };
    }
    return {
      title: s.principalTitle || '',
      name: s.principalName || '',
      location: baseLocation,
      isSchoolOverride: false
    };
  }

  function buildPrincipalSigBlockHtml(rightSig, { showPrincipalSig, showStamp }) {
    const s = state.settings;
    const posMode = s.namePosition || 'beside';
    const isBeside = posMode === 'beside' && (showPrincipalSig || showStamp);
    const nameCls = isBeside ? 'sig-person-name is-beside' : 'sig-person-name';
    return `
      <div class="sig-block-wrap ${isBeside ? 'has-name-beside' : ''}">
        <div class="signature-title">${escHtml(rightSig.title)}</div>
        <div class="signature-space">
          ${showPrincipalSig ? `<img src="${escHtml(s.principalSigImg)}" alt="ហត្ថលេខា" class="sig-overlay-img" />` : ''}
        </div>
        ${rightSig.name ? `<div class="${nameCls}">${escHtml(rightSig.name)}</div>` : ''}
        ${showStamp ? `<img src="${escHtml(s.schoolStampImg)}" alt="ត្រាសាលា" class="stamp-overlay-img" />` : ''}
      </div>
    `;
  }

  function buildPreparerSigBlockHtml(showPreparerSig) {
    const s = state.settings;
    const prepPos = s.prepNamePosition || 'below';
    const isBeside = prepPos === 'beside' && showPreparerSig;
    const nameCls = isBeside ? 'prep-person-name is-beside' : 'prep-person-name';
    return `
      <div class="sig-block-wrap ${isBeside ? 'has-name-beside' : ''}">
        <div class="signature-title">អ្នកធ្វើតារាង</div>
        <div class="signature-space">
          ${showPreparerSig ? `<img src="${escHtml(s.preparerSigImg)}" alt="ហត្ថលេខាអ្នកធ្វើតារាង" class="prep-sig-overlay-img" />` : ''}
        </div>
        ${s.preparerName ? `<div class="${nameCls}">${escHtml(s.preparerName)}</div>` : ''}
      </div>
    `;
  }

  function renderStandardFooter(opts = {}) {
    const s = state.settings;
    const rightSig = resolveRightSignature(opts.scope);
    const rightLoc = (rightSig.location || s.location || '').trim();
    const prepLoc = (s.location || '').trim();
    const leftHtml = opts.leftHtml || '';
    let dateLine = opts.dateLine;
    let prepDateLine = opts.dateLine;
    let lunarLine = opts.lunarLine;

    if (opts.solarDate) {
      const { year, month, day } = opts.solarDate;
      if (!dateLine) {
        dateLine = `${escHtml(rightLoc)}. ថ្ងៃទី${toKhmerNum(day)} ខែ${KHMER_MONTHS[month - 1]} ឆ្នាំ${toKhmerNum(year)}`;
      }
      if (!prepDateLine) {
        prepDateLine = `${escHtml(prepLoc)}. ថ្ងៃទី${toKhmerNum(day)} ខែ${KHMER_MONTHS[month - 1]} ឆ្នាំ${toKhmerNum(year)}`;
      }
      if (!lunarLine) {
        lunarLine = escHtml(getKhmerLunarInfo(year, month, day).fullLine);
      }
    }

    dateLine = dateLine || `${escHtml(rightLoc)}. ថ្ងៃទី........... ខែ......................... ឆ្នាំ២០......`;
    prepDateLine = prepDateLine || `${escHtml(prepLoc)}. ថ្ងៃទី........... ខែ......................... ឆ្នាំ២០......`;
    lunarLine = lunarLine || `ថ្ងៃ.................................... ខែ............................. ឆ្នាំ........................... ស័ក ព.ស. ${escHtml(s.buddhistYear)}`;

    const showMaster = s.showSigStamp !== false && !(opts.isBlank && s.sigOnBlank === false);
    const allowPrincipalAssets = showMaster && (!rightSig.isSchoolOverride || Boolean(s.stampOnSchoolSig));
    const showPrincipalSig = allowPrincipalAssets && Boolean(s.principalSigImg);
    const showStamp = allowPrincipalAssets && Boolean(s.schoolStampImg);
    const showPreparerSig = showMaster && Boolean(s.preparerSigImg);

    const rightSigBlockHtml = buildPrincipalSigBlockHtml(rightSig, { showPrincipalSig, showStamp });

    if (opts.twoSignatures) {
      return `
        <div class="doc-footer-three">
          <div class="doc-footer-right">
            <div style="font-weight:700;">បានឃើញ និង ឯកភាព</div>
            <div>${lunarLine}</div>
            <div>${dateLine}</div>
            ${rightSigBlockHtml}
          </div>
          <div class="doc-footer-right">
            <div>${lunarLine}</div>
            <div>${prepDateLine}</div>
            ${buildPreparerSigBlockHtml(showPreparerSig)}
          </div>
        </div>
      `;
    }

    return `
      <div class="doc-footer">
        <div class="doc-footer-left">${leftHtml}</div>
        <div class="doc-footer-right">
          <div>${lunarLine}</div>
          <div>${dateLine}</div>
          ${rightSigBlockHtml}
        </div>
      </div>
    `;
  }

  function statusLabel(st) {
    switch (st) {
      case 'present': return 'វត្តមាន';
      case 'excused': return 'មានច្បាប់';
      case 'unexcused': return 'គ្មានច្បាប់';
      case 'mission': return 'បេសកកម្ម';
      case 'unpaid': return 'ទំនេរគ្មានបៀវត្ស';
      default: return 'វត្តមាន';
    }
  }

  function categoryBadge(cat) {
    if (cat === 'ក្របខណ្ឌ') return '<span class="cat-badge cat-framework">ក្របខណ្ឌ</span>';
    if (cat === 'កិច្ចសន្យា') return '<span class="cat-badge cat-contract">កិច្ចសន្យា</span>';
    return `<span class="cat-badge cat-agreement">${escHtml(cat)}</span>`;
  }

  // ==================== TAB 1: DAILY ====================
  function initDailyControls() {
    const dateInput = document.getElementById('dailyDate');
    const weekSelect = document.getElementById('dailyWeek');
    const scopeSelect = document.getElementById('dailyScope');
    const modeSelect = document.getElementById('dailyMode');

    dateInput.value = todayIso();
    weekSelect.value = String(getEffectiveDayWeek(dateInput.value));

    dateInput.addEventListener('change', () => {
      const iso = dateInput.value;
      weekSelect.value = String(getEffectiveDayWeek(iso));
      renderDaily();
    });

    weekSelect.addEventListener('change', () => {
      const iso = dateInput.value;
      const d = getDayData(iso);
      d.week = Number(weekSelect.value) || 1;
      d.manualWeek = true;
      saveState();
      renderDaily();
    });

    scopeSelect.addEventListener('change', renderDaily);
    modeSelect.addEventListener('change', renderDaily);
    document.getElementById('dailySkipSun').addEventListener('change', renderDaily);
    document.getElementById('dailySkipHolidays').addEventListener('change', renderDaily);
    document.getElementById('dailyIncludeWeekly').addEventListener('change', renderDaily);
    document.getElementById('dailyIncludeMonthly').addEventListener('change', renderDaily);
    document.getElementById('dailyIncludeCover').addEventListener('change', renderDaily);
    document.getElementById('dailyPackMonthlyFmt').addEventListener('change', renderDaily);

    document.getElementById('btnAllPresent').addEventListener('click', () => {
      const iso = dateInput.value;
      const d = getDayData(iso);
      d.week = Number(weekSelect.value) || 1;
      filterStaffByScope(scopeSelect.value).forEach((st) => {
        setStaffDayRecord(iso, st.id, {
          status: 'present',
          morningIn: d.records[st.id]?.morningIn || '07:00',
          morningOut: d.records[st.id]?.morningOut || '11:00',
          afternoonIn: d.records[st.id]?.afternoonIn || '13:30',
          afternoonOut: d.records[st.id]?.afternoonOut || '17:00'
        });
      });
      renderDaily();
      showToast('បានកំណត់វត្តមានជូនមន្ត្រីទាំងអស់សម្រាប់ថ្ងៃនេះរួចរាល់!');
    });

    document.getElementById('btnClearDay').addEventListener('click', () => {
      const iso = dateInput.value;
      if (!confirm(`តើអ្នកពិតជាចង់សម្អាតទិន្នន័យវត្តមានថ្ងៃ ${iso} មែនទេ?`)) return;
      delete state.days[iso];
      saveState();
      renderDaily();
      showToast('បានសម្អាតទិន្នន័យថ្ងៃនេះរួចរាល់');
    });
  }

  function computeDailyTotals(iso, staffList) {
    let totalAbsent = 0;
    let excused = 0;
    let unexcused = 0;
    let mission = 0;
    let unpaid = 0;
    let present = 0;

    staffList.forEach((s) => {
      const rec = getStaffDayRecord(iso, s.id);
      if (rec.status === 'excused') { excused++; totalAbsent++; }
      else if (rec.status === 'unexcused') { unexcused++; totalAbsent++; }
      else if (rec.status === 'unpaid') { unpaid++; totalAbsent++; }
      else if (rec.status === 'mission') { mission++; }
      else { present++; }
    });

    return { totalAbsent, excused, unexcused, mission, unpaid, present };
  }

  function renderDailyQuickStats(targetEl, iso, staffList) {
    const totals = computeDailyTotals(iso, staffList);
    const parsed = parseIsoDate(iso);
    const holName = getHolidayName(iso);
    let holBadge = '';
    if (holName) {
      holBadge = `<span class="stat-chip excused">🏖️ បុណ្យជាតិ៖ ${escHtml(holName)}</span>`;
    } else if (parsed && parsed.weekday === 0) {
      holBadge = `<span class="stat-chip excused">🏖️ ថ្ងៃអាទិត្យ (ឈប់សម្រាក)</span>`;
    }
    targetEl.innerHTML = `
      ${holBadge}
      <span class="stat-chip present">វត្តមាន៖ ${toKhmerNum(totals.present)} នាក់</span>
      <span class="stat-chip excused">មានច្បាប់៖ ${toKhmerNum(totals.excused)} នាក់</span>
      <span class="stat-chip unexcused">គ្មានច្បាប់៖ ${toKhmerNum(totals.unexcused)} នាក់</span>
      <span class="stat-chip mission">បេសកកម្ម៖ ${toKhmerNum(totals.mission)} នាក់</span>
    `;
  }

  function renderDailyEditor(editorWrap, { iso, week, scope, onUpdate }) {
    const staffList = filterStaffByScope(scope);
    const parsed = parseIsoDate(iso);
    editorWrap.classList.remove('hidden');
    editorWrap.innerHTML = `
      <h3 style="margin:0 0 10px;">កត់ត្រាវត្តមានប្រចាំថ្ងៃ (${parsed ? `ថ្ងៃ${KHMER_WEEKDAYS[parsed.weekday]} ទី${toKhmerNum(parsed.day)} ខែ${KHMER_MONTHS[parsed.month - 1]} ឆ្នាំ${toKhmerNum(parsed.year)}` : iso})</h3>
      <div class="editor-table-wrap">
        <table class="editor-table">
          <thead>
            <tr>
              <th>ល.រ</th>
              <th>អត្តលេខ</th>
              <th>គោត្តនាម និង នាម</th>
              <th>ភេទ</th>
              <th>តួនាទី</th>
              <th>ស្ថានភាពវត្តមាន</th>
              <th>ព្រឹក (ចូល-ចេញ)</th>
              <th>ល្ងាច (ចូល-ចេញ)</th>
              <th>មកយឺត / ចេញមុន</th>
              <th>ប្រភេទឈប់សម្រាក / លិខិត</th>
              <th>ផ្សេងៗ</th>
            </tr>
          </thead>
          <tbody>
            ${staffList.map((s, idx) => {
              const rec = getStaffDayRecord(iso, s.id);
              const stClass = `st-${rec.status}`;
              return `
                <tr data-staff-id="${escHtml(s.id)}">
                  <td class="text-center">${toKhmerNum(idx + 1)}</td>
                  <td class="text-center">${escHtml(s.code)}</td>
                  <td class="nowrap"><strong>${escHtml(s.lastName)} ${escHtml(s.firstName)}</strong><br/><small style="color:#64748b">${escHtml(s.category)}</small></td>
                  <td class="text-center">${escHtml(s.gender)}</td>
                  <td class="nowrap">${escHtml(getStaffPositionLabel(s))}</td>
                  <td>
                    <select class="status-select ${stClass}" data-field="status">
                      <option value="present" ${rec.status === 'present' ? 'selected' : ''}>វត្តមាន</option>
                      <option value="excused" ${rec.status === 'excused' ? 'selected' : ''}>មានច្បាប់</option>
                      <option value="unexcused" ${rec.status === 'unexcused' ? 'selected' : ''}>គ្មានច្បាប់</option>
                      <option value="mission" ${rec.status === 'mission' ? 'selected' : ''}>បេសកកម្ម</option>
                      <option value="unpaid" ${rec.status === 'unpaid' ? 'selected' : ''}>ទំនេរគ្មានបៀវត្ស</option>
                    </select>
                  </td>
                  <td class="nowrap">
                    <input type="text" class="inline-input time-input" data-field="morningIn" value="${escHtml(rec.morningIn)}" placeholder="07:00" />
                    <input type="text" class="inline-input time-input" data-field="morningOut" value="${escHtml(rec.morningOut)}" placeholder="11:00" />
                  </td>
                  <td class="nowrap">
                    <input type="text" class="inline-input time-input" data-field="afternoonIn" value="${escHtml(rec.afternoonIn)}" placeholder="13:30" />
                    <input type="text" class="inline-input time-input" data-field="afternoonOut" value="${escHtml(rec.afternoonOut)}" placeholder="17:00" />
                  </td>
                  <td class="nowrap">
                    <label style="display:block;font-size:11.5px;"><input type="checkbox" data-field="late" ${rec.late ? 'checked' : ''} /> មកយឺត</label>
                    <label style="display:block;font-size:11.5px;"><input type="checkbox" data-field="earlyLeave" ${rec.earlyLeave ? 'checked' : ''} /> ចេញមុន</label>
                  </td>
                  <td>
                    <select class="inline-input" data-field="leaveType" style="margin-bottom:4px;">
                      ${LEAVE_TYPES.map((lt) => `<option value="${escHtml(lt)}" ${rec.leaveType === lt ? 'selected' : ''}>${lt || '-- ប្រភេទឈប់ --'}</option>`).join('')}
                    </select>
                    <input type="text" class="inline-input" data-field="cert" value="${escHtml(rec.cert)}" placeholder="លិខិតបញ្ជាក់..." />
                  </td>
                  <td>
                    <input type="text" class="inline-input" data-field="note" value="${escHtml(rec.note)}" placeholder="កំណត់សម្គាល់..." />
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;

    editorWrap.querySelectorAll('tr[data-staff-id]').forEach((row) => {
      const staffId = row.getAttribute('data-staff-id');
      row.querySelectorAll('[data-field]').forEach((input) => {
        input.addEventListener('change', () => {
          const field = input.getAttribute('data-field');
          const val = input.type === 'checkbox' ? input.checked : input.value;
          const dayData = getDayData(iso);
          dayData.week = week;
          setStaffDayRecord(iso, staffId, { [field]: val });
          if (field === 'status') {
            input.className = `status-select st-${val}`;
          }
          onUpdate();
        });
      });
    });
  }

  function renderDaily() {
    const iso = document.getElementById('dailyDate').value || todayIso();
    const week = Number(document.getElementById('dailyWeek').value) || 1;
    const scope = document.getElementById('dailyScope').value;
    const mode = document.getElementById('dailyMode').value;
    const skipSun = document.getElementById('dailySkipSun').checked;
    const skipHolidays = document.getElementById('dailySkipHolidays').checked;
    const includeWeekly = document.getElementById('dailyIncludeWeekly').checked;
    const includeMonthly = document.getElementById('dailyIncludeMonthly').checked;
    const includeCover = document.getElementById('dailyIncludeCover').checked;
    const monthlyFmt = document.getElementById('dailyPackMonthlyFmt').value || 'detailed5w';
    const isMonthMode = mode === 'month_blank' || mode === 'month_filled' || mode === 'pack_blank' || mode === 'pack_filled';

    document.getElementById('dailySkipSunWrap').classList.toggle('hidden', !isMonthMode);
    document.getElementById('dailySkipHolidaysWrap').classList.toggle('hidden', !isMonthMode);
    document.getElementById('dailyIncludeWeeklyWrap').classList.toggle('hidden', !isMonthMode);
    document.getElementById('dailyIncludeMonthlyWrap').classList.toggle('hidden', !isMonthMode);
    document.getElementById('dailyIncludeCoverWrap').classList.toggle('hidden', !isMonthMode);
    document.getElementById('dailyPackFmtWrap').classList.toggle('hidden', !(isMonthMode && includeMonthly));

    const staffList = filterStaffByScope(scope);
    renderDailyQuickStats(document.getElementById('dailyQuickStats'), iso, staffList);

    const editorWrap = document.getElementById('dailyEditorWrap');
    const printContainer = document.getElementById('dailyPrintSheet');
    const summaryEl = document.getElementById('dailyPackSummary');
    if (mode === 'edit') {
      renderDailyEditor(editorWrap, {
        iso,
        week,
        scope,
        onUpdate: () => {
          renderDailyQuickStats(document.getElementById('dailyQuickStats'), iso, filterStaffByScope(scope));
          renderDailyPrintArea(printContainer, { iso, week, scope, mode, skipSun, skipHolidays, includeWeekly, includeMonthly, includeCover, monthlyFmt, summaryEl });
          renderWeekly();
          renderMonthly();
          renderAnnual();
          renderPrincipal();
        }
      });
    } else {
      editorWrap.classList.add('hidden');
    }

    renderDailyPrintArea(printContainer, { iso, week, scope, mode, skipSun, skipHolidays, includeWeekly, includeMonthly, includeCover, monthlyFmt, summaryEl });
  }

  function renderPackSummaryBanner(summaryEl, info) {
    if (!summaryEl) return;
    if (!info) {
      summaryEl.classList.add('hidden');
      summaryEl.innerHTML = '';
      return;
    }
    summaryEl.classList.remove('hidden');
    const totalPages = (info.coverPages || 0) + info.workingDays + info.weekCount + info.monthlyPages;
    const holidayTags = info.skippedHolidays.length
      ? info.skippedHolidays.map((h) => `<span class="holiday-tag">ទី${toKhmerNum(h.day)}៖ ${escHtml(h.name)}</span>`).join(' ')
      : '';
    const extraParts = [];
    if (info.coverPages) extraParts.push(`ក្របសៀវភៅ <strong>${toKhmerNum(info.coverPages)}</strong>`);
    if (info.weekCount) extraParts.push(`របាយការណ៍សប្តាហ៍ <strong>${toKhmerNum(info.weekCount)}</strong>`);
    if (info.monthlyPages) extraParts.push(`របាយការណ៍ខែ <strong>${toKhmerNum(info.monthlyPages)}</strong>`);
    summaryEl.innerHTML = `
      <div>
        <strong>📦 សង្ខេបឈុតបោះពុម្ពខែ${KHMER_MONTHS[info.month - 1]} ឆ្នាំ${toKhmerNum(info.year)}៖</strong>
        វត្តមានប្រចាំថ្ងៃ <strong>${toKhmerNum(info.workingDays)}</strong> ថ្ងៃ${extraParts.length ? ` + ${extraParts.join(' + ')}` : ''}
        → សរុប <strong>${toKhmerNum(totalPages)}</strong> ទំព័រ
      </div>
      <div style="margin-top:4px;">
        ${info.skipSun ? `<span>⏭️ ដកថ្ងៃអាទិត្យ <strong>${toKhmerNum(info.skippedSundays)}</strong> ថ្ងៃ</span>` : '<span>📅 រួមទាំងថ្ងៃអាទិត្យ</span>'}
        &nbsp;|&nbsp;
        ${info.skipHolidays
          ? (info.skippedHolidays.length
            ? `<span>🏖️ ដកថ្ងៃបុណ្យជាតិ/ឈប់សម្រាក <strong>${toKhmerNum(info.skippedHolidays.length)}</strong> ថ្ងៃ៖ ${holidayTags}</span>`
            : '<span>🏖️ គ្មានថ្ងៃបុណ្យជាតិក្នុងខែនេះ</span>')
          : '<span>🏖️ មិនដកថ្ងៃបុណ្យជាតិ</span>'}
      </div>
    `;
  }

  function renderDailyPrintArea(container, { iso, week, scope, mode, skipSun, skipHolidays = true, includeWeekly = true, includeMonthly = true, includeCover = false, monthlyFmt = 'detailed5w', summaryEl = null }) {
    const isMonthMode = mode === 'month_blank' || mode === 'month_filled' || mode === 'pack_blank' || mode === 'pack_filled';
    container.classList.toggle('has-month-pages', isMonthMode);
    if (isMonthMode) {
      const parsed = parseIsoDate(iso) || parseIsoDate(todayIso());
      const year = parsed.year;
      const month = parsed.month;
      const daysInMonth = new Date(year, month, 0).getDate();
      const isBlank = mode === 'month_blank' || mode === 'pack_blank';
      const pages = [];
      let skippedSundays = 0;
      const skippedHolidays = [];
      const weekBuckets = { 1: [], 2: [], 3: [], 4: [], 5: [] };

      for (let d = 1; d <= daysInMonth; d++) {
        const dt = new Date(year, month - 1, d);
        const dIso = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const isSun = dt.getDay() === 0;
        const holName = getHolidayName(dIso);
        if (skipSun && isSun) {
          skippedSundays++;
          continue;
        }
        if (skipHolidays && holName) {
          skippedHolidays.push({ day: d, iso: dIso, name: holName });
          continue;
        }
        const stored = state.days[dIso];
        const dWeek = getEffectiveDayWeek(dIso, stored);
        weekBuckets[dWeek].push({ dIso, dWeek, day: d });
      }

      let coverPages = 0;
      let workingDays = 0;
      let weekCount = 0;
      let monthlyPages = 0;

      if (includeCover) {
        coverPages = 1;
        pages.push(`
          <div class="month-page-block is-cover-block">
            <div class="pack-section-banner no-print">📘 ទំព័រទី ១ — ក្របសៀវភៅបញ្ជីវត្តមានខែ${KHMER_MONTHS[month - 1]}</div>
            ${buildBookCoverHtml({ year, month, scope })}
          </div>
        `);
      }

      for (let w = 1; w <= 5; w++) {
        const items = weekBuckets[w];
        if (!items.length) continue;
        items.forEach((item) => {
          workingDays++;
          pages.push(`<div class="month-page-block">${buildDailySheetHtml({ iso: item.dIso, week: item.dWeek, scope, isBlank })}</div>`);
        });
        if (includeWeekly) {
          weekCount++;
          const lastWorkingDay = items[items.length - 1].day;
          pages.push(`
            <div class="month-page-block">
              <div class="pack-section-banner is-weekly no-print">📅 ចុងសប្តាហ៍ទី ${toKhmerNum(w)} (ត្រឹមថ្ងៃទី${toKhmerNum(lastWorkingDay)}) — របាយការណ៍អវត្តមានប្រចាំសប្តាហ៍ទី ${toKhmerNum(w)}</div>
              ${buildWeeklySheetHtml({ year, month, week: w, scope, isBlank, endDay: lastWorkingDay })}
            </div>
          `);
        }
      }

      if (includeMonthly) {
        const formats = monthlyFmt === 'both' ? ['detailed5w', 'summary'] : [monthlyFmt];
        formats.forEach((fmt) => {
          monthlyPages++;
          const fmtLabel = fmt === 'summary' ? 'តារាងសង្ខេបប្រចាំខែ' : 'តារាងលម្អិត ៥ សប្តាហ៍';
          pages.push(`
            <div class="month-page-block">
              <div class="pack-section-banner is-monthly no-print">📊 ចុងខែ${KHMER_MONTHS[month - 1]} — របាយការណ៍អវត្តមានប្រចាំខែ (${fmtLabel})</div>
              ${buildMonthlySheetHtml({ year, month, format: fmt, scope, isBlank })}
            </div>
          `);
        });
      }

      container.innerHTML = pages.length
        ? pages.join('')
        : '<div class="card no-print" style="text-align:center;color:#64748b;">គ្មានថ្ងៃធ្វើការសម្រាប់ខែនេះទេ (បានដកថ្ងៃអាទិត្យ និងថ្ងៃឈប់សម្រាកអស់ហើយ)។</div>';
      if ((includeWeekly || includeMonthly) && !isBlank) bindReportActionInputs(container);
      renderPackSummaryBanner(summaryEl, {
        year,
        month,
        coverPages,
        workingDays,
        skippedSundays,
        skippedHolidays,
        weekCount,
        monthlyPages,
        skipSun,
        skipHolidays
      });
    } else {
      renderPackSummaryBanner(summaryEl, null);
      container.innerHTML = buildDailySheetHtml({ iso, week, scope, isBlank: mode === 'print_blank' });
    }
  }

  function buildDailySheetHtml({ iso, week, scope, isBlank }) {
    const staffList = filterStaffByScope(scope);
    const totals = computeDailyTotals(iso, staffList);
    const parsed = parseIsoDate(iso);

    const monthName = parsed ? KHMER_MONTHS[parsed.month - 1] : '...............';
    const yearKh = parsed ? toKhmerNum(parsed.year) : '២០......';
    const dayKh = parsed ? toKhmerNum(parsed.day) : '......';
    const weekdayKh = parsed ? KHMER_WEEKDAYS[parsed.weekday] : '...............';

    const leftFooter = isBlank
      ? `
        <div>សរុបអវត្តមាន ៖ .......................នាក់</div>
        <div>មានច្បាប់ ៖ .......................នាក់ , គ្មានច្បាប់ ៖ .......................នាក់</div>
        <div>ទំនេរគ្មានបៀវត្ស ៖ .......................នាក់</div>
        <div>ផ្សេងៗ ៖ ...............................................</div>
      `
      : `
        <div>សរុបអវត្តមាន ៖ <strong>${toKhmerNum(totals.totalAbsent)}</strong> នាក់</div>
        <div>មានច្បាប់ ៖ <strong>${toKhmerNum(totals.excused)}</strong> នាក់ , គ្មានច្បាប់ ៖ <strong>${toKhmerNum(totals.unexcused)}</strong> នាក់</div>
        <div>ទំនេរគ្មានបៀវត្ស ៖ <strong>${toKhmerNum(totals.unpaid)}</strong> នាក់ &nbsp;|&nbsp; បេសកកម្ម ៖ <strong>${toKhmerNum(totals.mission)}</strong> នាក់</div>
        <div>ផ្សេងៗ ៖ ...............................................</div>
      `;

    return `
      ${renderOfficialTopHeader()}
      <div class="doc-title-block">
        <div class="doc-title-main">បញ្ជីសម្រង់វត្តមានប្រចាំថ្ងៃរបស់មន្ត្រីរាជការស៊ីវិល ក្នុងសប្តាហ៍ទី ${toKhmerNum(week)} ខែ${monthName} ឆ្នាំ${yearKh}</div>
        <div class="doc-ref">${escHtml(state.settings.refLaw)}</div>
        <div class="doc-date-line">ថ្ងៃ${weekdayKh} ទី${dayKh} ខែ${monthName} ឆ្នាំ${yearKh}</div>
      </div>

      <table class="official-table daily-sign-table">
        <thead>
          <tr>
            <th rowspan="3" class="narrow-col">ល.រ</th>
            <th rowspan="3">អត្តលេខ</th>
            <th rowspan="3" colspan="2">គោត្តនាម និង នាម</th>
            <th rowspan="3" class="narrow-col">ភេទ</th>
            <th rowspan="3">តួនាទី</th>
            <th colspan="4">ហត្ថលេខា / វត្តមាន</th>
            <th rowspan="3" class="narrow-col">មកយឺត</th>
            <th rowspan="3" class="narrow-col">ចេញមុន</th>
            <th rowspan="3">លិខិតបញ្ជាក់</th>
            <th rowspan="3">ផ្សេងៗ</th>
          </tr>
          <tr>
            <th colspan="2">ព្រឹក</th>
            <th colspan="2">ល្ងាច</th>
          </tr>
          <tr>
            <th class="sig-col">ចូល</th>
            <th class="sig-col">ចេញ</th>
            <th class="sig-col">ចូល</th>
            <th class="sig-col">ចេញ</th>
          </tr>
        </thead>
        <tbody>
          ${staffList.map((s, idx) => {
            const rec = getStaffDayRecord(iso, s.id);
            const showNonPresent = !isBlank && rec.status !== 'present';
            const statusText = showNonPresent ? statusLabel(rec.status) : '';
            const mIn = isBlank ? '' : (showNonPresent ? statusText : rec.morningIn);
            const mOut = isBlank ? '' : (showNonPresent ? '' : rec.morningOut);
            const aIn = isBlank ? '' : (showNonPresent ? '' : rec.afternoonIn);
            const aOut = isBlank ? '' : (showNonPresent ? '' : rec.afternoonOut);
            const remarkParts = [];
            if (!isBlank && rec.note) remarkParts.push(rec.note);
            remarkParts.push(s.category);

            return `
              <tr>
                <td class="text-center narrow-col">${toKhmerNum(idx + 1)}</td>
                <td class="text-center">${escHtml(s.code)}</td>
                <td class="name-last">${escHtml(s.lastName)}</td>
                <td class="name-first">${escHtml(s.firstName)}</td>
                <td class="text-center narrow-col">${escHtml(s.gender)}</td>
                <td class="text-center nowrap">${escHtml(getStaffPositionLabel(s))}</td>
                <td class="text-center sig-col">${escHtml(mIn)}</td>
                <td class="text-center sig-col">${escHtml(mOut)}</td>
                <td class="text-center sig-col">${escHtml(aIn)}</td>
                <td class="text-center sig-col">${escHtml(aOut)}</td>
                <td class="text-center narrow-col">${!isBlank && rec.late ? '✓' : ''}</td>
                <td class="text-center narrow-col">${!isBlank && rec.earlyLeave ? '✓' : ''}</td>
                <td class="text-center">${!isBlank ? escHtml(rec.cert || rec.leaveType) : ''}</td>
                <td class="text-center nowrap">${escHtml(isBlank ? s.category : remarkParts.join(' - '))}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>

      ${renderStandardFooter({
        scope,
        isBlank,
        leftHtml: leftFooter,
        solarDate: parsed ? { year: parsed.year, month: parsed.month, day: parsed.day } : null
      })}
    `;
  }

  // ==================== AGGREGATION HELPERS ====================
  function aggregateMonthStaff(year, month1to12, staffId) {
    const prefix = `${year}-${String(month1to12).padStart(2, '0')}-`;
    const weeks = {
      1: { excused: 0, unexcused: 0 },
      2: { excused: 0, unexcused: 0 },
      3: { excused: 0, unexcused: 0 },
      4: { excused: 0, unexcused: 0 },
      5: { excused: 0, unexcused: 0 }
    };
    let excused = 0;
    let unexcused = 0;
    let mission = 0;
    let unpaid = 0;
    let lateOrEarly = 0;
    const leaveTypes = new Set();
    const notes = new Set();

    Object.keys(state.days).forEach((iso) => {
      if (!iso.startsWith(prefix)) return;
      const d = state.days[iso];
      const w = getEffectiveDayWeek(iso, d);
      const rec = d.records && d.records[staffId];
      if (!rec) return;

      if (rec.status === 'excused') {
        excused++;
        weeks[w].excused++;
      } else if (rec.status === 'unexcused') {
        unexcused++;
        weeks[w].unexcused++;
      } else if (rec.status === 'mission') {
        mission++;
      } else if (rec.status === 'unpaid') {
        unpaid++;
        weeks[w].excused++;
      }

      if (rec.late || rec.earlyLeave) {
        lateOrEarly++;
      }
      if (rec.leaveType) leaveTypes.add(rec.leaveType);
      if (rec.note) notes.add(rec.note);
    });

    return {
      weeks,
      excused,
      unexcused,
      mission,
      unpaid,
      lateOrEarly,
      leaveTypes: Array.from(leaveTypes).join(', '),
      notes: Array.from(notes).join(', ')
    };
  }

  function aggregateWeekStaff(year, month1to12, weekNum, staffId) {
    const prefix = `${year}-${String(month1to12).padStart(2, '0')}-`;
    let excused = 0;
    let unexcused = 0;
    let mission = 0;
    let lateOrEarly = 0;
    const leaveTypes = new Set();
    const notes = new Set();

    Object.keys(state.days).forEach((iso) => {
      if (!iso.startsWith(prefix)) return;
      const d = state.days[iso];
      const w = getEffectiveDayWeek(iso, d);
      if (w !== weekNum) return;
      const rec = d.records && d.records[staffId];
      if (!rec) return;

      if (rec.status === 'excused' || rec.status === 'unpaid') excused++;
      if (rec.status === 'unexcused') unexcused++;
      if (rec.status === 'mission') mission++;
      if (rec.late || rec.earlyLeave) lateOrEarly++;
      if (rec.leaveType) leaveTypes.add(rec.leaveType);
      if (rec.note) notes.add(rec.note);
    });

    return {
      excused,
      unexcused,
      mission,
      lateOrEarly,
      leaveTypes: Array.from(leaveTypes).join(', '),
      notes: Array.from(notes).join(', ')
    };
  }

  function getReportAction(key, staffId) {
    return (state.reportNotes[key] && state.reportNotes[key][staffId]) || '';
  }

  function setReportAction(key, staffId, val) {
    if (!state.reportNotes[key]) state.reportNotes[key] = {};
    state.reportNotes[key][staffId] = val;
    saveState();
  }

  // ==================== TAB 2: WEEKLY ====================
  function populateMonthSelect(selectEl, selectedMonth) {
    selectEl.innerHTML = KHMER_MONTHS.map((name, idx) =>
      `<option value="${idx + 1}" ${idx + 1 === selectedMonth ? 'selected' : ''}>${name}</option>`
    ).join('');
  }

  function initWeeklyControls() {
    const now = new Date();
    const yEl = document.getElementById('weeklyYear');
    const mEl = document.getElementById('weeklyMonth');
    const wEl = document.getElementById('weeklyNumber');
    const sEl = document.getElementById('weeklyScope');

    yEl.value = now.getFullYear();
    populateMonthSelect(mEl, now.getMonth() + 1);
    wEl.value = String(defaultWeekOfMonth(now.getDate(), now.getFullYear(), now.getMonth() + 1));

    [yEl, mEl, wEl, sEl].forEach((el) => el.addEventListener('change', renderWeekly));
  }

  function renderWeekly() {
    const year = Number(document.getElementById('weeklyYear').value) || new Date().getFullYear();
    const month = Number(document.getElementById('weeklyMonth').value) || 1;
    const week = Number(document.getElementById('weeklyNumber').value) || 1;
    const scope = document.getElementById('weeklyScope').value;
    renderWeeklySheet(document.getElementById('weeklySheet'), { year, month, week, scope });
  }

  function bindReportActionInputs(container) {
    container.querySelectorAll('[data-action-id]').forEach((inp) => {
      inp.addEventListener('change', () => {
        const sid = inp.getAttribute('data-action-id');
        const noteKey = inp.getAttribute('data-note-key');
        if (!sid || !noteKey) return;
        setReportAction(noteKey, sid, inp.value);
        const span = inp.nextElementSibling;
        if (span) span.textContent = inp.value;
      });
    });
  }

  function buildWeeklySheetHtml({ year, month, week, scope, isBlank = false, endDay = null }) {
    const staffList = filterStaffByScope(scope);
    const noteKey = `W-${year}-${month}-${week}`;

    let sumExc = 0;
    let sumUnexc = 0;

    const rowsHtml = staffList.map((s, idx) => {
      const agg = isBlank ? null : aggregateWeekStaff(year, month, week, s.id);
      if (agg) {
        sumExc += agg.excused;
        sumUnexc += agg.unexcused;
      }
      const actionVal = isBlank ? '' : getReportAction(noteKey, s.id);
      const otherText = agg && agg.notes ? `${agg.notes} (${s.category})` : s.category;
      return `
        <tr>
          <td class="text-center">${toKhmerNum(idx + 1)}</td>
          <td class="text-center">${escHtml(s.code)}</td>
          <td class="text-center nowrap">${escHtml(s.lastName)}</td>
          <td class="text-center nowrap">${escHtml(s.firstName)}</td>
          <td class="text-center">${escHtml(s.gender)}</td>
          <td class="text-center nowrap">${escHtml(getStaffPositionLabel(s))}</td>
          <td class="text-center">${agg && agg.excused ? toKhmerNum(agg.excused) : ''}</td>
          <td class="text-center">${agg && agg.unexcused ? toKhmerNum(agg.unexcused) : ''}</td>
          <td class="text-center">${agg && agg.mission ? toKhmerNum(agg.mission) : ''}</td>
          <td class="text-center">${agg && agg.lateOrEarly ? toKhmerNum(agg.lateOrEarly) : ''}</td>
          <td>
            ${isBlank ? '' : `<input type="text" class="inline-input no-print" data-note-key="${escHtml(noteKey)}" data-action-id="${escHtml(s.id)}" value="${escHtml(actionVal)}" placeholder="វិធានការ..." />`}
            <span class="print-only-text">${escHtml(actionVal)}</span>
          </td>
          <td class="text-center">${agg ? escHtml(agg.leaveTypes) : ''}</td>
          <td class="text-center nowrap">${escHtml(otherText)}</td>
        </tr>
      `;
    }).join('');

    const leftFooter = isBlank
      ? `
        <div>សរុបអវត្តមាន ៖ <strong>............</strong> នាក់/ដង</div>
        <div>មានច្បាប់ ៖ <strong>............</strong> , គ្មានច្បាប់ ៖ <strong>............</strong></div>
        <div>ផ្សេងៗ ៖ ...............................................</div>
      `
      : `
        <div>សរុបអវត្តមាន ៖ <strong>${toKhmerNum(sumExc + sumUnexc)}</strong> នាក់/ដង</div>
        <div>មានច្បាប់ ៖ <strong>${toKhmerNum(sumExc)}</strong> , គ្មានច្បាប់ ៖ <strong>${toKhmerNum(sumUnexc)}</strong></div>
        <div>ផ្សេងៗ ៖ ...............................................</div>
      `;

    return `
      ${renderOfficialTopHeader()}
      <div class="doc-title-block">
        <div class="doc-title-main">របាយការណ៍</div>
        <div class="doc-title-main">ស្ដីពី</div>
        <div class="doc-title-sub">អវត្តមានប្រចាំសប្តាហ៍ទី ${toKhmerNum(week)} ខែ${KHMER_MONTHS[month - 1]} ឆ្នាំ${toKhmerNum(year)} របស់មន្ត្រីរាជការបុគ្គលិកអប់រំ</div>
        <div class="doc-ref">${escHtml(state.settings.refLaw)}</div>
      </div>

      <table class="official-table">
        <thead>
          <tr>
            <th rowspan="2">ល.រ</th>
            <th rowspan="2">អត្តលេខ</th>
            <th rowspan="2">គោត្តនាម</th>
            <th rowspan="2">នាម</th>
            <th rowspan="2">ភេទ</th>
            <th rowspan="2">តួនាទី</th>
            <th colspan="2">អវត្តមាន</th>
            <th rowspan="2">បេសកកម្ម</th>
            <th rowspan="2">មកយឺត និង<br/>ចេញមុន</th>
            <th rowspan="2">វិធានការ</th>
            <th rowspan="2">ប្រភេទ<br/>ឈប់សម្រាក</th>
            <th rowspan="2">ផ្សេងៗ</th>
          </tr>
          <tr>
            <th>មានច្បាប់</th>
            <th>គ្មានច្បាប់</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>

      ${renderStandardFooter({
        scope,
        isBlank,
        leftHtml: leftFooter,
        solarDate: { year, month, day: endDay || getWeekEndDay(year, month, week) }
      })}
    `;
  }

  function renderWeeklySheet(container, { year, month, week, scope }) {
    container.innerHTML = buildWeeklySheetHtml({ year, month, week, scope, isBlank: false });
    bindReportActionInputs(container);
  }

  // ==================== TAB 3: MONTHLY ====================
  function initMonthlyControls() {
    const now = new Date();
    const yEl = document.getElementById('monthlyYear');
    const mEl = document.getElementById('monthlyMonth');
    const fEl = document.getElementById('monthlyFormat');
    const sEl = document.getElementById('monthlyScope');

    yEl.value = now.getFullYear();
    populateMonthSelect(mEl, now.getMonth() + 1);

    [yEl, mEl, fEl, sEl].forEach((el) => el.addEventListener('change', renderMonthly));
  }

  function renderMonthly() {
    const year = Number(document.getElementById('monthlyYear').value) || new Date().getFullYear();
    const month = Number(document.getElementById('monthlyMonth').value) || 1;
    const format = document.getElementById('monthlyFormat').value;
    const scope = document.getElementById('monthlyScope').value;
    renderMonthlySheet(document.getElementById('monthlySheet'), { year, month, format, scope });
  }

  function buildMonthlySheetHtml({ year, month, format, scope, isBlank = false }) {
    const staffList = filterStaffByScope(scope);
    const noteKey = `M-${year}-${month}`;

    if (format === 'summary') {
      let sumExc = 0;
      let sumUnexc = 0;
      const rowsHtml = staffList.map((s, idx) => {
        const agg = isBlank ? null : aggregateMonthStaff(year, month, s.id);
        if (agg) {
          sumExc += agg.excused;
          sumUnexc += agg.unexcused;
        }
        const actionVal = isBlank ? '' : getReportAction(noteKey, s.id);
        const otherText = agg && agg.notes ? `${agg.notes} (${s.category})` : s.category;
        return `
          <tr>
            <td class="text-center">${toKhmerNum(idx + 1)}</td>
            <td class="text-center">${escHtml(s.code)}</td>
            <td class="text-center nowrap">${escHtml(s.lastName)}</td>
            <td class="text-center nowrap">${escHtml(s.firstName)}</td>
            <td class="text-center">${escHtml(s.gender)}</td>
            <td class="text-center nowrap">${escHtml(getStaffPositionLabel(s))}</td>
            <td class="text-center">${agg && agg.excused ? toKhmerNum(agg.excused) : ''}</td>
            <td class="text-center">${agg && agg.unexcused ? toKhmerNum(agg.unexcused) : ''}</td>
            <td class="text-center">${agg && agg.mission ? toKhmerNum(agg.mission) : ''}</td>
            <td class="text-center">${agg && agg.lateOrEarly ? toKhmerNum(agg.lateOrEarly) : ''}</td>
            <td>
              ${isBlank ? '' : `<input type="text" class="inline-input no-print" data-note-key="${escHtml(noteKey)}" data-action-id="${escHtml(s.id)}" value="${escHtml(actionVal)}" placeholder="វិធានការ..." />`}
              <span class="print-only-text">${escHtml(actionVal)}</span>
            </td>
            <td class="text-center">${agg ? escHtml(agg.leaveTypes) : ''}</td>
            <td class="text-center nowrap">${escHtml(otherText)}</td>
          </tr>
        `;
      }).join('');

      const leftFooter = isBlank
        ? `
            <div>សរុបអវត្តមាន ៖ <strong>............</strong> ដង/ថ្ងៃ</div>
            <div>មានច្បាប់ ៖ <strong>............</strong> , គ្មានច្បាប់ ៖ <strong>............</strong></div>
            <div>ផ្សេងៗ ៖ ...............................................</div>
          `
        : `
            <div>សរុបអវត្តមាន ៖ <strong>${toKhmerNum(sumExc + sumUnexc)}</strong> ដង/ថ្ងៃ</div>
            <div>មានច្បាប់ ៖ <strong>${toKhmerNum(sumExc)}</strong> , គ្មានច្បាប់ ៖ <strong>${toKhmerNum(sumUnexc)}</strong></div>
            <div>ផ្សេងៗ ៖ ...............................................</div>
          `;

      return `
        ${renderOfficialTopHeader()}
        <div class="doc-title-block">
          <div class="doc-title-main">របាយការណ៍</div>
          <div class="doc-title-main">ស្ដីពី</div>
          <div class="doc-title-sub">អវត្តមានប្រចាំខែ ${KHMER_MONTHS[month - 1]} ឆ្នាំ${toKhmerNum(year)} របស់មន្ត្រីរាជការបុគ្គលិកអប់រំ</div>
          <div class="doc-ref">${escHtml(state.settings.refLaw)}</div>
        </div>
        <table class="official-table">
          <thead>
            <tr>
              <th rowspan="2">ល.រ</th>
              <th rowspan="2">អត្តលេខ</th>
              <th rowspan="2">គោត្តនាម</th>
              <th rowspan="2">នាម</th>
              <th rowspan="2">ភេទ</th>
              <th rowspan="2">តួនាទី</th>
              <th colspan="2">អវត្តមាន</th>
              <th rowspan="2">បេសកកម្ម</th>
              <th rowspan="2">មកយឺត និង<br/>ចេញមុន</th>
              <th rowspan="2">វិធានការ</th>
              <th rowspan="2">ប្រភេទ<br/>ឈប់សម្រាក</th>
              <th rowspan="2">ផ្សេងៗ</th>
            </tr>
            <tr>
              <th>មានច្បាប់</th>
              <th>គ្មានច្បាប់</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
        ${renderStandardFooter({
          scope,
          isBlank,
          leftHtml: leftFooter,
          solarDate: { year, month, day: new Date(year, month, 0).getDate() }
        })}
      `;
    }

    // 5-week detailed view (Fixed column alignment + Ref Law + Correct categories)
    const rowsHtml = staffList.map((s, idx) => {
      const agg = isBlank ? null : aggregateMonthStaff(year, month, s.id);
      const actionVal = isBlank ? '' : getReportAction(noteKey, s.id);
      return `
        <tr>
          <td class="text-center">${toKhmerNum(idx + 1)}</td>
          <td class="name-last">${escHtml(s.lastName)}</td>
          <td class="name-first">${escHtml(s.firstName)}</td>
          <td class="text-center">${escHtml(s.gender)}</td>
          <td class="text-center nowrap">${escHtml(getStaffPositionLabel(s))}</td>
          ${[1, 2, 3, 4, 5].map((w) => `
            <td class="text-center">${agg && agg.weeks[w].excused ? toKhmerNum(agg.weeks[w].excused) : ''}</td>
            <td class="text-center">${agg && agg.weeks[w].unexcused ? toKhmerNum(agg.weeks[w].unexcused) : ''}</td>
          `).join('')}
          <td class="text-center"><strong>${agg ? toKhmerNum(agg.excused) : ''}</strong></td>
          <td class="text-center"><strong>${agg ? toKhmerNum(agg.unexcused) : ''}</strong></td>
          <td class="text-center">${agg && agg.lateOrEarly ? toKhmerNum(agg.lateOrEarly) : ''}</td>
          <td>
            ${isBlank ? '' : `<input type="text" class="inline-input no-print" data-note-key="${escHtml(noteKey)}" data-action-id="${escHtml(s.id)}" value="${escHtml(actionVal)}" placeholder="វិធានការ..." />`}
            <span class="print-only-text">${escHtml(actionVal)}</span>
          </td>
          <td class="text-center">${agg ? escHtml(agg.leaveTypes) : ''}</td>
          <td class="text-center nowrap">${escHtml(s.category)}</td>
        </tr>
      `;
    }).join('');

    return `
      ${renderOfficialTopHeader()}
      <div class="doc-title-block">
        <div class="doc-title-main">របាយការណ៍ស្តីពី</div>
        <div class="doc-title-sub">អវត្តមាន និងវត្តមានសរុបប្រចាំខែ ${KHMER_MONTHS[month - 1]} ឆ្នាំ${toKhmerNum(year)} របស់មន្ត្រីរាជការស៊ីវិល</div>
        <div class="doc-ref">${escHtml(state.settings.refLaw)}</div>
      </div>
      <table class="official-table compact">
        <thead>
          <tr>
            <th rowspan="3">ល.រ</th>
            <th rowspan="3" colspan="2">គោត្តនាម និង នាម</th>
            <th rowspan="3">ភេទ</th>
            <th rowspan="3">តួនាទី</th>
            <th colspan="13">អវត្តមាន និង មកយឺត/ចេញមុន</th>
            <th rowspan="3">វិធានការ</th>
            <th rowspan="3">ប្រភេទ<br/>ឈប់សម្រាក</th>
            <th rowspan="3">ផ្សេងៗ</th>
          </tr>
          <tr>
            <th colspan="2">សប្តាហ៍ទី១</th>
            <th colspan="2">សប្តាហ៍ទី២</th>
            <th colspan="2">សប្តាហ៍ទី៣</th>
            <th colspan="2">សប្តាហ៍ទី៤</th>
            <th colspan="2">សប្តាហ៍ទី៥</th>
            <th colspan="2">សរុបរួម</th>
            <th rowspan="2">មកយឺត &amp;<br/>ចេញមុន</th>
          </tr>
          <tr>
            <th>មច្ប</th><th>អច្ប</th>
            <th>មច្ប</th><th>អច្ប</th>
            <th>មច្ប</th><th>អច្ប</th>
            <th>មច្ប</th><th>អច្ប</th>
            <th>មច្ប</th><th>អច្ប</th>
            <th>មច្ប</th><th>អច្ប</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <div style="font-size:11.5px;margin-top:8px;color:#334155;">
        <strong>កំណត់សម្គាល់អក្សរកាត់៖</strong> មច្ប = មានច្បាប់ &nbsp;|&nbsp; អច្ប = គ្មានច្បាប់
      </div>
      ${renderStandardFooter({
        scope,
        isBlank,
        twoSignatures: true,
        solarDate: { year, month, day: new Date(year, month, 0).getDate() }
      })}
    `;
  }

  function renderMonthlySheet(container, { year, month, format, scope }) {
    container.innerHTML = buildMonthlySheetHtml({ year, month, format, scope, isBlank: false });
    bindReportActionInputs(container);
  }

  // ==================== TAB 4: ANNUAL ====================
  function initAnnualControls() {
    const yEl = document.getElementById('annualYear');
    const sEl = document.getElementById('annualScope');
    yEl.value = new Date().getFullYear();
    yEl.addEventListener('change', renderAnnual);
    sEl.addEventListener('change', renderAnnual);
  }

  function renderAnnual() {
    const year = Number(document.getElementById('annualYear').value) || new Date().getFullYear();
    const scope = document.getElementById('annualScope').value;
    renderAnnualSheet(document.getElementById('annualSheet'), { year, scope });
  }

  function renderAnnualSheet(container, { year, scope }) {
    const staffList = filterStaffByScope(scope);
    const noteKey = `Y-${year}`;

    const rowsHtml = staffList.map((s, idx) => {
      let totalExc = 0;
      let totalUnexc = 0;
      let totalLate = 0;

      const monthCells = KHMER_MONTHS.map((_, mIdx) => {
        const agg = aggregateMonthStaff(year, mIdx + 1, s.id);
        totalExc += agg.excused;
        totalUnexc += agg.unexcused;
        totalLate += agg.lateOrEarly;
        return `
          <td class="text-center">${agg.excused ? toKhmerNum(agg.excused) : ''}</td>
          <td class="text-center">${agg.unexcused ? toKhmerNum(agg.unexcused) : ''}</td>
          <td class="text-center">${agg.lateOrEarly ? toKhmerNum(agg.lateOrEarly) : ''}</td>
        `;
      }).join('');

      const actionVal = getReportAction(noteKey, s.id);
      return `
        <tr>
          <td class="text-center">${toKhmerNum(idx + 1)}</td>
          <td class="name-last">${escHtml(s.lastName)}</td>
          <td class="name-first">${escHtml(s.firstName)}</td>
          <td class="text-center">${escHtml(s.gender)}</td>
          <td class="text-center nowrap">${escHtml(getStaffPositionLabel(s))}</td>
          ${monthCells}
          <td class="text-center"><strong>${toKhmerNum(totalExc)}</strong></td>
          <td class="text-center"><strong>${toKhmerNum(totalUnexc)}</strong></td>
          <td class="text-center"><strong>${toKhmerNum(totalLate)}</strong></td>
          <td>
            <input type="text" class="inline-input no-print" data-action-id="${escHtml(s.id)}" value="${escHtml(actionVal)}" placeholder="វិធានការ..." />
            <span class="print-only-text">${escHtml(actionVal)}</span>
          </td>
          <td class="text-center nowrap">${escHtml(s.category)}</td>
        </tr>
      `;
    }).join('');

    container.innerHTML = `
      ${renderOfficialTopHeader({ includeCluster: false })}
      <div class="doc-title-block">
        <div class="doc-title-main">របាយការណ៍ស្តីពី</div>
        <div class="doc-title-sub">អវត្តមាន និងវត្តមានសរុបប្រចាំឆ្នាំ${toKhmerNum(year)} របស់មន្ត្រីរាជការស៊ីវិល</div>
        <div class="doc-ref">${escHtml(state.settings.refLaw)}</div>
      </div>

      <table class="official-table compact">
        <thead>
          <tr>
            <th rowspan="3">ល.រ</th>
            <th rowspan="3" colspan="2">គោត្តនាម និង នាម</th>
            <th rowspan="3">ភេទ</th>
            <th rowspan="3">តួនាទី</th>
            <th colspan="39">អវត្តមាន និង មកយឺត/ចេញមុន</th>
            <th rowspan="3">វិធានការ</th>
            <th rowspan="3">ផ្សេងៗ</th>
          </tr>
          <tr>
            ${KHMER_MONTHS.map((m) => `<th colspan="3">${m}</th>`).join('')}
            <th colspan="3">សរុបរួម</th>
          </tr>
          <tr>
            ${Array.from({ length: 13 }).map(() => '<th>មច្ប</th><th>អច្ប</th><th>មយ<br/>ចម</th>').join('')}
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <div style="font-size:11.5px;margin-top:8px;color:#334155;">
        <strong>កំណត់សម្គាល់៖</strong> មច្ប = មានច្បាប់ &nbsp;|&nbsp; អច្ប = គ្មានច្បាប់ &nbsp;|&nbsp; មយ/ចម = មកយឺត និងចេញមុន
      </div>
      ${renderStandardFooter({ scope, twoSignatures: true, solarDate: { year, month: 12, day: 31 } })}
    `;

    container.querySelectorAll('[data-action-id]').forEach((inp) => {
      inp.addEventListener('change', () => {
        const sid = inp.getAttribute('data-action-id');
        setReportAction(noteKey, sid, inp.value);
        const span = inp.nextElementSibling;
        if (span) span.textContent = inp.value;
      });
    });
  }

  // ==================== TAB 5: PRINCIPAL ONLY ====================
  let principalView = 'daily';

  function initPrincipalControls() {
    const now = new Date();
    const dInput = document.getElementById('pDailyDate');
    const yInput = document.getElementById('pYear');
    const mSelect = document.getElementById('pMonth');
    const wSelect = document.getElementById('pWeek');
    const modeSelect = document.getElementById('pDailyMode');

    dInput.value = todayIso();
    yInput.value = now.getFullYear();
    populateMonthSelect(mSelect, now.getMonth() + 1);
    wSelect.value = String(getEffectiveDayWeek(dInput.value));

    document.querySelectorAll('#principalSubtabs .subtab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        principalView = btn.getAttribute('data-pview');
        document.querySelectorAll('#principalSubtabs .subtab-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        syncPrincipalControlVisibility();
        renderPrincipal();
      });
    });

    dInput.addEventListener('change', () => {
      const iso = dInput.value;
      wSelect.value = String(getEffectiveDayWeek(iso));
      renderPrincipal();
    });

    wSelect.addEventListener('change', () => {
      if (principalView === 'daily') {
        const iso = dInput.value;
        const d = getDayData(iso);
        d.week = Number(wSelect.value) || 1;
        d.manualWeek = true;
        saveState();
      }
      renderPrincipal();
    });

    [yInput, mSelect, modeSelect].forEach((el) => el.addEventListener('change', renderPrincipal));
    document.getElementById('pSkipSun').addEventListener('change', renderPrincipal);
    document.getElementById('pSkipHolidays').addEventListener('change', renderPrincipal);
    document.getElementById('pIncludeWeekly').addEventListener('change', renderPrincipal);
    document.getElementById('pIncludeMonthly').addEventListener('change', renderPrincipal);
    document.getElementById('pIncludeCover').addEventListener('change', renderPrincipal);
    document.getElementById('pPackMonthlyFmt').addEventListener('change', renderPrincipal);

    document.getElementById('btnPrincipalPresent').addEventListener('click', () => {
      const iso = dInput.value;
      const d = getDayData(iso);
      d.week = Number(wSelect.value) || 1;
      filterStaffByScope('principal').forEach((st) => {
        setStaffDayRecord(iso, st.id, {
          status: 'present',
          morningIn: d.records[st.id]?.morningIn || '07:00',
          morningOut: d.records[st.id]?.morningOut || '11:00',
          afternoonIn: d.records[st.id]?.afternoonIn || '13:30',
          afternoonOut: d.records[st.id]?.afternoonOut || '17:00'
        });
      });
      renderAllViews();
      showToast('បានកំណត់វត្តមាននាយកសាលាសម្រាប់ថ្ងៃនេះរួចរាល់!');
    });

    syncPrincipalControlVisibility();
  }

  function syncPrincipalControlVisibility() {
    const showDaily = principalView === 'daily';
    const showYear = principalView !== 'daily';
    const showMonth = principalView === 'weekly' || principalView === 'monthly_summary' || principalView === 'monthly_5w';
    const showWeek = principalView === 'daily' || principalView === 'weekly';

    document.querySelectorAll('#tab-principal .pctrl-daily').forEach((el) => el.classList.toggle('hidden', !showDaily));
    document.querySelectorAll('#tab-principal .pctrl-year').forEach((el) => el.classList.toggle('hidden', !showYear));
    document.querySelectorAll('#tab-principal .pctrl-month').forEach((el) => el.classList.toggle('hidden', !showMonth));
    document.querySelectorAll('#tab-principal .pctrl-week').forEach((el) => el.classList.toggle('hidden', !showWeek));
  }

  function renderPrincipal() {
    const editorWrap = document.getElementById('principalEditorWrap');
    const sheetEl = document.getElementById('principalSheet');
    const summaryEl = document.getElementById('pPackSummary');
    const iso = document.getElementById('pDailyDate').value || todayIso();
    const year = Number(document.getElementById('pYear').value) || new Date().getFullYear();
    const month = Number(document.getElementById('pMonth').value) || 1;
    const week = Number(document.getElementById('pWeek').value) || 1;
    const mode = document.getElementById('pDailyMode').value;
    const skipSun = document.getElementById('pSkipSun').checked;
    const skipHolidays = document.getElementById('pSkipHolidays').checked;
    const includeWeekly = document.getElementById('pIncludeWeekly').checked;
    const includeMonthly = document.getElementById('pIncludeMonthly').checked;
    const includeCover = document.getElementById('pIncludeCover').checked;
    const monthlyFmt = document.getElementById('pPackMonthlyFmt').value || 'detailed5w';

    const isDailyView = principalView === 'daily';
    const isMonthMode = isDailyView && (mode === 'month_blank' || mode === 'month_filled' || mode === 'pack_blank' || mode === 'pack_filled');

    document.getElementById('pSkipSunWrap').classList.toggle('hidden', !isMonthMode);
    document.getElementById('pSkipHolidaysWrap').classList.toggle('hidden', !isMonthMode);
    document.getElementById('pIncludeWeeklyWrap').classList.toggle('hidden', !isMonthMode);
    document.getElementById('pIncludeMonthlyWrap').classList.toggle('hidden', !isMonthMode);
    document.getElementById('pIncludeCoverWrap').classList.toggle('hidden', !isMonthMode);
    document.getElementById('pPackFmtWrap').classList.toggle('hidden', !(isMonthMode && includeMonthly));

    if (isDailyView) {
      const pList = filterStaffByScope('principal');
      renderDailyQuickStats(document.getElementById('pQuickStats'), iso, pList);
      if (mode === 'edit') {
        renderDailyEditor(editorWrap, {
          iso,
          week,
          scope: 'principal',
          onUpdate: () => {
            renderAllViews();
          }
        });
      } else {
        editorWrap.classList.add('hidden');
      }
      renderDailyPrintArea(sheetEl, {
        iso,
        week,
        scope: 'principal',
        mode,
        skipSun,
        skipHolidays,
        includeWeekly,
        includeMonthly,
        includeCover,
        monthlyFmt,
        summaryEl
      });
    } else {
      editorWrap.classList.add('hidden');
      sheetEl.classList.remove('has-month-pages');
      renderPackSummaryBanner(summaryEl, null);
      if (principalView === 'weekly') {
        renderWeeklySheet(sheetEl, { year, month, week, scope: 'principal' });
      } else if (principalView === 'monthly_summary') {
        renderMonthlySheet(sheetEl, { year, month, format: 'summary', scope: 'principal' });
      } else if (principalView === 'monthly_5w') {
        renderMonthlySheet(sheetEl, { year, month, format: 'detailed5w', scope: 'principal' });
      } else {
        renderAnnualSheet(sheetEl, { year, scope: 'principal' });
      }
    }
  }

  // ==================== TAB 6: STAFF MASTER ====================
  function initStaffControls() {
    const formCard = document.getElementById('staffFormCard');
    const form = document.getElementById('staffForm');

    document.getElementById('btnAddStaff').addEventListener('click', () => {
      document.getElementById('staffFormTitle').textContent = 'បន្ថែមបុគ្គលិកថ្មី';
      document.getElementById('editStaffId').value = '';
      form.reset();
      formCard.classList.remove('hidden');
      formCard.scrollIntoView({ behavior: 'smooth' });
    });

    document.getElementById('btnCancelStaff').addEventListener('click', () => {
      formCard.classList.add('hidden');
      form.reset();
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const editId = document.getElementById('editStaffId').value;
      const item = {
        id: editId || `s_${Date.now()}`,
        code: document.getElementById('sfCode').value.trim(),
        lastName: document.getElementById('sfLastName').value.trim(),
        firstName: document.getElementById('sfFirstName').value.trim(),
        gender: document.getElementById('sfGender').value,
        dob: document.getElementById('sfDob').value.trim(),
        role: document.getElementById('sfRole').value.trim(),
        duty: document.getElementById('sfDuty').value.trim(),
        category: document.getElementById('sfCategory').value,
        isPrincipal: document.getElementById('sfIsPrincipal').checked
      };

      if (editId) {
        const idx = state.staff.findIndex((s) => s.id === editId);
        if (idx >= 0) state.staff[idx] = item;
        showToast('បានកែប្រែព័ត៌មានបុគ្គលិករួចរាល់!');
      } else {
        state.staff.push(item);
        showToast('បានបន្ថែមបុគ្គលិកថ្មីរួចរាល់!');
      }
      saveState();
      formCard.classList.add('hidden');
      form.reset();
      renderAllViews();
    });
  }

  function renderStaffSheet() {
    const container = document.getElementById('staffSheet');
    container.innerHTML = `
      ${renderOfficialTopHeader()}
      <div class="doc-title-block">
        <div class="doc-title-main">បញ្ជីឈ្មោះមន្ត្រីរាជការ និងបុគ្គលិកអប់រំ</div>
        <div class="doc-ref">${escHtml(state.settings.refLaw)}</div>
      </div>

      <table class="official-table">
        <thead>
          <tr>
            <th>ល.រ</th>
            <th>អត្តលេខ</th>
            <th>គោត្តនាម</th>
            <th>នាម</th>
            <th>ភេទ</th>
            <th>ថ្ងៃខែឆ្នាំកំណើត</th>
            <th>តួនាទី</th>
            <th>ភារកិច្ច</th>
            <th>ប្រភេទមន្ត្រី</th>
            <th class="no-print">សកម្មភាព</th>
          </tr>
        </thead>
        <tbody>
          ${state.staff.map((s, idx) => `
            <tr>
              <td class="text-center">${toKhmerNum(idx + 1)}</td>
              <td class="text-center">${escHtml(s.code)}</td>
              <td class="text-center">${escHtml(s.lastName)}</td>
              <td class="text-center">${escHtml(s.firstName)}</td>
              <td class="text-center">${escHtml(s.gender)}</td>
              <td class="text-center">${escHtml(s.dob)}</td>
              <td class="text-center">${escHtml(s.role)}</td>
              <td class="text-center">${escHtml(s.duty)}</td>
              <td class="text-center">${categoryBadge(s.category)}</td>
              <td class="text-center nowrap no-print">
                <button class="btn btn-outline btn-sm" data-edit-staff="${escHtml(s.id)}">✏️ កែ</button>
                <button class="btn btn-outline btn-sm" data-move-up="${idx}" ${idx === 0 ? 'disabled' : ''}>↑</button>
                <button class="btn btn-outline btn-sm" data-move-down="${idx}" ${idx === state.staff.length - 1 ? 'disabled' : ''}>↓</button>
                <button class="btn btn-danger btn-sm" data-del-staff="${escHtml(s.id)}">🗑️</button>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
      ${renderStandardFooter({
        scope: 'all',
        leftHtml: `<div>សរុបបុគ្គលិកទាំងអស់ ៖ <strong>${toKhmerNum(state.staff.length)}</strong> នាក់</div>`
      })}
    `;

    container.querySelectorAll('[data-edit-staff]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-edit-staff');
        const st = state.staff.find((x) => x.id === id);
        if (!st) return;
        document.getElementById('staffFormTitle').textContent = `កែប្រែព័ត៌មាន៖ ${st.lastName} ${st.firstName}`;
        document.getElementById('editStaffId').value = st.id;
        document.getElementById('sfCode').value = st.code || '';
        document.getElementById('sfLastName').value = st.lastName || '';
        document.getElementById('sfFirstName').value = st.firstName || '';
        document.getElementById('sfGender').value = st.gender || 'ប្រុស';
        document.getElementById('sfDob').value = st.dob || '';
        document.getElementById('sfRole').value = st.role || '';
        document.getElementById('sfDuty').value = st.duty || '';
        document.getElementById('sfCategory').value = st.category || 'ក្របខណ្ឌ';
        document.getElementById('sfIsPrincipal').checked = Boolean(st.isPrincipal);
        const card = document.getElementById('staffFormCard');
        card.classList.remove('hidden');
        card.scrollIntoView({ behavior: 'smooth' });
      });
    });

    container.querySelectorAll('[data-del-staff]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-del-staff');
        const st = state.staff.find((x) => x.id === id);
        if (!st) return;
        if (!confirm(`តើអ្នកពិតជាចង់លុបឈ្មោះ «${st.lastName} ${st.firstName}» ចេញពីបញ្ជីមែនទេ?`)) return;
        state.staff = state.staff.filter((x) => x.id !== id);
        saveState();
        renderAllViews();
        showToast('បានលុបឈ្មោះចេញពីបញ្ជីរួចរាល់');
      });
    });

    container.querySelectorAll('[data-move-up]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.getAttribute('data-move-up'));
        if (i <= 0) return;
        [state.staff[i - 1], state.staff[i]] = [state.staff[i], state.staff[i - 1]];
        saveState();
        renderAllViews();
      });
    });

    container.querySelectorAll('[data-move-down]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.getAttribute('data-move-down'));
        if (i >= state.staff.length - 1) return;
        [state.staff[i], state.staff[i + 1]] = [state.staff[i + 1], state.staff[i]];
        saveState();
        renderAllViews();
      });
    });
  }

  // ==================== TAB 7: SETTINGS ====================
  function initSettingsControls() {
    fillSettingsForm();
    document.getElementById('settingsForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const schoolVal = document.getElementById('setSchool').value.trim() || DEFAULT_SETTINGS.school;
      state.settings = {
        ...state.settings,
        district: document.getElementById('setDistrict').value.trim(),
        cluster: document.getElementById('setCluster').value.trim(),
        school: schoolVal,
        location: document.getElementById('setLocation').value.trim(),
        refLaw: document.getElementById('setRefLaw').value.trim() || DEFAULT_SETTINGS.refLaw,
        buddhistYear: document.getElementById('setBuddhistYear').value.trim() || DEFAULT_SETTINGS.buddhistYear,
        principalTitle: document.getElementById('setPrincipalTitle').value.trim() || DEFAULT_SETTINGS.principalTitle,
        principalName: document.getElementById('setPrincipalName').value.trim(),
        schoolSigTitle: document.getElementById('setSchoolSigTitle').value.trim(),
        schoolSigName: document.getElementById('setSchoolSigName').value.trim(),
        schoolSigLocation: document.getElementById('setSchoolSigLocation').value.trim(),
        schoolSigScope: document.getElementById('setSchoolSigScope').value || 'both',
        preparerName: document.getElementById('setPreparerName').value.trim()
      };
      saveState();
      renderAllViews();
      showToast('បានរក្សាទុកការកំណត់សាលារួចរាល់!');
    });

    document.getElementById('btnResetDemo').addEventListener('click', () => {
      const msg = 'តើអ្នកពិតជាចង់ស្ដារទិន្នន័យដើមឡើងវិញមែនទេ? ទិន្នន័យវត្តមានដែលបានកត់ត្រានឹងត្រូវលុប។';
      if (!confirm(msg)) return;
      state = {
        settings: clone(DEFAULT_SETTINGS),
        staff: clone(DEFAULT_STAFF),
        days: {},
        reportNotes: {},
        customHolidays: {},
        disabledHolidays: {}
      };
      saveState();
      fillSettingsForm();
      renderAllViews();
      showToast('បានស្ដារទិន្នន័យដើមរួចរាល់');
    });

    initSignatureStampManager();
    initHolidayManager();
  }

  function processSignatureOrStampFile(file, opts = {}) {
    const maxDim = opts.maxDim || 460;
    const autoTransparent = opts.autoTransparent !== false;
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('មិនអាចអានឯកសាររូបភាពបានទេ'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('ទម្រង់រូបភាពមិនត្រឹមត្រូវ'));
        img.onload = () => {
          const ratio = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
          const w = Math.max(1, Math.round((img.width || 1) * ratio));
          const h = Math.max(1, Math.round((img.height || 1) * ratio));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);

          if (autoTransparent) {
            const imgData = ctx.getImageData(0, 0, w, h);
            const px = imgData.data;
            for (let i = 0; i < px.length; i += 4) {
              const r = px[i];
              const g = px[i + 1];
              const b = px[i + 2];
              const a = px[i + 3];
              if (a === 0) continue;
              const minC = Math.min(r, g, b);
              const maxC = Math.max(r, g, b);
              // Knock out bright neutral/white paper while keeping colored ink or dark strokes intact
              if (minC > 228 && (maxC - minC) < 35) {
                px[i + 3] = 0;
              } else if (minC > 195 && (maxC - minC) < 30) {
                const fade = Math.round(((228 - minC) / 33) * a);
                px[i + 3] = Math.max(0, Math.min(a, fade));
              }
            }
            ctx.putImageData(imgData, 0, 0);
          }

          // Crop empty transparent border around ink so sizing/centering stays tight
          const cropped = ctx.getImageData(0, 0, w, h);
          const cp = cropped.data;
          let minX = w, minY = h, maxX = -1, maxY = -1;
          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              if (cp[(y * w + x) * 4 + 3] > 12) {
                if (x < minX) minX = x;
                if (y < minY) minY = y;
                if (x > maxX) maxX = x;
                if (y > maxY) maxY = y;
              }
            }
          }
          if (maxX >= minX && maxY >= minY) {
            const pad = 3;
            const sx = Math.max(0, minX - pad);
            const sy = Math.max(0, minY - pad);
            const sw = Math.min(w - sx, maxX - minX + 1 + pad * 2);
            const sh = Math.min(h - sy, maxY - minY + 1 + pad * 2);
            const outCanvas = document.createElement('canvas');
            outCanvas.width = sw;
            outCanvas.height = sh;
            outCanvas.getContext('2d').drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);
            resolve(outCanvas.toDataURL('image/png'));
            return;
          }

          resolve(canvas.toDataURL('image/png'));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function syncSignatureCssVars() {
    const s = state.settings;
    const stampSize = Number(s.stampSize) || 104;
    const stampX = s.stampX !== undefined ? Number(s.stampX) : 16;
    const stampY = s.stampY !== undefined ? Number(s.stampY) : 52;
    const sigSize = Number(s.sigSize) || 54;
    const sigX = s.sigX !== undefined ? Number(s.sigX) : 0;
    const sigY = s.sigY !== undefined ? Number(s.sigY) : 2;
    const nameFont = s.nameFont || DEFAULT_SETTINGS.nameFont;
    const nameColor = s.nameColor || '#0f172a';
    const nameSize = Number(s.nameSize) || 13.5;
    const nameWeight = s.nameBold === false ? '400' : '700';
    const nameX = s.nameX !== undefined ? Number(s.nameX) : 0;
    const nameY = s.nameY !== undefined ? Number(s.nameY) : 0;
    const prepSigSize = Number(s.prepSigSize) || 48;
    const prepSigX = s.prepSigX !== undefined ? Number(s.prepSigX) : 0;
    const prepSigY = s.prepSigY !== undefined ? Number(s.prepSigY) : 0;
    const prepNameX = s.prepNameX !== undefined ? Number(s.prepNameX) : 0;
    const prepNameY = s.prepNameY !== undefined ? Number(s.prepNameY) : 0;
    const root = document.documentElement.style;
    root.setProperty('--stamp-size', `${stampSize}px`);
    root.setProperty('--stamp-x', `${stampX}%`);
    root.setProperty('--stamp-y', `${stampY}%`);
    root.setProperty('--sig-size', `${sigSize}px`);
    root.setProperty('--sig-x', `${sigX}px`);
    root.setProperty('--sig-y', `${sigY}px`);
    root.setProperty('--name-font', nameFont);
    root.setProperty('--name-color', nameColor);
    root.setProperty('--name-size', `${nameSize}px`);
    root.setProperty('--name-weight', nameWeight);
    root.setProperty('--name-x', `${nameX}px`);
    root.setProperty('--name-y', `${nameY}px`);
    root.setProperty('--prep-sig-size', `${prepSigSize}px`);
    root.setProperty('--prep-sig-x', `${prepSigX}px`);
    root.setProperty('--prep-sig-y', `${prepSigY}px`);
    root.setProperty('--prep-name-x', `${prepNameX}px`);
    root.setProperty('--prep-name-y', `${prepNameY}px`);
  }

  function renderSignatureStampUI() {
    syncSignatureCssVars();
    const s = state.settings;
    const bindPreview = (elId, imgUrl, emptyText) => {
      const box = document.getElementById(elId);
      if (!box) return;
      box.innerHTML = imgUrl
        ? `<img src="${escHtml(imgUrl)}" alt="${escHtml(emptyText)}" />`
        : `<span class="muted-label">${escHtml(emptyText)}</span>`;
    };
    bindPreview('prevPrincipalSig', s.principalSigImg, 'មិនទាន់មានហត្ថលេខា');
    bindPreview('prevSchoolStamp', s.schoolStampImg, 'មិនទាន់មានត្រាសាលា');
    bindPreview('prevPreparerSig', s.preparerSigImg, 'មិនទាន់មានហត្ថលេខា');

    const chkShow = document.getElementById('chkShowSigStamp');
    const chkBlank = document.getElementById('chkSigOnBlank');
    const chkOverride = document.getElementById('chkStampOnSchoolSig');
    const chkNameBold = document.getElementById('chkNameBold');
    const selNamePos = document.getElementById('selNamePosition');
    const selNameFont = document.getElementById('selNameFont');
    const inpNameColor = document.getElementById('inpNameColor');
    const selPrepNamePos = document.getElementById('selPrepNamePos');
    if (chkShow) chkShow.checked = s.showSigStamp !== false;
    if (chkBlank) chkBlank.checked = s.sigOnBlank !== false;
    if (chkOverride) chkOverride.checked = Boolean(s.stampOnSchoolSig);
    if (chkNameBold) chkNameBold.checked = s.nameBold !== false;
    if (selNamePos) selNamePos.value = s.namePosition || 'beside';
    if (selNameFont) selNameFont.value = s.nameFont || DEFAULT_SETTINGS.nameFont;
    if (inpNameColor) inpNameColor.value = s.nameColor || '#0f172a';
    if (selPrepNamePos) selPrepNamePos.value = s.prepNamePosition || 'below';

    const sliderDefs = [
      ['rangeStampSize', 'lblStampSize', Number(s.stampSize) || 104, 'px'],
      ['rangeStampX', 'lblStampX', s.stampX !== undefined ? Number(s.stampX) : 16, '%'],
      ['rangeStampY', 'lblStampY', s.stampY !== undefined ? Number(s.stampY) : 52, '%'],
      ['rangeSigSize', 'lblSigSize', Number(s.sigSize) || 54, 'px'],
      ['rangeSigX', 'lblSigX', s.sigX !== undefined ? Number(s.sigX) : 0, 'px'],
      ['rangeSigY', 'lblSigY', s.sigY !== undefined ? Number(s.sigY) : 2, 'px'],
      ['rangeNameSize', 'lblNameSize', Number(s.nameSize) || 13.5, 'px'],
      ['rangeNameX', 'lblNameX', s.nameX !== undefined ? Number(s.nameX) : 0, 'px'],
      ['rangeNameY', 'lblNameY', s.nameY !== undefined ? Number(s.nameY) : 0, 'px'],
      ['rangePrepSigSize', 'lblPrepSigSize', Number(s.prepSigSize) || 48, 'px'],
      ['rangePrepSigX', 'lblPrepSigX', s.prepSigX !== undefined ? Number(s.prepSigX) : 0, 'px'],
      ['rangePrepSigY', 'lblPrepSigY', s.prepSigY !== undefined ? Number(s.prepSigY) : 0, 'px'],
      ['rangePrepNameX', 'lblPrepNameX', s.prepNameX !== undefined ? Number(s.prepNameX) : 0, 'px'],
      ['rangePrepNameY', 'lblPrepNameY', s.prepNameY !== undefined ? Number(s.prepNameY) : 0, 'px']
    ];
    sliderDefs.forEach(([elId, lblId, val, unit]) => {
      const el = document.getElementById(elId);
      const lbl = document.getElementById(lblId);
      if (el) el.value = val;
      if (lbl) lbl.textContent = `${val}${unit}`;
    });

    const stage = document.getElementById('sigFooterLivePreview');
    if (stage) {
      const parsed = parseIsoDate(todayIso());
      const lunar = parsed ? getKhmerLunarInfo(parsed.year, parsed.month, parsed.day).fullLine : '';
      const solar = parsed
        ? `${escHtml(s.location || 'ជំនីក')}. ថ្ងៃទី${toKhmerNum(parsed.day)} ខែ${KHMER_MONTHS[parsed.month - 1]} ឆ្នាំ${toKhmerNum(parsed.year)}`
        : '';
      const showMaster = s.showSigStamp !== false;
      const sigHtml = buildPrincipalSigBlockHtml(
        { title: s.principalTitle || 'នាយកសាលា', name: s.principalName || 'ជា ង៉ែត' },
        {
          showPrincipalSig: showMaster && Boolean(s.principalSigImg),
          showStamp: showMaster && Boolean(s.schoolStampImg)
        }
      );
      const prepHtml = buildPreparerSigBlockHtml(showMaster && Boolean(s.preparerSigImg));
      stage.innerHTML = `
        <div class="doc-footer-three">
          <div class="doc-footer-right">
            <div style="font-weight:700;">បានឃើញ និង ឯកភាព</div>
            <div>${escHtml(lunar)}</div>
            <div>${solar}</div>
            ${sigHtml}
          </div>
          <div class="doc-footer-right">
            <div>${escHtml(lunar)}</div>
            <div>${solar}</div>
            ${prepHtml}
          </div>
        </div>
      `;
    }
  }

  function initSignatureStampManager() {
    const slots = [
      { inputId: 'inputPrincipalSig', clearId: 'btnClearPrincipalSig', key: 'principalSigImg', label: 'ហត្ថលេខានាយកសាលា' },
      { inputId: 'inputSchoolStamp', clearId: 'btnClearSchoolStamp', key: 'schoolStampImg', label: 'ត្រាសាលា' },
      { inputId: 'inputPreparerSig', clearId: 'btnClearPreparerSig', key: 'preparerSigImg', label: 'ហត្ថលេខាអ្នកធ្វើតារាង' }
    ];

    slots.forEach(({ inputId, clearId, key, label }) => {
      const inp = document.getElementById(inputId);
      const clr = document.getElementById(clearId);
      if (inp) {
        inp.addEventListener('change', async (e) => {
          const file = e.target.files && e.target.files[0];
          if (!file) return;
          const autoTrans = document.getElementById('chkAutoTransparent')?.checked !== false;
          try {
            const dataUrl = await processSignatureOrStampFile(file, { maxDim: 460, autoTransparent: autoTrans });
            state.settings[key] = dataUrl;
            saveState();
            renderAllViews();
            showToast(`បានបញ្ចូល ${label} រួចរាល់!`);
          } catch (err) {
            showToast(err.message || 'មិនអាចបញ្ចូលរូបភាពបានទេ');
          }
          e.target.value = '';
        });
      }
      if (clr) {
        clr.addEventListener('click', () => {
          state.settings[key] = '';
          saveState();
          renderAllViews();
          showToast(`បានលុប ${label} ចេញរួចរាល់`);
        });
      }
    });

    const wireChk = (elId, key) => {
      const el = document.getElementById(elId);
      if (!el) return;
      el.addEventListener('change', () => {
        state.settings[key] = Boolean(el.checked);
        saveState();
        renderAllViews();
      });
    };
    wireChk('chkShowSigStamp', 'showSigStamp');
    wireChk('chkSigOnBlank', 'sigOnBlank');
    wireChk('chkStampOnSchoolSig', 'stampOnSchoolSig');
    wireChk('chkNameBold', 'nameBold');

    const selNamePos = document.getElementById('selNamePosition');
    if (selNamePos) {
      selNamePos.addEventListener('change', () => {
        state.settings.namePosition = selNamePos.value || 'beside';
        saveState();
        renderAllViews();
      });
    }

    const selPrepNamePos = document.getElementById('selPrepNamePos');
    if (selPrepNamePos) {
      selPrepNamePos.addEventListener('change', () => {
        state.settings.prepNamePosition = selPrepNamePos.value || 'below';
        saveState();
        renderAllViews();
      });
    }

    const selNameFont = document.getElementById('selNameFont');
    if (selNameFont) {
      selNameFont.addEventListener('change', () => {
        state.settings.nameFont = selNameFont.value || DEFAULT_SETTINGS.nameFont;
        saveState();
        syncSignatureCssVars();
      });
    }

    const inpNameColor = document.getElementById('inpNameColor');
    if (inpNameColor) {
      inpNameColor.addEventListener('input', () => {
        state.settings.nameColor = inpNameColor.value || '#0f172a';
        syncSignatureCssVars();
      });
      inpNameColor.addEventListener('change', () => {
        saveState();
      });
    }

    document.querySelectorAll('[data-name-color]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const col = btn.getAttribute('data-name-color');
        state.settings.nameColor = col;
        if (inpNameColor) inpNameColor.value = col;
        saveState();
        syncSignatureCssVars();
      });
    });

    const wireRange = (elId, lblId, key, unit) => {
      const el = document.getElementById(elId);
      const lbl = document.getElementById(lblId);
      if (!el) return;
      el.addEventListener('input', () => {
        const val = Number(el.value);
        state.settings[key] = val;
        if (lbl) lbl.textContent = `${val}${unit}`;
        syncSignatureCssVars();
      });
      el.addEventListener('change', () => {
        saveState();
      });
    };
    wireRange('rangeStampSize', 'lblStampSize', 'stampSize', 'px');
    wireRange('rangeStampX', 'lblStampX', 'stampX', '%');
    wireRange('rangeStampY', 'lblStampY', 'stampY', '%');
    wireRange('rangeSigSize', 'lblSigSize', 'sigSize', 'px');
    wireRange('rangeSigX', 'lblSigX', 'sigX', 'px');
    wireRange('rangeSigY', 'lblSigY', 'sigY', 'px');
    wireRange('rangeNameSize', 'lblNameSize', 'nameSize', 'px');
    wireRange('rangeNameX', 'lblNameX', 'nameX', 'px');
    wireRange('rangeNameY', 'lblNameY', 'nameY', 'px');
    wireRange('rangePrepSigSize', 'lblPrepSigSize', 'prepSigSize', 'px');
    wireRange('rangePrepSigX', 'lblPrepSigX', 'prepSigX', 'px');
    wireRange('rangePrepSigY', 'lblPrepSigY', 'prepSigY', 'px');
    wireRange('rangePrepNameX', 'lblPrepNameX', 'prepNameX', 'px');
    wireRange('rangePrepNameY', 'lblPrepNameY', 'prepNameY', 'px');

    const resetBtn = document.getElementById('btnResetSigPositions');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        state.settings.stampSize = 104;
        state.settings.stampX = 16;
        state.settings.stampY = 52;
        state.settings.sigSize = 54;
        state.settings.sigX = 0;
        state.settings.sigY = 2;
        state.settings.namePosition = 'beside';
        state.settings.nameFont = DEFAULT_SETTINGS.nameFont;
        state.settings.nameColor = '#0f172a';
        state.settings.nameSize = 13.5;
        state.settings.nameBold = true;
        state.settings.nameX = 0;
        state.settings.nameY = 0;
        state.settings.prepSigSize = 48;
        state.settings.prepSigX = 0;
        state.settings.prepSigY = 0;
        state.settings.prepNamePosition = 'below';
        state.settings.prepNameX = 0;
        state.settings.prepNameY = 0;
        saveState();
        renderAllViews();
        showToast('បានកំណត់ទីតាំងត្រា និងហត្ថលេខាទៅដើមវិញរួចរាល់!');
      });
    }

    renderSignatureStampUI();
  }

  function initHolidayManager() {
    const yearInput = document.getElementById('holYear');
    const dateInput = document.getElementById('holNewDate');
    const nameInput = document.getElementById('holNewName');
    const addBtn = document.getElementById('btnAddCustomHoliday');
    if (!yearInput || !dateInput || !nameInput || !addBtn) return;

    yearInput.value = new Date().getFullYear();
    dateInput.value = todayIso();

    yearInput.addEventListener('change', renderHolidayManager);
    addBtn.addEventListener('click', () => {
      const iso = dateInput.value;
      const name = nameInput.value.trim();
      if (!parseIsoDate(iso) || !name) {
        showToast('សូមជ្រើសរើសកាលបរិច្ឆេទ និងបញ្ចូលឈ្មោះថ្ងៃឈប់សម្រាក!');
        return;
      }
      if (!state.customHolidays || typeof state.customHolidays !== 'object') state.customHolidays = {};
      if (!state.disabledHolidays || typeof state.disabledHolidays !== 'object') state.disabledHolidays = {};
      state.customHolidays[iso] = name;
      delete state.disabledHolidays[iso];
      saveState();
      yearInput.value = iso.slice(0, 4);
      nameInput.value = '';
      renderAllViews();
      showToast(`បានបន្ថែមថ្ងៃឈប់សម្រាក «${name}» (${iso}) រួចរាល់!`);
    });
  }

  function renderHolidayManager() {
    const wrap = document.getElementById('holidayListWrap');
    const yearInput = document.getElementById('holYear');
    if (!wrap || !yearInput) return;
    const year = Number(yearInput.value) || new Date().getFullYear();
    const builtin = getBuiltinHolidaysForYear(year);
    const customMap = state.customHolidays || {};
    const disabledMap = state.disabledHolidays || {};

    const isoSet = new Set(Object.keys(builtin));
    Object.keys(customMap).forEach((iso) => {
      if (iso.startsWith(`${year}-`)) isoSet.add(iso);
    });

    const sortedIsos = Array.from(isoSet).sort();
    const noteHtml = !YEARLY_MOVABLE_HOLIDAYS[year]
      ? `<div style="grid-column:1/-1;font-size:12px;color:#92400e;background:#fffbeb;padding:8px 10px;border-radius:8px;border:1px solid #fde68a;">ℹ️ សម្រាប់ឆ្នាំ ${toKhmerNum(year)} បង្ហាញថ្ងៃបុណ្យថេរប្រចាំឆ្នាំ។ បងអាចបន្ថែមថ្ងៃបុណ្យចល័ត (ពិសាខបូជា ច្រត់ព្រះនង្គ័ល ភ្ជុំបិណ្ឌ អុំទូក ឬវិស្សមកាល) តាមប្រអប់ខាងលើបាន។</div>`
      : '';

    wrap.innerHTML = noteHtml + sortedIsos.map((iso) => {
      const p = parseIsoDate(iso);
      const isCustom = Boolean(customMap[iso]);
      const name = customMap[iso] || builtin[iso] || '';
      const isDisabled = Boolean(disabledMap[iso]);
      const dateLabel = p ? `ទី${toKhmerNum(p.day)} ${KHMER_MONTHS[p.month - 1]}` : iso;
      return `
        <div class="holiday-item ${isDisabled ? 'is-disabled' : ''}">
          <label>
            <input type="checkbox" data-hol-toggle="${escHtml(iso)}" ${isDisabled ? '' : 'checked'} />
            <span>
              <strong>${dateLabel}</strong> — ${escHtml(name)}
              ${isCustom ? ' <small style="color:#0f766e;">(ផ្ទាល់ខ្លួន)</small>' : ''}
            </span>
          </label>
          ${isCustom ? `<button type="button" class="btn btn-danger btn-sm" data-hol-del="${escHtml(iso)}" title="លុប">🗑️</button>` : ''}
        </div>
      `;
    }).join('');

    wrap.querySelectorAll('[data-hol-toggle]').forEach((chk) => {
      chk.addEventListener('change', () => {
        const iso = chk.getAttribute('data-hol-toggle');
        if (!state.disabledHolidays || typeof state.disabledHolidays !== 'object') state.disabledHolidays = {};
        if (chk.checked) {
          delete state.disabledHolidays[iso];
        } else {
          state.disabledHolidays[iso] = true;
        }
        saveState();
        renderAllViews();
      });
    });

    wrap.querySelectorAll('[data-hol-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const iso = btn.getAttribute('data-hol-del');
        if (state.customHolidays) delete state.customHolidays[iso];
        saveState();
        renderAllViews();
        showToast('បានលុបថ្ងៃឈប់សម្រាកផ្ទាល់ខ្លួនរួចរាល់');
      });
    });
  }

  function fillSettingsForm() {
    const s = state.settings;
    document.getElementById('setDistrict').value = s.district || '';
    document.getElementById('setCluster').value = s.cluster || '';
    document.getElementById('setSchool').value = s.school || '';
    document.getElementById('setLocation').value = s.location || '';
    document.getElementById('setRefLaw').value = s.refLaw || '';
    document.getElementById('setBuddhistYear').value = s.buddhistYear || '';
    document.getElementById('setPrincipalTitle').value = s.principalTitle || '';
    document.getElementById('setPrincipalName').value = s.principalName || '';
    document.getElementById('setSchoolSigTitle').value = s.schoolSigTitle || '';
    document.getElementById('setSchoolSigName').value = s.schoolSigName || '';
    document.getElementById('setSchoolSigLocation').value = s.schoolSigLocation || '';
    document.getElementById('setSchoolSigScope').value = s.schoolSigScope || 'both';
    document.getElementById('setPreparerName').value = s.preparerName || '';
  }

  function updateHeaderBranding() {
    const s = state.settings;
    document.getElementById('topSchoolSubtitle').textContent =
      `${s.school} • ${s.cluster ? s.cluster + ' • ' : ''}${s.district} (ដំណើរការ Offline ១០០%)`;

    const allCount = state.staff.length;
    const pCount = state.staff.filter((x) => x.isPrincipal).length;
    const tCount = allCount - pCount;
    const dailyScope = document.getElementById('dailyScope');
    if (dailyScope) {
      Array.from(dailyScope.options).forEach((opt) => {
        if (opt.value === 'all') opt.textContent = `មន្ត្រី និងបុគ្គលិកទាំងអស់ (${toKhmerNum(allCount)} នាក់)`;
        if (opt.value === 'teachers') opt.textContent = `តែគ្រូបង្រៀន និងនាយករង (${toKhmerNum(tCount)} នាក់)`;
        if (opt.value === 'principal') opt.textContent = `តែនាយកសាលា (${toKhmerNum(pCount)} នាក់)`;
      });
    }
  }

  // ==================== TAB 8: BOOK COVER ====================
  function getAutoAcademicYear(year, month1to12) {
    const startYear = month1to12 >= 10 ? year : year - 1;
    return `${toKhmerNum(startYear)} - ${toKhmerNum(startYear + 1)}`;
  }

  function syncCoverCssVars() {
    const s = state.settings;
    const root = document.documentElement.style;
    root.setProperty('--cover-school-color', s.coverSchoolColor || '#7030A0');
    root.setProperty('--cover-title-color', s.coverTitleColor || '#e11d48');
    const op = s.coverEmblemOpacity !== undefined ? Number(s.coverEmblemOpacity) : 0.55;
    root.setProperty('--cover-emblem-opacity', String(op));
  }

  function buildBookCoverHtml({ year, month, scope = 'teachers', customTitle = '' } = {}) {
    syncCoverCssVars();
    const s = state.settings;
    const mIdx = Math.min(12, Math.max(1, Number(month) || 1)) - 1;
    const monthName = KHMER_MONTHS[mIdx];
    const yr = Number(year) || new Date().getFullYear();
    const acad = (s.coverAcademicYear && s.coverAcademicYear.trim())
      ? s.coverAcademicYear.trim()
      : getAutoAcademicYear(yr, mIdx + 1);

    const ministry = s.coverMinistry || DEFAULT_SETTINGS.coverMinistry;
    const dept = s.coverDept || DEFAULT_SETTINGS.coverDept;
    const office = s.coverOffice || DEFAULT_SETTINGS.coverOffice;

    let mainTitle = `បញ្ជីវត្តមានគ្រូ ប្រចាំខែ ${monthName}`;
    if (scope === 'principal') {
      mainTitle = `បញ្ជីវត្តមាននាយកសាលា ប្រចាំខែ ${monthName}`;
    } else if (scope === 'all') {
      mainTitle = `បញ្ជីវត្តមានបុគ្គលិកអប់រំ ប្រចាំខែ ${monthName}`;
    }
    const overrideText = (customTitle || (scope === 'custom' ? s.coverCustomTitle : s.coverCustomTitle) || '').trim();
    if (overrideText) {
      mainTitle = overrideText.replace(/\{month\}/g, monthName).replace(/\{year\}/g, toKhmerNum(yr));
    }

    const acadStyle = s.coverAcadStyle === 'plain' ? 'cover-academic-year is-plain' : 'cover-academic-year';
    const acadHtml = `<div class="${acadStyle}">ឆ្នាំសិក្សា ៖ ${escHtml(acad)}</div>`;
    const acadBottom = (s.coverAcadPos || 'bottom') !== 'top';

    return `
      <div class="book-cover-page">
        <img src="cover_frame.png" class="cover-frame-bg" alt="" />
        <img src="cover_emblem.png" class="cover-emblem-bg" alt="" />
        <div class="cover-inner">
          <div class="cover-kingdom-block">
            <div class="cover-kingdom-title">ព្រះរាជាណាចក្រកម្ពុជា</div>
            <div class="cover-motto-title">ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
            <div class="cover-ornament-line">──────────</div>
          </div>

          <div class="cover-ministry-block">
            <div>${escHtml(ministry)}</div>
            <div>${escHtml(dept)}</div>
            <div>${escHtml(office)}</div>
          </div>

          <div class="cover-hero-block">
            ${!acadBottom ? acadHtml : ''}
            <div class="cover-school-name">${escHtml(s.school)}</div>
            <div class="cover-main-title">${escHtml(mainTitle)}</div>
            ${acadBottom ? acadHtml : ''}
            ${s.coverShowYear ? `<div class="cover-sub-year">ឆ្នាំ ${toKhmerNum(yr)}</div>` : ''}
          </div>
        </div>
      </div>
    `;
  }

  function initCoverControls() {
    const yEl = document.getElementById('coverYear');
    const mEl = document.getElementById('coverMonth');
    const scEl = document.getElementById('coverScope');
    const acEl = document.getElementById('coverAcademicYear');
    const minEl = document.getElementById('coverMinistry');
    const depEl = document.getElementById('coverDept');
    const offEl = document.getElementById('coverOffice');
    const titEl = document.getElementById('coverCustomTitle');
    const colSchEl = document.getElementById('coverSchoolColor');
    const colTitEl = document.getElementById('coverTitleColor');
    const opEl = document.getElementById('coverEmblemOpacity');
    const lblOp = document.getElementById('lblCoverEmblemOpacity');
    const posAcEl = document.getElementById('coverAcadPos');
    const stAcEl = document.getElementById('coverAcadStyle');
    const chkYr = document.getElementById('coverShowYear');
    if (!yEl || !mEl) return;

    const now = new Date();
    yEl.value = now.getFullYear();
    populateMonthSelect(mEl, now.getMonth() + 1);

    const syncInputsFromState = () => {
      const s = state.settings;
      if (scEl) scEl.value = s.coverScope || 'teachers';
      if (acEl) acEl.value = s.coverAcademicYear || '';
      if (minEl) minEl.value = s.coverMinistry || DEFAULT_SETTINGS.coverMinistry;
      if (depEl) depEl.value = s.coverDept || DEFAULT_SETTINGS.coverDept;
      if (offEl) offEl.value = s.coverOffice || DEFAULT_SETTINGS.coverOffice;
      if (titEl) titEl.value = s.coverCustomTitle || '';
      if (colSchEl) colSchEl.value = s.coverSchoolColor || '#7030A0';
      if (colTitEl) colTitEl.value = s.coverTitleColor || '#e11d48';
      const opPct = Math.round((s.coverEmblemOpacity !== undefined ? Number(s.coverEmblemOpacity) : 0.55) * 100);
      if (opEl) opEl.value = opPct;
      if (lblOp) lblOp.textContent = `${opPct}%`;
      if (posAcEl) posAcEl.value = s.coverAcadPos || 'bottom';
      if (stAcEl) stAcEl.value = s.coverAcadStyle || 'pill';
      if (chkYr) chkYr.checked = Boolean(s.coverShowYear);
    };
    syncInputsFromState();

    [yEl, mEl].forEach((el) => el.addEventListener('change', renderCover));

    const bindSettingText = (el, key, ev = 'input') => {
      if (!el) return;
      el.addEventListener(ev, () => {
        state.settings[key] = el.value;
        saveState();
        renderCover();
      });
    };
    bindSettingText(scEl, 'coverScope', 'change');
    bindSettingText(acEl, 'coverAcademicYear');
    bindSettingText(minEl, 'coverMinistry');
    bindSettingText(depEl, 'coverDept');
    bindSettingText(offEl, 'coverOffice');
    bindSettingText(titEl, 'coverCustomTitle');
    bindSettingText(posAcEl, 'coverAcadPos', 'change');
    bindSettingText(stAcEl, 'coverAcadStyle', 'change');

    if (colSchEl) {
      colSchEl.addEventListener('input', () => {
        state.settings.coverSchoolColor = colSchEl.value;
        syncCoverCssVars();
      });
      colSchEl.addEventListener('change', saveState);
    }
    if (colTitEl) {
      colTitEl.addEventListener('input', () => {
        state.settings.coverTitleColor = colTitEl.value;
        syncCoverCssVars();
      });
      colTitEl.addEventListener('change', saveState);
    }
    if (opEl) {
      opEl.addEventListener('input', () => {
        const pct = Number(opEl.value);
        state.settings.coverEmblemOpacity = pct / 100;
        if (lblOp) lblOp.textContent = `${pct}%`;
        syncCoverCssVars();
      });
      opEl.addEventListener('change', saveState);
    }
    if (chkYr) {
      chkYr.addEventListener('change', () => {
        state.settings.coverShowYear = Boolean(chkYr.checked);
        saveState();
        renderCover();
      });
    }

    const btnReset = document.getElementById('btnResetCover');
    if (btnReset) {
      btnReset.addEventListener('click', () => {
        state.settings.coverMinistry = DEFAULT_SETTINGS.coverMinistry;
        state.settings.coverDept = DEFAULT_SETTINGS.coverDept;
        state.settings.coverOffice = DEFAULT_SETTINGS.coverOffice;
        state.settings.coverAcademicYear = '';
        state.settings.coverScope = 'teachers';
        state.settings.coverCustomTitle = '';
        state.settings.coverSchoolColor = '#7030A0';
        state.settings.coverTitleColor = '#e11d48';
        state.settings.coverEmblemOpacity = 0.55;
        state.settings.coverAcadPos = 'bottom';
        state.settings.coverAcadStyle = 'pill';
        state.settings.coverShowYear = false;
        saveState();
        syncInputsFromState();
        renderCover();
        showToast('បានកំណត់ក្របសៀវភៅទៅលំនាំដើមវិញរួចរាល់!');
      });
    }

    const btnPrintCover = document.getElementById('btnPrintCover');
    if (btnPrintCover) {
      btnPrintCover.addEventListener('click', () => {
        window.print();
      });
    }
  }

  function renderCover() {
    const sheet = document.getElementById('coverSheet');
    const yEl = document.getElementById('coverYear');
    const mEl = document.getElementById('coverMonth');
    if (!sheet || !yEl || !mEl) return;
    const year = Number(yEl.value) || new Date().getFullYear();
    const month = Number(mEl.value) || 1;
    const scope = state.settings.coverScope || 'teachers';
    sheet.innerHTML = buildBookCoverHtml({ year, month, scope });
  }

  // ==================== EXPORT (XLSX / JSON / PRINT) ====================
  function buildAllXlsxSheets() {
    const s = state.settings;
    const c = (v, style = 3) => ({ v, s: style });
    const h = (v) => ({ v, s: 2 });
    const t = (v) => ({ v, s: 1 });
    const center = (v) => ({ v, s: 4 });

    function makeDailySheetDef(sheetName, iso, dWeek, scope) {
      const dStaff = filterStaffByScope(scope);
      const parsed = parseIsoDate(iso);
      const mName = parsed ? KHMER_MONTHS[parsed.month - 1] : '';
      const yKh = parsed ? toKhmerNum(parsed.year) : '';
      const dKh = parsed ? toKhmerNum(parsed.day) : '';
      const wdKh = parsed ? KHMER_WEEKDAYS[parsed.weekday] : '';
      return {
        name: sheetName,
        rows: [
          [t('ព្រះរាជាណាចក្រកម្ពុជា')],
          [t('ជាតិ សាសនា ព្រះមហាក្សត្រ')],
          [s.district],
          [s.school],
          [t(`បញ្ជីសម្រង់វត្តមានប្រចាំថ្ងៃរបស់មន្ត្រីរាជការស៊ីវិល សប្តាហ៍ទី ${toKhmerNum(dWeek)} ខែ${mName} ឆ្នាំ${yKh}`)],
          [s.refLaw],
          [t(`ថ្ងៃ${wdKh} ទី${dKh} ខែ${mName} ឆ្នាំ${yKh}`)],
          ['ល.រ', 'អត្តលេខ', 'គោត្តនាម និង នាម', 'ភេទ', 'តួនាទី', 'ហត្ថលេខា / វត្តមាន', '', '', '', 'មកយឺត', 'ចេញមុន', 'លិខិតបញ្ជាក់', 'ផ្សេងៗ'].map(h),
          ['', '', '', '', '', 'ព្រឹក (ចូល)', 'ព្រឹក (ចេញ)', 'ល្ងាច (ចូល)', 'ល្ងាច (ចេញ)', '', '', '', ''].map(h),
          ...dStaff.map((st, i) => {
            const rec = getStaffDayRecord(iso, st.id);
            const nonP = rec.status !== 'present' ? statusLabel(rec.status) : '';
            return [
              center(i + 1), center(st.code || ''), center(`${st.lastName} ${st.firstName}`),
              center(st.gender), center(getStaffPositionLabel(st)),
              center(nonP || rec.morningIn), center(nonP ? '' : rec.morningOut),
              center(nonP ? '' : rec.afternoonIn), center(nonP ? '' : rec.afternoonOut),
              center(rec.late ? '✓' : ''), center(rec.earlyLeave ? '✓' : ''),
              center(rec.cert || rec.leaveType), center(rec.note ? `${rec.note} (${st.category})` : st.category)
            ];
          })
        ],
        merges: [
          { s: { r: 0, c: 0 }, e: { r: 0, c: 12 } },
          { s: { r: 1, c: 0 }, e: { r: 1, c: 12 } },
          { s: { r: 4, c: 0 }, e: { r: 4, c: 12 } },
          { s: { r: 6, c: 0 }, e: { r: 6, c: 12 } },
          { s: { r: 7, c: 5 }, e: { r: 7, c: 8 } }
        ],
        colWidths: [5, 12, 22, 6, 18, 14, 14, 14, 14, 7, 7, 13, 14],
        landscape: true
      };
    }

    function makeWeeklySheetDef(sheetName, wYear, wMonth, wNum, scope) {
      const wStaff = filterStaffByScope(scope);
      const wKey = `W-${wYear}-${wMonth}-${wNum}`;
      return {
        name: sheetName,
        rows: [
          [t('ព្រះរាជាណាចក្រកម្ពុជា')],
          [t('ជាតិ សាសនា ព្រះមហាក្សត្រ')],
          [s.district],
          [s.school],
          [t(`របាយការណ៍អវត្តមានប្រចាំសប្តាហ៍ទី ${toKhmerNum(wNum)} ខែ${KHMER_MONTHS[wMonth - 1]} ឆ្នាំ${toKhmerNum(wYear)}`)],
          [s.refLaw],
          ['ល.រ', 'អត្តលេខ', 'គោត្តនាម', 'នាម', 'ភេទ', 'តួនាទី', 'អវត្តមាន (មានច្បាប់)', 'អវត្តមាន (គ្មានច្បាប់)', 'បេសកកម្ម', 'មកយឺតនិងចេញមុន', 'វិធានការ', 'ប្រភេទឈប់សម្រាក', 'ផ្សេងៗ'].map(h),
          ...wStaff.map((st, i) => {
            const agg = aggregateWeekStaff(wYear, wMonth, wNum, st.id);
            return [
              center(i + 1), center(st.code || ''), c(st.lastName), c(st.firstName),
              center(st.gender), c(getStaffPositionLabel(st)),
              center(agg.excused || 0), center(agg.unexcused || 0), center(agg.mission || 0),
              center(agg.lateOrEarly || 0), c(getReportAction(wKey, st.id)),
              center(agg.leaveTypes), center(st.category)
            ];
          })
        ],
        merges: [
          { s: { r: 0, c: 0 }, e: { r: 0, c: 12 } },
          { s: { r: 1, c: 0 }, e: { r: 1, c: 12 } },
          { s: { r: 4, c: 0 }, e: { r: 4, c: 12 } }
        ],
        colWidths: [6, 13, 12, 14, 7, 18, 12, 12, 10, 14, 16, 18, 16],
        landscape: true
      };
    }

    function makeMonthlySummaryDef(sheetName, mYear, mMonth, scope) {
      const mStaff = filterStaffByScope(scope);
      const mKey = `M-${mYear}-${mMonth}`;
      return {
        name: sheetName,
        rows: [
          [t('ព្រះរាជាណាចក្រកម្ពុជា')],
          [t('ជាតិ សាសនា ព្រះមហាក្សត្រ')],
          [s.district],
          [s.school],
          [t(`របាយការណ៍អវត្តមានប្រចាំខែ ${KHMER_MONTHS[mMonth - 1]} ឆ្នាំ${toKhmerNum(mYear)}`)],
          [s.refLaw],
          ['ល.រ', 'អត្តលេខ', 'គោត្តនាម', 'នាម', 'ភេទ', 'តួនាទី', 'មានច្បាប់', 'គ្មានច្បាប់', 'បេសកកម្ម', 'មកយឺតនិងចេញមុន', 'វិធានការ', 'ប្រភេទឈប់សម្រាក', 'ផ្សេងៗ'].map(h),
          ...mStaff.map((st, i) => {
            const agg = aggregateMonthStaff(mYear, mMonth, st.id);
            return [
              center(i + 1), center(st.code || ''), c(st.lastName), c(st.firstName),
              center(st.gender), c(getStaffPositionLabel(st)),
              center(agg.excused), center(agg.unexcused), center(agg.mission),
              center(agg.lateOrEarly), c(getReportAction(mKey, st.id)),
              center(agg.leaveTypes), center(st.category)
            ];
          })
        ],
        merges: [
          { s: { r: 0, c: 0 }, e: { r: 0, c: 12 } },
          { s: { r: 1, c: 0 }, e: { r: 1, c: 12 } },
          { s: { r: 4, c: 0 }, e: { r: 4, c: 12 } }
        ],
        colWidths: [6, 13, 12, 14, 7, 18, 12, 12, 10, 14, 16, 18, 16],
        landscape: true
      };
    }

    function makeMonthly5WDef(sheetName, mYear, mMonth, scope) {
      const mStaff = filterStaffByScope(scope);
      const mKey = `M-${mYear}-${mMonth}`;
      return {
        name: sheetName,
        rows: [
          [t('ព្រះរាជាណាចក្រកម្ពុជា')],
          [t('ជាតិ សាសនា ព្រះមហាក្សត្រ')],
          [s.district],
          [s.school],
          [t(`របាយការណ៍វត្តមាន និងអវត្តមានសរុបប្រចាំខែ ${KHMER_MONTHS[mMonth - 1]} ឆ្នាំ${toKhmerNum(mYear)}`)],
          [s.refLaw],
          [
            'ល.រ', 'គោត្តនាម', 'នាម', 'ភេទ', 'តួនាទី',
            'ស១ មច្ប', 'ស១ អច្ប', 'ស២ មច្ប', 'ស២ អច្ប', 'ស៣ មច្ប', 'ស៣ អច្ប',
            'ស៤ មច្ប', 'ស៤ អច្ប', 'ស៥ មច្ប', 'ស៥ អច្ប', 'សរុប មច្ប', 'សរុប អច្ប',
            'មកយឺត&ចេញមុន', 'វិធានការ', 'ប្រភេទឈប់សម្រាក', 'ផ្សេងៗ'
          ].map(h),
          ...mStaff.map((st, i) => {
            const agg = aggregateMonthStaff(mYear, mMonth, st.id);
            return [
              center(i + 1), c(st.lastName), c(st.firstName), center(st.gender), c(getStaffPositionLabel(st)),
              center(agg.weeks[1].excused), center(agg.weeks[1].unexcused),
              center(agg.weeks[2].excused), center(agg.weeks[2].unexcused),
              center(agg.weeks[3].excused), center(agg.weeks[3].unexcused),
              center(agg.weeks[4].excused), center(agg.weeks[4].unexcused),
              center(agg.weeks[5].excused), center(agg.weeks[5].unexcused),
              center(agg.excused), center(agg.unexcused),
              center(agg.lateOrEarly), c(getReportAction(mKey, st.id)),
              center(agg.leaveTypes), center(st.category)
            ];
          })
        ],
        merges: [
          { s: { r: 0, c: 0 }, e: { r: 0, c: 20 } },
          { s: { r: 1, c: 0 }, e: { r: 1, c: 20 } },
          { s: { r: 4, c: 0 }, e: { r: 4, c: 20 } }
        ],
        colWidths: [5, 11, 13, 6, 16, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 8, 8, 12, 14, 16, 15],
        landscape: true
      };
    }

    // 1. Staff Sheet
    const staffRows = [
      [t('ព្រះរាជាណាចក្រកម្ពុជា')],
      [t('ជាតិ សាសនា ព្រះមហាក្សត្រ')],
      [s.district],
      [s.cluster],
      [s.school],
      [t('បញ្ជីឈ្មោះមន្ត្រីរាជការ និងបុគ្គលិកអប់រំ')],
      [s.refLaw],
      ['ល.រ', 'អត្តលេខ', 'គោត្តនាម', 'នាម', 'ភេទ', 'ថ្ងៃខែឆ្នាំកំណើត', 'តួនាទី', 'ភារកិច្ច', 'ប្រភេទមន្ត្រី'].map(h),
      ...state.staff.map((st, i) => [
        center(i + 1), center(st.code || ''), c(st.lastName), c(st.firstName),
        center(st.gender), center(st.dob || ''), c(st.role), c(st.duty || ''), center(st.category)
      ])
    ];

    const iso = document.getElementById('dailyDate').value || todayIso();
    const dWeek = Number(document.getElementById('dailyWeek').value) || 1;
    const dScope = document.getElementById('dailyScope').value;

    const wYear = Number(document.getElementById('weeklyYear').value) || new Date().getFullYear();
    const wMonth = Number(document.getElementById('weeklyMonth').value) || 1;
    const wNum = Number(document.getElementById('weeklyNumber').value) || 1;
    const wScope = document.getElementById('weeklyScope').value;

    const mYear = Number(document.getElementById('monthlyYear').value) || new Date().getFullYear();
    const mMonth = Number(document.getElementById('monthlyMonth').value) || 1;
    const mScope = document.getElementById('monthlyScope').value;

    const pIso = document.getElementById('pDailyDate').value || iso;
    const pYear = Number(document.getElementById('pYear').value) || mYear;
    const pMonth = Number(document.getElementById('pMonth').value) || mMonth;
    const pWeek = Number(document.getElementById('pWeek').value) || wNum;

    // Annual Sheet
    const aYear = Number(document.getElementById('annualYear').value) || new Date().getFullYear();
    const aStaff = filterStaffByScope(document.getElementById('annualScope').value);
    const aKey = `Y-${aYear}`;
    const annualHeader = ['ល.រ', 'គោត្តនាម', 'នាម', 'ភេទ', 'តួនាទី'];
    KHMER_MONTHS.forEach((m) => annualHeader.push(`${m}-មច្ប`, `${m}-អច្ប`, `${m}-មយ/ចម`));
    annualHeader.push('សរុប-មច្ប', 'សរុប-អច្ប', 'សរុប-មយ/ចម', 'វិធានការ', 'ផ្សេងៗ');

    const annualRows = [
      [t('ព្រះរាជាណាចក្រកម្ពុជា')],
      [t('ជាតិ សាសនា ព្រះមហាក្សត្រ')],
      [s.district],
      [s.school],
      [t(`របាយការណ៍អវត្តមាន និងវត្តមានសរុបប្រចាំឆ្នាំ${toKhmerNum(aYear)}`)],
      [s.refLaw],
      annualHeader.map(h),
      ...aStaff.map((st, i) => {
        let te = 0, tu = 0, tl = 0;
        const row = [center(i + 1), c(st.lastName), c(st.firstName), center(st.gender), c(getStaffPositionLabel(st))];
        KHMER_MONTHS.forEach((_, mi) => {
          const agg = aggregateMonthStaff(aYear, mi + 1, st.id);
          te += agg.excused; tu += agg.unexcused; tl += agg.lateOrEarly;
          row.push(center(agg.excused), center(agg.unexcused), center(agg.lateOrEarly));
        });
        row.push(center(te), center(tu), center(tl), c(getReportAction(aKey, st.id)), center(st.category));
        return row;
      })
    ];

    return [
      {
        name: '១.បញ្ជីមន្ត្រី',
        rows: staffRows,
        merges: [
          { s: { r: 0, c: 0 }, e: { r: 0, c: 8 } },
          { s: { r: 1, c: 0 }, e: { r: 1, c: 8 } },
          { s: { r: 5, c: 0 }, e: { r: 5, c: 8 } }
        ],
        colWidths: [6, 14, 14, 14, 8, 16, 18, 22, 16]
      },
      makeDailySheetDef('២.វត្តមានប្រចាំថ្ងៃ', iso, dWeek, dScope),
      makeWeeklySheetDef('៣.ប្រចាំសប្តាហ៍', wYear, wMonth, wNum, wScope),
      makeMonthlySummaryDef('៤.ប្រចាំខែ-សង្ខេប', mYear, mMonth, mScope),
      makeMonthly5WDef('៥.ប្រចាំខែ-៥សប្តាហ៍', mYear, mMonth, mScope),
      {
        name: '៦.សរុបប្រចាំឆ្នាំ',
        rows: annualRows,
        merges: [
          { s: { r: 0, c: 0 }, e: { r: 0, c: 45 } },
          { s: { r: 1, c: 0 }, e: { r: 1, c: 45 } },
          { s: { r: 4, c: 0 }, e: { r: 4, c: 45 } }
        ],
        colWidths: [5, 11, 13, 6, 16, ...Array(39).fill(6.5), 14, 14],
        landscape: true
      },
      makeDailySheetDef('នាយក-ប្រចាំថ្ងៃ', pIso, pWeek, 'principal'),
      makeWeeklySheetDef('នាយក-ប្រចាំសប្តាហ៍', pYear, pMonth, pWeek, 'principal'),
      makeMonthlySummaryDef('នាយក-ខែសង្ខេប', pYear, pMonth, 'principal'),
      makeMonthly5WDef('នាយក-ខែ៥សប្តាហ៍', pYear, pMonth, 'principal')
    ];
  }

  function initGlobalActions() {
    function syncPrintPageRule() {
      let styleTag = document.getElementById('dynamicPrintPage');
      if (!styleTag) {
        styleTag = document.createElement('style');
        styleTag.id = 'dynamicPrintPage';
        document.head.appendChild(styleTag);
      }
      const wideTabs = ['daily', 'weekly', 'monthly', 'annual', 'principal', 'cover'];
      const isLandscape = wideTabs.includes(activeTab);
      styleTag.textContent = `@media print { @page { size: A4 ${isLandscape ? 'landscape' : 'portrait'}; margin: 0; } }`;
    }

    // Tabs
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.getAttribute('data-tab');
        document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
        document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById(`tab-${activeTab}`).classList.add('active');
        syncPrintPageRule();
      });
    });

    // Export Excel
    document.getElementById('btnExportXlsx').addEventListener('click', () => {
      const sheets = buildAllXlsxSheets();
      const fname = `វត្តមាន_${state.settings.school.replace(/\s+/g, '_')}_${todayIso()}.xlsx`;
      window.OfflineXlsx.downloadXlsx(fname, sheets);
      showToast('បាននាំចេញជាឯកសារ Excel (.xlsx) រួចរាល់!');
    });

    // Export JSON Backup
    document.getElementById('btnExportJson').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `backup_attendance_${todayIso()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast('បានទាញយកឯកសារបម្រុងទុក (JSON) រួចរាល់!');
    });

    // Import JSON Backup
    document.getElementById('inputImportJson').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          if (!Array.isArray(parsed.staff) || !parsed.settings) {
            throw new Error('ទម្រង់ឯកសារមិនត្រឹមត្រូវ');
          }
          state = {
            settings: {
              ...DEFAULT_SETTINGS,
              ...parsed.settings,
              school: parsed.settings.school || DEFAULT_SETTINGS.school
            },
            staff: parsed.staff,
            days: parsed.days || {},
            reportNotes: parsed.reportNotes || {},
            customHolidays: parsed.customHolidays && typeof parsed.customHolidays === 'object' ? parsed.customHolidays : {},
            disabledHolidays: parsed.disabledHolidays && typeof parsed.disabledHolidays === 'object' ? parsed.disabledHolidays : {}
          };
          saveState();
          fillSettingsForm();
          renderAllViews();
          showToast('បានផ្ទុកទិន្នន័យពីឯកសារ JSON រួចរាល់!');
        } catch (err) {
          alert('មិនអាចអានឯកសារ JSON បានទេ៖ ' + err.message);
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    // Print
    syncPrintPageRule();
    document.getElementById('btnPrint').addEventListener('click', () => {
      syncPrintPageRule();
      window.print();
    });

    const backBtn = document.getElementById('btnBackToSchoolSys');
    if (backBtn) {
      backBtn.addEventListener('click', () => {
        if (window.self !== window.top && window.parent) {
          try {
            window.parent.postMessage({ type: 'SCHOOL_APP_GOTO', view: 'dashboard' }, '*');
            return;
          } catch (err) {
            // fallback below
          }
        }
        window.location.href = '../index.html';
      });
    }
  }

  function renderAllViews() {
    updateHeaderBranding();
    renderDaily();
    renderWeekly();
    renderMonthly();
    renderAnnual();
    renderPrincipal();
    renderStaffSheet();
    renderSignatureStampUI();
    renderHolidayManager();
    renderCover();
  }

  // Expose helper for automated testing if needed
  window.__AttendanceApp = {
    getState: () => state,
    buildAllXlsxSheets
  };

  // Boot
  initDailyControls();
  initWeeklyControls();
  initMonthlyControls();
  initAnnualControls();
  initPrincipalControls();
  initStaffControls();
  initSettingsControls();
  initCoverControls();
  initGlobalActions();
  renderAllViews();
})();
