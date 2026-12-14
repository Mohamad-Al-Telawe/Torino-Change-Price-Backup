// Keep large Excel text separate so editing a decision never rewrites it.
export async function openDraftStore(userId) {
  if (!userId) throw new Error('Missing user ID');
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open('torino-approval-drafts', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('drafts');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  db.onversionchange = () => db.close();

  function transact(mode, action) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction('drafts', mode);
      const result = action(tx.objectStore('drafts'));
      tx.oncomplete = () => resolve(result?.result);
      tx.onabort = () => reject(tx.error);
    });
  }

  return {
    read() {
      const range = IDBKeyRange.bound([userId], [userId, []]);
      return transact('readonly', store => store.getAll(range));
    },
    write(company, field, value) {
      return transact('readwrite', store => {
        const key = [userId, company, field];
        if (value === null) store.delete(key);
        else store.put({ company, field, value }, key);
      });
    },
    close: () => db.close(),
  };
}
