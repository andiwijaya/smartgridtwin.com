function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('smartgridtwin-arunika-projects', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('projects', {keyPath: 'id'});
    request.onblocked = () => reject(new Error('Penyimpanan sedang terkunci oleh tab lain.'));
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

async function transaction(mode, operation) {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const tx = database.transaction('projects', mode);
      let result;
      let reason;
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(reason ?? tx.error ?? new Error('Penyimpanan proyek gagal.'));
      operation(tx.objectStore('projects'), value => { result = value; }, error => {
        reason = error;
        tx.abort();
      });
    });
  } finally {
    database.close();
  }
}

export function openProject(id) {
  return transaction('readonly', (store, finish) => {
    const request = store.get(id);
    request.onsuccess = () => finish(request.result);
  });
}

export function listProjects() {
  return transaction('readonly', (store, finish) => {
    const list = [];
    const request = store.openCursor();
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) { finish(list); return; }
      const {id, name, revisions} = cursor.value;
      list.push({id, name, revisionCount: revisions.length});
      cursor.continue();
    };
  });
}

export function saveProject(project, expectedGeneration) {
  return transaction('readwrite', (store, finish, abort) => {
    const request = store.get(project.id);
    request.onsuccess = () => {
      const existing = request.result;
      if ((existing?.generation ?? null) !== expectedGeneration) {
        abort(new Error('Revisi berubah di tab lain. Buka kembali proyek atau ekspor salinan draf.'));
        return;
      }
      const saved = {...project, generation: (expectedGeneration ?? 0) + 1};
    try {
      store.put(saved);
    } catch (error) {
      abort(error);
      return;
    }
      finish(saved);
    };
  });
}
