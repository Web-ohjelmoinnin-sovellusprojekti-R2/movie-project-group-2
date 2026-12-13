import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { api } from '../../api'
import { useAuth } from '../../AuthProvider'
import Avatar from '../../components/Avatar/Avatar'
import { GroupForm, GroupsTabs } from './GroupControls'
import { io } from 'socket.io-client'
import './Groups.css'
import './GroupsPage.css'
import { ListCard } from '../Lists/Lists'
import '../Lists/Lists.css'

// Chat history stores system notices as Finnish text.
const noticePatterns = {
  groupCreated: /^(?<actor>.+) loi ryhmän\.$/s,
  renamed: /^(?<actor>.+?) vaihtoi ryhmän nimeksi ”(?<name>.+)”\.$/s,
  descriptionChanged: /^(?<actor>.+) muutti ryhmän kuvausta\.$/s,
  openJoinEnabled: /^(?<actor>.+) salli ryhmään liittymisen ilman hyväksyntää\.$/s,
  joinApprovalRequired: /^(?<actor>.+) otti käyttöön liittymispyyntöjen hyväksynnän\.$/s,
  requestApproved: /^(?<actor>.+?) hyväksyi käyttäjän (?<member>.+) liittymispyynnön\.$/s,
  memberAdded: /^(?<actor>.+?) lisäsi käyttäjän (?<member>.+) ryhmään\.$/s,
  memberRemoved: /^(?<actor>.+?) poisti käyttäjän (?<member>.+) ryhmästä\.$/s,
  memberJoined: /^(?<actor>.+) liittyi ryhmään\.$/s,
  memberLeft: /^(?<actor>.+) poistui ryhmästä\.$/s,
  memberPromoted: /^(?<actor>.+?) teki käyttäjästä (?<member>.+) ylläpitäjän\.$/s,
  adminAssigned: /^(?<member>.+) sai automaattisesti ylläpitäjän oikeudet\.$/s,
  listCreated: /^(?<actor>.+?) loi ryhmän listan ”(?<title>.+)”\.$/s,
  listEdited: /^(?<actor>.+?) muokkasi ryhmän listaa ”(?<title>.+)”\.$/s,
  listDeleted: /^(?<actor>.+?) poisti ryhmän listan ”(?<title>.+)”\.$/s,
  messageDeleted: /^(?<actor>.+) poisti viestin ryhmän chatista\.$/s,
}

function translateNotice(text, t) {
  for (const [type, pattern] of Object.entries(noticePatterns)) {
    const match = text.match(pattern)
    if (match) return t(`groups.notices.${type}`, { ...match.groups, defaultValue: text })
  }
  return text
}

export default function GroupsPage() {
  const { id } = useParams()
  return <GroupDetails key={id} id={id} />
}

function GroupDetails({ id }) {
  const { t } = useTranslation()
  const { user } = useAuth()
  const navigate = useNavigate()
  const path = `/groups/${id}`
  const [group, setGroup] = useState(null)
  const [groupLists, setGroupLists] = useState([])
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [busy, setBusy] = useState(false)
  const [draft, setDraft] = useState('')
  const [editValues, setEditValues] = useState(null)
  const messagesRef = useRef(null)
 

  const [chatVersion, setChatVersion] = useState(0)
  const [listVersion, setListVersion] = useState(0)
  const groupId = group?.id
  const isMember = Boolean(group?.is_member)

  useEffect(() => {
    if (!isMember) return

    const socket = io(import.meta.env.VITE_API_URL || 'http://localhost:3000', {
      auth: { groupId: id },
      transports: ['websocket'],
      autoConnect: false,
    })

    const reloadGroup = () => setChatVersion(version => version + 1)

    function reloadLists() {
      setListVersion(version => version + 1)
    }

    socket.on('chat:changed', changes => {
      reloadGroup()
      if (changes?.listsChanged) reloadLists()
    })
    socket.on('connect', () => {
      reloadGroup()
      reloadLists()
    })
    socket.on('disconnect', reason => {
      if (reason === 'io server disconnect') reloadGroup()
    })
    socket.connect()

    return () => {
      socket.disconnect()
    }
  }, [id, isMember])

  let lastMessageId
  if (group) {
    const lastMessage = group.messages.at(-1)
    if (lastMessage) {
      lastMessageId = lastMessage.id
    }
  }

  useEffect(() => {
    if (busy) return
    let controller
    async function loadGroup() {
      if (controller) controller.abort()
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
      if (controller) controller.abort()
    }
  }, [path, busy, chatVersion])

  const editing = Boolean(editValues)
  useEffect(() => {
    const element = messagesRef.current
    if (element) element.scrollTop = element.scrollHeight
  }, [lastMessageId, editing])

  useEffect(() => {
    if (!groupId) return
    const controller = new AbortController()

    api(`/groups/${groupId}/lists`, { signal: controller.signal })
      .then(data => {
        if (!controller.signal.aborted) setGroupLists(data.lists || [])
      })
      .catch(() => {
        if (!controller.signal.aborted) setGroupLists([])
      })
    return () => controller.abort()
  }, [groupId, listVersion])

  async function changeGroup(endpoint, options, onSuccess) {
    if (busy) return
    setBusy(true)
    setActionError('')
    try {
      await api(path + endpoint, options)
      if (onSuccess) onSuccess()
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
    let prompt
    let onSuccess
    if (leaving) {
      if (group.members.length === 1) {
        prompt = t('groups.confirmLeaveLastMember')
      } else {
        prompt = t('groups.confirmLeave')
      }
      onSuccess = () => navigate('/groups')
    } else {
      prompt = t('groups.confirmRemoveMember', { name: member.nickname })
    }

    if (!window.confirm(prompt)) return
    changeGroup(`/members/${member.id}`, { method: 'DELETE' }, onSuccess)
  }

  function renderMembers({ canPromote = false } = {}) {
    return (
      <ul className="grouppage-items">
        {group.members.map(member => {
          const isCurrentUser = member.id === user.user_id
          let selfLabel = null
          if (isCurrentUser) {
            selfLabel = ` (${t('groups.you')})`
          }

          let adminLabel = null
          if (member.role === 'admin') {
            adminLabel = <small> · {t('groups.admin')}</small>
          }

          let action = null
          if (group.is_admin && !isCurrentUser && member.role !== 'admin') {
            if (canPromote) {
              action = (
                <button
                  type="button"
                  className="grouppage-action grouppage-promote"
                  aria-label={t('groups.promoteMemberLabel', { name: member.nickname })}
                  disabled={busy}
                  onClick={() => changeGroup(`/members/${member.id}/admin`, { method: 'PUT' })}
                >
                  {t('groups.promote')}
                </button>
              )
            } else {
              action = (
                <button
                  type="button"
                  className="grouppage-action"
                  aria-label={t('groups.removeMemberLabel', { name: member.nickname })}
                  disabled={busy}
                  onClick={() => removeMember(member)}
                >
                  {t('groups.remove')}
                </button>
              )
            }
          }

          return (
            <li key={member.id}>
              {member.nickname}{selfLabel}
              {adminLabel}
              {action}
            </li>
          )
        })}
      </ul>
    )
  }

  function renderContent() {
    if (!group) {
      if (loadError) {
        return <Link className="groups-link" to="/groups">{t('groups.backToGroups')}</Link>
      }
      return <p className="groups-empty" role="status">{t('groups.loadingGroup')}</p>
    }

    if (editing) {
      if (group.is_admin) {
        return (
          <GroupForm
            idPrefix="edit"
            title={t('groups.edit')}
            values={editValues}
            onChange={(field, value) =>
              setEditValues(current => ({ ...current, [field]: value }))
            }
            onSubmit={handleSave}
            memberPanel={
              <div className="grouppage-edit-members">
                <MemberSearch
                  groupId={group.id}
                  members={group.members}
                  busy={busy}
                  onAdd={userId => changeGroup(`/members/${userId}`, { method: 'PUT' })}
                />
                <section aria-labelledby="edit-members-heading">
                  <h3 id="edit-members-heading">
                    {t('groups.membersWithCapacity', { current: group.member_count, max: group.max_members })}
                  </h3>
                  <div className="grouppage-box" tabIndex={0}>
                    {renderMembers({ canPromote: true })}
                  </div>
                </section>
              </div>
            }
            actions={
              <>
                <button type="button" className="groups-danger" disabled={busy} onClick={() => setEditValues(null)}>
                  {t('groups.discardChanges')}
                </button>
                <button type="submit" className="groups-primary" disabled={busy}>{t('groups.saveChanges')}</button>
              </>
            }
          />
        )
      }
    }

    let description = group.description
    if (!description) {
      description = <em>{t('groups.noDescription')}</em>
    }

    let editButton = null
    if (group.is_admin) {
      editButton = (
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
          {t('groups.edit')}
        </button>
      )
    }

    let sendDisabled = true
    if (!busy) {
      sendDisabled = !draft.trim()
    }

    let joinRequests = null
    if (group.join_requests.length > 0) {
      joinRequests = (
        <>
          <h2 className="grouppage-heading grouppage-heading-second">{t('groups.joinRequests')}</h2>
          <ul className="grouppage-box grouppage-items grouppage-requests">
            {group.join_requests.map(request => (
              <li key={request.id}>
                {request.nickname}
                <div>
                  <button type="button" className="grouppage-action" disabled={busy}
                    onClick={() => changeGroup(`/join-requests/${request.id}`, { method: 'PUT' })}>
                    {t('groups.approve')}
                  </button>
                  <button type="button" className="grouppage-action" disabled={busy}
                    onClick={() => changeGroup(`/join-requests/${request.id}`, { method: 'DELETE' })}>
                    {t('groups.decline')}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )
    }

    let lists = <em>{t('groups.noLists')}</em>

    if (groupLists.length > 0) {
      lists = (
        <ul className="lists-grid">
          {groupLists.map(list => (
            <ListCard
              key={list.list_id}
              list={list}
              isOwn
              linkTo={`/groups/${group.id}/lists/${list.list_id}`}
            />
          ))}
        </ul>
      )
    }

    return (
      <div className="grouppage">
        <section className="grouppage-column">
          <h1 className="grouppage-heading grouppage-title" title={group.name}>
            {group.name}
          </h1>

          <div className="grouppage-box" tabIndex={0}>
            {description}
          </div>

          <div className="grouppage-controls">
            {editButton}
            <button
              type="button"
              className="groups-danger grouppage-edit"
              disabled={busy}
              onClick={() => removeMember({ id: user.user_id })}
            >
              {t('groups.leave')}
            </button>
          </div>
        </section>

        <section className="grouppage-column">
          <h2 className="grouppage-heading">{t('groups.chat')}</h2>

          <div className="grouppage-chat">
            <div
              className="grouppage-messages"
              ref={messagesRef}
              tabIndex={0}
              role="log"
              aria-label={t('groups.messagesLabel')}
            >
              {group.messages.map((message, index) => {
                if (message.is_system) {
                  return (
                    <p key={message.id} className="grouppage-notice">{translateNotice(message.message_text, t)}</p>
                  )
                }

                const previousAuthorId = group.messages[index - 1]?.user_id
                let messageClass = 'grouppage-message other'
                let authorName = message.author
                if (message.own) {
                  messageClass = 'grouppage-message own'
                  authorName = t('groups.you')
                }

                let authorLabel = null
                if (previousAuthorId !== message.user_id) {
                  messageClass += ' with-author'
                  authorLabel = (
                    <span className="grouppage-author">
                      <Avatar nickname={message.author} avatarUrl={message.avatar_url} />
                      <span>{authorName}</span>
                    </span>
                  )
                }

                let deleteButton = null
                if (group.is_admin) {
                  deleteButton = (
                    <button
                      type="button"
                      className="grouppage-action"
                      aria-label={t('groups.deleteMessageLabel', { name: message.author })}
                      disabled={busy}
                      onClick={() => {
                        if (window.confirm(t('groups.confirmDeleteMessage'))) {
                          changeGroup(`/messages/${message.id}`, { method: 'DELETE' })
                        }
                      }}
                    >
                      {t('groups.deleteMessage')}
                    </button>
                  )
                }

                return (
                  <div key={message.id} className={messageClass}>
                    {authorLabel}
                    <p className="grouppage-bubble">{message.message_text}</p>
                    {deleteButton}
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
                placeholder={t('groups.messagePlaceholder')}
                aria-label={t('groups.messageLabel')}
                maxLength={500}
                readOnly={busy}
              />
              <button type="submit" className="groups-primary" disabled={sendDisabled}>{t('groups.send')}</button>
            </form>
          </div>
        </section>

        <section className="grouppage-column">
          <h2 className="grouppage-heading">{t('groups.members')}</h2>
          <div className="grouppage-box" tabIndex={0}>
            {renderMembers()}
          </div>
          <div className="group-card-members">
            {t('groups.memberCount', { current: group.member_count, max: group.max_members })}
          </div>
          {joinRequests}
        </section>

        <section className="grouppage-lists">
          <div className="grouppage-heading-row">
            <h2 className="grouppage-heading">{t('groups.lists')}</h2>
            {group.is_admin && (
              <Link to={`/groups/${group.id}/lists/new`} className="lists-create-button">
                {t('groups.createList')}
              </Link>
            )}
          </div>
          <div className="grouppage-box" tabIndex={0}>
            {lists}
          </div>
        </section>
      </div>
    )
  }

  let loadAlert = null
  if (loadError) {
    loadAlert = (
      <p className="groups-empty" role="alert">
        {t([`groups.errors.${loadError}`, 'groups.errors.requestFailed'])}
      </p>
    )
  }

  let actionAlert = null
  if (actionError) {
    actionAlert = (
      <p className="groups-empty" role="alert">
        {t([`groups.errors.${actionError}`, 'groups.errors.requestFailed'])}
      </p>
    )
  }

  return (
    <div className="groups-page">
      <GroupsTabs group={group} />

      <div className="groups-content">
        {loadAlert}
        {actionAlert}
        {renderContent()}
      </div>
    </div>
  )
}

function MemberSearch({ groupId, members, busy, onAdd }) {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const [result, setResult] = useState(null)
  const [searching, setSearching] = useState(false)

  async function search() {
    const text = query.trim()
    if (busy || searching || !text) return

    setSearching(true)
    setResult(null)
    try {
      setResult(await api(
        `/groups/${groupId}/member-candidates?q=${encodeURIComponent(text)}`,
      ))
    } catch (error) {
      setResult({ error: error.message })
    } finally {
      setSearching(false)
    }
  }

  const candidates = result?.users?.filter(candidate =>
    !members.some(member => member.id === candidate.id),
  )

  return (
    <fieldset disabled={busy || searching}>
      <label htmlFor="edit-members">{t('groups.addMembers')}</label>
      <div className="groups-member-search-row">
        <input
          id="edit-members"
          className="groups-field"
          value={query}
          maxLength={100}
          placeholder={t('groups.memberSearchPlaceholder')}
          onChange={event => {
            setQuery(event.target.value)
            setResult(null)
          }}
          onKeyDown={event => {
            if (event.key === 'Enter') {
              event.preventDefault()
              search()
            }
          }}
        />
        <button type="button" disabled={!query.trim()} onClick={search}>{t('groups.search')}</button>
      </div>

      {searching && <p role="status">{t('groups.searchingMembers')}</p>}
      {result?.error && (
        <p role="alert">{t([`groups.errors.${result.error}`, 'groups.errors.requestFailed'])}</p>
      )}
      {candidates?.length === 0 && <p role="status">{t('groups.noResults')}</p>}

      <ul>
        {candidates?.map(candidate => (
          <li key={candidate.id}>
            <Avatar nickname={candidate.nickname} avatarUrl={candidate.avatar_url} />
            {candidate.nickname}
            <button type="button" onClick={() => onAdd(candidate.id)}>{t('groups.add')}</button>
          </li>
        ))}
      </ul>
    </fieldset>
  )
}
