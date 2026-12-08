import './AiAssistant.css'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '../../AuthProvider'
import { useTranslation } from 'react-i18next'
import {api} from '../../api'

export default function AiAssistant() {
    const [isOpen, setIsOpen] = useState(false)
    const [mode, setMode] = useState('mood')

    function getBtnClass(btnMode) {
        if (mode === btnMode) {
            return 'mode-btn active'
        }
        return 'mode-btn'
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
            </div>
        )}
        </div>
    )
}