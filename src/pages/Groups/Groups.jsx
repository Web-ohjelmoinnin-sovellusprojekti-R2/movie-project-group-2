import React, { useState } from 'react'
import "./Groups.css"

const MAX_MEMBERS = 100

// Esimerkkiryhmiä, jotta haun ja liittymisen voi kokeilla ilman backendiä.
// BACKEND: poista tämä, kun ryhmät haetaan palvelimelta.
const sampleGroups = [
  {
    id: 1,
    name: 'Perjantain leffakerho',
    description: 'Katsomme yhdessä elokuvan joka perjantai-ilta.',
    open_join: true,
    member_count: 4,
    is_member: false,
    is_owner: false,
  },
  {
    id: 2,
    name: 'Kauhuelokuvien ystävät',
    description: 'Ryhmä kaikille, jotka tykkäävät pelätä.',
    open_join: false,
    member_count: 12,
    is_member: false,
    is_owner: false,
  },
  {
    id: 3,
    name: 'Sci-fi-ilta',
    description: 'Avaruutta, robotteja ja aikamatkoja.',
    open_join: true,
    member_count: 7,
    is_member: false,
    is_owner: false,
  },
]

const tabs = [
  { id: 'mine', label: 'Ryhmäsi' },
  { id: 'create', label: 'Luo ryhmä' },
  { id: 'search', label: 'Etsi' },
]

const emptyForm = { name: '', description: '', openJoin: false }

// Lomake, jota käytetään sekä ryhmän luontiin (kuva 1) että muokkaukseen (kuva 3).
// Tämä on tarkoituksella komponentin ULKOPUOLELLA: jos se määriteltäisiin Groups-funktion
// sisällä, kenttä menettäisi fokuksen jokaisella näppäinpainalluksella.
function GroupForm({ idPrefix, title, values, onChange, onSubmit, actions }) {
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
        {/*Users backend tarvitaan*/}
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

export default function Groups() {
  const [tab, setTab] = useState('mine')
  const [allGroups, setAllGroups] = useState(sampleGroups)

  // "Luo ryhmä" -lomake
  const [newGroup, setNewGroup] = useState(emptyForm)

  // "Etsi"
  const [query, setQuery] = useState('')
  const [searchedText, setSearchedText] = useState(null)

  // Muokkaus
  const [editingId, setEditingId] = useState(null)
  const [editGroup, setEditGroup] = useState(emptyForm)

  // Omat ryhmät ja hakutulokset lasketaan allGroups-listasta,
  // joten ne päivittyvät automaattisesti, kun listaa muutetaan.
  const myGroups = allGroups.filter(group => group.is_member)
  const results = searchedText === null
    ? null
    : allGroups.filter(group =>
        group.name.toLowerCase().includes(searchedText.toLowerCase())
      )
  const editingGroup = editingId === null
    ? null
    : allGroups.find(group => group.id === editingId)

  const changeTab = (id) => {
    setEditingId(null)
    setTab(id)
  }

  // Ryhmän luominen
  const handleCreate = (event) => {
    event.preventDefault()

    const name = newGroup.name.trim()
    if (name === '') {
      return
    }

    // BACKEND: await axios.post(API, { name, description, open_join }), sitten lataa omat ryhmät uudelleen
    setAllGroups([
      ...allGroups,
      {
        id: Date.now(),
        name,
        description: newGroup.description.trim(),
        open_join: newGroup.openJoin,
        member_count: 1,
        is_member: true,
        is_owner: true,
      }
    ])
    setNewGroup(emptyForm)
    setTab('mine')
  }

  // Ryhmän haku nimellä
  const handleSearch = (event) => {
    event.preventDefault()

    const text = query.trim()
    if (text === '') {
      return
    }

    // BACKEND: const response = await axios.get(`${API}/search?query=${encodeURIComponent(text)}`)
    // ja tallenna response.data tilaan results-laskennan tilalle
    setSearchedText(text)
  }

  // Ryhmään liittyminen
  const handleJoin = (id) => {
    // BACKEND: await axios.post(`${API}/${id}/join`)
    setAllGroups(allGroups.map(group =>
      group.id === id
        ? { ...group, is_member: true, member_count: group.member_count + 1 }
        : group
    ))
  }

  // #40 / #41 ryhmän muokkaus
  const startEdit = (group) => {
    setEditingId(group.id)
    setEditGroup({
      name: group.name,
      description: group.description,
      openJoin: group.open_join,
    })
    setTab('mine')
  }

  const cancelEdit = () => {
    setEditingId(null)
  }

  const handleSave = (event) => {
    event.preventDefault()

    const name = editGroup.name.trim()
    if (name === '') {
      return
    }

    // BACKEND: await axios.put(`${API}/${editingId}`, { name, description, open_join })
    setAllGroups(allGroups.map(group =>
      group.id === editingId
        ? {
            ...group,
            name,
            description: editGroup.description.trim(),
            open_join: editGroup.openJoin,
          }
        : group
    ))
    setEditingId(null)
  }

  // Kortin oikean reunan neliönappi. Sama kortti toimii sekä Ryhmäsi- että Etsi-välilehdellä.
  const renderAction = (group) => {
    if (group.is_owner) {
      return (
        <button type="button" className="group-card-button" onClick={() => startEdit(group)}>
          Muokkaa ryhmää
        </button>
      )
    }

    if (group.is_member) {
      return <span className="group-card-button group-card-static">Jäsen</span>
    }

    return (
      <button type="button" className="group-card-button" onClick={() => handleJoin(group.id)}>
        Liity
      </button>
    )
  }

  const renderCard = (group) => (
    <li key={group.id} className="group-card">
      <div className="group-card-info">
        <div className="group-card-name" title={group.name}>{group.name}</div>
        <div className="group-card-members">{group.member_count}/{MAX_MEMBERS} Jäsentä</div>
      </div>

      <div className="group-card-description">
        {group.description || <em>Ei kuvausta.</em>}
      </div>

      {renderAction(group)}
    </li>
  )

  return (
    <div className="groups-page">
      <div className="groups-topnav">
        {tabs.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            className={tab === id ? 'active' : ''}
            aria-current={tab === id ? 'true' : undefined}
            onClick={() => changeTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="groups-content">
        {/* RYHMÄSI: ilman ryhmiä näkyy aina oletusteksti */}
        {tab === 'mine' && (
          editingGroup ? (
            <GroupForm
              idPrefix="edit"
              title="Ryhmän muokkaus"
              values={editGroup}
              onChange={(field, value) =>
                setEditGroup(current => ({ ...current, [field]: value }))
              }
              onSubmit={handleSave}
              actions={
                <>
                  <button type="button" className="groups-danger" onClick={cancelEdit}>
                    Hylkää muutokset
                  </button>
                  <button type="submit" className="groups-primary">
                    Tallenna muutokset
                  </button>
                </>
              }
            />
          ) : myGroups.length === 0 ? (
            <p className="groups-empty">
              Et ole vielä missään ryhmässä.{' '}
              <button
                type="button"
                className="groups-link"
                onClick={() => changeTab('search')}
              >
                Liity?
              </button>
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
