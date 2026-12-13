import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'

export function GroupsTabs({ active, group }) {
  const { t } = useTranslation()
  const tabs = ['mine', 'create', 'search']

  let groupTab = null
  if (group) {
    groupTab = (
      <Link
        to={`/groups/${group.id}`}
        className="groups-topnav-group active"
        aria-current="page"
        title={group.name}
      >
        {group.name}
      </Link>
    )
  }

  return (
    <div className="groups-topnav">
      {groupTab}

      {tabs.map(id => {
        let className = ''
        let currentPage
        if (active === id) {
          className = 'active'
          currentPage = 'page'
        }

        return (
          <Link
            key={id}
            to={`/groups?tab=${id}`}
            className={className}
            aria-current={currentPage}
          >
            {t(`groups.tabs.${id}`)}
          </Link>
        )
      })}
    </div>
  )
}

export function GroupForm({ idPrefix, title, values, onChange, onSubmit, actions, memberPanel }) {
  const { t } = useTranslation()
  let memberColumn = <p>{t('groups.createBeforeAddingMembers')}</p>
  if (memberPanel) {
    memberColumn = memberPanel
  }

  return (
    <form className="groups-form" onSubmit={onSubmit}>
      <h2>{title}</h2>

      <div className="groups-form-columns">
        <div className="groups-form-left">
          <label htmlFor={`${idPrefix}-name`}>{t('groups.name')}</label>
          <input
            id={`${idPrefix}-name`}
            type="text"
            className="groups-field"
            value={values.name}
            onChange={(event) => onChange('name', event.target.value)}
            maxLength={50}
            required
          />

          <label htmlFor={`${idPrefix}-description`}>{t('groups.description')}</label>
          <textarea
            id={`${idPrefix}-description`}
            className="groups-field groups-textarea"
            value={values.description}
            onChange={(event) => onChange('description', event.target.value)}
            maxLength={500}
          />
        </div>

        <div className="groups-member-search">
          {memberColumn}
        </div>

        <div className="groups-form-right">
          <div className="groups-form-actions">{actions}</div>

          <label className="groups-setting">
            <span>{t('groups.allowOpenJoin')}</span>
            <input
              type="checkbox"
              checked={values.open_join}
              onChange={(event) => onChange('open_join', event.target.checked)}
            />
          </label>
        </div>
      </div>
    </form>
  )
}
