// Borrador de la imagen elegida en el panel, para que sobreviva a una
// recarga de la página.
//
// La foto no se sube al elegirla: se queda en memoria hasta que el editor
// pulsa "Guardar" (ver useStagedImage). En un teléfono la pestaña se
// recrea justo cuando el usuario vuelve del selector de archivos, así que
// sin este borrador tiene que volver a buscarla —y en la práctica abandona.
//
// IndexedDB y no localStorage: localStorage solo guarda texto (una foto en
// base64 ocupa un tercio más y el cupo ronda los 5 MB en total), mientras
// que IndexedDB acepta Blobs de varios MB. Todo falla en silencio: si el
// navegador no tiene IndexedDB (o está en modo privado y lo bloquea), el
// panel funciona igual que antes.
const DB_NAME = 'nacatamales-panel'
const DB_VERSION = 1
const STORE_NAME = 'staged-images'

// Un borrador viejo se descarta: si no, una foto elegida ayer aparecería
// en un formulario que nadie abrió, como si el panel hubiera hecho algo
// por su cuenta.
export const STAGED_IMAGE_MAX_AGE_MS = 6 * 60 * 60 * 1000

function openDatabase(factory) {
  return new Promise((resolve, reject) => {
    let request

    try {
      request = factory.open(DB_NAME, DB_VERSION)
    } catch (error) {
      reject(error)
      return
    }

    request.onupgradeneeded = () => {
      const database = request.result
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME)
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
    // Otra pestaña con una versión más vieja abierta: no se bloquea la
    // página, simplemente no hay borrador.
    request.onblocked = () => reject(new Error('staged-image-store-blocked'))
  })
}

function runTransaction(database, mode, operation) {
  return new Promise((resolve, reject) => {
    let transaction

    try {
      transaction = database.transaction(STORE_NAME, mode)
    } catch (error) {
      reject(error)
      return
    }

    let result = null
    const request = operation(transaction.objectStore(STORE_NAME))

    if (request) {
      request.onsuccess = () => {
        result = request.result
      }
      request.onerror = () => reject(request.error)
    }

    transaction.oncomplete = () => resolve(result)
    transaction.onerror = () => reject(transaction.error)
    transaction.onabort = () => reject(transaction.error)
  })
}

function toRecord(file, savedAt) {
  return {
    blob: file,
    name: file.name,
    type: file.type,
    lastModified: file.lastModified,
    savedAt,
  }
}

function toFile(record) {
  if (!record?.blob || typeof File !== 'function') {
    return null
  }

  try {
    return new File([record.blob], record.name || 'imagen', {
      type: record.type || record.blob.type,
      lastModified: record.lastModified || Date.now(),
    })
  } catch {
    // Un WebView antiguo puede no aceptar el constructor File; sin él el
    // archivo restaurado no tendría nombre y la subida no serviría.
    return null
  }
}

export function createStagedImageStore({
  indexedDB: factory = typeof globalThis === 'undefined'
    ? null
    : globalThis.indexedDB,
  now = () => Date.now(),
  maxAgeMs = STAGED_IMAGE_MAX_AGE_MS,
} = {}) {
  let databasePromise = null

  function getDatabase() {
    if (!factory || typeof factory.open !== 'function') {
      return Promise.resolve(null)
    }

    if (!databasePromise) {
      // Un fallo (modo privado, cuota llena) no se cachea: la próxima
      // llamada vuelve a intentarlo y mientras tanto el panel no se rompe.
      databasePromise = openDatabase(factory).catch(() => {
        databasePromise = null
        return null
      })
    }

    return databasePromise
  }

  async function save(key, file) {
    if (!key || !file) {
      return false
    }

    const database = await getDatabase()
    if (!database) {
      return false
    }

    try {
      await runTransaction(database, 'readwrite', (store) =>
        store.put(toRecord(file, now()), key)
      )
      return true
    } catch {
      return false
    }
  }

  async function read(key) {
    if (!key) {
      return null
    }

    const database = await getDatabase()
    if (!database) {
      return null
    }

    let record
    try {
      record = await runTransaction(database, 'readonly', (store) =>
        store.get(key)
      )
    } catch {
      return null
    }

    if (!record?.blob) {
      return null
    }

    const savedAt = Number(record.savedAt)
    if (!Number.isFinite(savedAt) || now() - savedAt > maxAgeMs) {
      await clear(key)
      return null
    }

    const file = toFile(record)
    if (!file) {
      return null
    }

    return { file, savedAt }
  }

  async function clear(key) {
    if (!key) {
      return
    }

    const database = await getDatabase()
    if (!database) {
      return
    }

    try {
      await runTransaction(database, 'readwrite', (store) =>
        store.delete(key)
      )
    } catch {
      // Sin borrador no hay nada que borrar.
    }
  }

  return { save, read, clear }
}

const store = createStagedImageStore()

export const saveStagedImage = (key, file) => store.save(key, file)
export const readStagedImage = (key) => store.read(key)
export const clearStagedImage = (key) => store.clear(key)
