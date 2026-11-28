import { useEffect, useRef, useState } from 'react'
import { api } from '../../../api/client'
import { uploadImage } from '../../../utils/mediaUpload'
import './MediaLibrary.css'

const PAGE_SIZE = 100

// Espejo de los límites del servidor (media.constants.js). Validar acá es
// solo para avisar antes de gastar una petición: el servidor vuelve a
// validar el archivo confirmado.
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024
const ACCEPTED_UPLOAD_TYPES = ['image/jpeg', 'image/png', 'image/webp']

// Tope de seguridad para las listas de uso. Si alguna crece demasiado,
// se deja de paginar y el uso se marca como "no verificado" en vez de
// decir "Sin usar" cuando en realidad hay algo usando la imagen.
const MAX_USAGE_PAGES = 20

const USAGE_SOURCES = [
  {
    key: 'categories',
    path: '/admin/categories',
    listKey: 'categories',
    label: 'Categoría',
    nameKey: 'name',
  },
  {
    key: 'products',
    path: '/admin/products',
    listKey: 'products',
    label: 'Producto',
    nameKey: 'name',
  },
  {
    key: 'announcements',
    path: '/admin/announcements',
    listKey: 'announcements',
    label: 'Anuncio',
    nameKey: 'title',
  },
  {
    key: 'photos',
    path: '/admin/photos',
    listKey: 'photos',
    label: 'Foto de día a día',
    nameKey: 'caption',
  },
]

// Las fotos de "Día a día" no devuelven image.id, solo la URL; por eso
// se resuelve el id comparando contra la URL de cada imagen de la galería.
function registerUsage(usage, items, label, nameKey, idByUrl) {
  ;(items || []).forEach((item) => {
    const mediaId =
      item.imageMediaId ?? item.image?.id ?? idByUrl.get(item.image?.url)
    if (!mediaId) {
      return
    }
    const entry = `${label}: ${item[nameKey] || item.title || item.caption || `#${item.id}`}`
    usage[mediaId] = usage[mediaId] ? [...usage[mediaId], entry] : [entry]
  })
}

function buildUsage(mediaItems, usageLists) {
  const idByUrl = new Map(mediaItems.map((item) => [item.secureUrl, item.id]))
  const usage = {}

  for (const source of USAGE_SOURCES) {
    registerUsage(
      usage,
      usageLists?.[source.key],
      source.label,
      source.nameKey,
      idByUrl,
    )
  }

  return usage
}

function describeUploadError(error) {
  if (error?.retryAfter) {
    return `Demasiadas subidas seguidas. Probá en ${error.retryAfter} s.`
  }

  switch (error?.code) {
    case 'IMAGE_UPLOAD_FAILED':
      return 'La imagen no llegó al proveedor. Reintentá.'
    case 'MEDIA_ALREADY_EXISTS':
      return 'Esa imagen ya está en la galería.'
    case 'MEDIA_TOO_LARGE':
      return 'Supera los 5 MB.'
    case 'MEDIA_INVALID_TYPE':
    case 'MEDIA_INVALID_FORMAT':
      return 'Formato no admitido: usá JPG, PNG o WebP.'
    case 'MEDIA_DIMENSIONS_EXCEEDED':
      return 'Supera los 6000×6000 píxeles.'
    default:
      return 'No se pudo subir. Reintentá.'
  }
}

async function fetchMediaPage(page) {
  const data = await api.get(`/admin/media?limit=${PAGE_SIZE}&page=${page}`)

  return {
    items: data?.media ?? [],
    totalPages: data?.pagination?.totalPages ?? 0,
  }
}

// Trae todas las páginas de una lista administrativa. Si alguna página
// falla, devuelve null: el uso se marca como no verificado en lugar de
// mentir con un "Sin usar" que después el servidor contradice con un 409.
async function fetchAllUsagePages(path, listKey) {
  const items = []
  let page = 1
  let totalPages = 1

  while (page <= totalPages) {
    if (page > MAX_USAGE_PAGES) {
      return null
    }

    const data = await api.get(`${path}?limit=${PAGE_SIZE}&page=${page}`)
    items.push(...(data?.[listKey] ?? []))
    totalPages = data?.pagination?.totalPages ?? 1
    page += 1
  }

  return items
}

async function loadUsageLists() {
  const results = await Promise.all(
    USAGE_SOURCES.map(async (source) => {
      try {
        const items = await fetchAllUsagePages(
          source.path,
          source.listKey,
        )
        return {
          key: source.key,
          items: items ?? [],
          complete: items !== null,
        }
      } catch {
        return { key: source.key, items: [], complete: false }
      }
    }),
  )

  const lists = {}
  let complete = true

  for (const result of results) {
    lists[result.key] = result.items
    if (!result.complete) {
      complete = false
    }
  }

  return { lists, complete }
}

export default function MediaLibrary() {
  const [mediaItems, setMediaItems] = useState([])
  const [usageByMediaId, setUsageByMediaId] = useState({})
  const [usageComplete, setUsageComplete] = useState(true)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [errorMessage, setErrorMessage] = useState(null)
  const [deletingId, setDeletingId] = useState(null)
  const [pendingImages, setPendingImages] = useState([])
  const [isUploading, setIsUploading] = useState(false)
  const [uploadSummary, setUploadSummary] = useState(null)
  const usageListsRef = useRef({})
  const fileInputRef = useRef(null)
  // Un submit disparado en el mismo tick no ve el re-render de isUploading:
  // el ref es lo único que impide subir el mismo lote dos veces.
  const uploadInFlightRef = useRef(false)
  const nextPendingIdRef = useRef(1)
  const previewUrlsRef = useRef(new Set())

  async function fetchGallery(pageCount = 1) {
    const mediaPages = []
    for (let nextPage = 1; nextPage <= pageCount; nextPage += 1) {
      mediaPages.push(await fetchMediaPage(nextPage))
    }

    const { lists, complete } = await loadUsageLists()
    const items = mediaPages.flatMap((result) => result.items)

    return {
      items,
      lists,
      complete,
      totalPages:
        mediaPages[mediaPages.length - 1]?.totalPages ?? 0,
      page: pageCount,
    }
  }

  function applyGallery(result) {
    usageListsRef.current = result.lists
    setMediaItems(result.items)
    setUsageByMediaId(
      buildUsage(result.items, result.lists)
    )
    setUsageComplete(result.complete)
    setPage(result.page)
    setTotalPages(result.totalPages)
  }

  function load(pageCount = 1) {
    setIsLoading(true)
    setErrorMessage(null)

    fetchGallery(pageCount)
      .then(applyGallery)
      .catch(() => setErrorMessage('No se pudo cargar la galería de medios.'))
      .finally(() => setIsLoading(false))
  }

  useEffect(() => {
    fetchGallery(1)
      .then(applyGallery)
      .catch(() => setErrorMessage('No se pudo cargar la galería de medios.'))
      .finally(() => setIsLoading(false))
  }, [])

  // Las vistas previas son object URLs: si el panel se cierra sin subirlas,
  // hay que liberarlas o el archivo queda retenido hasta recargar la página.
  useEffect(() => {
    const urls = previewUrlsRef.current
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url))
      urls.clear()
    }
  }, [])

  async function handleLoadMore() {
    const nextPage = page + 1
    setIsLoadingMore(true)
    setErrorMessage(null)

    try {
      const result = await fetchMediaPage(nextPage)
      const merged = [...mediaItems, ...result.items]

      setMediaItems(merged)
      // El uso se recalcula porque las fotos de "Día a día" se relacionan
      // con la galería por URL: la imagen recién cargada puede ser
      // justamente la de una foto.
      setUsageByMediaId(
        buildUsage(merged, usageListsRef.current),
      )
      setPage(nextPage)
      setTotalPages(result.totalPages)
    } catch {
      setErrorMessage('No se pudieron cargar más imágenes.')
    } finally {
      setIsLoadingMore(false)
    }
  }

  async function handleDelete(mediaId) {
    if (!window.confirm('¿Borrar esta imagen? Esta acción no se puede deshacer.')) {
      return
    }
    setDeletingId(mediaId)
    setErrorMessage(null)

    try {
      await api.delete(`/admin/media/${mediaId}`)
      load(page)
    } catch (error) {
      if (error.code === 'MEDIA_IN_USE') {
        setErrorMessage('Esa imagen está en uso y no se puede borrar. Quitala primero de donde se está usando.')
      } else {
        setErrorMessage('No se pudo borrar la imagen.')
      }
    } finally {
      setDeletingId(null)
    }
  }

  // El botón dispara el input por ref en vez de envolverlo en un <label>:
  // es el mismo patrón de MediaPicker y evita activaciones implícitas en
  // navegadores móviles.
  function openFileDialog() {
    fileInputRef.current?.click()
  }

  function discardPreview(url) {
    if (url) {
      previewUrlsRef.current.delete(url)
      URL.revokeObjectURL(url)
    }
  }

  function handleFilesSelected(event) {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ''

    if (files.length === 0) {
      return
    }

    const accepted = []
    const rejected = []

    for (const file of files) {
      if (!ACCEPTED_UPLOAD_TYPES.includes(file.type)) {
        rejected.push(`${file.name}: formato no admitido (JPG, PNG o WebP).`)
        continue
      }

      if (file.size > MAX_UPLOAD_BYTES) {
        rejected.push(`${file.name}: supera los 5 MB.`)
        continue
      }

      const previewUrl = URL.createObjectURL(file)
      previewUrlsRef.current.add(previewUrl)
      accepted.push({
        id: nextPendingIdRef.current,
        file,
        previewUrl,
        altText: '',
        status: 'pending',
        errorMessage: null,
      })
      nextPendingIdRef.current += 1
    }

    if (rejected.length > 0) {
      setErrorMessage(rejected.join(' '))
    } else {
      setErrorMessage(null)
      setUploadSummary(null)
    }

    if (accepted.length > 0) {
      setPendingImages((current) => [...current, ...accepted])
    }
  }

  function updatePendingAltText(pendingId, value) {
    setPendingImages((current) =>
      current.map((item) =>
        item.id === pendingId ? { ...item, altText: value } : item,
      ),
    )
  }

  function removePending(pendingId) {
    const target = pendingImages.find((item) => item.id === pendingId)
    if (target) {
      discardPreview(target.previewUrl)
    }
    setPendingImages((current) =>
      current.filter((item) => item.id !== pendingId),
    )
  }

  function updatePending(pendingId, changes) {
    setPendingImages((current) =>
      current.map((item) =>
        item.id === pendingId ? { ...item, ...changes } : item,
      ),
    )
  }

  // Sube de a una: el lote es del administrador, pero el rate limiter de
  // upload-auth y la cuota de ImageKit son por IP y no ganamos nada
  // paralelizando. Un archivo que falla no aborta el resto.
  async function handleUpload() {
    if (uploadInFlightRef.current) {
      return
    }

    const queue = pendingImages.slice()
    if (queue.length === 0) {
      return
    }

    uploadInFlightRef.current = true
    setIsUploading(true)
    setErrorMessage(null)
    setUploadSummary(null)

    let uploadedCount = 0

    for (const item of queue) {
      updatePending(item.id, { status: 'uploading', errorMessage: null })

      try {
        await uploadImage(
          'gallery',
          item.file,
          item.altText.trim() === '' ? null : item.altText.trim(),
        )
        uploadedCount += 1
        discardPreview(item.previewUrl)
        setPendingImages((current) =>
          current.filter((entry) => entry.id !== item.id),
        )
      } catch (error) {
        updatePending(item.id, {
          status: 'error',
          errorMessage: describeUploadError(error),
        })
      }
    }

    uploadInFlightRef.current = false
    setIsUploading(false)

    // Las imágenes nuevas se ordenan por fecha (createdAt desc), así que
    // aparecen en la primera página.
    if (uploadedCount > 0) {
      load(1)
    }

    if (uploadedCount === queue.length) {
      setUploadSummary(
        uploadedCount === 1
          ? 'Imagen subida a la galería.'
          : `${uploadedCount} imágenes subidas a la galería.`,
      )
    } else {
      setUploadSummary(
        `${uploadedCount} de ${queue.length} se subieron. Revisá las que fallaron y volvé a intentar.`,
      )
    }
  }

  return (
    <div className="media-library">
      {errorMessage && <p className="admin-error">{errorMessage}</p>}

      <div className="media-library__uploader">
        <button
          type="button"
          className="btn btn--outline"
          onClick={openFileDialog}
          disabled={isUploading}
        >
          Subir imágenes
        </button>

        <input
          ref={fileInputRef}
          type="file"
          className="media-library__file-input"
          accept="image/png,image/jpeg,image/webp"
          multiple
          onChange={handleFilesSelected}
          disabled={isUploading}
          tabIndex={-1}
          aria-hidden="true"
        />

        <span className="media-library__upload-hint">
          Podés elegir varias. JPG, PNG o WebP, hasta 5 MB cada una.
        </span>
      </div>

      {pendingImages.length > 0 && (
        <section className="media-library__pending" aria-label="Imágenes por subir">
          <div className="media-library__pending-header">
            <strong>
              {pendingImages.length === 1
                ? '1 imagen por subir'
                : `${pendingImages.length} imágenes por subir`}
            </strong>
            <button
              type="button"
              className="btn btn--primary"
              onClick={handleUpload}
              disabled={isUploading}
            >
              {isUploading ? 'Subiendo…' : 'Subir a la galería'}
            </button>
          </div>

          <div className="media-library__pending-grid">
            {pendingImages.map((item) => (
              <div
                key={item.id}
                className={`pending-card ${item.status === 'error' ? 'pending-card--error' : ''}`}
              >
                <div className="pending-card__thumb">
                  <img src={item.previewUrl} alt="" />
                </div>

                <label className="pending-card__alt">
                  <span>Texto alternativo (opcional)</span>
                  <input
                    type="text"
                    value={item.altText}
                    maxLength={255}
                    onChange={(event) =>
                      updatePendingAltText(item.id, event.target.value)
                    }
                    disabled={isUploading}
                  />
                </label>

                {item.status === 'uploading' && (
                  <span className="pending-card__status">Subiendo…</span>
                )}

                {item.errorMessage && (
                  <span className="admin-error">{item.errorMessage}</span>
                )}

                <button
                  type="button"
                  className="btn-link"
                  onClick={() => removePending(item.id)}
                  disabled={isUploading}
                >
                  Quitar
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {uploadSummary && <p className="media-library__summary">{uploadSummary}</p>}

      {isLoading && <p className="admin-loading-inline">Cargando galería…</p>}

      {!isLoading && mediaItems.length === 0 && (
        <p className="admin-empty-inline">Todavía no subiste ninguna imagen.</p>
      )}

      <div className="media-library__grid">
        {mediaItems.map((item) => {
          const usage = usageByMediaId[item.id]
          return (
            <div className="media-card" key={item.id}>
              <div className="media-card__thumb">
                <img
                  src={item.secureUrl}
                  alt={item.altText || 'Imagen subida'}
                  loading="lazy"
                  decoding="async"
                />
              </div>
              <div className="media-card__body">
                {usage ? (
                  <ul className="media-card__usage">
                    {usage.map((entry) => (
                      <li key={entry}>{entry}</li>
                    ))}
                  </ul>
                ) : (
                  <span className="media-card__unused">
                    {usageComplete ? 'Sin usar' : 'Uso no verificado'}
                  </span>
                )}
                <button
                  type="button"
                  className="btn-link media-card__delete"
                  onClick={() => handleDelete(item.id)}
                  disabled={deletingId === item.id || isUploading}
                >
                  {deletingId === item.id ? 'Borrando…' : 'Borrar'}
                </button>
              </div>
            </div>
          )
        })}
      </div>

      {!isLoading && page < totalPages && (
        <button
          type="button"
          className="media-library__more"
          onClick={handleLoadMore}
          disabled={isLoadingMore || isUploading}
        >
          {isLoadingMore ? 'Cargando…' : `Ver más imágenes (${totalPages - page} páginas más)`}
        </button>
      )}
    </div>
  )
}
