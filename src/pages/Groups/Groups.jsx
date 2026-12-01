import React, { useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import "./Groups.css"

const MAX_MEMBERS = 50

export const initialGroups = []

const tabs = [
  { id: 'mine', label: 'Ryhmäsi' },
  { id: 'create', label: 'Luo ryhmä' },
  { id: 'search', label: 'Etsi' },
]

const emptyForm = { name: '', description: '', openJoin: false, searchable: true, image: '' }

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
  const fileInput = useRef(null)
  const [imageError, setImageError] = useState('')

  const handleFile = (event) => {
    const file = event.target.files[0]
    event.target.value = ''

    if (!file) {
      return
    }

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setImageError('Valitse PNG-, JPEG- tai WebP-kuva.')
      return
    }

    if (file.size > 2 * 1024 * 1024) {
      setImageError('Kuva saa olla enintään 2 Mt.')
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      setImageError('')
      onChange('image', reader.result)
    }
    reader.onerror = () => {
      setImageError('Kuvan lukeminen epäonnistui.')
    }
    reader.readAsDataURL(file)
  }

  return (
    <form className="groups-form" onSubmit={onSubmit}>
      <h2>{title}</h2>

      <div className="groups-form-columns">
        <div className="groups-form-left">
          <span className="groups-form-label">Ryhmä kuvake</span>
          <button
            type="button"
            className="groups-form-image"
            onClick={() => fileInput.current.click()}
            aria-label="Valitse ryhmän kuva"
          >
            {values.image ? <img src={values.image} alt="" /> : 'Ei kuvaa'}
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFile}
            hidden
          />
          <div className="groups-form-image-actions">
            {values.image && (
              <button
                type="button"
                className="groups-link"
                onClick={() => onChange('image', '')}
              >
                Poista kuva
              </button>
            )}
            {imageError && (
              <span className="groups-image-error" role="alert">{imageError}</span>
            )}
          </div>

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

          <label htmlFor={`${idPrefix}-description`}>Kuvaus</label>
          <textarea
            id={`${idPrefix}-description`}
            className="groups-field groups-textarea"
            value={values.description}
            onChange={(event) => onChange('description', event.target.value)}
            maxLength={500}
          />
        </div>

        <div className="groups-form-middle">
          <div className="groups-member-search">
            <label htmlFor={`${idPrefix}-members`}>Lisää jäseniä</label>

            <input
              id={`${idPrefix}-members`}
              type="text"
              className="groups-field"
              placeholder="Hae käyttäjää..."
            />
          </div>
        </div>

        <div className="groups-form-right">
          <div className="groups-form-actions">{actions}</div>

          <div className="groups-settings">
            <label className="groups-setting">
              <span>Etsittävissä</span>
              <input
                type="checkbox"
                checked={values.searchable ?? true}
                onChange={(event) => onChange('searchable', event.target.checked)}
              />
            </label>

            <label className="groups-setting">
              <span>Salli muiden liittyä ilman hyväksyntää</span>
              <input
                type="checkbox"
                checked={values.openJoin}
                onChange={(event) => onChange('openJoin', event.target.checked)}
              />
            </label>

            <label className="groups-setting groups-setting-disabled">
              <span>Asetus 3</span>
              <input type="checkbox" disabled />
            </label>

            <label className="groups-setting groups-setting-disabled">
              <span>Asetus 4</span>
              <input type="checkbox" disabled />
            </label>
          </div>
        </div>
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
        (group.searchable !== false || group.is_member) &&
        group.name.toLowerCase().includes(searchedText.toLowerCase())
      )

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
        searchable: newGroup.searchable,
        image: newGroup.image,
        member_count: 1,
        is_member: true,
        is_owner: true,
        messages: [],
      }
    ])
    setNewGroup(emptyForm)
    setSearchParams({ tab: 'mine' })
  }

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
        <div className="group-card-image">
        {group.image ? <img src={group.image} alt="" /> : 'Ei kuvaa'}
        </div>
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
