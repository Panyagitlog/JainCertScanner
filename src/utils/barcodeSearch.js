const identifierFields = ['user_id', 'enrollment_no', 'sidh_id'];

export const normalizeBarcode = (value) =>
  String(value ?? '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/\s+/g, '')
    .trim()
    .toUpperCase();

export const isValidBarcode = (value) => {
  const normalized = normalizeBarcode(value);
  return normalized.length > 0 && normalized.length <= 128;
};

export const findStudentByBarcode = async (database, barcode) => {
  const normalized = normalizeBarcode(barcode);
  if (!isValidBarcode(normalized)) return { status: 'INVALID', student: null };

  for (const field of identifierFields) {
    const rows = await database.getAllAsync(
      `SELECT * FROM students WHERE ${field} = ? LIMIT 2`,
      normalized
    );

    if (rows.length > 1) {
      return { status: 'INVALID', student: null, message: 'Barcode matches multiple records.' };
    }
    if (rows.length === 1) return { status: 'MATCH', student: rows[0] };
  }

  return { status: 'NOT_FOUND', student: null };
};

export const searchStudentByBarcode = (students, scannedCode) => {
  const code = normalizeBarcode(scannedCode);
  if (!code || !Array.isArray(students)) return null;

  for (const field of ['userId', 'enrolmentNo', 'sidhId']) {
    const matches = students.filter(
      (student) => normalizeBarcode(student[field]) === code
    );
    if (matches.length === 1) return matches[0];
    if (matches.length > 1) return null;
  }

  return null;
};