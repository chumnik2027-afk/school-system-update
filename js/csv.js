(function (global) {
  'use strict';

  function escapeCell(val) {
    var s = val === null || val === undefined ? '' : String(val);
    if (/[",\n\r]/.test(s)) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }

  function downloadCsv(filename, rows) {
    var lines = rows.map(function (row) {
      return row.map(escapeCell).join(',');
    });
    // UTF-8 BOM so Microsoft Excel opens Khmer text properly
    var content = '\uFEFF' + lines.join('\r\n');
    var blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
  }

  function parseCsv(text) {
    var clean = String(text || '').replace(/^\uFEFF/, '');
    var rows = [];
    var row = [];
    var cell = '';
    var inQuotes = false;

    for (var i = 0; i < clean.length; i++) {
      var ch = clean[i];
      var next = clean[i + 1];

      if (inQuotes) {
        if (ch === '"' && next === '"') {
          cell += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          cell += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ',') {
          row.push(cell.trim());
          cell = '';
        } else if (ch === '\r' && next === '\n') {
          row.push(cell.trim());
          rows.push(row);
          row = [];
          cell = '';
          i++;
        } else if (ch === '\n' || ch === '\r') {
          row.push(cell.trim());
          rows.push(row);
          row = [];
          cell = '';
        } else {
          cell += ch;
        }
      }
    }

    if (cell.length > 0 || row.length > 0) {
      row.push(cell.trim());
      rows.push(row);
    }

    return rows.filter(function (r) {
      return r.some(function (c) { return c !== ''; });
    });
  }

  function normalizeGender(raw) {
    var s = String(raw || '').trim().toLowerCase();
    if (s === 'f' || s === 'female' || s === 'ស្រី' || s === 'ស') return 'F';
    return 'M';
  }

  function parseStudentRows(csvText) {
    var rows = parseCsv(csvText);
    if (rows.length === 0) return [];

    // Detect if first row is header & whether surname/firstName are in 2 columns
    var firstCols = rows[0].map(function (c) { return String(c || '').trim().toLowerCase(); });
    var first = firstCols.join(' ');
    var startIdx = (first.indexOf('ឈ្មោះ') !== -1 || first.indexOf('គោត្តនាម') !== -1 || first.indexOf('name') !== -1 || first.indexOf('អត្តលេខ') !== -1) ? 1 : 0;
    var hasSeparateCols = startIdx === 1 && firstCols[1] && firstCols[2] && firstCols[1].indexOf('គោត្តនាម') !== -1 && firstCols[1].indexOf('នាម') === firstCols[1].indexOf('គោត្តនាម') + 4 && (firstCols[2].indexOf('នាម') !== -1 || firstCols[2].indexOf('first') !== -1);
    if (!hasSeparateCols && startIdx === 1 && firstCols[1] === 'គោត្តនាម' && firstCols[2] && firstCols[2].indexOf('នាម') !== -1) {
      hasSeparateCols = true;
    }
    var splitFn = (global.SchoolApp && global.SchoolApp.Defaults && global.SchoolApp.Defaults.splitKhmerName) || function (full) {
      var raw = String(full || '').trim().replace(/\s+/g, ' ');
      var sp = raw.indexOf(' ');
      if (sp !== -1) return { lastName: raw.slice(0, sp).trim(), firstName: raw.slice(sp + 1).trim(), fullName: raw };
      return { lastName: '', firstName: raw, fullName: raw };
    };

    var students = [];
    for (var i = startIdx; i < rows.length; i++) {
      var cols = rows[i];
      if (!cols[0] && !cols[1] && !cols[2]) continue;
      var code = cols[0] || '';
      var lastName = '';
      var firstName = '';
      var name = '';
      var offset = 0;

      if (hasSeparateCols) {
        lastName = (cols[1] || '').trim();
        firstName = (cols[2] || '').trim();
        name = [lastName, firstName].filter(Boolean).join(' ');
        offset = 1;
      } else {
        name = cols[1] || '';
        if (!name && code) {
          name = code;
          code = String(students.length + 1).padStart(3, '0');
        }
        var spParts = splitFn(name);
        lastName = spParts.lastName;
        firstName = spParts.firstName;
        name = spParts.fullName;
      }

      var hasExtended = cols.length >= (10 + offset);
      students.push({
        code: code || String(students.length + 1).padStart(3, '0'),
        lastName: lastName,
        firstName: firstName,
        name: name,
        gender: normalizeGender(cols[2 + offset]),
        dob: cols[3 + offset] || '',
        birthPlace: hasExtended ? (cols[4 + offset] || '') : '',
        fatherName: hasExtended ? (cols[5 + offset] || '') : '',
        fatherJob: hasExtended ? (cols[6 + offset] || '') : '',
        motherName: hasExtended ? (cols[7 + offset] || '') : '',
        motherJob: hasExtended ? (cols[8 + offset] || '') : '',
        currentPlace: hasExtended ? (cols[9 + offset] || '') : '',
        guardian: hasExtended ? (cols[10 + offset] || '') : (cols[4 + offset] || ''),
        phone: hasExtended ? (cols[11 + offset] || '') : (cols[5 + offset] || '')
      });
    }
    return students;
  }

  function parseTeacherRows(csvText) {
    var rows = parseCsv(csvText);
    if (rows.length === 0) return [];
    var first = rows[0].join(' ').toLowerCase();
    var startIdx = (first.indexOf('អត្តលេខ') !== -1 || first.indexOf('គោត្តនាម') !== -1 || first.indexOf('តួនាទី') !== -1 || first.indexOf('name') !== -1) ? 1 : 0;
    var list = [];
    for (var i = startIdx; i < rows.length; i++) {
      var cols = rows[i];
      if (!cols[0] && !cols[1] && !cols[2]) continue;
      if (cols.length >= 14) {
        list.push({
          code: cols[0] || String(list.length + 1).padStart(3, '0'),
          lastName: cols[1] || '',
          firstName: cols[2] || '',
          gender: normalizeGender(cols[3]),
          dob: cols[4] || '',
          role: cols[5] || '',
          framework: cols[6] || '',
          salaryStep: cols[7] || '',
          lastSalaryDate: cols[8] || '',
          education: cols[9] || '',
          diploma: cols[10] || '',
          specialization: cols[11] || '',
          startDate: cols[12] || '',
          currentPlace: cols[13] || ''
        });
      } else {
        var hasExtended = cols.length >= 12;
        list.push({
          code: cols[0] || String(list.length + 1).padStart(3, '0'),
          lastName: cols[1] || '',
          firstName: cols[2] || '',
          gender: normalizeGender(cols[3]),
          dob: cols[4] || '',
          role: cols[5] || '',
          framework: cols[6] || '',
          salaryStep: cols[7] || '',
          lastSalaryDate: '',
          education: cols[8] || '',
          diploma: hasExtended ? (cols[9] || '') : '',
          specialization: hasExtended ? (cols[10] || '') : '',
          startDate: hasExtended ? (cols[11] || '') : (cols[9] || ''),
          currentPlace: hasExtended ? (cols[12] || '') : (cols[10] || '')
        });
      }
    }
    return list;
  }

  global.SchoolApp = global.SchoolApp || {};
  global.SchoolApp.CSV = {
    downloadCsv: downloadCsv,
    parseCsv: parseCsv,
    parseStudentRows: parseStudentRows,
    parseTeacherRows: parseTeacherRows
  };
})(window);
