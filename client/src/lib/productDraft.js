// Unsaved "Add product" details, kept in this browser. IndexedDB, unlike
// localStorage, can hold the chosen image files too.
const STORE = "drafts";
let database;

const open = () => {
  database ||= new Promise((resolve, reject) => {
    const request = indexedDB.open("pitbull-admin", 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return database;
};

// A browser that blocks storage simply has no drafts.
const run = (mode, action) => open().then((db) => new Promise((resolve, reject) => {
  const transaction = db.transaction(STORE, mode);
  const request = action(transaction.objectStore(STORE));
  transaction.oncomplete = () => resolve(request.result);
  transaction.onerror = transaction.onabort = () => reject(transaction.error);
})).catch(() => undefined);

export const readDraft = (key) => run("readonly", (store) => store.get(key));
export const writeDraft = (key, draft) => run("readwrite", (store) => store.put(draft, key));
export const removeDraft = (key) => run("readwrite", (store) => store.delete(key));
