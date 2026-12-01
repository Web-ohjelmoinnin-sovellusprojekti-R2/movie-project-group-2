import React, { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { GroupForm, GroupsTabs } from './Groups'
import "./Groups.css"
import "./GroupsPage.css"
import { useAuth } from '../../AuthProvider';
import { api } from '../../api'

export default function GroupsPage({ groups, setGroups }) {
  const { id } = useParams()
  const group = groups.find(item => String(item.id) === id)
  const { user } = useAuth();

  const [draft, setDraft] = useState('')
  const [editing, setEditing] = useState(false)
  const [editValues, setEditValues] = useState({ name: '', description: '', openJoin: false, searchable: true, image: '' })
  const messagesRef = useRef(null)

  const messageCount = group ? group.messages.length : 0
  const [ownLists, setOwnLists] = useState([])

  useEffect(() => {
    const element = messagesRef.current
    if (element) {
      element.scrollTop = element.scrollHeight
    }
  }, [messageCount, editing])

  useEffect(() => {
  api('/lists')
    .then(data => {
      setOwnLists(data.ownLists || [])
    })
    .catch(() => {
      setOwnLists([])
    })
}, [])

  if (!group || !group.is_member) {
    return (
      <div className="groups-page">
        <GroupsTabs active={null} />

        <div className="groups-content">
          <p className="groups-empty">
            Ryhmää ei löytynyt.{' '}
            <Link className="groups-link" to="/groups">Takaisin ryhmiin</Link>
          </p>
        </div>
      </div>
    )
  }

  const startEdit = () => {
    setEditValues({
      name: group.name,
      description: group.description,
      openJoin: group.open_join,
      searchable: group.searchable ?? true,
      image: group.image ?? '',
    })
    setEditing(true)
  }

  const handleSave = (event) => {
    event.preventDefault()

    const name = editValues.name.trim()
    if (name === '') {
      return
    }

    setGroups(current => current.map(item =>
      item.id === group.id
        ? {
            ...item,
            name,
            description: editValues.description.trim(),
            open_join: editValues.openJoin,
            searchable: editValues.searchable,
            image: editValues.image,
          }
        : item
    ))
    setEditing(false)
  }

  const handleSend = (event) => {
    event.preventDefault()

    const text = draft.trim()
    if (text === '') {
      return
    }

    setGroups(current => current.map(item =>
      item.id === group.id
        ? {
            ...item,
            messages: [
              ...item.messages,
              { id: Date.now(), author: 'Minä', own: true, text }
            ],
          }
        : item
    ))
    setDraft('')
  }

  return (
    <div className="groups-page">
      <GroupsTabs active={null} group={group} />

      <div className="groups-content">
        {editing ? (
          <GroupForm
            idPrefix="edit"
            title="Muokkaa ryhmää"
            values={editValues}
            onChange={(field, value) =>
              setEditValues(current => ({ ...current, [field]: value }))
            }
            onSubmit={handleSave}
            actions={
              <>
                <button
                  type="button"
                  className="groups-danger"
                  onClick={() => setEditing(false)}
                >
                  Hylkää muutokset
                </button>
                <button type="submit" className="groups-primary">
                  Tallenna muutokset
                </button>
              </>
            }
          />
        ) : (
            <>
          <div className="grouppage">
            <section className="grouppage-column">

  <div className="grouppage-header">

    <div className="grouppage-image">
      {group.image ? <img src={group.image} alt="" /> : 'Ei kuvaa'}
    </div>

    {group.is_owner && (
      <button
        type="button"
        className="groups-primary grouppage-edit"
        onClick={startEdit}
      >
        Muokkaa
      </button>
    )}

  </div>

  <h1
    className="grouppage-heading grouppage-title"
    title={group.name}
  >
    {group.name}
  </h1>

  <div className="grouppage-box" tabIndex={0}>
    {group.description || <em>Ei kuvausta.</em>}
  </div>

</section>

            <section className="grouppage-column">
              <h2 className="grouppage-heading">Ryhmä chat</h2>

              <div className="grouppage-chat">
                <div
                  className="grouppage-messages"
                  ref={messagesRef}
                  tabIndex={0}
                  role="log"
                  aria-label="Ryhmän viestit"
                >
                  {group.messages.map((message, index) => {
                    const previous = group.messages[index - 1]
                    const showAuthor =
                      !previous ||
                      previous.own !== message.own ||
                      previous.author !== message.author

                    return (
                      <div
                        key={message.id}
                        className={`grouppage-message ${message.own ? 'own' : 'other'}${showAuthor ? ' with-author' : ''}`}
                      >
                        {showAuthor && (
                          <span className="grouppage-author">
                            {message.own ? 'Minä' : message.author}
                          </span>
                        )}
                        <p className="grouppage-bubble">{message.text}</p>
                      </div>
                    )
                  })}
                </div>

                <form className="grouppage-chat-form" onSubmit={handleSend}>
                  <input
                    type="text"
                    className="groups-field"
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    placeholder="Kirjoita viesti..."
                    aria-label="Kirjoita viesti"
                    maxLength={500}
                  />
                  <button type="submit" className="groups-primary">Lähetä</button>
                </form>
              </div>
            </section>

          <section className="grouppage-column">
  <h2 className="grouppage-heading">Jäsenet</h2>
  <div className="grouppage-box" tabIndex={0}>
  {user?.nickname ? `${user.nickname} (Minä)` : 'Minä'}
</div>

  <div className="group-card-members">
    {group.member_count}/50 Jäsentä
  </div>
</section>

</div>

<div className="grouppage-lists">

  <h2 className="grouppage-heading">
  Ryhmän jäsenten listat
</h2>

  <div className="grouppage-box">
  {ownLists.length === 0 ? (
    'Ei vielä listoja.'
  ) : (
    ownLists.map(list => (
      <div key={list.list_id}>
        <Link
          to={`/lists/${list.list_id}`}
          className="groups-link"
        >
          {list.title}
        </Link>
      </div>
    ))
  )}
</div>

</div>
</>
        )}
      </div>
    </div>
  )
}
