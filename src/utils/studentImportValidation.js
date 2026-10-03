import { normalizeBarcode } from './barcodeSearch.js';

export const validateStudentRows = (rows) => {
  const identifiers = new Set();
  const issues = [];
  let validRows = 0;
  let duplicateRows = 0;
  let missingIdRows = 0;

  rows.forEach((row, index) => {
    const keys = [row.userId, row.enrolmentNo, row.sidhId]
      .map(normalizeBarcode)
      .filter(Boolean);
    if (keys.length === 0) {
      missingIdRows += 1;
      issues.push(`Row ${index + 2}: no User ID, enrolment number, or SIDH ID.`);
      return;
    }
    if (keys.some((key) => identifiers.has(key))) {
      duplicateRows += 1;
      issues.push(`Row ${index + 2}: duplicate identifier.`);
      return;
    }
    keys.forEach((key) => identifiers.add(key));
    validRows += 1;
  });

  return {
    totalRows: rows.length,
    validRows,
    duplicateRows,
    missingIdRows,
    issues: issues.slice(0, 20),
  };
};
