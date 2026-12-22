/* Laporan bulanan Artha Suri Kost: PDF (jsPDF + autotable) dan Excel (ExcelJS).
   Input R = data laporan yang sudah dihitung oleh halaman (lihat reportData di index.html). */
(function (g) {
  const fmt = n => String(Math.round(Math.abs(+n || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const rp = n => ((+n || 0) < 0 ? '-' : '') + 'Rp ' + fmt(n);
  const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const dmy = d => d ? (+d.slice(8, 10)) + ' ' + BLN[+d.slice(5, 7) - 1] + ' ' + d.slice(0, 4) : '';
  const C = { ink: [20, 24, 27], mute: [96, 106, 114], red: [232, 37, 26], redbg: [253, 236, 235], green: [15, 120, 60],
    greenbg: [212, 240, 221], greentx: [15, 90, 44], panel: [238, 242, 245], line: [211, 218, 224], amber: [255, 244, 214], ambertx: [122, 83, 0], white: [255, 255, 255] };
  const ST = { lunas: 'Lunas', belum: 'Belum bayar', kurang: 'Kurang', kosong: 'Kosong', nobill: 'Tanpa tagihan' };

  /* ---------------- PDF ---------------- */
  function pdf(R, jsPDF) {
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const clean = v => typeof v === 'string' ? v.replace(/[\u00b7\u2212\u2013\u2014]/g, '-').replace(/\u2026/g, '...').replace(/[^\x00-\xff]/g, '') : Array.isArray(v) ? v.map(clean) : v;
    const rawText = doc.text.bind(doc); doc.text = (t, ...a) => rawText(clean(t), ...a);
    const W = 210, M = 14, CW = W - 2 * M;
    const fill = c => doc.setFillColor(...c), stroke = c => doc.setDrawColor(...c), color = c => doc.setTextColor(...c);
    const font = (sz, b) => { doc.setFont('helvetica', b ? 'bold' : 'normal'); doc.setFontSize(sz) };
    const fit = (t, w) => { t = String(t || ''); while (t.length > 1 && doc.getTextWidth(t) > w) t = t.slice(0, -3) + '..'; return t };
    const section = (t, y, sub) => { font(12, 1); color(C.ink); doc.text(t, M, y); const w = doc.getTextWidth(t); if (sub) { font(8.5); color(C.mute); doc.text(sub, M + w + 3, y) } };

    // header
    fill(C.red); doc.rect(0, 0, W, 3.5, 'F');
    font(9); color(C.mute); doc.text('Laporan keuangan bulanan', M, 14);
    font(22, 1); color(C.ink); doc.text(R.kost, M, 23);
    font(14); doc.text(R.perLabel, M, 31);
    const stTxt = R.final ? 'Sudah tutup buku' : 'Sementara - belum tutup buku';
    font(9, 1); const sw = doc.getTextWidth(stTxt) + 8;
    fill(R.final ? C.greenbg : C.amber); doc.roundedRect(W - M - sw, 17, sw, 7.5, 3.7, 3.7, 'F');
    color(R.final ? C.greentx : C.ambertx); doc.text(stTxt, W - M - sw / 2, 22, { align: 'center' });
    font(8); color(C.mute); doc.text('Dicetak ' + R.printed, W - M, 30, { align: 'right' });

    // KPI boxes
    let y = 38; const gap = 3, bw = (CW - 3 * gap) / 4, bh = 24;
    const kp = [['Saldo awal ' + R.monShort, R.open], ['+ Uang masuk', R.tin], ['- Uang keluar', R.tout], ['= Saldo akhir', R.end]];
    kp.forEach(([l, v], i) => {
      const x = M + i * (bw + gap), last = i === 3;
      fill(last ? C.ink : C.panel); doc.roundedRect(x, y, bw, bh, 2.5, 2.5, 'F');
      font(8); color(last ? [200, 206, 211] : C.mute); doc.text(l, x + 4, y + 7);
      font(12.5, 1); color(last ? C.white : C.ink); doc.text(rp(v), x + 4, y + 17);
    });
    if (R.ambil) { font(7.5); color(C.mute); doc.text('Uang keluar termasuk pengambilan pemilik ' + rp(R.ambil), M + 2 * (bw + gap) + 4, y + bh + 4) }

    // resume (full width, page 1)
    y = 76; section('Resume ' + R.perLabel, y, R.final ? '' : 'angka sementara');
    doc.autoTable({
      startY: y + 3, margin: { left: M, right: M + 30 }, theme: 'plain', styles: { fontSize: 9, cellPadding: { top: 1.5, bottom: 1.5, left: 2, right: 2 }, textColor: C.ink },
      columnStyles: { 1: { halign: 'right', cellWidth: 40 } },
      body: R.resume.map(([l, v]) => [l, v === null || v === undefined ? '' : rp(v)]),
      didParseCell: d => { const k = R.resume[d.row.index][2];
        if (k === 'sec') { d.cell.styles.fontStyle = 'bold'; d.cell.styles.fontSize = 10; d.cell.styles.cellPadding = { top: 4.5, bottom: 1.5, left: 2, right: 2 } }
        if (k === 'tot') d.cell.styles.fontStyle = 'bold';
        if (k === 'hl') { d.cell.styles.textColor = C.red; d.cell.styles.fontStyle = 'bold' }
        if (k === 'big') { d.cell.styles.fillColor = C.ink; d.cell.styles.textColor = C.white; d.cell.styles.fontStyle = 'bold'; d.cell.styles.fontSize = 10.5; d.cell.styles.cellPadding = 2.6 }
        if (k === 'ok') { d.cell.styles.fillColor = C.greenbg; d.cell.styles.textColor = C.greentx; d.cell.styles.fontStyle = 'bold'; d.cell.styles.fontSize = 10.5; d.cell.styles.cellPadding = 2.6 } },
      didDrawCell: d => { const k = R.resume[d.row.index][2]; if (k === 'big' || k === 'ok' || k === 'sec') return; stroke(k === 'tot' ? C.ink : C.line); doc.setLineWidth(k === 'tot' ? 0.35 : 0.12); doc.line(d.cell.x, d.cell.y + d.cell.height, d.cell.x + d.cell.width, d.cell.y + d.cell.height) }
    });

    // page 2: rooms grid + trend
    doc.addPage(); y = 20;
    section('Status sewa kamar', y, `${R.nPaid} dari ${R.nOcc} kamar terisi lunas`);
    if (R.due) { font(9, 1); const t = 'Belum masuk ' + rp(R.due); const tw2 = doc.getTextWidth(t) + 8; fill(C.red); doc.roundedRect(W - M - tw2, y - 5, tw2, 7, 3.5, 3.5, 'F'); color(C.white); doc.text(t, W - M - tw2 / 2, y - 0.4, { align: 'center' }) }
    const cols = 6, tg = 2.5, tw = (CW - (cols - 1) * tg) / cols, th = 18;
    R.rooms.forEach((r, i) => {
      const x = M + (i % cols) * (tw + tg), ty = y + 4 + Math.floor(i / cols) * (th + tg);
      const bg = r.st === 'lunas' ? C.greenbg : r.st === 'belum' ? C.red : r.st === 'kurang' ? C.redbg : C.white;
      fill(bg); stroke(r.st === 'kurang' ? C.red : C.line); doc.setLineWidth(r.st === 'kurang' ? 0.6 : 0.3);
      doc.roundedRect(x, ty, tw, th, 2, 2, r.st === 'kosong' || r.st === 'nobill' || r.st === 'kurang' ? 'FD' : 'F');
      const tc = r.st === 'belum' ? C.white : r.st === 'lunas' ? C.greentx : r.st === 'kosong' ? C.mute : C.ink;
      font(10, 1); color(tc); doc.text(r.c, x + 3, ty + 6);
      font(8); doc.text(fit(r.tenant || '-', tw - 6), x + 3, ty + 10.8);
      font(7); const s = r.st === 'lunas' ? 'Lunas ' + fmt(r.pd) : r.st === 'belum' ? 'Belum ' + fmt(r.amt) : r.st === 'kurang' ? 'Kurang ' + fmt(r.amt - r.pd) : ST[r.st];
      doc.text(fit(s, tw - 6), x + 3, ty + 15.3);
    });
    y = y + 4 + 3 * (th + tg) + 10;

    // trend chart
    section('Tren per bulan', y, 'uang masuk vs keluar - angka = kamar terisi');
    const chY = y + 6, chH = 42, n = R.trend.length, slot = CW / Math.max(n, 1), mxT = Math.max(1, ...R.trend.map(t => Math.max(t.tin, t.tout)));
    stroke(C.line); doc.setLineWidth(0.2); doc.line(M, chY + chH, W - M, chY + chH);
    R.trend.forEach((t, i) => {
      const x0 = M + i * slot, bwid = Math.min(5, slot * 0.3), on = t.p === R.per;
      if (on) { fill(C.panel); doc.rect(x0 + 0.5, chY - 2, slot - 1, chH + 11, 'F') }
      const h1 = chH * t.tin / mxT, h2 = chH * t.tout / mxT, mid = x0 + slot / 2;
      fill(C.ink); doc.rect(mid - bwid - 0.4, chY + chH - h1, bwid, h1, 'F');
      fill(C.red); doc.rect(mid + 0.4, chY + chH - h2, bwid, h2, 'F');
      font(7, on); color(on ? C.ink : C.mute); doc.text(t.label, mid, chY + chH + 4, { align: 'center' });
      font(6.5, 1); color(C.ink); doc.text(String(t.occ), mid, chY + chH + 7.8, { align: 'center' });
    });
    font(7); color(C.mute);
    fill(C.ink); doc.rect(W - M - 52, y - 3.2, 3, 3, 'F'); doc.text('Masuk', W - M - 48, y - 0.6);
    fill(C.red); doc.rect(W - M - 34, y - 3.2, 3, 3, 'F'); doc.text('Keluar', W - M - 30, y - 0.6);

    // categories (page 2, below trend)
    let cy = chY + chH + 22;
    const catH = 8 + R.cats.length * 6.3;
    if (cy + catH > 282) { doc.addPage(); cy = 20 }
    section('Pengeluaran per kategori', cy, 'abu-abu = biaya tetap (dasar bonus 10%) - tanpa pengambilan pemilik'); cy += 6;
    const bx = M + 48, bwMax = CW - 48 - 30, mx = Math.max(1, ...R.cats.map(c => c[1]));
    R.cats.forEach(([l, v, fx]) => {
      font(8); color(C.ink); doc.text(fit(l, 46), M, cy + 2.7);
      fill(C.panel); doc.rect(bx, cy, bwMax, 3.8, 'F'); fill(fx ? C.mute : C.ink); doc.rect(bx, cy, Math.max(0.6, bwMax * v / mx), 3.8, 'F');
      doc.text(fmt(v), W - M, cy + 2.7, { align: 'right' }); cy += 6.3;
    });


    // penghuni + transaksi
    const head = { fillColor: C.ink, textColor: C.white, fontStyle: 'bold', fontSize: 8.5 };
    doc.addPage(); const py = 20; section('Daftar penghuni & pembayaran', py);
    doc.autoTable({
      startY: py + 4, showFoot: 'lastPage', margin: { left: M, right: M }, headStyles: head, styles: { fontSize: 8.5, cellPadding: 2, lineColor: C.line, lineWidth: 0.1 }, alternateRowStyles: { fillColor: [248, 250, 251] },
      head: [['Kamar', 'Penghuni', 'Tagihan', 'Dibayar', 'Sisa', 'Tanggal bayar', 'Status']],
      columnStyles: { 0: { fontStyle: 'bold', cellWidth: 16 }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' } },
      body: R.rooms.map(r => [r.c, r.tenant || '-', r.amt ? fmt(r.amt) : '', r.pd ? fmt(r.pd) : '', r.amt > r.pd ? fmt(r.amt - r.pd) : '', r.dates.map(dmy).join(', '), ST[r.st] + (r.note ? ' · ' + r.note : '')]),
      foot: [['', 'Total', fmt(R.rooms.reduce((s, r) => s + (r.amt || 0), 0)), fmt(R.rooms.reduce((s, r) => s + (r.pd || 0), 0)), fmt(R.due), '', '']],
      footStyles: { fillColor: C.panel, textColor: C.ink, fontStyle: 'bold', halign: 'right' },
      didParseCell: d => { if (d.section === 'body' && d.column.index === 6) { const s = R.rooms[d.row.index].st; if (s === 'lunas') { d.cell.styles.fillColor = C.greenbg; d.cell.styles.textColor = C.greentx } if (s === 'belum' || s === 'kurang') { d.cell.styles.fillColor = C.red; d.cell.styles.textColor = C.white; d.cell.styles.fontStyle = 'bold' } } }
    });
    let ty = doc.lastAutoTable.finalY + 12;
    if (ty > 250) { doc.addPage(); ty = 20 }
    section('Rincian transaksi', ty, R.tx.length + ' transaksi');
    let run = R.open;
    const rows = R.tx.map(t => { run += t.kind === 'in' ? t.amount : -t.amount; return [dmy(t.date), t.title + (t.sub ? '\n' + t.sub : ''), t.catL, t.kind === 'in' ? fmt(t.amount) : '', t.kind === 'out' ? fmt(t.amount) : '', fmt(run)] });
    doc.autoTable({
      startY: ty + 4, showFoot: 'lastPage', margin: { left: M, right: M, top: 18 }, headStyles: head, styles: { fontSize: 8, cellPadding: 1.8, lineColor: C.line, lineWidth: 0.1, valign: 'middle' }, alternateRowStyles: { fillColor: [248, 250, 251] },
      head: [['Tanggal', 'Keterangan', 'Kategori', 'Masuk', 'Keluar', 'Saldo']],
      columnStyles: { 0: { cellWidth: 20 }, 2: { cellWidth: 32 }, 3: { halign: 'right', cellWidth: 22 }, 4: { halign: 'right', cellWidth: 22 }, 5: { halign: 'right', cellWidth: 24 } },
      body: [['', 'Saldo awal ' + R.monShort, '', '', '', fmt(R.open)], ...rows],
      foot: [['', 'Total', '', fmt(R.tin), fmt(R.tout), fmt(R.end)]],
      footStyles: { fillColor: C.panel, textColor: C.ink, fontStyle: 'bold', halign: 'right' },
      didParseCell: d => { if (d.section === 'body' && d.column.index === 4 && d.cell.raw) d.cell.styles.textColor = C.red; if (d.section === 'body' && d.column.index === 3 && d.cell.raw) d.cell.styles.textColor = C.green; if (d.section === 'body' && d.row.index === 0) d.cell.styles.fontStyle = 'bold' }
    });

    // footer on every page
    const pages = doc.getNumberOfPages();
    for (let i = 1; i <= pages; i++) {
      doc.setPage(i); font(7.5); color(C.mute); stroke(C.line); doc.setLineWidth(0.2); doc.line(M, 287, W - M, 287);
      doc.text(R.kost + '  |  Laporan ' + R.perLabel, M, 291.5); doc.text('Halaman ' + i + ' dari ' + pages, W - M, 291.5, { align: 'right' });
    }
    return doc.output('arraybuffer');
  }

  /* ---------------- Excel ---------------- */
  async function xlsx(R, ExcelJS) {
    const wb = new ExcelJS.Workbook(); wb.creator = R.kost; wb.created = new Date();
    const RP = '"Rp" #,##0;[Red]-"Rp" #,##0;"-"';
    const hex = c => 'FF' + c.map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase();
    const solid = c => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: hex(c) } });
    const thin = { style: 'thin', color: { argb: hex(C.line) } }, box = { top: thin, left: thin, bottom: thin, right: thin };
    const headRow = (ws, row) => { row.eachCell(c => { c.fill = solid(C.ink); c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.alignment = { vertical: 'middle' }; c.border = box }); row.height = 20 };
    const title = (ws, t, sub, span) => {
      ws.mergeCells(1, 1, 1, span); ws.getCell(1, 1).value = R.kost; ws.getCell(1, 1).font = { size: 16, bold: true };
      ws.mergeCells(2, 1, 2, span); ws.getCell(2, 1).value = t + ' · ' + R.perLabel; ws.getCell(2, 1).font = { size: 12, color: { argb: hex(C.mute) } };
      ws.mergeCells(3, 1, 3, span); ws.getCell(3, 1).value = sub; ws.getCell(3, 1).font = { size: 9, italic: true, color: { argb: hex(R.final ? C.greentx : C.ambertx) } };
      for (let c = 1; c <= span; c++) ws.getCell(4, c).border = { top: { style: 'medium', color: { argb: hex(C.red) } } };
    };
    const status = (R.final ? 'Sudah tutup buku' : 'Sementara - belum tutup buku') + ' · dicetak ' + R.printed;

    // 1. Ringkasan
    const s1 = wb.addWorksheet('Ringkasan', { views: [{ showGridLines: false }], pageSetup: { paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
    s1.columns = [{ width: 62 }, { width: 20 }];
    title(s1, 'Ringkasan', status, 2);
    let r = 6;
    const put = (l, v, o = {}) => { const row = s1.getRow(r++); row.getCell(1).value = l; row.getCell(2).value = v; row.getCell(2).numFmt = RP;
      row.eachCell(c => { c.border = { bottom: thin }; if (o.bold) c.font = { bold: true }; if (o.fill) c.fill = solid(o.fill); if (o.color) c.font = { bold: true, color: { argb: hex(o.color) } } }); return row };
    const sec = t => { const c = s1.getCell(r++, 1); c.value = t; c.font = { bold: true, size: 12 }; r++ };
    sec('Resume');
    R.resume.forEach(([l, v, k]) => {
      if (k === 'sec') { r++; const c = s1.getCell(r++, 1); c.value = l; c.font = { bold: true, size: 11 }; return }
      const row = put(l, v, k === 'tot' ? { bold: true } : k === 'hl' ? { color: C.red } : k === 'big' ? { bold: true, fill: C.panel } : k === 'ok' ? { bold: true, fill: C.greenbg } : {});
      if (k === 'big' || k === 'ok') row.eachCell(c => { c.font = { bold: true, size: 12, color: { argb: hex(k === 'ok' ? C.greentx : C.ink) } } });
    });
    r++; sec('Status sewa');
    put('Kamar terisi lunas', null).getCell(2).value = `${R.nPaid} dari ${R.nOcc}`;
    put('Sewa belum masuk', R.due, R.due ? { color: C.red } : {});
    r++; sec('Pengeluaran per kategori');
    R.cats.forEach(([l, v, fx]) => put(l + (fx ? ' (biaya tetap)' : ''), v));

    // 2. Penghuni
    const s2 = wb.addWorksheet('Penghuni', { views: [{ state: 'frozen', ySplit: 5, showGridLines: false }], pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
    s2.columns = [{ width: 9 }, { width: 20 }, { width: 15 }, { width: 15 }, { width: 15 }, { width: 24 }, { width: 15 }, { width: 30 }];
    title(s2, 'Daftar penghuni & pembayaran', status, 8);
    headRow(s2, s2.getRow(5)); s2.getRow(5).values = ['Kamar', 'Penghuni', 'Tagihan', 'Dibayar', 'Sisa', 'Tanggal bayar', 'Status', 'Catatan']; headRow(s2, s2.getRow(5));
    R.rooms.forEach((x, i) => {
      const n = 6 + i, row = s2.getRow(n);
      row.values = [x.c, x.tenant || '', x.amt || 0, x.pd || 0, null, x.dates.map(dmy).join(', '), ST[x.st], x.note || ''];
      row.getCell(5).value = { formula: `MAX(0,C${n}-D${n})`, result: Math.max(0, (x.amt || 0) - (x.pd || 0)) };
      [3, 4, 5].forEach(c => row.getCell(c).numFmt = RP);
      row.eachCell({ includeEmpty: true }, c => { c.border = box });
      row.getCell(1).font = { bold: true };
      const sc = row.getCell(7);
      if (x.st === 'lunas') { sc.fill = solid(C.greenbg); sc.font = { color: { argb: hex(C.greentx) }, bold: true } }
      if (x.st === 'belum' || x.st === 'kurang') { sc.fill = solid(C.red); sc.font = { color: { argb: 'FFFFFFFF' }, bold: true } }
      if (x.st === 'kosong') row.eachCell(c => c.font = { color: { argb: hex(C.mute) }, italic: true });
    });
    const tr = 6 + R.rooms.length, trow = s2.getRow(tr);
    trow.getCell(2).value = 'Total';
    ['C', 'D', 'E'].forEach((col, j) => { const c = trow.getCell(3 + j); c.value = { formula: `SUM(${col}6:${col}${tr - 1})` }; c.numFmt = RP });
    trow.eachCell({ includeEmpty: true }, c => { if (c.col <= 8) { c.font = { bold: true }; c.fill = solid(C.panel); c.border = box } });

    // 3. Cash flow
    const s3 = wb.addWorksheet('Cash flow', { views: [{ state: 'frozen', ySplit: 5, showGridLines: false }], pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
    s3.columns = [{ width: 6 }, { width: 13 }, { width: 34 }, { width: 22 }, { width: 8 }, { width: 15 }, { width: 15 }, { width: 16 }, { width: 11 }, { width: 34 }];
    title(s3, 'Cash flow', status, 10);
    s3.getRow(5).values = ['No', 'Tanggal', 'Keterangan', 'Kategori', 'Kamar', 'Masuk', 'Keluar', 'Saldo', 'Metode', 'Catatan']; headRow(s3, s3.getRow(5));
    const o = s3.getRow(6); o.values = ['', null, 'Saldo awal ' + R.monShort, '', '', null, null, R.open, '', ''];
    o.getCell(8).numFmt = RP; o.eachCell({ includeEmpty: true }, c => { if (c.col <= 10) { c.font = { bold: true }; c.fill = solid(C.panel); c.border = box } });
    R.tx.forEach((t, i) => {
      const n = 7 + i, row = s3.getRow(n), d = t.date.split('-').map(Number);
      row.values = [i + 1, new Date(Date.UTC(d[0], d[1] - 1, d[2])), t.title, t.catL, t.room || '', t.kind === 'in' ? t.amount : null, t.kind === 'out' ? t.amount : null, null, t.method || '', t.sub || ''];
      row.getCell(2).numFmt = 'd mmm yyyy';
      row.getCell(8).value = { formula: `H${n - 1}+N(F${n})-N(G${n})` };
      [6, 7, 8].forEach(c => row.getCell(c).numFmt = RP);
      row.getCell(6).font = { color: { argb: hex(C.green) } }; row.getCell(7).font = { color: { argb: hex(C.red) } };
      row.eachCell({ includeEmpty: true }, c => { if (c.col <= 10) c.border = box });
      if (i % 2) row.eachCell({ includeEmpty: true }, c => { if (c.col <= 10) c.fill = solid([248, 250, 251]) });
    });
    const last = 6 + R.tx.length, f = s3.getRow(last + 1);
    f.getCell(3).value = 'Total';
    f.getCell(6).value = { formula: `SUM(F7:F${last})` }; f.getCell(7).value = { formula: `SUM(G7:G${last})` }; f.getCell(8).value = { formula: `H${last}` };
    [6, 7, 8].forEach(c => f.getCell(c).numFmt = RP);
    f.eachCell({ includeEmpty: true }, c => { if (c.col <= 10) { c.font = { bold: true }; c.fill = solid(C.panel); c.border = box } });
    s3.autoFilter = { from: 'A5', to: 'J' + last };

    // 4. Tren
    const s4 = wb.addWorksheet('Tren bulanan', { views: [{ showGridLines: false }], pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
    s4.columns = [{ width: 16 }, { width: 17 }, { width: 17 }, { width: 17 }, { width: 17 }, { width: 14 }];
    title(s4, 'Tren per bulan', status, 6);
    s4.getRow(5).values = ['Bulan', 'Uang masuk', 'Uang keluar', 'Selisih', 'Saldo akhir', 'Kamar terisi']; headRow(s4, s4.getRow(5));
    R.trend.forEach((t, i) => {
      const n = 6 + i, row = s4.getRow(n);
      row.values = [t.full, t.tin, t.tout, { formula: `B${n}-C${n}`, result: t.tin - t.tout }, t.end, t.occ];
      [2, 3, 4, 5].forEach(c => row.getCell(c).numFmt = RP);
      row.eachCell(c => c.border = box);
      if (t.p === R.per) row.eachCell(c => { c.font = { bold: true }; c.fill = solid(C.panel) });
    });

    return await wb.xlsx.writeBuffer();
  }

  g.KostReport = { pdf, xlsx };
})(typeof window !== 'undefined' ? window : globalThis);
