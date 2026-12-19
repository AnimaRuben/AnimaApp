import { openDB } from 'idb'

const DB_NAME = 'emociones-offline'
const DB_VERSION = 1
const STORE = 'pending_records'

let dbPromise = null

export function getOfflineDb() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE)) {
          const store = db.createObjectStore(STORE, { keyPath: 'localId' })
          store.createIndex('by_userId', 'userId')
          store.createIndex('by_createdAtLocal', 'createdAtLocal')
        }
      },
    })
  }
  return dbPromise
}

export const PENDING_STORE = STORE
