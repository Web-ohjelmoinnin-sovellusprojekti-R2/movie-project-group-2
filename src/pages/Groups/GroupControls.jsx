import { Link } from 'react-router'

export function GroupsTabs({ active, group }) {
  const tabs = [
    { id: 'mine', label: 'Ryhmäsi' },
    { id: 'create', label: 'Luo ryhmä' },
    { id: 'search', label: 'Etsi' },
  ]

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

      {tabs.map(({ id, label }) => {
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
            {label}
          </Link>
        )
      })}
    </div>
  )
}

export function GroupForm({ idPrefix, title, values, onChange, onSubmit, actions }) {
  return (
    <form className="groups-form" onSubmit={onSubmit}>
      <h2>{title}</h2>

      <div className="groups-form-columns">
        <div className="groups-form-left">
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

        <div className="groups-member-search">
          <label htmlFor={`${idPrefix}-members`}>Lisää jäseniä</label>
          <input
            id={`${idPrefix}-members`}
            type="text"
            className="groups-field"
            placeholder="Hae käyttäjää..."
            disabled
          />
        </div>

        <div className="groups-form-right">
          <div className="groups-form-actions">{actions}</div>

          <div className="groups-settings">
            <label className="groups-setting groups-setting-disabled">
              <span>Etsittävissä</span>
              <input type="checkbox" checked disabled />
            </label>

            <label className="groups-setting">
              <span>Salli muiden liittyä ilman hyväksyntää</span>
              <input
                type="checkbox"
                checked={values.open_join}
                onChange={(event) => onChange('open_join', event.target.checked)}
              />
            </label>
          </div>
        </div>
      </div>
    </form>
  )
}
