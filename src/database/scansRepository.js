import {
  findStudentByBarcode,
  isValidBarcode,
  normalizeBarcode,
} from '../utils/barcodeSearch.js';
import {
  findStudentById,
  restorePendingStudent,
  toStudent,
} from './studentsRepository.js';

const insertAudit = (database, action, entityId, oldValue, newValue, timestamp) =>
  database.runAsync(
    `INSERT INTO audit_log
      (action, entity_type, entity_id, old_value, new_value, performed_at)
     VALUES (?, 'STUDENT', ?, ?, ?, ?)`,
    action,
    entityId == null ? null : String(entityId),
    oldValue,
    newValue,
    timestamp
  );

export const recordScan = async (database, rawBarcode, sessionId = null) => {
  const barcode = normalizeBarcode(rawBarcode);
  const scannedAt = new Date().toISOString();
  let result;

  await database.withTransactionAsync(async () => {
    let studentMatch = null;
    let status;
    let message = null;

    if (!isValidBarcode(barcode)) {
      status = 'INVALID';
      message = 'Barcode is empty or exceeds the supported length.';
    } else {
      studentMatch = await findStudentByBarcode(database, barcode);
      if (studentMatch.status === 'INVALID') {
        status = 'INVALID';
        message = studentMatch.message || 'Barcode matches multiple records.';
      } else if (studentMatch.status === 'NOT_FOUND') {
        status = 'NOT_FOUND';
        message = 'No student matches this barcode.';
      } else if (studentMatch.student.remark === 'Received') {
        status = 'DUPLICATE';
        message = 'Certificate has already been received.';
      } else {
        status = 'SUCCESS';
      }
    }

    const student = studentMatch?.student;
    if (status === 'SUCCESS' && student) {
      const localScanTime = new Date(scannedAt);
      const receivedDate = [
        String(localScanTime.getDate()).padStart(2, '0'),
        String(localScanTime.getMonth() + 1).padStart(2, '0'),
        localScanTime.getFullYear(),
      ].join('-');
      await database.runAsync(
        `UPDATE students
         SET remark = 'Received', received_at = ?, received_date = ?, received_time = ?,
             updated_at = ?
         WHERE id = ? AND remark != 'Received'`,
        scannedAt,
        receivedDate,
        new Date(scannedAt).toLocaleTimeString('en-IN'),
        scannedAt,
        student.id
      );
    }

    const scan = await database.runAsync(
      `INSERT INTO scans
        (student_id, barcode, scan_status, scanned_at, session_id, error_message, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      student?.id || null,
      barcode,
      status,
      scannedAt,
      sessionId,
      message,
      scannedAt
    );

    await insertAudit(
      database,
      status === 'SUCCESS' ? 'SCAN_RECEIVED' : `SCAN_${status}`,
      student?.id,
      status === 'SUCCESS' ? JSON.stringify({ remark: 'Pending' }) : null,
      status === 'SUCCESS' ? JSON.stringify({ remark: 'Received', scannedAt }) : message,
      scannedAt
    );

    const updatedStudent =
      status === 'SUCCESS' && student
        ? await findStudentById(database, student.id)
        : student
          ? toStudent(student)
          : null;

    result = {
      status,
      student: updatedStudent,
      message,
      scanId: scan.lastInsertRowId,
      scannedAt,
    };
  });
  return result;
};

export const undoScan = async (database, scanId) => {
  const undoneAt = new Date().toISOString();
  let restoredStudent = null;
  await database.withTransactionAsync(async () => {
    const scan = await database.getFirstAsync(
      `SELECT * FROM scans
       WHERE id = ? AND scan_status = 'SUCCESS'`,
      scanId
    );
    if (!scan || !scan.student_id) return;

    const student = await database.getFirstAsync(
      'SELECT * FROM students WHERE id = ?',
      scan.student_id
    );
    if (!student || student.remark !== 'Received' || student.received_at !== scan.scanned_at) {
      return;
    }

    await restorePendingStudent(database, student.id, scan.scanned_at);
    await database.runAsync(
      `UPDATE scans SET scan_status = 'UNDONE'
       WHERE id = ? AND scan_status = 'SUCCESS'`,
      scan.id
    );
    await insertAudit(
      database,
      'SCAN_UNDO',
      student.id,
      JSON.stringify({ remark: 'Received' }),
      JSON.stringify({ remark: 'Pending' }),
      undoneAt
    );
    restoredStudent = await findStudentById(database, student.id);
  });
  return restoredStudent;
};

export const getRecentScans = async (database, limit = 50, offset = 0, status = 'ALL') => {
  const statusFilter = status === 'ALL' ? '' : 'WHERE scans.scan_status = ?';
  const parameters = status === 'ALL'
    ? [limit, offset]
    : [status, limit, offset];
  return database.getAllAsync(
    `SELECT scans.*, students.student_name, students.user_id, students.enrollment_no
     FROM scans
     LEFT JOIN students ON students.id = scans.student_id
     ${statusFilter}
     ORDER BY scans.id DESC
     LIMIT ? OFFSET ?`,
    ...parameters
  );
};

export const getScanCounts = async (database) => {
  const row = await database.getFirstAsync(`
    SELECT
      SUM(CASE WHEN scan_status = 'SUCCESS' THEN 1 ELSE 0 END) AS successful,
      SUM(CASE WHEN scan_status = 'DUPLICATE' THEN 1 ELSE 0 END) AS duplicates
    FROM scans
  `);
  return { successful: row.successful || 0, duplicates: row.duplicates || 0 };
};
