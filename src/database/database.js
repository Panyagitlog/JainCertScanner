import * as SQLite from 'expo-sqlite';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { migrateDatabase } from './migrations';

let databasePromise;

const databaseError = (code, message, cause) => {
  const error = new Error(message, { cause });
  error.code = code;
  return error;
};

const getEncryptionKey = async () => {
  try {
    const storedKey = await SecureStore.getItemAsync('jain-cert-scanner-database-key');
    if (storedKey) return storedKey;

    const bytes = await Crypto.getRandomBytesAsync(32);
    const key = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
    await SecureStore.setItemAsync('jain-cert-scanner-database-key', key);
    return key;
  } catch (error) {
    throw databaseError(
      'SECURE_STORAGE_UNAVAILABLE',
      'Secure storage is not available. Install the current JainCertScanner Android build and try again.',
      error
    );
  }
};

export const getDatabase = async () => {
  if (!databasePromise) {
    databasePromise = getEncryptionKey()
      .then(async (key) => {
        let database;
        try {
          database = await SQLite.openDatabaseAsync('jain-cert-scanner.db');
        } catch (error) {
          throw databaseError(
            'NATIVE_SQLITE_UNAVAILABLE',
            'The native database module is unavailable. Install the current JainCertScanner Android build; Expo Go is not supported.',
            error
          );
        }

        try {
          await database.execAsync(`PRAGMA key = "x'${key}'";`);
          const cipher = await database.getFirstAsync('PRAGMA cipher_version');
          if (!cipher?.cipher_version) {
            throw databaseError(
              'SQLCIPHER_UNAVAILABLE',
              'Encrypted storage is not included in this app. Install the current JainCertScanner Android build; Expo Go is not supported.'
            );
          }
          await database.getFirstAsync('SELECT count(*) FROM sqlite_master');
          await database.execAsync('PRAGMA foreign_keys = ON;');
          await migrateDatabase(database);
          return database;
        } catch (error) {
          if (error.code) throw error;
          throw databaseError(
            'DATABASE_OPEN_FAILED',
            'The encrypted database could not be opened. Your records were not changed. Contact support if this continues.',
            error
          );
        }
      })
      .catch((error) => {
        databasePromise = undefined;
        throw error;
      });
  }

  return databasePromise;
};
