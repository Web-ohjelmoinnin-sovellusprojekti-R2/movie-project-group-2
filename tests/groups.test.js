import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, test } from 'node:test'
import { startTestApi } from './helpers/testApi.js'
import { seedPrivateGroup } from './helpers/privateGroup.js'

describe('group API for membership and moderation (FR-08 to FR-10)', () => {
  let api
  let admin
  let member
  let secondMember
  let groupId
  let groupPath
  let messageId
  const message = 'What did everyone think of the ending?'

  before(async () => {
    api = await startTestApi()
    admin = await api.signIn('host')
    member = await api.signIn('guest-member')
    secondMember = await api.signIn('second-member')
  })
  beforeEach(async () => {
    await api.database.exec('DELETE FROM groups')
    groupId = await seedPrivateGroup(api.database, admin, member)
    await api.database.query(
      'INSERT INTO group_members (group_id, user_id) VALUES ($1, $2)',
      [groupId, secondMember.id],
    )
    groupPath = `/api/groups/${groupId}`
    const { rows } = await api.database.query(
      'INSERT INTO group_messages (group_id, user_id, message_text) VALUES ($1, $2, $3) RETURNING group_message_id',
      [groupId, member.id, message],
    )
    messageId = rows[0].group_message_id
  })
  after(() => {
    if (api) return api.close()
  })

  function chat(user) {
    return api.request(`${groupPath}/messages`, { cookie: user.cookie })
  }

  function remove(resource, user) {
    return api.request(`${groupPath}/${resource}`, { method: 'DELETE', cookie: user.cookie })
  }

  async function assertCanReadChat(user) {
    const response = await chat(user)
    assert.equal(response.status, 200, `Expected the group member to have a chat feed at GET ${groupPath}/messages, got ${response.status}`)
    assert.ok(response.data.some(row => row.message_text === message))
  }

  test('leaving a private group ends access to its chat', async () => {
    await assertCanReadChat(member)
    const leave = await remove(`members/${member.id}`, member)
    assert.ok([200, 204].includes(leave.status), `leave returned ${leave.status}`)
    assert.ok([403, 404].includes((await chat(member)).status))
    await assertCanReadChat(admin)
    assert.deepEqual((await chat(admin)).data.map(row => [row.message_text, row.is_system]), [
      [message, false],
      ['guest-member poistui ryhmästä.', true],
    ])
  })

  test('only an admin can remove another member', async () => {
    const target = `members/${member.id}`
    await assertCanReadChat(secondMember)
    const denied = await remove(target, secondMember)
    assert.ok([403, 404].includes(denied.status))
    await assertCanReadChat(admin)
    await assertCanReadChat(member)
    const removed = await remove(target, admin)
    assert.ok([200, 204].includes(removed.status), `remove member returned ${removed.status}`)
    assert.ok([403, 404].includes((await chat(member)).status))
    const remainingChat = await chat(secondMember)
    assert.deepEqual(remainingChat.data.map(row => row.message_text), [
      message,
      'host poisti käyttäjän guest-member ryhmästä.',
    ])
    assert.equal(remainingChat.data[1].is_system, true)
  })

  test('adding a member records one notice even when the request is retried', async () => {
    const newcomer = await api.signIn('invited-member')
    const add = user => api.request(`${groupPath}/members/${newcomer.id}`, {
      method: 'PUT', cookie: user.cookie,
    })
    assert.equal((await add(member)).status, 403)
    assert.equal((await add(admin)).status, 200)
    assert.equal((await add(admin)).status, 200)

    const response = await chat(newcomer)
    assert.equal(response.status, 200)
    assert.deepEqual(response.data.map(row => [row.message_text, row.is_system]), [
      [message, false],
      ['host lisäsi käyttäjän invited-member ryhmään.', true],
    ])
    const notice = response.data[1]
    assert.equal(notice.own, false)
    assert.equal((await remove(`messages/${notice.id}`, admin)).status, 404)
  })

  test('only an admin can promote an existing member of their group', async () => {
    const otherGroupId = await seedPrivateGroup(api.database, secondMember, member)
    const promote = (actor, targetId) => api.request(`${groupPath}/members/${targetId}/admin`, {
      method: 'PUT', cookie: actor.cookie,
    })

    assert.equal((await promote(member, member.id)).status, 403)
    assert.equal((await promote(admin, 2147483647)).status, 404)
    assert.equal((await promote(admin, member.id)).status, 200)
    assert.equal((await promote(admin, member.id)).status, 200)

    const detail = await api.request(groupPath, { cookie: member.cookie })
    assert.equal(detail.data.group.is_admin, true)
    assert.equal(detail.data.group.member_count, 3)
    const adminIds = detail.data.group.members.filter(user => user.role === 'admin').map(user => user.id)
    assert.deepEqual(new Set(adminIds), new Set([member.id, admin.id]))
    assert.deepEqual(detail.data.group.messages.map(row => [row.message_text, row.is_system]), [
      [message, false],
      ['host teki käyttäjästä guest-member ylläpitäjän.', true],
    ])

    const otherGroup = await api.request(`/api/groups/${otherGroupId}`, { cookie: member.cookie })
    assert.equal(otherGroup.data.group.is_admin, false)
  })

  test('group list changes are limited to admins and notify members only when a list changes', async context => {
    const { app } = await import('../api/index.js')
    const broadcasts = []
    const previousChat = app.locals.groupChat
    app.locals.groupChat = {
      to: room => ({ emit: (event, changes) => broadcasts.push({ room, event, ...changes }) }),
    }
    context.after(() => {
      app.locals.groupChat = previousChat
    })

    const listsPath = `${groupPath}/lists`
    const body = { title: 'Film night', movieIds: [42] }
    const deniedCreate = await api.request(listsPath, { method: 'POST', cookie: member.cookie, body })
    assert.equal(deniedCreate.status, 403)

    const created = await api.request(listsPath, { method: 'POST', cookie: admin.cookie, body })
    assert.equal(created.status, 201)
    const listId = created.data.list.list_id
    const listPath = `${listsPath}/${listId}`

    const catalog = await api.request(listsPath, { cookie: member.cookie })
    assert.equal(catalog.status, 200)
    assert.deepEqual(catalog.data.lists.map(list => list.list_id), [listId])

    const details = await api.request(listPath, { cookie: member.cookie })
    assert.equal(details.status, 200)
    assert.equal(details.data.list.title, body.title)
    assert.deepEqual(details.data.list.movies.map(movie => movie.movie_id), [42])
    assert.equal(details.data.list.is_owner, false)

    const updatedBody = { title: 'Saturday films', movieIds: [42] }
    const deniedEdit = await api.request(listPath, { method: 'PUT', cookie: member.cookie, body: updatedBody })
    assert.equal(deniedEdit.status, 403)
    assert.equal((await api.request(listPath, { method: 'DELETE', cookie: member.cookie })).status, 403)

    const promoted = await api.request(`${groupPath}/members/${secondMember.id}/admin`, {
      method: 'PUT', cookie: admin.cookie,
    })
    assert.equal(promoted.status, 200)
    const adminDetails = await api.request(listPath, { cookie: secondMember.cookie })
    assert.equal(adminDetails.status, 200)
    assert.equal(adminDetails.data.list.is_owner, true)
    assert.equal(adminDetails.data.list.title, body.title)
    assert.deepEqual(adminDetails.data.list.movies.map(movie => movie.movie_id), [42])

    const edit = body => api.request(listPath, { method: 'PUT', cookie: secondMember.cookie, body })
    const updated = await edit(updatedBody)
    assert.equal(updated.status, 200)
    assert.equal((await edit({ ...updatedBody, movieIds: [43] })).status, 200)
    assert.equal((await edit({ ...updatedBody, movieIds: [43, 43] })).status, 200)
    const updatedDetails = await api.request(listPath, { cookie: member.cookie })
    assert.equal(updatedDetails.status, 200)
    assert.equal(updatedDetails.data.list.title, updatedBody.title)
    assert.deepEqual(updatedDetails.data.list.movies.map(movie => movie.movie_id), [43])
    assert.equal((await remove(`lists/${listId}`, secondMember)).status, 200)
    assert.equal((await remove(`lists/${listId}`, secondMember)).status, 404)
    assert.equal((await api.request(listPath, { cookie: member.cookie })).status, 404)

    assert.deepEqual((await chat(member)).data.map(row => [row.message_text, row.is_system]), [
      [message, false],
      ['host loi ryhmän listan ”Film night”.', true],
      ['host teki käyttäjästä second-member ylläpitäjän.', true],
      ['second-member muokkasi ryhmän listaa ”Saturday films”.', true],
      ['second-member muokkasi ryhmän listaa ”Saturday films”.', true],
      ['second-member poisti ryhmän listan ”Saturday films”.', true],
    ])
    assert.equal(broadcasts.length, 5)
    assert.ok(broadcasts.every(({ room, event }) => room === `group:${groupId}` && event === 'chat:changed'))
    assert.equal(broadcasts.filter(({ listsChanged }) => listsChanged).length, 4)
  })

  test('admins can remove regular members and can only leave as admins themselves', async () => {
    const promote = await api.request(`${groupPath}/members/${member.id}/admin`, {
      method: 'PUT', cookie: admin.cookie,
    })
    assert.equal(promote.status, 200)
    assert.equal((await remove(`members/${member.id}`, admin)).status, 403)
    assert.equal((await remove(`members/${admin.id}`, member)).status, 403)
    await assertCanReadChat(admin)
    await assertCanReadChat(member)

    assert.equal((await remove(`members/${secondMember.id}`, member)).status, 200)
    assert.equal((await chat(secondMember)).status, 404)
    assert.equal((await remove(`members/${member.id}`, member)).status, 200)
    assert.equal((await chat(member)).status, 404)
    await assertCanReadChat(admin)
  })

  test('only an admin can moderate another member’s message', async () => {
    await assertCanReadChat(secondMember)
    const resource = `messages/${messageId}`
    const denied = await remove(resource, secondMember)
    assert.ok([403, 404].includes(denied.status))
    await assertCanReadChat(member)
    const removed = await remove(resource, admin)
    assert.ok([200, 204].includes(removed.status), `remove message returned ${removed.status}`)
    const response = await chat(member)
    assert.equal(response.status, 200)
    assert.deepEqual(response.data.map(row => [row.message_text, row.is_system]), [
      ['host poisti viestin ryhmän chatista.', true],
    ])
  })

  test('group discovery lists all active groups while name search stays filtered', async () => {
    await api.database.query(
      `WITH new_groups AS (
         INSERT INTO groups (group_name, is_private, createdby)
         SELECT 'Screening ' || number, FALSE, $1 FROM generate_series(1, 51) AS number
         RETURNING group_id
       )
       INSERT INTO group_members (group_id, user_id, role)
       SELECT group_id, $1, 'admin' FROM new_groups`,
      [admin.id],
    )
    await api.database.query(
      'INSERT INTO groups (group_name, is_private, createdby) VALUES ($1, FALSE, $2)',
      ['Empty group', admin.id],
    )

    const browse = await api.request('/api/groups?q=', { cookie: member.cookie })
    assert.equal(browse.status, 200)
    assert.equal(browse.data.groups.length, 52)
    const memberGroup = browse.data.groups.find(group => group.id === groupId)
    assert.equal(memberGroup.is_member, true)
    assert.equal(memberGroup.open_join, false)
    assert.ok(browse.data.groups.some(group => group.name === 'Screening 51' && group.open_join))
    assert.ok(browse.data.groups.every(group => group.name !== 'Empty group'))

    const search = await api.request('/api/groups?q=sCrEeNiNg+51', { cookie: member.cookie })
    assert.equal(search.status, 200)
    assert.deepEqual(search.data.groups.map(group => group.name), ['Screening 51'])

    const mine = await api.request('/api/groups', { cookie: member.cookie })
    assert.equal(mine.status, 200)
    assert.deepEqual(mine.data.groups.map(group => group.id), [groupId])
  })

  test('a private group requires approval before an applicant can see members or chat', async () => {
    const created = await api.request('/api/groups', {
      method: 'POST', cookie: admin.cookie,
      body: { name: '  Weekend cinema  ', description: ' New releases ', open_join: false },
    })
    assert.equal(created.status, 201)
    const path = `/api/groups/${created.data.group.id}`
    assert.equal((await api.request(path)).status, 401)

    const mine = await api.request('/api/groups', { cookie: admin.cookie })
    assert.ok(mine.data.groups.some(group => {
      if (group.name !== 'Weekend cinema') return false
      return group.is_admin
    }))
    const search = await api.request('/api/groups?q=weekend', { cookie: member.cookie })
    assert.equal(search.status, 200)
    assert.equal(search.data.groups[0].is_member, false)
    assert.equal(search.data.groups[0].open_join, false)

    const join = () => api.request(`${path}/join`, { method: 'POST', cookie: member.cookie })
    assert.deepEqual((await join()).data, { is_member: false, join_requested: true, member_count: 1 })
    assert.equal((await join()).status, 200)
    assert.equal((await api.request(path, { cookie: member.cookie })).status, 404)
    const send = async (text) => api.request(`${path}/messages`, {
      method: 'POST', cookie: member.cookie, body: { message_text: text },
    })
    assert.equal((await send('Hello!')).status, 404)

    const adminView = await api.request(path, { cookie: admin.cookie })
    assert.equal(adminView.status, 200)
    assert.equal(adminView.data.group.description, 'New releases')
    assert.deepEqual(adminView.data.group.join_requests.map(request => request.id), [member.id])
    const approve = user => api.request(`${path}/join-requests/${member.id}`, {
      method: 'PUT', cookie: user.cookie,
    })
    assert.equal((await approve(member)).status, 403)
    assert.equal((await approve(admin)).status, 200)
    assert.equal((await send(' ')).status, 400)
    assert.equal((await send('Hello!')).status, 201)
    const group = (await api.request(path, { cookie: member.cookie })).data.group
    assert.equal(group.members.length, 2)
    assert.deepEqual(group.messages.map(row => [row.message_text, row.is_system, row.own]), [
      ['host loi ryhmän.', true, false],
      ['host hyväksyi käyttäjän guest-member liittymispyynnön.', true, false],
      ['Hello!', false, true],
    ])
    assert.deepEqual(group.join_requests, [])
  })

  test('open groups honor capacity and reserve editing for admins', async () => {
    const update = (user, body) => api.request(groupPath, { method: 'PUT', cookie: user.cookie, body })
    const settings = { name: 'New name', description: 'Updated', open_join: true }
    assert.equal((await update(member, settings)).status, 403)
    assert.equal((await update(admin, { ...settings, name: ' '.repeat(5) })).status, 400)
    assert.equal((await update(admin, settings)).status, 200)
    assert.equal((await update(admin, settings)).status, 200)

    const newcomer = await api.signIn('newcomer')
    const join = () => api.request(`${groupPath}/join`, { method: 'POST', cookie: newcomer.cookie })
    await api.database.query('UPDATE groups SET max_members = 3 WHERE group_id = $1', [groupId])
    assert.equal((await join()).status, 409)
    await api.database.query('UPDATE groups SET max_members = 4 WHERE group_id = $1', [groupId])
    const joined = await join()
    assert.equal(joined.status, 200)
    assert.deepEqual(joined.data, { is_member: true, join_requested: false, member_count: 4 })
    assert.deepEqual((await join()).data, joined.data)
    assert.equal((await update(admin, { ...settings, open_join: false })).status, 200)

    const detail = await api.request(groupPath, { cookie: newcomer.cookie })
    assert.equal(detail.status, 200)
    assert.equal(detail.data.group.name, settings.name)
    assert.equal(detail.data.group.description, settings.description)
    assert.equal(detail.data.group.open_join, false)
    assert.deepEqual(detail.data.group.messages.map(row => [row.message_text, row.is_system]), [
      [message, false],
      ['host vaihtoi ryhmän nimeksi ”New name”.', true],
      ['host muutti ryhmän kuvausta.', true],
      ['host salli ryhmään liittymisen ilman hyväksyntää.', true],
      ['newcomer liittyi ryhmään.', true],
      ['host otti käyttöön liittymispyyntöjen hyväksynnän.', true],
    ])
  })

  test('an admin can leave and the group stays discoverable until its last member leaves', async () => {
    const search = () => api.request('/api/groups?q=Film+club', { cookie: admin.cookie })
    assert.equal((await remove(`members/${admin.id}`, admin)).status, 200)
    const detail = await api.request(groupPath, { cookie: member.cookie })
    assert.equal(detail.status, 200)
    assert.equal(detail.data.group.is_admin, true)
    assert.deepEqual(detail.data.group.messages.map(row => [row.message_text, row.is_system]), [
      [message, false],
      ['host poistui ryhmästä.', true],
      ['guest-member sai automaattisesti ylläpitäjän oikeudet.', true],
    ])
    assert.deepEqual((await search()).data.groups.map(group => group.id), [groupId])
    assert.equal((await remove(`members/${secondMember.id}`, secondMember)).status, 200)
    assert.equal((await remove(`members/${member.id}`, member)).status, 200)

    assert.deepEqual((await search()).data.groups, [])
    assert.equal((await chat(admin)).status, 404)
    assert.equal((await api.request(`${groupPath}/join`, { method: 'POST', cookie: admin.cookie })).status, 404)
    const { rows } = await api.database.query(
      'SELECT message_text FROM group_messages WHERE group_id = $1 ORDER BY group_message_id',
      [groupId],
    )
    assert.deepEqual(rows.map(row => row.message_text), [
      message,
      'host poistui ryhmästä.',
      'guest-member sai automaattisesti ylläpitäjän oikeudet.',
      'second-member poistui ryhmästä.',
      'guest-member poistui ryhmästä.',
    ])
  })
})
