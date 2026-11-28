import { useId, useState } from 'react'
import './PasswordField.css'

// El "ojito" que se ve en la compu lo dibuja el navegador, no el sitio:
// Chrome y Edge de escritorio lo muestran, Safari de iOS nunca y el
// navegador interno de WhatsApp casi nunca. Este botón es propio para que
// en el teléfono también se pueda revisar la contraseña antes de enviarla.
export default function PasswordField({
  label,
  value,
  onChange,
  autoComplete,
  required = false,
  placeholder,
  disabled = false,
  describedBy,
  name,
  className = '',
}) {
  const inputId = useId()
  const [isVisible, setIsVisible] = useState(false)
  const toggleLabel = isVisible ? 'Ocultar contraseña' : 'Mostrar contraseña'

  return (
    <div className={`admin-field password-field ${className}`.trim()}>
      <label htmlFor={inputId}>{label}</label>

      <div className="password-field__control">
        <input
          id={inputId}
          name={name}
          type={isVisible ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          required={required}
          placeholder={placeholder}
          disabled={disabled}
          aria-describedby={describedBy}
          // Varios teclados móviles arrancan el campo con mayúscula y
          // autocorrección: en una contraseña eso es un error garantizado.
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
        />

        {/* type="button" es obligatorio: este botón vive dentro de los
            <form> de login y de cambio de contraseña, y sin el atributo
            un toque en el teléfono enviaría el formulario. */}
        <button
          type="button"
          className="password-field__toggle"
          onClick={() => setIsVisible((visible) => !visible)}
          disabled={disabled}
          aria-label={toggleLabel}
          aria-pressed={isVisible}
          title={toggleLabel}
        >
          {isVisible ? <EyeOffIcon /> : <EyeIcon />}
        </button>
      </div>
    </div>
  )
}

function EyeIcon() {
  return (
    <svg
      className="password-field__icon"
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M2.2 12S5.8 5.8 12 5.8 21.8 12 21.8 12 18.2 18.2 12 18.2 2.2 12 2.2 12z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="3.1" fill="none" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  )
}

function EyeOffIcon() {
  return (
    <svg
      className="password-field__icon"
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M9.9 5.9A9.6 9.6 0 0 1 12 5.8c6.2 0 9.8 6.2 9.8 6.2a17.6 17.6 0 0 1-3.2 3.9"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M6.3 6.9A17 17 0 0 0 2.2 12s3.6 6.2 9.8 6.2a9.7 9.7 0 0 0 3.7-.7"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M9.9 9.9a3.1 3.1 0 0 0 4.3 4.3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M4 4l16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  )
}
