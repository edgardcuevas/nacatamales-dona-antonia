import { useRef, useState } from 'react'
import { api } from '../../../api/client'
import { Icon } from '../../icons/Icons'
import './MediaPicker.css'

// Reusing an already stored image keeps the ImageKit account from
// growing: imageMediaId is a foreign key, so the same file can be
// shared by many records without duplicating storage.
export default function MediaPicker({ image, isBusy }) {
  const [gallery, setGallery] = useState({
    isOpen: false,
    items: null,
    isLoading: false,
    errorMessage: null,
  })
  const [search, setSearch] = useState('')
  const fileInputRef = useRef(null)

    // Loaded from click handlers instead of an effect: the gallery is
  // only fetched when the editor actually opens it. It is refreshed on
  // every open, so an image uploaded a moment ago is available to reuse.
  function loadGallery() {
    setGallery((current) => ({
      ...current,
      isLoading: true,
      errorMessage: null,
    }))

    api
      .get('/admin/media?limit=100&isActive=true&sortBy=createdAt&sortOrder=desc')
      .then((data) => {
        setGallery((current) => ({
          ...current,
          items: data.media || [],
        }))
      })
      .catch(() => {
        setGallery((current) => ({
          ...current,
          errorMessage: 'No se pudo cargar la galería de imágenes.',
        }))
      })
      .finally(() => {
        setGallery((current) => ({ ...current, isLoading: false }))
      })
  }

  function toggleGallery() {
    const willOpen = !gallery.isOpen
    setGallery((current) => ({ ...current, isOpen: willOpen }))

    if (willOpen && !gallery.isLoading) {
      loadGallery()
    }
  }
  

  function handleFileChange(event) {
    const selected = event.target.files?.[0]
    if (selected) {
      image.select(selected)
    }
    event.target.value = ''
  }

  // El disparador es un <button type="button"> y no un <label> que envuelve
  // al input: el panel vive dentro de un <form> y un botón sin type —o una
  // activación implícita del label— puede terminar en un submit, que en un
  // teléfono se ve como "la página se reinició". El input sigue en el DOM,
  // oculto visualmente y no con el atributo hidden: algunos navegadores
  // móviles no abren el selector de un input con display:none.
  function openFileDialog() {
    fileInputRef.current?.click()
  }

  function chooseFromGallery(media) {
    image.pickExisting(media)
    setGallery((current) => ({ ...current, isOpen: false }))
  }

  const normalizedSearch = search.trim().toLowerCase()
  const galleryItems = gallery.items ?? []
  const visibleItems = normalizedSearch
    ? galleryItems.filter((item) => {
        const haystack = `${item.publicId || ''} ${item.altText || ''}`.toLowerCase()
        return haystack.includes(normalizedSearch)
      })
    : galleryItems

  return (
    <div className="media-picker">
      <div className="media-picker__row">
        <div className={`media-picker__preview ${image.previewUrl ? 'media-picker__preview--filled' : ''}`}>
          {image.previewUrl ? <img src={image.previewUrl} alt="Vista previa" /> : <Icon name="tamal" />}
        </div>

        <div className="media-picker__actions">
          <div className="media-picker__buttons">
            <button
              type="button"
              className="btn btn--outline"
              onClick={toggleGallery}
              disabled={isBusy}
            >
              {gallery.isOpen ? 'Cerrar galería' : 'Elegir de la galería'}
            </button>

            <button
              type="button"
              className="media-picker__upload"
              onClick={openFileDialog}
              disabled={isBusy}
            >
              {image.previewUrl ? 'Subir otra imagen' : 'Subir desde el dispositivo'}
            </button>

            <input
              ref={fileInputRef}
              type="file"
              className="media-picker__file-input"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
              disabled={isBusy}
              tabIndex={-1}
              aria-hidden="true"
            />
          </div>

          {image.previewUrl && (
            <button type="button" className="btn-link" onClick={image.remove} disabled={isBusy}>
              Quitar imagen
            </button>
          )}

          <span className="media-picker__hint">
            {image.file
              ? 'Se sube al guardar.'
              : image.existingId
                ? 'Ya está en la galería: no se vuelve a subir.'
                : 'Sin imagen, o elegí una de la galería.'}
          </span>

          {image.restored && (
            <span className="media-picker__hint media-picker__hint--restored">
              Recuperamos la foto que habías elegido antes del recargo.
            </span>
          )}
        </div>
      </div>

      {gallery.isOpen && (
        <div className="media-picker__gallery">
          {gallery.isLoading && <p className="admin-loading-inline">Cargando galería…</p>}

          {gallery.errorMessage && (
            <div className="media-picker__gallery-error">
              <p className="admin-error">{gallery.errorMessage}</p>
              <button
                type="button"
                className="btn btn--outline"
                onClick={loadGallery}
                disabled={isBusy}
              >
                Reintentar
              </button>
            </div>
          )}

          {!gallery.isLoading && !gallery.errorMessage && galleryItems.length === 0 && (
            <p className="admin-empty-inline">
              Todavía no hay imágenes en la galería. Subí una desde el dispositivo.
            </p>
          )}

          {!gallery.isLoading && galleryItems.length > 0 && (
            <>
              <input
                type="search"
                className="media-picker__search"
                placeholder="Buscar por nombre o descripción…"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                disabled={isBusy}
              />

              {visibleItems.length === 0 ? (
                <p className="admin-empty-inline">Ninguna imagen coincide con la búsqueda.</p>
              ) : (
                <div className="media-picker__grid">
                  {visibleItems.map((item) => (
                    <button
                      type="button"
                      key={item.id}
                      className={`media-picker__item ${image.existingId === item.id ? 'media-picker__item--selected' : ''}`}
                      onClick={() => chooseFromGallery(item)}
                      disabled={isBusy}
                    >
                      <img
                        src={item.secureUrl}
                        alt={item.altText || 'Imagen de la galería'}
                        loading="lazy"
                        decoding="async"
                      />
                      {item.altText && <span>{item.altText}</span>}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}
