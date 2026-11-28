import { useEffect, useRef, useState } from 'react'
import {
  clearStagedImage,
  readStagedImage,
  saveStagedImage,
} from '../utils/stagedImageStore'

// La foto elegida no se sube al elegirla: se queda en memoria hasta que el
// editor pulsa "Guardar". Con `persistKey` además se guarda un borrador en
// IndexedDB, porque en un teléfono la pestaña se recrea al volver del
// selector de archivos y el usuario perdía la foto (y la sesión) en cada
// intento. El borrador se borra en cuanto la foto deja de ser la elegida:
// al guardar, al cancelar, al cambiar a una imagen de la galería o al
// empezar a editar otro registro.
export function useStagedImage(persistKey = null) {
  const [file, setFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState(null)
  const [existingId, setExistingId] = useState(null)
  // true solo mientras la foto en pantalla venga del borrador restaurado.
  const [restored, setRestored] = useState(false)
  const objectUrlRef = useRef(null)
  // Cada acción del usuario sube la revisión. Una lectura de IndexedDB que
  // termine después no debe pisar lo que el usuario ya eligió (o el
  // registro que abrió a editar mientras se leía el borrador).
  const revisionRef = useRef(0)

  function revokeLocalPreview() {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current)
      objectUrlRef.current = null
    }
  }

  function showLocalFile(selectedFile) {
    revokeLocalPreview()
    const objectUrl = URL.createObjectURL(selectedFile)
    objectUrlRef.current = objectUrl
    setFile(selectedFile)
    setPreviewUrl(objectUrl)
    setExistingId(null)
    setRestored(false)
  }

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current)
      }
    }
  }, [])

  useEffect(() => {
    if (!persistKey) {
      return undefined
    }

    let isCancelled = false
    const revisionAtRead = revisionRef.current

    readStagedImage(persistKey).then((draft) => {
      if (isCancelled || !draft) {
        return
      }

      // Mientras se leía, el usuario eligió otra cosa o abrió otro
      // registro: su decisión gana y el borrador ya se habrá borrado.
      if (revisionRef.current !== revisionAtRead) {
        return
      }

      revokeLocalPreview()
      const objectUrl = URL.createObjectURL(draft.file)
      objectUrlRef.current = objectUrl
      setFile(draft.file)
      setPreviewUrl(objectUrl)
      setExistingId(null)
      setRestored(true)
    })

    return () => {
      isCancelled = true
    }
  }, [persistKey])

  function select(selectedFile) {
    revisionRef.current += 1
    showLocalFile(selectedFile)

    if (persistKey) {
      // Sin await: guardar el borrador nunca debe retrasar la vista previa.
      saveStagedImage(persistKey, selectedFile)
    }
  }

  function remove() {
    revisionRef.current += 1
    discardDraft()
    revokeLocalPreview()
    setFile(null)
    setPreviewUrl(null)
    setExistingId(null)
    setRestored(false)
  }

  function load(image) {
    revisionRef.current += 1
    discardDraft()
    revokeLocalPreview()
    setFile(null)
    setPreviewUrl(image?.url || null)
    setExistingId(image?.id || null)
    setRestored(false)
  }

  function discardDraft() {
    if (persistKey) {
      clearStagedImage(persistKey)
    }
  }

  // Reuses an image that is already stored in the media library, so
  // no new file is uploaded and no extra storage is consumed.
  function pickExisting(media) {
    if (!media?.id) {
      return
    }
    load({
      id: media.id,
      url: media.secureUrl || media.url || null,
    })
  }

  function reset() {
    load(null)
  }

  return {
    file,
    previewUrl,
    existingId,
    restored,
    hasImage: Boolean(file || existingId),
    select,
    remove,
    load,
    pickExisting,
    reset,
  }
}
