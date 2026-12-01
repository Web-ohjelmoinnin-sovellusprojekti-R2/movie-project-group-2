import React, { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import "./Groups.css"

const MAX_MEMBERS = 100

const tabs = [
  { id: 'mine', label: 'Ryhmäsi' },
  { id: 'create', label: 'Luo ryhmä' },
  { id: 'search', label: 'Etsi' },
]

const emptyForm = { name: '', description: '', openJoin: false }

export function GroupsTabs({ active, group }) {
  return (
    <div className="groups-topnav">
      {group && (
        <Link
          to={`/groups/${group.id}`}
          className="groups-topnav-group active"
          aria-current="page"
          title={group.name}
        >
          {group.name}
        </Link>
      )}

      {tabs.map(({ id, label }) => (
        <Link
          key={id}
          to={`/groups?tab=${id}`}
          className={active === id ? 'active' : ''}
          aria-current={active === id ? 'page' : undefined}
        >
          {label}
        </Link>
      ))}
    </div>
  )
}

export function GroupForm({ idPrefix, title, values, onChange, onSubmit, actions }) {
  return (
    <form className="groups-form" onSubmit={onSubmit}>
      <h2>{title}</h2>

      <div className="groups-form-top">
        <div className="groups-form-name">
          <label htmlFor={`${idPrefix}-name`}>Nimi</label>
          <input
            id={`${idPrefix}-name`}
            type="text"
            className="groups-field"
            value={values.name}
            onChange={(event) => onChange('name', event.target.value)}
            maxLength={50}
            required
          />
        </div>

        <div className="groups-form-actions">{actions}</div>
      </div>

      <label htmlFor={`${idPrefix}-description`}>Kuvaus</label>
      <textarea
        id={`${idPrefix}-description`}
        className="groups-field groups-textarea"
        value={values.description}
        onChange={(event) => onChange('description', event.target.value)}
        maxLength={500}
      />

      <div className="groups-form-bottom">
        <span>Lisää jäseniä</span>

        <label className="groups-setting">
          <span>Salli muiden liittyä ilman hyväksyntää</span>
          <input
            type="checkbox"
            checked={values.openJoin}
            onChange={(event) => onChange('openJoin', event.target.checked)}
          />
        </label>
      </div>
    </form>
  )
}

export default function Groups({ groups, setGroups }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const tabParam = searchParams.get('tab')
  const tab = tabs.some(({ id }) => id === tabParam) ? tabParam : 'mine'
  const searchedText = searchParams.get('q')

  const [newGroup, setNewGroup] = useState(emptyForm)
  const [query, setQuery] = useState(searchedText ?? '')

  const myGroups = groups.filter(group => group.is_member)
  const results = searchedText === null
    ? null
    : groups.filter(group =>
        group.name.toLowerCase().includes(searchedText.toLowerCase())
      )

  // Ryhmän luominen
  const handleCreate = (event) => {
    event.preventDefault()

    const name = newGroup.name.trim()
    if (name === '') {
      return
    }

    setGroups(current => [
      ...current,
      {
        id: Date.now(),
        name,
        description: newGroup.description.trim(),
        open_join: newGroup.openJoin,
        member_count: 1,
        is_member: true,
        is_owner: true,
        messages: [],
      }
    ])
    setNewGroup(emptyForm)
    setSearchParams({ tab: 'mine' })
  }

  // Ryhmän haku nimellä
  const handleSearch = (event) => {
    event.preventDefault()

    const text = query.trim()
    if (text === '') {
      return
    }

    setSearchParams({ tab: 'search', q: text })
  }

  const handleJoin = (id) => {
    setGroups(current => current.map(group =>
      group.id === id
        ? { ...group, is_member: true, member_count: group.member_count + 1 }
        : group
    ))
  }

  const renderCard = (group) => {
    const content = (
      <>
        <div className="group-card-info">
          <div className="group-card-name" title={group.name}>{group.name}</div>
          <div className="group-card-members">{group.member_count}/{MAX_MEMBERS} Jäsentä</div>
        </div>

        <div className="group-card-description">
          {group.description || <em>Ei kuvausta.</em>}
        </div>
      </>
    )

    if (group.is_member) {
      return (
        <li key={group.id}>
          <Link to={`/groups/${group.id}`} className="group-card group-card-link">
            {content}
          </Link>
        </li>
      )
    }

    return (
      <li key={group.id}>
        <div className="group-card">
          {content}
          <button
            type="button"
            className="group-card-button"
            onClick={() => handleJoin(group.id)}
          >
            Liity
          </button>
        </div>
      </li>
    )
  }

  return (
    <div className="groups-page">
      <GroupsTabs active={tab} />

      <div className="groups-content">
        {/* RYHMÄSI: ilman ryhmiä näkyy aina oletusteksti */}
        {tab === 'mine' && (
          myGroups.length === 0 ? (
            <p className="groups-empty">
              Et ole vielä missään ryhmässä.{' '}
              <Link className="groups-link" to="/groups?tab=search">Liity?</Link>
            </p>
          ) : (
            <ul className="groups-cards">
              {myGroups.map(renderCard)}
            </ul>
          )
        )}

        {/* LUO RYHMÄ */}
        {tab === 'create' && (
          <GroupForm
            idPrefix="create"
            title="Ryhmän luonti"
            values={newGroup}
            onChange={(field, value) =>
              setNewGroup(current => ({ ...current, [field]: value }))
            }
            onSubmit={handleCreate}
            actions={
              <button type="submit" className="groups-primary">
                Luo ryhmä
              </button>
            }
          />
        )}

        {/* ETSI */}
        {tab === 'search' && (
          <>
            <form className="groups-search" onSubmit={handleSearch}>
              <input
                type="text"
                className="groups-field"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Hae ryhmää nimellä..."
                aria-label="Hae ryhmää nimellä"
              />
              <button type="submit" className="groups-primary">Hae</button>
            </form>

            {results !== null && (
              results.length === 0 ? (
                <p className="groups-empty">Ei hakutuloksia.</p>
              ) : (
                <ul className="groups-cards">
                  {results.map(renderCard)}
                </ul>
              )
            )}
          </>
        )}
      </div>
    </div>
  )
}
