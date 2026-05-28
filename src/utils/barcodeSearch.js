// ─────────────────────────────────────────────────────────────────────────────
// barcodeSearch.js
// Searches students by barcode value across userId, enrolmentNo, sidhId
//
// ✅ FIX: Column P "User Id " has a trailing space in Excel.
//         parseExcelFile (excelHelper.js) normalizes headers with .trim()
//         so student.userId is correctly populated now.
//
// This function does exact match first, then partial — so "24JCSV124535"
// will match a userId of "24JCSV124535" exactly.
// ─────────────────────────────────────────────────────────────────────────────

export const searchStudentByBarcode = (students, scannedCode) => {
  if (!scannedCode || !Array.isArray(students)) return null;

  const code = String(scannedCode).trim().toUpperCase();

  console.log('[barcodeSearch] Searching for:', code, '| Total students:', students.length);

  // Debug: log first 3 students to verify userId is populated
  students.slice(0, 3).forEach((s, i) => {
    console.log(`[barcodeSearch] Student[${i}] userId="${s.userId}" enrolment="${s.enrolmentNo}" sidhId="${s.sidhId}"`);
  });

  for (let i = 0; i < students.length; i++) {
    const s = students[i];

    const userId    = String(s.userId     || '').trim().toUpperCase();
    const enrolment = String(s.enrolmentNo || '').trim().toUpperCase();
    const sidhId    = String(s.sidhId      || '').trim().toUpperCase();

    // ── Exact match ──────────────────────────────────────────────────────
    if (code === userId)    { console.log('[barcodeSearch] ✅ Exact userId match:', s.studentName);    return s; }
    if (code === enrolment) { console.log('[barcodeSearch] ✅ Exact enrolment match:', s.studentName); return s; }
    if (code === sidhId)    { console.log('[barcodeSearch] ✅ Exact sidhId match:', s.studentName);    return s; }

    // ── Partial match ─────────────────────────────────────────────────────
    if (userId    && (code.includes(userId)    || userId.includes(code)))    { console.log('[barcodeSearch] ✅ Partial userId match:', s.studentName);    return s; }
    if (enrolment && (code.includes(enrolment) || enrolment.includes(code))) { console.log('[barcodeSearch] ✅ Partial enrolment match:', s.studentName); return s; }
    if (sidhId    && (code.includes(sidhId)    || sidhId.includes(code)))    { console.log('[barcodeSearch] ✅ Partial sidhId match:', s.studentName);    return s; }
  }

  console.log('[barcodeSearch] ❌ No match found for:', code);
  return null;
};