(function (global) {
  'use strict';

  var KH_DIGITS = ['០', '១', '២', '៣', '៤', '៥', '៦', '៧', '៨', '៩'];
  var KH_MONTHS = ['មករា', 'កុម្ភៈ', 'មីនា', 'មេសា', 'ឧសភា', 'មិថុនា', 'កក្កដា', 'សីហា', 'កញ្ញា', 'តុលា', 'វិច្ឆិកា', 'ធ្នូ'];
  var KH_WEEKDAYS = ['អាទិត្យ', 'ចន្ទ', 'អង្គារ', 'ពុធ', 'ព្រហស្បតិ៍', 'សុក្រ', 'សៅរ៍'];
  var KH_ANIMALS = ['ជូត', 'ឆ្លូវ', 'ខាល', 'ថោះ', 'រោង', 'ម្សាញ់', 'មមី', 'មមែ', 'វក', 'រកា', 'ច', 'កុរ'];
  var KH_SAKS = ['សំរឹទ្ធិស័ក', 'ឯកស័ក', 'ទោស័ក', 'ត្រីស័ក', 'ចត្វាស័ក', 'បញ្ចស័ក', 'ឆស័ក', 'សប្តស័ក', 'អដ្ឋស័ក', 'នព្វស័ក'];

  function toKhmerDigits(input) {
    return String(input).replace(/\d/g, function (d) {
      return KH_DIGITS[Number(d)];
    });
  }

  function getTodayIso() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function parseLocalIsoDate(dateInput) {
    if (dateInput instanceof Date && !isNaN(dateInput.getTime())) return dateInput;
    if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput.trim())) {
      var parts = dateInput.trim().split('-');
      return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    }
    return new Date();
  }

  // Cambodian Chhankitek (Lunar Calendar) engine
  function gregorianToJdn(y, m, d) {
    var a = Math.floor((14 - m) / 12);
    var y1 = y + 4800 - a;
    var m1 = m + 12 * a - 3;
    return d + Math.floor((153 * m1 + 2) / 5) + 365 * y1 + Math.floor(y1 / 4) - Math.floor(y1 / 100) + Math.floor(y1 / 400) - 32045;
  }

  function chhankitekInfo(beYear) {
    var js = beYear - 1182;
    var aharkun = Math.floor((js * 292207 + 373) / 800) + 1;
    var kromthupul = 800 - ((js * 292207 + 373) % 800);
    var avoman = (aharkun * 11 + 650) % 692;
    var bodetey = (aharkun + Math.floor((aharkun * 11 + 650) / 692) + 29) % 30;
    return { aharkun: aharkun, kromthupul: kromthupul, avoman: avoman, bodetey: bodetey };
  }

  function isChhankitekSolarLeap(beYear) {
    return chhankitekInfo(beYear).kromthupul <= 207;
  }

  function isChhankitekAdhikameas(beYear) {
    var b = chhankitekInfo(beYear).bodetey;
    var bNext = chhankitekInfo(beYear + 1).bodetey;
    if (b === 24 && bNext === 25) return true;
    if (b === 25 && chhankitekInfo(beYear - 1).bodetey === 24) return false;
    return b >= 25;
  }

  function isChhankitekAdhikavara(beYear) {
    var av = chhankitekInfo(beYear).avoman;
    var avNext = chhankitekInfo(beYear + 1).avoman;
    var sl = isChhankitekSolarLeap(beYear);
    if (sl && av < 137 && avNext === 137) return false;
    return av < 137;
  }

  function khmerYearLength(beYear) {
    if (isChhankitekAdhikameas(beYear)) return 384;
    if (isChhankitekAdhikavara(beYear)) return 355;
    if (isChhankitekAdhikameas(beYear - 1) && isChhankitekAdhikavara(beYear - 1)) return 355;
    return 354;
  }

  // Verified anchor: 1 Kert Chaet BE 2570 = 2026-03-19
  var CHAET_ANCHOR_BE = 2570;
  var CHAET_ANCHOR_JDN = 2461119; // gregorianToJdn(2026, 3, 19)

  function startOfChaetJdn(beYear) {
    var jd = CHAET_ANCHOR_JDN;
    if (beYear > CHAET_ANCHOR_BE) {
      for (var y = CHAET_ANCHOR_BE; y < beYear; y++) jd += khmerYearLength(y);
    } else if (beYear < CHAET_ANCHOR_BE) {
      for (var y2 = beYear; y2 < CHAET_ANCHOR_BE; y2++) jd -= khmerYearLength(y2);
    }
    return jd;
  }

  function getMonthsForBeYear(beYear) {
    var adhik = isChhankitekAdhikameas(beYear);
    var adhikV = !adhik && (khmerYearLength(beYear) === 355);
    var list = [
      { name: 'ចេត្រ', days: 29 },
      { name: 'ពិសាខ', days: 30 },
      { name: 'ជេស្ឋ', days: adhikV ? 30 : 29 }
    ];
    if (adhik) {
      list.push({ name: 'បឋមាសាឍ', days: 30 });
      list.push({ name: 'ទុតិយាសាឍ', days: 30 });
    } else {
      list.push({ name: 'អាសាឍ', days: 30 });
    }
    list.push(
      { name: 'ស្រាពណ៍', days: 29 },
      { name: 'ភទ្របទ', days: 30 },
      { name: 'អស្សុជ', days: 29 },
      { name: 'កត្តិក', days: 30 },
      { name: 'មិគសិរ', days: 29 },
      { name: 'បុស្ស', days: 30 },
      { name: 'មាឃ', days: 29 },
      { name: 'ផល្គុន', days: 30 }
    );
    return list;
  }

  function getKhmerLunarInfo(dateInput) {
    var d = parseLocalIsoDate(dateInput);
    var jd = gregorianToJdn(d.getFullYear(), d.getMonth() + 1, d.getDate());
    var beCycle = d.getFullYear() + 544;
    while (jd < startOfChaetJdn(beCycle)) beCycle -= 1;
    while (jd >= startOfChaetJdn(beCycle + 1)) beCycle += 1;

    var months = getMonthsForBeYear(beCycle);
    var cur = startOfChaetJdn(beCycle);
    var lunarMonth = months[0].name;
    var dayInMonth = 1;

    for (var i = 0; i < months.length; i++) {
      if (jd < cur + months[i].days) {
        lunarMonth = months[i].name;
        dayInMonth = jd - cur + 1;
        break;
      }
      cur += months[i].days;
    }

    var lunarPhase = dayInMonth <= 15
      ? (toKhmerDigits(dayInMonth) + 'កើត')
      : (toKhmerDigits(dayInMonth - 15) + 'រោច');

    // Animal year & Sak transition on Lerng Sak (~ 1954168 + aharkun - 1)
    var beNewYear = d.getFullYear() + 544;
    var lerngSakJd = 1954168 + chhankitekInfo(beNewYear).aharkun - 1;
    if (jd < lerngSakJd) beNewYear -= 1;

    var animal = KH_ANIMALS[(beNewYear - 2564 + 1200) % 12];
    var sak = KH_SAKS[(beNewYear + 8) % 10];

    // Buddhist Era increments on 1 Roch Pisak (day after Visakha Bucha = startOfChaet(be) + 29 + 15)
    var beSolarCandidate = d.getFullYear() + 544;
    var oneRochPisakJd = startOfChaetJdn(beSolarCandidate) + 29 + 15;
    var displayBE = jd >= oneRochPisakJd ? beSolarCandidate : (beSolarCandidate - 1);

    return {
      weekday: KH_WEEKDAYS[d.getDay()] || '',
      lunarDayText: lunarPhase,
      lunarMonth: lunarMonth,
      animal: animal,
      sak: sak,
      beYear: displayBE,
      line1: 'ថ្ងៃ' + (KH_WEEKDAYS[d.getDay()] || '') + ' ' + lunarPhase + ' ខែ' + lunarMonth + ' ឆ្នាំ' + animal + ' ' + sak + ' ព.ស. ' + toKhmerDigits(displayBE)
    };
  }

  function formatKhmerDateLines(dateInput, opts) {
    var d = parseLocalIsoDate(dateInput);
    var cfg = opts || {};
    var lunar = getKhmerLunarInfo(d);
    var dayNum = toKhmerDigits(d.getDate());
    var monthStr = KH_MONTHS[d.getMonth()] || '';
    var yearStr = toKhmerDigits(d.getFullYear());
    var placePrefix = (cfg.place && String(cfg.place).trim()) ? (String(cfg.place).trim() + '. ') : '';

    var solarLine = placePrefix +
      (cfg.includeLunar === false && cfg.includeWeekday ? ('ថ្ងៃ' + lunar.weekday + ' ') : '') +
      'ថ្ងៃទី' + dayNum + ' ខែ' + monthStr + ' ឆ្នាំ' + yearStr;

    if (cfg.includeLunar === false) {
      if (cfg.includeBE) {
        solarLine += ' ព.ស. ' + toKhmerDigits(lunar.beYear);
      }
      return { line1: solarLine, line2: '' };
    }

    var line1 = 'ថ្ងៃ' + (cfg.includeWeekday !== false ? lunar.weekday + ' ' : '') +
      lunar.lunarDayText + ' ខែ' + lunar.lunarMonth + ' ឆ្នាំ' + lunar.animal + ' ' + lunar.sak +
      (cfg.includeBE !== false ? (' ព.ស. ' + toKhmerDigits(lunar.beYear)) : '');

    return { line1: line1, line2: solarLine };
  }

  function formatKhmerDate(dateInput, opts) {
    var lines = formatKhmerDateLines(dateInput, opts);
    return lines.line2 ? (lines.line1 + ' • ' + lines.line2) : lines.line1;
  }

  function formatKhmerDob(isoStr) {
    if (!isoStr) return '—';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(isoStr).trim())) return String(isoStr);
    var d = parseLocalIsoDate(isoStr);
    return toKhmerDigits(String(d.getDate()).padStart(2, '0')) + ' ' +
      (KH_MONTHS[d.getMonth()] || '') + ' ' +
      toKhmerDigits(d.getFullYear());
  }

  function calculateServiceDuration(startIso, refDateInput) {
    if (!startIso || !/^\d{4}-\d{2}-\d{2}$/.test(String(startIso).trim())) {
      return { years: null, months: 0, label: '—' };
    }
    var start = parseLocalIsoDate(startIso);
    var ref = refDateInput ? parseLocalIsoDate(refDateInput) : new Date();
    if (ref < start) {
      return { years: 0, months: 0, label: '០ ឆ្នាំ' };
    }
    var years = ref.getFullYear() - start.getFullYear();
    var months = ref.getMonth() - start.getMonth();
    if (ref.getDate() < start.getDate()) {
      months -= 1;
    }
    if (months < 0) {
      years -= 1;
      months += 12;
    }
    if (years < 0) years = 0;
    var label = toKhmerDigits(years) + ' ឆ្នាំ' + (months > 0 ? (' ' + toKhmerDigits(months) + ' ខែ') : '');
    return { years: years, months: months, label: label };
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function uid(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  var DEFAULT_PERIODS = [
    { id: 'm10', name: 'តុលា', shortName: 'តុលា', type: 'month', semester: 1 },
    { id: 'm11', name: 'វិច្ឆិកា', shortName: 'វិច្ឆិកា', type: 'month', semester: 1 },
    { id: 'm12', name: 'ធ្នូ', shortName: 'ធ្នូ', type: 'month', semester: 1 },
    { id: 'm01', name: 'មករា', shortName: 'មករា', type: 'month', semester: 1 },
    { id: 'm02', name: 'កុម្ភៈ', shortName: 'កុម្ភៈ', type: 'month', semester: 1 },
    { id: 'sem1_exam', name: 'ប្រឡងឆមាសទី១', shortName: 'ឆមាស១', type: 'exam', semester: 1 },
    { id: 'm03', name: 'មីនា', shortName: 'មីនា', type: 'month', semester: 2 },
    { id: 'm04', name: 'មេសា', shortName: 'មេសា', type: 'month', semester: 2 },
    { id: 'm05', name: 'ឧសភា', shortName: 'ឧសភា', type: 'month', semester: 2 },
    { id: 'm06', name: 'មិថុនា', shortName: 'មិថុនា', type: 'month', semester: 2 },
    { id: 'm07', name: 'កក្កដា', shortName: 'កក្កដា', type: 'month', semester: 2 },
    { id: 'sem2_exam', name: 'ប្រឡងឆមាសទី២', shortName: 'ឆមាស២', type: 'exam', semester: 2 }
  ];

  // Primary School Subjects & Sub-subjects as specified
  function createDefaultSubjects() {
    return [
      {
        id: 'sub_khmer',
        name: 'ភាសាខ្មែរ',
        calcMode: 'sum', // 'sum' (បូកសរុបមុខវិជ្ជារង) or 'average' (មធ្យមភាគមុខវិជ្ជារង)
        maxScore: 10,
        subSubjects: [
          { id: 'sub_kh_listen', name: 'សមត្ថភាពស្ដាប់', maxScore: 10 },
          { id: 'sub_kh_write', name: 'សមត្ថភាពសរសេរ', maxScore: 10 },
          { id: 'sub_kh_read', name: 'សមត្ថភាពអាន', maxScore: 10 },
          { id: 'sub_kh_speak', name: 'សមត្ថភាពនិយាយ', maxScore: 10 }
        ]
      },
      {
        id: 'sub_math',
        name: 'គណិតវិទ្យា',
        calcMode: 'sum',
        maxScore: 10,
        subSubjects: [
          { id: 'sub_math_num', name: 'ចំនួន', maxScore: 10 },
          { id: 'sub_math_meas', name: 'រង្វាស់រង្វាល់', maxScore: 10 },
          { id: 'sub_math_geom', name: 'ធរណីមាត្រ', maxScore: 10 },
          { id: 'sub_math_alg', name: 'ពិជគណិត', maxScore: 10 }
        ]
      },
      {
        id: 'sub_science',
        name: 'វិទ្យាសាស្រ្ត',
        calcMode: 'sum',
        maxScore: 10,
        subSubjects: [
          { id: 'sub_sci_phys', name: 'រូបវិទ្យា', maxScore: 10 },
          { id: 'sub_sci_chem', name: 'គីមីវិទ្យា', maxScore: 10 },
          { id: 'sub_sci_bio', name: 'ជីវវិទ្យា', maxScore: 10 },
          { id: 'sub_sci_earth', name: 'ផែនដី-បរិស្ថានវិទ្យា', maxScore: 10 }
        ]
      },
      {
        id: 'sub_social',
        name: 'សិក្សាសង្គម',
        calcMode: 'sum',
        maxScore: 10,
        subSubjects: [
          { id: 'sub_soc_moral', name: 'សីលធម៌-ពលរដ្ឋវិជ្ជា', maxScore: 10 },
          { id: 'sub_soc_geo', name: 'ភូមិវិទ្យា', maxScore: 10 },
          { id: 'sub_soc_hist', name: 'ប្រវត្តិវិទ្យា', maxScore: 10 },
          { id: 'sub_soc_home', name: 'គេហៈវិទ្យា-អប់រំសិល្បៈ', maxScore: 10 }
        ]
      },
      {
        id: 'sub_health',
        name: 'អប់រំសុខភាពកីឡា',
        calcMode: 'sum',
        maxScore: 10,
        subSubjects: [
          { id: 'sub_hlt_pe', name: 'អប់រំកាយ-កីឡា', maxScore: 10 },
          { id: 'sub_hlt_hyg', name: 'សុខភាព-អនាម័យ', maxScore: 10 }
        ]
      },
      {
        id: 'sub_life',
        name: 'អប់រំបំណិនជីវិត',
        calcMode: 'average',
        maxScore: 10,
        subSubjects: []
      },
      {
        id: 'sub_foreign',
        name: 'ភាសាបរទេស',
        calcMode: 'average',
        maxScore: 10,
        subSubjects: []
      }
    ];
  }

  var DEFAULT_SECTIONS = [
    { key: 'a', label: 'ក' },
    { key: 'b', label: 'ខ' },
    { key: 'c', label: 'គ' },
    { key: 'd', label: 'ឃ' },
    { key: 'e', label: 'ង' },
    { key: 'f', label: 'ច' },
    { key: 'g', label: 'ឆ' },
    { key: 'h', label: 'ជ' },
    { key: 'i', label: 'ឈ' },
    { key: 'j', label: 'ញ' },
    { key: 'k', label: 'ដ' },
    { key: 'l', label: 'ឋ' },
    { key: 'm', label: 'ឌ' },
    { key: 'n', label: 'ឍ' },
    { key: 'o', label: 'ណ' }
  ];

  var SECTION_ORDER = [
    'ក', 'ខ', 'គ', 'ឃ', 'ង', 'ច', 'ឆ', 'ជ', 'ឈ', 'ញ',
    'ដ', 'ឋ', 'ឌ', 'ឍ', 'ណ', 'ត', 'ថ', 'ទ', 'ធ', 'ន',
    'ប', 'ផ', 'ព', 'ភ', 'ម'
  ];

  function sortClasses(classes) {
    return (classes || []).sort(function (a, b) {
      var ga = Number(a.grade) || 0;
      var gb = Number(b.grade) || 0;
      if (ga !== gb) return ga - gb;
      var ia = SECTION_ORDER.indexOf(a.section);
      var ib = SECTION_ORDER.indexOf(b.section);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return String(a.section || '').localeCompare(String(b.section || ''), 'km');
    });
  }

  function createDefaultClasses() {
    var list = [];
    for (var grade = 1; grade <= 6; grade++) {
      DEFAULT_SECTIONS.forEach(function (sec) {
        list.push({
          id: 'cls_' + grade + sec.key,
          grade: grade,
          section: sec.label,
          name: 'ថ្នាក់ទី ' + toKhmerDigits(grade) + ' ' + sec.label,
          teacher: ''
        });
      });
    }
    return list;
  }

  function createInitialState() {
    var yearId = '2026-2027';
    var subjects = createDefaultSubjects();
    return {
      schemaVersion: 1,
      classesExpandedV1: true,
      classesExpandedV2: true,
      subjectsSumMigratedV1: true,
      activeYearId: yearId,
      school: {
        province: 'មន្ទីរអប់រំ យុវជន និងកីឡា ...',
        district: 'ការិយាល័យអប់រំ យុវជន និងកីឡាក្រុង/ស្រុក ...',
        schoolName: 'សាលាបឋមសិក្សា ជំនីក',
        directorTitle: 'នាយក/នាយិកាសាលា',
        directorName: '',
        preparerName: '',
        stampImage: '',
        signatureImage: '',
        preparerSigImage: '',
        autoTransparent: true,
        showStampOnPrint: true,
        stampSize: 104,
        stampX: 16,
        stampY: 52,
        sigSize: 54,
        sigX: 0,
        sigY: 2,
        namePosition: 'beside',
        nameFont: "'Khmer OS Muol Light', 'Khmer OS Muol', serif",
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
        honorTheme: 'classic_navy',
        honorLogoImg: '',
        honorLogoHide: false,
        honorKingdomFont: "'Khmer OS Muol Light', 'Khmer OS Muol', serif",
        honorSubFont: "'Khmer OS Muol Light', 'Khmer OS Muol', serif",
        awardTheme: 'aw_kbach_orange',
        awardTitleFont: "'Khmer OS Muol Light', 'Khmer OS Muol', serif",
        awardBodyFont: "'Khmer OS Battambang', 'Khmer OS Siemreap', sans-serif",
        awardLogoImg: '',
        awardLogoHide: false,
        awardDocNo: '',
        awardMainTitle: 'ប័ណ្ណសរសើរ',
        awardDistrictText: '',
        awardSchoolText: '',
        awardIssuerText: '',
        awardBodyIntro: 'អបអរសាទរនិងកោតសរសើរចំពោះសិស្សឈ្មោះ',
        awardCitationText: 'ដែលរៀនបានលទ្ធផលល្អ និងសីលធម៌ល្អ ហើយទទួលបានចំណាត់ថ្នាក់លេខ',
        awardPeriodText: '',
        awardYearText: '',
        awardPlaceText: '',
        awardCustomDateLines: '',
        awardLeftAgreeText: 'បានឃើញ និងឯកភាព',
        awardLeftRoleText: '',
        awardLeftNameText: '',
        awardRightRoleText: 'គ្រូប្រចាំថ្នាក់',
        awardRightNameText: '',
        awardLogoPos: 'auto',
        awardLogoSize: 66,
        awardLogoX: 0,
        awardLogoY: 0,
        awardMetaX: 0,
        awardMetaY: 0,
        awardKingdomX: 0,
        awardKingdomY: 0,
        awardTitleSize: 33,
        awardTitleX: 0,
        awardTitleY: 0,
        awardBodySize: 16.5,
        awardBodyX: 0,
        awardBodyY: 0,
        awardLeftSigX: 0,
        awardLeftSigY: 0,
        awardRightSigX: 0,
        awardRightSigY: 0,
        awardRightSigGap: 48,
        awardSignY: 0,
        awardGalaBadgeText: '✦ ស្នាដៃឆ្នើមប្រចាំឆ្នាំ ✦',
        awardStuPhotoSize: 146,
        awardStuPhotoX: 0,
        awardStuPhotoY: 0,
        idCardTheme: 'idc_blue_wave',
        idCardTitle: 'កាតសម្គាល់ខ្លួនសិស្ស',
        idCardSubtitle: '',
        idCardTitleFont: "'Khmer OS Muol Light', 'Khmer OS Muol', serif",
        idCardBodyFont: "'Khmer OS Battambang', 'Khmer OS Siemreap', sans-serif",
        idCardLogoImg: '',
        idCardLogoHide: false,
        idCardNote: 'សូមពាក់កាតនេះជានិច្ចពេលចូលសាលារៀន',
        idCardSchoolText: '',
        idCardDistrictText: '',
        idCardDirectorText: '',
        idCardIssueDateText: '',
        idCardLogoSize: 36,
        idCardLogoX: 0,
        idCardLogoY: 0,
        idCardHeaderX: 0,
        idCardHeaderY: 0,
        idCardPhotoScale: 100,
        idCardPhotoX: 0,
        idCardPhotoY: 0,
        idCardTitleSize: 16,
        idCardTitleX: 0,
        idCardTitleY: 0,
        idCardBodySize: 11.5,
        idCardBodyX: 0,
        idCardBodyY: 0,
        idCardFooterX: 0,
        idCardFooterY: 0,
        bgTheme: 'sky_breeze',
        dateMode: 'auto_today', // 'auto_today' | 'pick_date' | 'custom_text'
        placeName: 'ជំនីក',
        pickedDate: '',
        includeLunar: true,
        includeWeekday: true,
        includeBE: true,
        locationDateText: 'ថ្ងៃ............ខែ............ឆ្នាំ............ ព.ស. ២៥៧០'
      },
      authorInfo: {
        name: 'លោកគ្រូ ណាន់ សុខហេង',
        role: 'នាយករង សាលាបឋមសិក្សា ជំនីក',
        contact: ''
      },
      teachers: [],
      gradingConfig: {
        passThreshold: 5.0,
        fairThreshold: 6.5,
        goodThreshold: 8.0,
        excellentThreshold: 9.5,
        // MoEYS standard semester formula: (Avg of monthly averages in semester + Semester Exam Avg) / 2
        semesterFormula: 'moeys_half', // 'moeys_half' | 'monthly_only'
        periods: clone(DEFAULT_PERIODS)
      },
      years: {
        '2026-2027': {
          id: '2026-2027',
          label: '២០២៦–២០២៧',
          classes: createDefaultClasses(),
          // Shared template subjects or per-grade subjects; using classSubjects map with fallback to defaultSubjects
          defaultSubjects: subjects,
          classSubjects: {},
          students: [],
          // scores[studentId][periodId] = { items: { [leafId]: number }, absPerm: number, absNoPerm: number, note: string }
          scores: {}
        }
      }
    };
  }

  function createDemoDataForYear(yearObj) {
    var demoNames = [
      { code: '001', name: 'សុខ ចាន់ដារ៉ា', gender: 'M', dob: '2019-03-14', guardian: 'សុខ វណ្ណា', phone: '012 345 678' },
      { code: '002', name: 'ចាន់ ស្រីល័ក្ខ', gender: 'F', dob: '2019-06-21', guardian: 'ចាន់ រតនា', phone: '017 889 221' },
      { code: '003', name: 'កែវ វិបុល', gender: 'M', dob: '2019-01-09', guardian: 'កែវ សុផល', phone: '092 445 112' },
      { code: '004', name: 'លី ម៉ូលីកា', gender: 'F', dob: '2019-08-05', guardian: 'លី ប៊ុនធឿន', phone: '089 331 990' },
      { code: '005', name: 'ផាន់ សុជាតា', gender: 'F', dob: '2019-11-18', guardian: 'ផាន់ សម្បត្តិ', phone: '096 221 450' },
      { code: '006', name: 'ហេង ភារម្យ', gender: 'M', dob: '2019-04-27', guardian: 'ហេង ពិសិដ្ឋ', phone: '015 667 890' }
    ];

    var targetClass = yearObj.classes[0];
    if (!targetClass) return;

    var subjects = yearObj.classSubjects[targetClass.id] || yearObj.defaultSubjects;
    var leafIds = [];
    subjects.forEach(function (subj) {
      if (subj.subSubjects && subj.subSubjects.length > 0) {
        subj.subSubjects.forEach(function (ss) {
          leafIds.push({ id: ss.id, max: Number(ss.maxScore) || 10 });
        });
      } else {
        leafIds.push({ id: subj.id, max: Number(subj.maxScore) || 10 });
      }
    });

    var existingCodes = {};
    yearObj.students.forEach(function (s) {
      if (s.classId === targetClass.id) existingCodes[s.code] = true;
    });

    var samplePeriods = ['m10', 'm11', 'sem1_exam'];
    demoNames.forEach(function (item, idx) {
      if (existingCodes[item.code]) return;
      var stId = uid('stu');
      var nParts = splitKhmerName(item.name);
      yearObj.students.push({
        id: stId,
        classId: targetClass.id,
        code: item.code,
        lastName: nParts.lastName,
        firstName: nParts.firstName,
        name: nParts.fullName,
        gender: item.gender,
        dob: item.dob,
        guardian: item.guardian,
        phone: item.phone
      });
      yearObj.scores[stId] = {};
      samplePeriods.forEach(function (pId, pIdx) {
        var items = {};
        leafIds.forEach(function (leaf, lIdx) {
          var base = 6 + ((idx * 3 + pIdx + lIdx) % 4) + ((idx === 1) ? 1 : 0) - ((idx === 5) ? 2 : 0);
          var val = Math.max(3, Math.min(leaf.max, Math.round((base / 10) * leaf.max * 2) / 2));
          items[leaf.id] = val;
        });
        yearObj.scores[stId][pId] = {
          items: items,
          absPerm: idx === 5 ? 1 : 0,
          absNoPerm: idx === 5 ? 1 : 0,
          note: ''
        };
      });
    });

    if (!targetClass.teacher) {
      targetClass.teacher = 'អ្នកគ្រូ គឹម សុខា';
    }
  }

  function splitKhmerName(fullName, existingLast, existingFirst) {
    var ln = existingLast !== undefined && existingLast !== null ? String(existingLast).trim() : '';
    var fn = existingFirst !== undefined && existingFirst !== null ? String(existingFirst).trim() : '';
    if (ln || fn) {
      return {
        lastName: ln,
        firstName: fn,
        fullName: [ln, fn].filter(Boolean).join(' ')
      };
    }
    var raw = String(fullName || '').trim().replace(/\s+/g, ' ');
    if (!raw) return { lastName: '', firstName: '', fullName: '' };
    var sp = raw.indexOf(' ');
    if (sp !== -1) {
      return {
        lastName: raw.slice(0, sp).trim(),
        firstName: raw.slice(sp + 1).trim(),
        fullName: raw
      };
    }
    return { lastName: '', firstName: raw, fullName: raw };
  }

  global.SchoolApp = global.SchoolApp || {};
  global.SchoolApp.Defaults = {
    KH_MONTHS: KH_MONTHS,
    toKhmerDigits: toKhmerDigits,
    splitKhmerName: splitKhmerName,
    getTodayIso: getTodayIso,
    getKhmerLunarInfo: getKhmerLunarInfo,
    formatKhmerDateLines: formatKhmerDateLines,
    formatKhmerDate: formatKhmerDate,
    formatKhmerDob: formatKhmerDob,
    calculateServiceDuration: calculateServiceDuration,
    clone: clone,
    uid: uid,
    DEFAULT_PERIODS: DEFAULT_PERIODS,
    DEFAULT_SECTIONS: DEFAULT_SECTIONS,
    SECTION_ORDER: SECTION_ORDER,
    sortClasses: sortClasses,
    createDefaultSubjects: createDefaultSubjects,
    createDefaultClasses: createDefaultClasses,
    createInitialState: createInitialState,
    createDemoDataForYear: createDemoDataForYear
  };
})(window);
