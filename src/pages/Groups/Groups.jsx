import React, { useState } from 'react'
import "./Groups.css"

const tabs = [
  { id: 'mine', label: 'Ryhmäsi' },
  { id: 'create', label: 'Luo ryhmä' },
  { id: 'search', label: 'Etsi' },
]

export default function Groups() {
  const [tab, setTab] = useState('mine')
  const [groups, setGroups] = useState([])
  const [newName, setNewName] = useState('')
  const [query, setQuery] = useState('')

  const handleCreate = (event) => {
    event.preventDefault()

    const name = newName.trim()
    if (name === '') {
      return
    }

    setGroups([...groups, { id: Date.now(), name }])
    setNewName('')
    setTab('mine')
  }

  const handleSearch = (event) => {
    event.preventDefault()

    if (query.trim() === '') {
      return
    }
  }

  return (
    <div className="groups-page">
      <div className="groups-topnav">
        {tabs.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            className={tab === id ? 'active' : ''}
            aria-current={tab === id ? 'true' : undefined}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="groups-content">
        {tab === 'mine' && (
          groups.length === 0 ? (
            <p>
              Et ole vielä missään ryhmässä.{' '}
              <button
                type="button"
                className="groups-link"
                onClick={() => setTab('search')}
              >
                Liity?
              </button>
            </p>
          ) : (
            <ul className="groups-list">
              {groups.map(group => (
                <li key={group.id}>{group.name}</li>
              ))}
            </ul>
          )
        )}

        {tab === 'create' && (
          <form onSubmit={handleCreate}>
            <input
              type="text"
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              placeholder="Ryhmän nimi..."
            />
            <button type="submit">Luo ryhmä</button>
          </form>
        )}

        {tab === 'search' && (
          <form onSubmit={handleSearch}>
            <input
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Hae ryhmää..."
            />
            <button type="submit">Hae</button>
          </form>
        )}
      </div>
    </div>
  )
}
