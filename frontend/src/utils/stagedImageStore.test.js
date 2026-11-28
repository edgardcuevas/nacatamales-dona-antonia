// @vitest-environment node
import { describe, it, expect } from 'vitest'
import {
  createStagedImageStore,
  STAGED_IMAGE_MAX_AGE_MS,
} from './stagedImageStore'

// IndexedDB no existe en el entorno de pruebas y el proyecto no trae una
// implementación falsa como dependencia. Este doble implementa solo lo que
// el módulo usa (open + transaction + get/put/delete) y respeta el orden
// real: primero el request, después el oncomplete de la transacción.
function createFakeIndexedDb() {
  const records = new Map()
  let pending = []

  function request(compute) {
    const created = {}
    pending.push(() => {
      try {
        created.result = compute()
        created.onsuccess?.()
      } catch (error) {
        created.error = error
        created.onerror?.()
      }
    })
    return created
  }

  const database = {
    objectStoreNames: { contains: () => true },
    transaction() {
      const transaction = {
        oncomplete: null,
        onerror: null,
        onabort: null,
        error: null,
      }

      const store = {
        get: (key) => request(() => records.get(key)),
        put: (value, key) =>
          request(() => {
            records.set(key, value)
            return key
          }),
        delete: (key) =>
          request(() => {
            records.delete(key)
            return undefined
          }),
      }

      transaction.objectStore = () => store

      setTimeout(() => {
        const queue = pending
        pending = []
        queue.forEach((settle) => settle())
        transaction.oncomplete?.()
      }, 0)

      return transaction
    },
  }

  return {
    open() {
      const created = { result: database }
      setTimeout(() => {
        created.onupgradeneeded?.()
        created.onsuccess?.()
      }, 0)
      return created
    },
    records,
  }
}

function photo(name = 'foto.jpg', body = 'foto') {
  return new File([body], name, { type: 'image/jpeg' })
}

describe('stagedImageStore', () => {
  it('guarda el borrador y lo devuelve como un File equivalente', async () => {
    const store = createStagedImageStore({ indexedDB: createFakeIndexedDb() })

    expect(await store.save('products', photo('tamal.jpg', 'contenido'))).toBe(true)

    const draft = await store.read('products')
    expect(draft).not.toBeNull()
    expect(draft.file.name).toBe('tamal.jpg')
    expect(draft.file.type).toBe('image/jpeg')
    expect(await draft.file.text()).toBe('contenido')
  })

  it('cada formulario tiene su propio borrador', async () => {
    const store = createStagedImageStore({ indexedDB: createFakeIndexedDb() })

    await store.save('products', photo('producto.jpg'))
    await store.save('photos', photo('dia-a-dia.jpg'))

    expect((await store.read('products')).file.name).toBe('producto.jpg')
    expect((await store.read('photos')).file.name).toBe('dia-a-dia.jpg')
    expect(await store.read('categories')).toBeNull()
  })

  it('descarta un borrador más viejo que la ventana permitida', async () => {
    let clock = 1_000_000
    const store = createStagedImageStore({
      indexedDB: createFakeIndexedDb(),
      now: () => clock,
    })

    await store.save('products', photo())
    clock += STAGED_IMAGE_MAX_AGE_MS + 1

    expect(await store.read('products')).toBeNull()

    // No solo lo ignora: lo borra, para no volver a leerlo nunca.
    clock -= STAGED_IMAGE_MAX_AGE_MS + 1
    expect(await store.read('products')).toBeNull()
  })

  it('clear borra el borrador del formulario indicado', async () => {
    const store = createStagedImageStore({ indexedDB: createFakeIndexedDb() })

    await store.save('products', photo())
    await store.clear('products')

    expect(await store.read('products')).toBeNull()
  })

  it('sin IndexedDB el panel sigue funcionando: todo falla en silencio', async () => {
    const store = createStagedImageStore({ indexedDB: null })

    expect(await store.save('products', photo())).toBe(false)
    expect(await store.read('products')).toBeNull()
    await expect(store.clear('products')).resolves.toBeUndefined()
  })

  it('si el navegador bloquea IndexedDB (modo privado) no lanza', async () => {
    const blocked = {
      open() {
        throw new Error('blocked')
      },
    }
    const store = createStagedImageStore({ indexedDB: blocked })

    expect(await store.save('products', photo())).toBe(false)
    expect(await store.read('products')).toBeNull()
  })
})
