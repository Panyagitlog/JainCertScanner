export const DATABASE_VERSION = 2;

export const migrateDatabase = async (database) => {
  const { user_version: currentVersion } = await database.getFirstAsync(
    'PRAGMA user_version'
  );

  if (currentVersion >= DATABASE_VERSION) return;

  await database.withTransactionAsync(async () => {
    await database.execAsync(`
      CREATE TABLE IF NOT EXISTS students (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT UNIQUE,
        enrollment_no TEXT,
        sidh_id TEXT,
        student_name TEXT NOT NULL DEFAULT '',
        course_name TEXT NOT NULL DEFAULT '',
        course_code TEXT NOT NULL DEFAULT '',
        company TEXT NOT NULL DEFAULT '',
        mobile TEXT NOT NULL DEFAULT '',
        email TEXT NOT NULL DEFAULT '',
        dob TEXT NOT NULL DEFAULT '',
        father_name TEXT NOT NULL DEFAULT '',
        mother_name TEXT NOT NULL DEFAULT '',
        aadhaar_last4 TEXT NOT NULL DEFAULT '',
        result TEXT NOT NULL DEFAULT '',
        grade TEXT NOT NULL DEFAULT '',
        ojt_status TEXT NOT NULL DEFAULT '',
        remark TEXT NOT NULL DEFAULT '',
        received_date TEXT NOT NULL DEFAULT '',
        received_time TEXT NOT NULL DEFAULT '',
        received_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_students_user_id ON students(user_id);
      CREATE INDEX IF NOT EXISTS idx_students_enrollment_no ON students(enrollment_no);
      CREATE INDEX IF NOT EXISTS idx_students_sidh_id ON students(sidh_id);
      CREATE INDEX IF NOT EXISTS idx_students_certificate_status ON students(remark);
      CREATE INDEX IF NOT EXISTS idx_students_name ON students(student_name);
      CREATE INDEX IF NOT EXISTS idx_students_name_search ON students(student_name COLLATE NOCASE);
      CREATE INDEX IF NOT EXISTS idx_students_user_search ON students(user_id COLLATE NOCASE);
      CREATE INDEX IF NOT EXISTS idx_students_enrollment_search ON students(enrollment_no COLLATE NOCASE);
      CREATE INDEX IF NOT EXISTS idx_students_sidh_search ON students(sidh_id COLLATE NOCASE);
      CREATE INDEX IF NOT EXISTS idx_students_mobile_search ON students(mobile COLLATE NOCASE);
      CREATE INDEX IF NOT EXISTS idx_students_company_search ON students(company COLLATE NOCASE);
      CREATE INDEX IF NOT EXISTS idx_students_course_search ON students(course_name COLLATE NOCASE);

      CREATE TABLE IF NOT EXISTS scans (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        student_id INTEGER REFERENCES students(id),
        barcode TEXT NOT NULL,
        scan_status TEXT NOT NULL CHECK (
          scan_status IN ('SUCCESS', 'DUPLICATE', 'NOT_FOUND', 'INVALID', 'UNDONE')
        ),
        scanned_at TEXT NOT NULL,
        device_id TEXT,
        session_id TEXT,
        error_message TEXT,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_scans_barcode ON scans(barcode);
      CREATE INDEX IF NOT EXISTS idx_scans_status_date ON scans(scan_status, scanned_at);

      CREATE TABLE IF NOT EXISTS audit_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        action TEXT NOT NULL,
        entity_type TEXT NOT NULL,
        entity_id TEXT,
        old_value TEXT,
        new_value TEXT,
        performed_at TEXT NOT NULL,
        device_id TEXT
      );

      CREATE TABLE IF NOT EXISTS settings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        key TEXT NOT NULL UNIQUE,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS import_sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        filename TEXT NOT NULL,
        total_rows INTEGER NOT NULL DEFAULT 0,
        successful_rows INTEGER NOT NULL DEFAULT 0,
        failed_rows INTEGER NOT NULL DEFAULT 0,
        duplicate_rows INTEGER NOT NULL DEFAULT 0,
        imported_at TEXT NOT NULL,
        status TEXT NOT NULL,
        error_message TEXT
      );

      PRAGMA user_version = ${DATABASE_VERSION};
    `);
  });
};
