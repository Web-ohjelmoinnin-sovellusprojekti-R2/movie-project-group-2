import { useEffect, useState } from 'react'
import './Avatar.css'

export default function Avatar({ nickname, avatarUrl, alt = '' }) {
  const [imageError, setImageError] = useState(false)

  useEffect(() => {
    setImageError(false)
  }, [avatarUrl])

  const initials = (nickname || '?').slice(0, 2).toUpperCase()

  return (
    <span className="avatar">
      {avatarUrl && !imageError ? (
        <img src={avatarUrl} alt={alt} onError={() => setImageError(true)} />
      ) : (
        <span aria-hidden="true">{initials}</span>
      )}
    </span>
  )
}
