import test from 'node:test';
import assert from 'node:assert/strict';
import {
  findStudentByBarcode,
  isValidBarcode,
  normalizeBarcode,
  searchStudentByBarcode,
} from '../src/utils/barcodeSearch.js';
import { recordScan, undoScan } from '../src/database/scansRepository.js';
import { validateStudentRows } from '../src/utils/studentImportValidation.js';

test('normalizes whitespace, scanner control characters, and case', () => {
  assert.equal(normalizeBarcode('  ab \r\n\t\u200B12  '), 'AB12');
});

test('rejects empty and unreasonably long barcodes', () => {
  assert.equal(isValidBarcode(' \r\n '), false);
  assert.equal(isValidBarcode('A'.repeat(129)), false);
  assert.equal(isValidBarcode('A'.repeat(128)), true);
});

test('validates missing and repeated import identifiers before commit', () => {
  const result = validateStudentRows([
    { userId: 'A-1' },
    { userId: ' a-1 ' },
    { studentName: 'Missing IDs' },
    { enrolmentNo: 'ENR-4' },
  ]);
  assert.equal(result.totalRows, 4);
  assert.equal(result.validRows, 2);
  assert.equal(result.duplicateRows, 1);
  assert.equal(result.missingIdRows, 1);
  assert.equal(result.issues.length, 2);
});

test('matches exact identifiers by priority and never uses partial matches', async () => {
  const database = {
    getAllAsync: async (query, value) => {
      if (query.includes('user_id') && value === 'CODE-1') {
        return [{ id: 1, user_id: 'CODE-1', remark: 'Pending' }];
      }
      if (query.includes('enrollment_no') && value === 'CODE-1') {
        return [{ id: 2, enrollment_no: 'CODE-1' }];
      }
      return [];
    },
  };
  const result = await findStudentByBarcode(database, ' code-1 ');
  assert.equal(result.status, 'MATCH');
  assert.equal(result.student.id, 1);
  assert.equal(searchStudentByBarcode([{ userId: 'LONG-CODE-123' }], 'LONG-CODE'), null);
});

test('reports ambiguous exact matches instead of selecting an arbitrary student', async () => {
  const database = { getAllAsync: async () => [{ id: 1 }, { id: 2 }] };
  const result = await findStudentByBarcode(database, 'DUPLICATE');
  assert.equal(result.status, 'INVALID');
});

test('searches fallback identifier fields only after higher-priority misses', async () => {
  const visited = [];
  const database = {
    getAllAsync: async (query) => {
      visited.push(query);
      return query.includes('enrollment_no') ? [{ id: 4, enrollment_no: 'ENR-4' }] : [];
    },
  };
  const result = await findStudentByBarcode(database, 'ENR-4');
  assert.equal(result.status, 'MATCH');
  assert.equal(result.student.id, 4);
  assert.ok(visited[0].includes('user_id'));
  assert.ok(visited[1].includes('enrollment_no'));
});

test('records successful and duplicate scans and safely reverses the latest receipt', async () => {
  const state = {
    student: {
      id: 7,
      user_id: 'USER-7',
      enrollment_no: 'ENR-7',
      sidh_id: 'SIDH-7',
      student_name: 'Student',
      remark: 'Pending',
      received_date: '',
      received_time: '',
      received_at: null,
    },
    scans: [],
  };
  const database = {
    withTransactionAsync: async (callback) => callback(),
    getAllAsync: async (query, value) => {
      for (const field of ['user_id', 'enrollment_no', 'sidh_id']) {
        if (query.includes(field) && state.student[field] === value) return [{ ...state.student }];
      }
      return [];
    },
    getFirstAsync: async (query, id) => {
      if (query.includes('FROM students')) return { ...state.student };
      if (query.includes('FROM scans')) {
        return state.scans.find((scan) => scan.id === id && scan.scan_status === 'SUCCESS') || null;
      }
      return null;
    },
    runAsync: async (query, ...values) => {
      if (query.includes("SET remark = 'Received'")) {
        [state.student.received_at, state.student.received_date, state.student.received_time, state.student.updated_at] = values;
        state.student.remark = 'Received';
      } else if (query.includes('INSERT INTO scans')) {
        const scan = {
          id: state.scans.length + 1,
          student_id: values[0],
          barcode: values[1],
          scan_status: values[2],
          scanned_at: values[3],
        };
        state.scans.push(scan);
        return { lastInsertRowId: scan.id };
      } else if (query.includes("SET remark = 'Pending'")) {
        state.student.remark = 'Pending';
        state.student.received_at = null;
        state.student.received_date = '';
        state.student.received_time = '';
      } else if (query.includes("SET scan_status = 'UNDONE'")) {
        const scan = state.scans.find((item) => item.id === values[0]);
        scan.scan_status = 'UNDONE';
      }
      return { changes: 1 };
    },
  };

  const success = await recordScan(database, ' user-7 ');
  assert.equal(success.status, 'SUCCESS');
  assert.equal(success.student.remark, 'Received');
  assert.equal(state.scans.length, 1);

  const duplicate = await recordScan(database, 'USER-7');
  assert.equal(duplicate.status, 'DUPLICATE');
  assert.equal(state.scans.length, 2);

  const undone = await undoScan(database, success.scanId);
  assert.equal(undone.remark, 'Pending');
  assert.equal(state.scans[0].scan_status, 'UNDONE');
});
