import './AiAssistant.css'
import { useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { api } from '../../api'
import { useAuth } from '../../AuthProvider';

function AiMovieCard({ movie, onClose, showWatchList, isSaved, onAddWatchList }) {
    const { t } = useTranslation()

    let poster = <div className='ai-movie-no-poster'>{t('ai.noPoster')}</div>
    if (movie.poster_path) {
        poster = (
            <img
                src={`https://image.tmdb.org/t/p/w200${movie.poster_path}`}
                alt={movie.title}
                className='ai-movie-poster'
            />
        )
    }

    let year = ''
    if (movie.release_date) {
        year = ` (${movie.release_date.slice(0, 4)})`
    }

    let rating = ''
    if (movie.vote_average > 0) {
        rating = ` ★ ${movie.vote_average.toFixed(1)}`
    }

    let watchText = t('ai.addWatchlist')
    if (isSaved) {
        watchText = t('ai.addedWatchlist')
    }

    return (
        <div className='ai-movie-card'>
            <Link to={`/movieownpage/${movie.id}`} className='ai-movie-link' onClick={onClose}>
                {poster}
                <div className='ai-movie-info'>
                    <strong>{movie.title}</strong>
                    <span>{year}{rating}</span>
                    <p className='ai-movie-reason'>{movie.reason}</p>
                </div>
            </Link>
            {showWatchList && (
            <button type='button' className='ai-watchlist-btn' disabled={isSaved}
                onClick={onAddWatchList}
            >
                {watchText}
            </button>
            )}
        </div>
    )
}

export default function AiAssistant() {
    const [isOpen, setIsOpen] = useState(false)
    const [mode, setMode] = useState('mood')
    const { t, i18n } = useTranslation();
    const [message, setMessage] = useState([]);
    const [input, setInput] = useState('')
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('');
    const {user} = useAuth();
    const [savedIds, setSavedIds] = useState([])

    function getBtnClass(btnMode) {
        if (mode === btnMode) {
            return 'mode-btn active'
        }
        return 'mode-btn'
    }

    function getMessageClass(role){
        if(role === 'user') return 'ai-msg user'
        return 'ai-msg model'
    }

    const handleSend = async (e) => {
        e.preventDefault();
        const text = input.trim()
        if(loading ||(mode !== 'taste' && !text)){
            return;
        }
        const history = []
        for (const m of message.slice(-6)) {
            history.push({ role: m.role, text: m.text.slice(0, 600) })
        }

        const language = i18n.resolvedLanguage === 'en' ? 'en' : 'fi' 
        let userText = text;
        if(!userText){
            userText = t('ai.taste')
        }
        const userMessage = { role: 'user', text: userText }
        const nextMessage = [...message,userMessage]
        setMessage(nextMessage)
        setInput('')
        setError('')
        setLoading(true)
        try{
            const data = await api('/ai/assistant', {
                method: 'POST',
                body: JSON.stringify({mode, message: text, language, history}),
            })
            const aiMessage = {role: 'model', text: data.reply, movies: data.movies || [] }
            setMessage([...nextMessage, aiMessage])
        }catch (err){
            setError(err.message)
        }finally{
            setLoading(false)
        }
    }

    async function handleAddWatchList(movieId){
        try{
            await api('/watchlist',{
                method: 'POST',
                body: JSON.stringify({movieId})
            })
            setSavedIds([...savedIds, movieId])
        }catch(err){
            setError(err.message)
        }
    }


    function getPlaceholder() {
        if (mode === 'scene') return t('ai.placeholderScene')
        if (mode === 'taste') return t('ai.placeholderTaste')
        return t('ai.placeholderMood')
    }

    return (
        <div className='ai-assistant'>
        <button type="button" className="ai-btn" onClick={() => setIsOpen(!isOpen)}>
            AI
        </button>
        {isOpen && (
            <div className = "ai-assistant-window">
                <div className='ai-header'>
                    <h3>{t('ai.title')}</h3>
                    <button type="button" onClick = {() => setIsOpen(false)}>X</button>
                </div>
                <div className="ai-modes">
                    <button type="button" className={getBtnClass('mood')} onClick={() => setMode('mood')}>
                        {t('ai.mood')}
                    </button>
                    <button type="button" className={getBtnClass('scene')} onClick={() => setMode('scene')}>
                        {t('ai.scene')}
                    </button>
                    <button type="button" className={getBtnClass('taste')} onClick={() => setMode('taste')}>
                        {t('ai.taste')}
                    </button>
                    </div>
                <div className='ai-messages'>
                    {message.map((msg, index) => (
                        <div key={index} className='ai-msg-group'>
                            <div className={getMessageClass(msg.role)}>{msg.text}</div>
                            {msg.movies && msg.movies.length > 0 && (
                                <div className='ai-movies'>
                                    {msg.movies.map((movie) => (
                                        <AiMovieCard
                                            key={movie.id} movie={movie} onClose={() => setIsOpen(false)} 
                                            showWatchList = {Boolean(user)}
                                            isSaved = {savedIds.includes(movie.id)} 
                                            onAddWatchList = {() => handleAddWatchList(movie.id)}
                                            
                                        />
                                    ))}
                                </div>
                            )}
                        </div>
                    ))}
                    {loading && <p className='ai-loading'>{t('ai.thinking')}</p>}
                    {error && <p className='ai-error'>{t(`ai.errors.${error}`, { defaultValue: error })}</p>}
                </div>
                <form className='ai-form' onSubmit={handleSend}>
                    <input
                        type = "text"
                        maxLength={400}
                        value = {input}
                        onChange={(e) => {
                            setInput(e.target.value);
                        }}
                        placeholder={getPlaceholder()}
                    />
                    <button type = "submit" disabled={loading}>{t('ai.send')}</button>
                </form>
            </div>
        )}
        </div>
    )
}