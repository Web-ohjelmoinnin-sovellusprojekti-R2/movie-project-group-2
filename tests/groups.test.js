import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, test } from 'node:test'
import { startTestApi } from './helpers/testApi.js'
import { seedPrivateGroup } from './helpers/privateGroup.js'

// Proposed group API contract for FR-08 through FR-10. Seed membership so
// permissions can be tested independently of group creation and invitations.
describe('planned group API for membership and moderation (FR-08 to FR-10)', () => {
  const pendingGroupChat = { skip: 'Group chat endpoints are pending on main (FR-08 through FR-10)' }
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
  after(() => api?.close())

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

  test('leaving a private group ends access to its chat', pendingGroupChat, async () => {
    await assertCanReadChat(member)
    const leave = await remove(`members/${member.id}`, member)
    assert.ok([200, 204].includes(leave.status), `leave returned ${leave.status}`)
    assert.ok([403, 404].includes((await chat(member)).status))
    await assertCanReadChat(admin)
  })

  test('only an admin can remove another member', pendingGroupChat, async () => {
    const target = `members/${member.id}`
    await assertCanReadChat(secondMember)
    const denied = await remove(target, secondMember)
    assert.ok([403, 404].includes(denied.status))
    await assertCanReadChat(admin)
    await assertCanReadChat(member)
    const removed = await remove(target, admin)
    assert.ok([200, 204].includes(removed.status), `remove member returned ${removed.status}`)
    assert.ok([403, 404].includes((await chat(member)).status))
  })

  test('only an admin can moderate another member’s message', pendingGroupChat, async () => {
    await assertCanReadChat(secondMember)
    const resource = `messages/${messageId}`
    const denied = await remove(resource, secondMember)
    assert.ok([403, 404].includes(denied.status))
    await assertCanReadChat(member)
    const removed = await remove(resource, admin)
    assert.ok([200, 204].includes(removed.status), `remove message returned ${removed.status}`)
    const response = await chat(member)
    assert.equal(response.status, 200)
    assert.ok(response.data.every(row => row.message_text !== message))
  })
})
