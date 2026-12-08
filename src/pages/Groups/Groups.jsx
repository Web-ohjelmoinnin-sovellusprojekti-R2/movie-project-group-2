import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Trans, useTranslation } from 'react-i18next'
import { api } from '../../api'
import { GroupForm, GroupsTabs } from './GroupControls'
import './Groups.css'

const emptyForm = { name: '', description: '', open_join: false }

export default function Groups() {
  const { t } = useTranslation()
  const [searchParams, setSearchParams] = useSearchParams()
  const tabParam = searchParams.get('tab')
  let tab = 'mine'
  if (['create', 'search'].includes(tabParam)) {
    tab = tabParam
  }

  const searchParam = searchParams.get('q')
  let searchedText = ''
  if (searchParam) {
    searchedText = searchParam.trim()
  }

  let path = null
  if (tab === 'mine') {
    path = '/groups'
  } else if (tab === 'search') {
    path = `/groups?q=${encodeURIComponent(searchedText)}`
  }

  const [newGroup, setNewGroup] = useState(emptyForm)
  const [query, setQuery] = useState(null)
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [loadResult, setLoadResult] = useState(null)
  const [creating, setCreating] = useState(false)
  const [joining, setJoining] = useState(null)
  const [actionError, setActionError] = useState(null)

  let searchText = searchedText
  if (query !== null) {
    searchText = query
  }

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
    const text = searchText.trim()
    if (text) {
      setSearchParams({ tab: 'search', q: text })
    } else {
      setSearchParams({ tab: 'search' })
    }
    if (text === searchedText) setRefreshVersion(current => current + 1)
    setQuery(null)
  }

  function handleQueryChange(event) {
    const text = event.target.value
    if (!text.trim() && searchedText) {
      setQuery(null)
      setSearchParams({ tab: 'search' }, { replace: true })
    } else {
      setQuery(text)
    }
  }

  async function handleJoin(id) {
    if (joining !== null) return
    setJoining(id)
    setActionError(null)
    try {
      const membership = await api(`/groups/${id}/join`, { method: 'POST' })
      setLoadResult(current => {
        if (!current) return current
        if (current.path !== path) return current
        if (!current.groups) return current

        const groups = current.groups.map(group => {
          if (group.id === id) return { ...group, ...membership }
          return group
        })
        return { ...current, groups }
      })
    } catch (error) {
      setActionError({ tab: 'search', message: error.message })
    } finally {
      setJoining(null)
    }
  }

  function renderCard(group) {
    let description = group.description
    if (!description) {
      description = <em>{t('groups.noDescription')}</em>
    }

    const content = (
      <>
        <div className="group-card-info">
          <div className="group-card-name" title={group.name}>{group.name}</div>
          <div className="group-card-members">
            {t('groups.memberCount', { current: group.member_count, max: group.max_members })}
          </div>
        </div>
        <div className="group-card-description">
          {description}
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

    let requestPending = false
    if (group.join_requested) {
      requestPending = !group.open_join
    }

    let joinAction
    if (requestPending) {
      joinAction = <span className="group-card-status">{t('groups.pendingApproval')}</span>
    } else {
      let label = t('groups.requestToJoin')
      let disabled = joining !== null
      if (group.member_count >= group.max_members) {
        label = t('groups.full')
        disabled = true
      } else if (group.open_join) {
        label = t('groups.join')
      }

      joinAction = (
        <button
          type="button"
          className="group-card-button"
          disabled={disabled}
          onClick={() => handleJoin(group.id)}
        >
          {label}
        </button>
      )
    }

    return (
      <li key={group.id}>
        <div className="group-card">
          {content}
          {joinAction}
        </div>
      </li>
    )
  }

  function renderResults() {
    let result = null
    if (loadResult) {
      if (loadResult.path === path) {
        result = loadResult
      }
    }

    if (!result) {
      if (path) return <p className="groups-empty" role="status">{t('groups.loadingGroups')}</p>
      return null
    }

    if (result.error) {
      return (
        <p className="groups-empty" role="alert">
          {t([`groups.errors.${result.error}`, 'groups.errors.requestFailed'])}
        </p>
      )
    }

    if (!result.groups) return null
    if (result.groups.length > 0) {
      return <ul className="groups-cards">{result.groups.map(renderCard)}</ul>
    }

    if (tab === 'mine') {
      return (
        <p className="groups-empty">
          <Trans
            i18nKey="groups.noMemberships"
            components={{ searchLink: <Link className="groups-link" to="/groups?tab=search" /> }}
          />
        </p>
      )
    }
    if (!searchedText) {
      return <p className="groups-empty">{t('groups.noGroups')}</p>
    }
    return <p className="groups-empty">{t('groups.noResults')}</p>
  }

  let actionAlert = null
  if (actionError) {
    if (actionError.tab === tab) {
      actionAlert = (
        <p className="groups-empty" role="alert">
          {t([`groups.errors.${actionError.message}`, 'groups.errors.requestFailed'])}
        </p>
      )
    }
  }

  let tabContent = null
  if (tab === 'create') {
    tabContent = (
      <GroupForm
        idPrefix="create"
        title={t('groups.createTitle')}
        values={newGroup}
        onChange={(field, value) =>
          setNewGroup(current => ({ ...current, [field]: value }))
        }
        onSubmit={handleCreate}
        actions={
          <button type="submit" className="groups-primary" disabled={creating}>{t('groups.tabs.create')}</button>
        }
      />
    )
  } else if (tab === 'search') {
    tabContent = (
      <form className="groups-search" onSubmit={handleSearch}>
        <input
          type="text"
          className="groups-field"
          value={searchText}
          onChange={handleQueryChange}
          placeholder={t('groups.searchPlaceholder')}
          aria-label={t('groups.searchLabel')}
          maxLength={100}
        />
        <button type="submit" className="groups-primary">{t('groups.search')}</button>
      </form>
    )
  }

  return (
    <div className="groups-page">
      <GroupsTabs active={tab} />

      <div className="groups-content">
        {actionAlert}
        {tabContent}
        {renderResults()}
      </div>
    </div>
  )
}
