import './AiAssistant.css'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '../../AuthProvider'
import { useTranslation } from 'react-i18next'
import {api} from '../../api'

export default function AiAssistant() {
    const [isOpen, setIsOpen] = useState(false)
    const [mode, setMode] = useState('mood')
    const {i18n, t} = useTranslation();
    const [message, setMessage] = useState([]);
    const [input, setInput] = useState('')
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('');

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
            userText = 'My taste'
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


    return (
        <div className='ai-assistant'>
        <button type="button" className="ai-btn" onClick={() => setIsOpen(!isOpen)}>
            AI
        </button>
        {isOpen && (
            <div className = "ai-assistant-window">
                <div className='ai-header'>
                    <h3>AI Movie Assistant</h3>
                    <button type="button" onClick = {() => setIsOpen(false)}>X</button>
                </div>
                <div className="ai-modes">
                    <button type="button" className={getBtnClass('mood')} onClick={() => setMode('mood')}>
                        Mood
                    </button>
                    <button type="button" className={getBtnClass('scene')} onClick={() => setMode('scene')}>
                        By scene
                    </button>
                    <button type="button" className={getBtnClass('taste')} onClick={() => setMode('taste')}>
                        My taste
                    </button>
                    </div>
                <div className='ai-messages'>
                    {message.map((msg, index) => (
                        <div key={index} className={getMessageClass(msg.role)}>{msg.text}</div>
                        ))}
                    {loading && <p className='ai-loading'>Thinking...</p>}
                    {error && <p className='ai-error'>{error}</p>}
                </div>
                <form className='ai-form' onSubmit={handleSend}>
                    <input
                        type = "text"
                        maxLength={400}
                        value = {input}
                        onChange={(e) => {
                            setInput(e.target.value);
                        }}
                        placeholder="Ask about a movie..."
                    />
                    <button type = "submit" disabled={loading}>Send</button>
                </form>
            </div>
        )}
        </div>
    )
}