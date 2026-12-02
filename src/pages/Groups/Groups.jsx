import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { api } from '../../api'
import { GroupForm, GroupsTabs } from './GroupControls'
import './Groups.css'

const emptyForm = { name: '', description: '', open_join: false }

export default function Groups() {
  const [searchParams, setSearchParams] = useSearchParams()
  const tabParam = searchParams.get('tab')
  const tab = ['create', 'search'].includes(tabParam) ? tabParam : 'mine'
  const searchedText = searchParams.get('q')?.trim() || ''
  const path = tab === 'mine' ? '/groups' : tab === 'search' && searchedText
    ? `/groups?q=${encodeURIComponent(searchedText)}`
    : null

  const [newGroup, setNewGroup] = useState(emptyForm)
  const [query, setQuery] = useState(null)
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [loadResult, setLoadResult] = useState(null)
  const [creating, setCreating] = useState(false)
  const [joining, setJoining] = useState(null)
  const [actionError, setActionError] = useState(null)

  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    api(path, { signal: controller.signal })
      .then(({ groups }) => {
        if (!controller.signal.aborted) setLoadResult({ path, groups })
      })
      .catch(error => {
        if (!controller.signal.aborted) setLoadResult({ path, error: error.message })
      })
    return () => controller.abort()
  }, [path, refreshVersion])

  async function handleCreate(event) {
    event.preventDefault()
    if (creating) return
    setCreating(true)
    setActionError(null)
    try {
      await api('/groups', { method: 'POST', body: JSON.stringify(newGroup) })
      setLoadResult(null)
      setNewGroup(emptyForm)
      setRefreshVersion(current => current + 1)
      setSearchParams({ tab: 'mine' })
    } catch (error) {
      setActionError({ tab: 'create', message: error.message })
    } finally {
      setCreating(false)
    }
  }

  function handleSearch(event) {
    event.preventDefault()
    setActionError(null)
    const text = (query ?? searchedText).trim()
    setSearchParams(text ? { tab: 'search', q: text } : { tab: 'search' })
    if (text === searchedText) setRefreshVersion(current => current + 1)
    setQuery(null)
  }

  async function handleJoin(id) {
    if (joining !== null) return
    setJoining(id)
    setActionError(null)
    try {
      const membership = await api(`/groups/${id}/join`, { method: 'POST' })
      setLoadResult(current => current?.path === path && current.groups
        ? { ...current, groups: current.groups.map(group => group.id === id ? { ...group, ...membership } : group) }
        : current)
    } catch (error) {
      setActionError({ tab: 'search', message: error.message })
    } finally {
      setJoining(null)
    }
  }

  function renderCard(group) {
    const content = (
      <>
        <div className="group-card-image" aria-hidden="true">Ei kuvaa</div>
        <div className="group-card-info">
          <div className="group-card-name" title={group.name}>{group.name}</div>
          <div className="group-card-members">{group.member_count}/{group.max_members} Jäsentä</div>
        </div>
        <div className="group-card-description">
          {group.description || <em>Ei kuvausta.</em>}
        </div>
      </>
    )

    return (
      <li key={group.id}>
        {group.is_member ? (
          <Link to={`/groups/${group.id}`} className="group-card group-card-link">
            {content}
          </Link>
        ) : (
          <div className="group-card">
            {content}
            {group.join_requested && !group.open_join ? (
              <span className="group-card-status">Odottaa hyväksyntää</span>
            ) : (
              <button
                type="button"
                className="group-card-button"
                disabled={joining !== null || group.member_count >= group.max_members}
                onClick={() => handleJoin(group.id)}
              >
                {group.member_count >= group.max_members ? 'Täynnä' : group.open_join ? 'Liity' : 'Pyydä liittymistä'}
              </button>
            )}
          </div>
        )}
      </li>
    )
  }

  const result = loadResult?.path === path ? loadResult : null

  return (
    <div className="groups-page">
      <GroupsTabs active={tab} />

      <div className="groups-content">
        {actionError?.tab === tab && <p className="groups-empty" role="alert">{actionError.message}</p>}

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
              <button type="submit" className="groups-primary" disabled={creating}>Luo ryhmä</button>
            }
          />
        )}

        {tab === 'search' && (
          <form className="groups-search" onSubmit={handleSearch}>
            <input
              type="text"
              className="groups-field"
              value={query ?? searchedText}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Hae ryhmää nimellä..."
              aria-label="Hae ryhmää nimellä"
              maxLength={100}
            />
            <button type="submit" className="groups-primary">Hae</button>
          </form>
        )}

        {path && !result && <p className="groups-empty" role="status">Ladataan ryhmiä…</p>}
        {result?.error && <p className="groups-empty" role="alert">{result.error}</p>}
        {result?.groups?.length > 0 && <ul className="groups-cards">{result.groups.map(renderCard)}</ul>}
        {result?.groups?.length === 0 && (
          <p className="groups-empty">
            {tab === 'mine' ? (
              <>
                Et ole vielä missään ryhmässä.{' '}
                <Link className="groups-link" to="/groups?tab=search">Liity?</Link>
              </>
            ) : 'Ei hakutuloksia.'}
          </p>
        )}
      </div>
    </div>
  )
}
