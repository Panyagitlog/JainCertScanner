export const getSetting = async (database, key) => {
  const row = await database.getFirstAsync('SELECT value FROM settings WHERE key = ?', key);
  return row?.value ?? null;
};

export const setSetting = async (database, key, value) =>
  database.runAsync(
    `INSERT INTO settings (key, value, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    key,
    String(value),
    new Date().toISOString()
  );
