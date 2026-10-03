import { normalizeBarcode } from '../utils/barcodeSearch.js';

const toStudent = (row) => ({
  id: row.id,
  userId: row.user_id || '',
  enrolmentNo: row.enrollment_no || '',
  sidhId: row.sidh_id || '',
  institutionalClient: row.company,
  studentName: row.student_name,
  courseName: row.course_name,
  courseCode: row.course_code,
  industryOJT: row.company,
  mobileNumber: row.mobile,
  email: row.email,
  dob: row.dob,
  fathersName: row.father_name,
  mothersName: row.mother_name,
  aadharNo: row.aadhaar_last4 ? `XXXX XXXX ${row.aadhaar_last4}` : '',
  result: row.result,
  grade: row.grade,
  ojtStatus: row.ojt_status,
  remark: row.remark,
  receivedDate: row.received_date,
  receivedTime: row.received_time,
  receivedAt: row.received_at,
});

export const listStudents = async (database, limit = 100, offset = 0) => {
  const rows = await database.getAllAsync(
    'SELECT * FROM students ORDER BY student_name COLLATE NOCASE, id LIMIT ? OFFSET ?',
    limit,
    offset
  );
  return rows.map(toStudent);
};

export const listAllStudents = async (database) => {
  const rows = await database.getAllAsync(
    'SELECT * FROM students ORDER BY student_name COLLATE NOCASE, id'
  );
  return rows.map(toStudent);
};

export const searchStudents = async (database, query, status, limit = 50, offset = 0) => {
  const conditions = [];
  const parameters = [];

  if (status === 'RECEIVED') conditions.push("remark = 'Received'");
  if (status === 'PENDING') conditions.push("remark != 'Received'");
  if (query.trim()) {
    const searchFields = [
      'student_name', 'user_id', 'enrollment_no', 'sidh_id', 'mobile', 'company', 'course_name',
    ];
    conditions.push(`(${searchFields.map((field) => `${field} LIKE ? ESCAPE char(92)`).join(' OR ')})`);
    const escapedQuery = query.trim().replace(/[\\%_]/g, '\\$&');
    searchFields.forEach(() => parameters.push(`${escapedQuery}%`));
  }

  parameters.push(limit, offset);
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = await database.getAllAsync(
    `SELECT * FROM students ${where}
     ORDER BY student_name COLLATE NOCASE, id
     LIMIT ? OFFSET ?`,
    ...parameters
  );
  return rows.map(toStudent);
};

export const importStudents = async (database, rows, filename) => {
  const importedAt = new Date().toISOString();
  const seenIdentifiers = new Set();
  const records = [];
  let failedRows = 0;
  let duplicateRows = 0;

  for (const row of rows) {
    const userId = normalizeBarcode(row.userId);
    const enrollmentNo = normalizeBarcode(row.enrolmentNo);
    const sidhId = normalizeBarcode(row.sidhId);
    const identifiers = [userId, enrollmentNo, sidhId].filter(Boolean);

    if (identifiers.length === 0) {
      failedRows += 1;
      continue;
    }
    if (identifiers.some((identifier) => seenIdentifiers.has(identifier))) {
      duplicateRows += 1;
      continue;
    }
    identifiers.forEach((identifier) => seenIdentifiers.add(identifier));

    const aadhaarDigits = String(row.aadharNo || '').replace(/\D/g, '');
    records.push([
      userId || null,
      enrollmentNo || null,
      sidhId || null,
      String(row.studentName || ''),
      String(row.courseName || ''),
      String(row.courseCode || ''),
      String(row.industryOJT || row.institutionalClient || ''),
      String(row.mobileNumber || ''),
      String(row.email || ''),
      String(row.dob || ''),
      String(row.fathersName || ''),
      String(row.mothersName || ''),
      aadhaarDigits.slice(-4),
      String(row.result || ''),
      String(row.grade || ''),
      String(row.ojtStatus || ''),
      String(row.remark || '').trim().toLowerCase() === 'received'
        ? 'Received'
        : String(row.remark || '').trim() || 'Pending',
      String(row.receivedDate || ''),
      String(row.receivedTime || ''),
      importedAt,
      importedAt,
    ]);
  }

  try {
    await database.withTransactionAsync(async () => {
      const importSession = await database.runAsync(
        `INSERT INTO import_sessions
          (filename, total_rows, successful_rows, failed_rows, duplicate_rows, imported_at, status)
         VALUES (?, ?, 0, ?, ?, ?, 'IN_PROGRESS')`,
        filename,
        rows.length,
        failedRows,
        duplicateRows,
        importedAt
      );

      for (const record of records) {
        await database.runAsync(
          `INSERT INTO students (
            user_id, enrollment_no, sidh_id, student_name, course_name, course_code,
            company, mobile, email, dob, father_name, mother_name, aadhaar_last4,
            result, grade, ojt_status, remark, received_date, received_time,
            created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(user_id) DO UPDATE SET
            enrollment_no = excluded.enrollment_no,
            sidh_id = excluded.sidh_id,
            student_name = excluded.student_name,
            course_name = excluded.course_name,
            course_code = excluded.course_code,
            company = excluded.company,
            mobile = excluded.mobile,
            email = excluded.email,
            dob = excluded.dob,
            father_name = excluded.father_name,
            mother_name = excluded.mother_name,
            aadhaar_last4 = excluded.aadhaar_last4,
            result = excluded.result,
            grade = excluded.grade,
            ojt_status = excluded.ojt_status,
            remark = CASE WHEN students.remark = 'Received' THEN students.remark ELSE excluded.remark END,
            received_date = CASE WHEN students.remark = 'Received' THEN students.received_date ELSE excluded.received_date END,
            received_time = CASE WHEN students.remark = 'Received' THEN students.received_time ELSE excluded.received_time END,
            updated_at = excluded.updated_at`,
          ...record
        );
      }

      await database.runAsync(
        `UPDATE import_sessions
         SET successful_rows = ?, status = 'COMPLETED'
         WHERE id = ?`,
        records.length,
        importSession.lastInsertRowId
      );
      await database.runAsync(
        `INSERT INTO audit_log
          (action, entity_type, entity_id, new_value, performed_at)
         VALUES ('IMPORT', 'STUDENTS', ?, ?, ?)`,
        String(importSession.lastInsertRowId),
        JSON.stringify({ successfulRows: records.length, failedRows, duplicateRows }),
        importedAt
      );
      await database.runAsync(
        `INSERT INTO settings (key, value, updated_at)
         VALUES ('last_import_filename', ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
        filename,
        importedAt
      );
    });
  } catch (error) {
    await database.runAsync(
      `INSERT INTO import_sessions
        (filename, total_rows, successful_rows, failed_rows, duplicate_rows, imported_at, status, error_message)
       VALUES (?, ?, 0, ?, ?, ?, 'FAILED', 'Import transaction rolled back')`,
      filename,
      rows.length,
      failedRows,
      duplicateRows,
      new Date().toISOString()
    );
    throw error;
  }

  return {
    totalRows: rows.length,
    successfulRows: records.length,
    failedRows,
    duplicateRows,
  };
};

export const getStudentCounts = async (database) => {
  const row = await database.getFirstAsync(`
    SELECT
      COUNT(*) AS total,
      SUM(CASE WHEN remark = 'Received' THEN 1 ELSE 0 END) AS received
    FROM students
  `);
  return { total: row.total || 0, received: row.received || 0 };
};

export const findStudentById = async (database, id) => {
  const row = await database.getFirstAsync('SELECT * FROM students WHERE id = ?', id);
  return row ? toStudent(row) : null;
};

export const restorePendingStudent = async (database, id, receivedAt) => {
  await database.runAsync(
    `UPDATE students
     SET remark = 'Pending', received_date = '', received_time = '', received_at = NULL,
         updated_at = ?
     WHERE id = ? AND remark = 'Received' AND received_at = ?`,
    new Date().toISOString(),
    id,
    receivedAt
  );
};

export { toStudent };
