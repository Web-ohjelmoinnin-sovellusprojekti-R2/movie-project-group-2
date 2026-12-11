import './Footer.css'
import { useTranslation } from 'react-i18next'

export default function Footer() {
  const {t} = useTranslation()
  return (
    <footer>
      <div className="container">
        <p className="text-muted">{t('footer.text')}</p>
        <p className="text-tmdb">{t('footer.tmdb')}</p>
      </div>
    </footer>
  )
}