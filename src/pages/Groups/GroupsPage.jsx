import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api } from '../../api'
import { useAuth } from '../../AuthProvider'
import { GroupForm, GroupsTabs } from './GroupControls'
import './Groups.css'
import './GroupsPage.css'

export default function GroupsPage() {
  const { id } = useParams()
  return <GroupDetails key={id} id={id} />
}

function GroupDetails({ id }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const path = `/groups/${id}`
  const [group, setGroup] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [busy, setBusy] = useState(false)
  const [draft, setDraft] = useState('')
  const [editValues, setEditValues] = useState(null)
  const messagesRef = useRef(null)
  const lastMessageId = group?.messages.at(-1)?.id

  useEffect(() => {
    if (busy) return
    let controller
    async function loadGroup() {
      controller?.abort()
      const request = new AbortController()
      controller = request
      try {
        const { group } = await api(path, { signal: request.signal })
        if (request.signal.aborted) return
        setGroup(group)
        setLoadError('')
      } catch (error) {
        if (request.signal.aborted) return
        if ([400, 401, 403, 404].includes(error.status)) setGroup(null)
        setLoadError(error.message)
      }
    }

    loadGroup()
    const timer = setInterval(() => {
      if (!document.hidden) loadGroup()
    }, 30_000)
    return () => {
      clearInterval(timer)
      controller?.abort()
    }
  }, [path, busy])

  const editing = Boolean(editValues)
  useEffect(() => {
    const element = messagesRef.current
    if (element) element.scrollTop = element.scrollHeight
  }, [lastMessageId, editing])

  async function changeGroup(endpoint, options, onSuccess) {
    if (busy) return
    setBusy(true)
    setActionError('')
    try {
      await api(path + endpoint, options)
      onSuccess?.()
    } catch (error) {
      setActionError(error.message)
    } finally {
      setBusy(false)
    }
  }

  function handleSave(event) {
    event.preventDefault()
    changeGroup('', { method: 'PUT', body: JSON.stringify(editValues) }, () => setEditValues(null))
  }

  function handleSend(event) {
    event.preventDefault()
    const text = draft.trim()
    if (!text) return
    changeGroup('/messages', { method: 'POST', body: JSON.stringify({ message_text: text }) }, () => setDraft(''))
  }

  function removeMember(member) {
    const leaving = member.id === user.user_id
    const leavePrompt = group.members.length === 1
      ? 'Olet ryhmän viimeinen jäsen. Ryhmä poistuu hausta, jos lähdet. Haluatko jatkaa?'
      : 'Haluatko poistua ryhmästä?'
    if (!window.confirm(leaving ? leavePrompt : `Poistetaanko ${member.nickname} ryhmästä?`)) return
    changeGroup(
      `/members/${member.id}`,
      { method: 'DELETE' },
      leaving ? () => navigate('/groups') : undefined,
    )
  }

  return (
    <div className="groups-page">
      <GroupsTabs group={group} />

      <div className="groups-content">
        {loadError && <p className="groups-empty" role="alert">{loadError}</p>}
        {actionError && <p className="groups-empty" role="alert">{actionError}</p>}
        {!group && (
          loadError ? (
            <Link className="groups-link" to="/groups">Takaisin ryhmiin</Link>
          ) : <p className="groups-empty" role="status">Ladataan ryhmää…</p>
        )}

        {group && (editing && group.is_admin ? (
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
                <button type="button" className="groups-danger" disabled={busy} onClick={() => setEditValues(null)}>
                  Hylkää muutokset
                </button>
                <button type="submit" className="groups-primary" disabled={busy}>Tallenna muutokset</button>
              </>
            }
          />
        ) : (
          <div className="grouppage">
            <section className="grouppage-column">
              <div className="grouppage-header">
                <div className="grouppage-image" aria-hidden="true">Ei kuvaa</div>
                <div className="grouppage-controls">
                  {group.is_admin && (
                    <button
                      type="button"
                      className="groups-primary grouppage-edit"
                      disabled={busy}
                      onClick={() => setEditValues({
                        name: group.name,
                        description: group.description,
                        open_join: group.open_join,
                      })}
                    >
                      Muokkaa ryhmää
                    </button>
                  )}
                  <button
                    type="button"
                    className="groups-danger grouppage-edit"
                    disabled={busy}
                    onClick={() => removeMember({ id: user.user_id })}
                  >
                    Poistu ryhmästä
                  </button>
                </div>
              </div>

              <h1 className="grouppage-heading grouppage-title" title={group.name}>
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
                    const showAuthor = group.messages[index - 1]?.user_id !== message.user_id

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
                        <p className="grouppage-bubble">{message.message_text}</p>
                        {group.is_admin && (
                          <button
                            type="button"
                            className="grouppage-action"
                            aria-label={`Poista viesti käyttäjältä ${message.author}`}
                            disabled={busy}
                            onClick={() => {
                              if (window.confirm('Poistetaanko viesti?')) {
                                changeGroup(`/messages/${message.id}`, { method: 'DELETE' })
                              }
                            }}
                          >
                            Poista viesti
                          </button>
                        )}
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
                    readOnly={busy}
                  />
                  <button type="submit" className="groups-primary" disabled={busy || !draft.trim()}>Lähetä</button>
                </form>
              </div>
            </section>

            <section className="grouppage-column">
              <h2 className="grouppage-heading">Jäsenet</h2>
              <div className="grouppage-box" tabIndex={0}>
                <ul className="grouppage-items">
                  {group.members.map(member => (
                    <li key={member.id}>
                      {member.nickname}{member.id === user.user_id && ' (Minä)'}
                      {member.role === 'admin' && <small> · Ylläpitäjä</small>}
                      {group.is_admin && member.id !== user.user_id && (
                        <button
                          type="button"
                          className="grouppage-action"
                          aria-label={`Poista ryhmästä ${member.nickname}`}
                          disabled={busy}
                          onClick={() => removeMember(member)}
                        >
                          Poista
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="group-card-members">{group.member_count}/{group.max_members} Jäsentä</div>

              {group.join_requests.length > 0 && (
                <>
                  <h2 className="grouppage-heading grouppage-heading-second">Liittymispyynnöt</h2>
                  <ul className="grouppage-box grouppage-items grouppage-requests">
                    {group.join_requests.map(request => (
                      <li key={request.id}>
                        {request.nickname}
                        <div>
                          <button type="button" className="grouppage-action" disabled={busy}
                            onClick={() => changeGroup(`/join-requests/${request.id}`, { method: 'PUT' })}>
                            Hyväksy
                          </button>
                          <button type="button" className="grouppage-action" disabled={busy}
                            onClick={() => changeGroup(`/join-requests/${request.id}`, { method: 'DELETE' })}>
                            Hylkää
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </>
              )}

              <h2 className="grouppage-heading grouppage-heading-second">Ryhmän listat</h2>
              <div className="grouppage-box" tabIndex={0}>
                {group.lists.length > 0 ? (
                  <ul className="grouppage-items">
                    {group.lists.map(list => <li key={list.id}>{list.title}</li>)}
                  </ul>
                ) : <em>Ei listoja.</em>}
              </div>
            </section>

            <GroupMemberLists members={group.members} />
          </div>
        ))}
      </div>
    </div>
  )
}

function GroupMemberLists({ members }) {
  const [result, setResult] = useState(null)

  useEffect(() => {
    const request = new AbortController()
    api('/lists', { signal: request.signal })
      .then(({ ownLists, communityLists }) => {
        if (!request.signal.aborted) setResult({ lists: [...ownLists, ...communityLists] })
      })
      .catch(() => {
        if (!request.signal.aborted) setResult({ error: 'Listojen lataaminen epäonnistui.' })
      })
    return () => request.abort()
  }, [])

  const memberIds = new Set(members.map(member => member.id))
  const lists = result?.lists?.filter(list => memberIds.has(list.user_id)) ?? []

  return (
    <section className="grouppage-lists">
      <h2 className="grouppage-heading">Ryhmän jäsenten listat</h2>
      <div className="grouppage-box">
        {!result && <p role="status">Ladataan listoja…</p>}
        {result?.error && <p role="alert">{result.error}</p>}
        {result?.lists && (lists.length === 0 ? <em>Ei vielä listoja.</em> : (
          <ul className="grouppage-items">
            {lists.map(list => (
              <li key={list.list_id}>
                <Link to={`/lists/${list.list_id}`} className="groups-link">{list.title}</Link>
              </li>
            ))}
          </ul>
        ))}
      </div>
    </section>
  )
}
