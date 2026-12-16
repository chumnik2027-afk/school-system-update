/**
 * Pure-JS Offline XLSX Exporter (OpenXML + Uncompressed ZIP)
 * Zero external dependencies, works 100% offline in any modern browser.
 */
(function (global) {
  'use strict';

  const encoder = new TextEncoder();

  // Precompute CRC32 table
  const CRC_TABLE = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    CRC_TABLE[i] = c >>> 0;
  }

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function escXml(val) {
    if (val === null || val === undefined) return '';
    return String(val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function colLetters(colIndexZeroBased) {
    let n = colIndexZeroBased + 1;
    let s = '';
    while (n > 0) {
      const r = (n - 1) % 26;
      s = String.fromCharCode(65 + r) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }

  function cellRef(r, c) {
    return colLetters(c) + (r + 1);
  }

  /**
   * Style IDs in styles.xml:
   * 0: default (Khmer OS Siemreap 10, left)
   * 1: centered title bold (Khmer OS Siemreap 11, bold, center)
   * 2: table header (bold, center, wrap, fill #E2E8F0, thin border)
   * 3: table cell left (thin border, wrap)
   * 4: table cell center (thin border, center, wrap)
   * 5: table cell number center (thin border, center)
   * 6: subtitle / right text
   */
  function buildStylesXml() {
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="3">
    <font><sz val="10"/><name val="Khmer OS Siemreap"/></font>
    <font><b/><sz val="11"/><name val="Khmer OS Muol Light"/></font>
    <font><b/><sz val="10"/><name val="Khmer OS Siemreap"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE2E8F0"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FF334155"/></left>
      <right style="thin"><color rgb="FF334155"/></right>
      <top style="thin"><color rgb="FF334155"/></top>
      <bottom style="thin"><color rgb="FF334155"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="7">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="2" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
  </cellXfs>
</styleSheet>`;
  }

  /**
   * sheetDef: {
   *   name: string (max 31 chars),
   *   rows: Array<Array<string | number | { v: any, s?: number }>>,
   *   merges?: Array<{ s: { r, c }, e: { r, c } }>,
   *   colWidths?: Array<number>,
   *   landscape?: boolean
   * }
   */
  function buildSheetXml(sheetDef) {
    let colsXml = '';
    if (sheetDef.colWidths && sheetDef.colWidths.length) {
      colsXml = '<cols>' + sheetDef.colWidths.map((w, i) =>
        `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`
      ).join('') + '</cols>';
    }

    const rowXmls = [];
    const rows = sheetDef.rows || [];
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r] || [];
      const cells = [];
      for (let c = 0; c < row.length; c++) {
        const raw = row[c];
        if (raw === null || raw === undefined || raw === '') continue;
        let val = raw;
        let style = 0;
        if (typeof raw === 'object' && raw !== null && 'v' in raw) {
          val = raw.v;
          style = raw.s || 0;
        }
        if (val === null || val === undefined || val === '') continue;
        const ref = cellRef(r, c);
        if (typeof val === 'number' && Number.isFinite(val)) {
          cells.push(`<c r="${ref}" s="${style}"><v>${val}</v></c>`);
        } else {
          cells.push(`<c r="${ref}" t="inlineStr" s="${style}"><is><t xml:space="preserve">${escXml(val)}</t></is></c>`);
        }
      }
      if (cells.length) {
        rowXmls.push(`<row r="${r + 1}">${cells.join('')}</row>`);
      }
    }

    let mergeXml = '';
    if (sheetDef.merges && sheetDef.merges.length) {
      mergeXml = `<mergeCells count="${sheetDef.merges.length}">` +
        sheetDef.merges.map(m => `<mergeCell ref="${cellRef(m.s.r, m.s.c)}:${cellRef(m.e.r, m.e.c)}"/>`).join('') +
        '</mergeCells>';
    }

    const orientation = sheetDef.landscape ? 'landscape' : 'portrait';

    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews><sheetView workbookViewId="0"/></sheetViews>
  <sheetFormatPr defaultRowHeight="20"/>
  ${colsXml}
  <sheetData>${rowXmls.join('')}</sheetData>
  ${mergeXml}
  <pageSetup paperSize="9" orientation="${orientation}" fitToWidth="1" fitToHeight="0"/>
</worksheet>`;
  }

  function createZip(entries) {
    // entries: [{ path: string, data: Uint8Array }]
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    for (const entry of entries) {
      const nameBytes = encoder.encode(entry.path);
      const data = entry.data;
      const crc = crc32(data);
      const size = data.length;

      // Local File Header (30 + nameBytes.length)
      const local = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(local.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true); // version needed
      lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
      lv.setUint16(8, 0, true); // compression: store
      lv.setUint16(10, 0, true);
      lv.setUint16(12, 0, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, size, true);
      lv.setUint32(22, size, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      local.set(nameBytes, 30);

      localParts.push(local, data);

      // Central Directory Header (46 + nameBytes.length)
      const cd = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(cd.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, 0, true);
      cv.setUint16(14, 0, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, size, true);
      cv.setUint32(24, size, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      cd.set(nameBytes, 46);

      centralParts.push(cd);
      offset += local.length + size;
    }

    const centralSize = centralParts.reduce((sum, p) => sum + p.length, 0);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    const totalLen = offset + centralSize + eocd.length;
    const out = new Uint8Array(totalLen);
    let pos = 0;
    for (const part of localParts) {
      out.set(part, pos);
      pos += part.length;
    }
    for (const part of centralParts) {
      out.set(part, pos);
      pos += part.length;
    }
    out.set(eocd, pos);
    return out;
  }

  function sanitizeSheetName(name, usedNames) {
    let clean = String(name || 'Sheet')
      .replace(/[\\/*?:[\]]/g, ' ')
      .trim()
      .slice(0, 31) || 'Sheet';
    let candidate = clean;
    let idx = 2;
    while (usedNames.has(candidate)) {
      const suffix = ` (${idx++})`;
      candidate = clean.slice(0, 31 - suffix.length) + suffix;
    }
    usedNames.add(candidate);
    return candidate;
  }

  function buildXlsxBytes(sheets) {
    const usedNames = new Set();
    const normalizedSheets = sheets.map((s) => ({
      ...s,
      safeName: sanitizeSheetName(s.name, usedNames)
    }));

    const entries = [];
    const contentTypeOverrides = normalizedSheets.map((_, i) =>
      `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    ).join('');

    entries.push({
      path: '[Content_Types].xml',
      data: encoder.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${contentTypeOverrides}
</Types>`)
    });

    entries.push({
      path: '_rels/.rels',
      data: encoder.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`)
    });

    const sheetTags = normalizedSheets.map((s, i) =>
      `<sheet name="${escXml(s.safeName)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`
    ).join('');

    entries.push({
      path: 'xl/workbook.xml',
      data: encoder.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>${sheetTags}</sheets>
</workbook>`)
    });

    const sheetRels = normalizedSheets.map((_, i) =>
      `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
    ).join('');

    entries.push({
      path: 'xl/_rels/workbook.xml.rels',
      data: encoder.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${sheetRels}
  <Relationship Id="rId${normalizedSheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`)
    });

    entries.push({
      path: 'xl/styles.xml',
      data: encoder.encode(buildStylesXml())
    });

    normalizedSheets.forEach((s, i) => {
      entries.push({
        path: `xl/worksheets/sheet${i + 1}.xml`,
        data: encoder.encode(buildSheetXml(s))
      });
    });

    return createZip(entries);
  }

  function downloadXlsx(filename, sheets) {
    const bytes = buildXlsxBytes(sheets);
    const blob = new Blob([bytes], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  global.OfflineXlsx = {
    buildXlsxBytes,
    downloadXlsx
  };
})(window);
