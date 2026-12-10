import { Router } from 'express'
import { z } from 'zod'
import { pool } from '../models/db.js'
import { parseId } from '../parseId.js'
import { fetchListMovies, loadListMoviePreviews } from '../services/tmdbListMovies.js'

const router = Router()
const groupSchema = z.object({
  name: z.string().trim().min(1).max(50),
  description: z.string().trim().max(500).default(''),
  open_join: z.boolean().default(false),
}).strict()
const groupSearchSchema = z.string().trim().max(100)
const searchSchema = groupSearchSchema.min(1)
const messageSchema = z.object({
  message_text: z.string().trim().min(1).max(500),
}).strict()

const groupFields = `
  g.group_id AS id, g.group_name AS name, g.description,
  (g.is_private IS FALSE) AS open_join, COALESCE(g.max_members, 100) AS max_members,
  (SELECT COUNT(*)::integer FROM group_members WHERE group_id = g.group_id) AS member_count,
  (viewer.user_id IS NOT NULL) AS is_member,
  (viewer.role IS NOT DISTINCT FROM 'admin') AS is_admin
`

const messageFeed = `ARRAY(
  SELECT to_jsonb(recent)
  FROM (
    SELECT m.group_message_id AS id, m.user_id, u.nickname AS author, u.avatar_url,
           m.message_text, m.is_system, (m.user_id IS NOT DISTINCT FROM $1) AS own, m.created_at
    FROM group_messages AS m
    LEFT JOIN users AS u ON u.user_id = m.user_id
    WHERE m.group_id = g.group_id AND m.is_deleted IS NOT TRUE
      AND (m.is_system OR u.user_id IS NOT NULL)
    ORDER BY m.group_message_id DESC
    LIMIT 100
  ) AS recent
  ORDER BY recent.id
)`

function formatListPreviews(rows, movies) {
  return rows.map(({ preview_movie_ids, ...list }) => ({
    ...list,
    preview_movies: preview_movie_ids.map(id => movies.get(id)),
  }))
}

function fail(status, message) {
  throw Object.assign(new Error(message), { status })
}

function requireAdmin(membership) {
  if (membership) {
    if (membership.role === 'admin') return
  }
  fail(403, 'Toiminto vaatii ryhmän ylläpitäjän oikeudet.')
}

async function findMembership(database, groupId, userId) {
  const { rows: [membership] } = await database.query(
    'SELECT role FROM group_members WHERE group_id = $1 AND user_id = $2',
    [groupId, userId],
  )
  return membership
}

function validateListInput(body) {
  const { title, description = '', is_private = false, movieIds = [] } = body || {}
  const trimmedTitle = typeof title === 'string' ? title.trim() : ''

  if (!trimmedTitle || trimmedTitle.length > 150) {
    return { error: 'Listan nimen on oltava 1–150 merkkiä' }
  }
  if (typeof description !== 'string' || typeof is_private !== 'boolean') {
    return { error: 'Virheellinen kuvaus tai näkyvyys' }
  }
  if (!Array.isArray(movieIds) || movieIds.some((id) => !Number.isInteger(id) || id <= 0 || id > 2147483647)) {
    return { error: 'Anna kelvolliset elokuvien ID:t' }
  }

  return { title: trimmedTitle, description: description.trim(), is_private, movieIds: [...new Set(movieIds)] }
}

async function insertListItems(client, listId, movieIds) {
  if (movieIds.length === 0) return 0

  const { rowCount } = await client.query(
    `INSERT INTO list_items (list_id, movie_id)
     SELECT $1, movie_id FROM unnest($2::integer[]) AS movies(movie_id)
     ON CONFLICT (list_id, movie_id) DO NOTHING`,
    [listId, movieIds]
  )
  return rowCount
}

// Serialize writes for the same group so permissions and capacity stay consistent.
async function changeGroup(req, change) {
  const client = await pool.connect()
  const groupId = req.groupId
  const userId = req.user.user_id
  try {
    await client.query('BEGIN')
    const { rows: [group] } = await client.query(
      `SELECT group_name AS name, description,
              is_private IS FALSE AS open_join, COALESCE(max_members, 100) AS max_members
       FROM groups WHERE group_id = $1 FOR UPDATE`,
      [groupId],
    )
    if (!group) fail(404, 'Ryhmää ei löytynyt.')
    const membership = await findMembership(client, groupId, userId)
    const result = await change(client, group, membership)
    await client.query('COMMIT')
    return result
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

function addChatNotice(client, groupId, text) {
  return client.query(
    'INSERT INTO group_messages (group_id, message_text, is_system) VALUES ($1, $2, TRUE)',
    [groupId, text],
  )
}

function notifyChatChanged(req, changes = {}) {
  req.app.locals.groupChat?.to(`group:${req.groupId}`).emit('chat:changed', changes)
}

async function countMembers(client, groupId) {
  const { rows: [row] } = await client.query(
    'SELECT COUNT(*)::integer AS total FROM group_members WHERE group_id = $1',
    [groupId],
  )
  return row.total
}

router.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})

for (const param of ['groupId', 'userId', 'messageId']) {
  router.param(param, (req, res, next, value) => {
    const id = parseId(value)
    if (id === null) return res.status(400).json({ error: 'Virheellinen tunniste.' })
    req[param] = id
    next()
  })
}

router.get('/', async (req, res) => {
  const userId = req.user.user_id
  if (req.query.q === undefined) {
    const { rows } = await pool.query(
      `SELECT ${groupFields}
       FROM group_members AS viewer
       JOIN groups AS g ON g.group_id = viewer.group_id
       WHERE viewer.user_id = $1
       ORDER BY g.group_id DESC`,
      [userId],
    )
    return res.json({ groups: rows })
  }

  const search = groupSearchSchema.safeParse(req.query.q)
  if (!search.success) fail(400, 'Anna enintään 100 merkin hakusana.')
  let limit = null
  if (search.data) {
    limit = 50
  }
  const { rows } = await pool.query(
    `SELECT ${groupFields}, (pending.user_id IS NOT NULL) AS join_requested
     FROM groups AS g
     LEFT JOIN group_members AS viewer ON viewer.group_id = g.group_id AND viewer.user_id = $1
     LEFT JOIN group_join_requests AS pending ON pending.group_id = g.group_id AND pending.user_id = $1
     WHERE ($2 = '' OR strpos(lower(g.group_name), lower($2)) > 0)
       AND EXISTS (SELECT 1 FROM group_members WHERE group_id = g.group_id)
     ORDER BY lower(g.group_name), g.group_id
     LIMIT $3`,
    [userId, search.data, limit],
  )
  res.json({ groups: rows })
})

router.post('/', async (req, res) => {
  const input = groupSchema.safeParse(req.body)
  if (!input.success) fail(400, 'Anna ryhmälle 1–50 merkin nimi ja enintään 500 merkin kuvaus.')
  const { name, description, open_join } = input.data
  const { rows: [group] } = await pool.query(
    `WITH new_group AS (
       INSERT INTO groups (group_name, description, is_private, createdby)
       VALUES ($1, $2, $3, $4)
       RETURNING group_id
     ), creator AS (
       INSERT INTO group_members (group_id, user_id, role)
       SELECT group_id, $4, 'admin' FROM new_group
       RETURNING group_id
     )
     INSERT INTO group_messages (group_id, message_text, is_system)
     SELECT group_id, $5, TRUE FROM creator
     RETURNING group_id AS id`,
    [name, description, !open_join, req.user.user_id, `${req.user.nickname} loi ryhmän.`],
  )
  res.status(201).json({ group })
})

router.get('/:groupId', async (req, res) => {
  const { rows: [group] } = await pool.query(
    `SELECT ${groupFields}, ${messageFeed} AS messages,
       ARRAY(
         SELECT jsonb_build_object('id', u.user_id, 'nickname', u.nickname, 'role', members.role)
         FROM group_members AS members
         JOIN users AS u ON u.user_id = members.user_id
         WHERE members.group_id = g.group_id
         ORDER BY members.role = 'admin' DESC NULLS LAST, lower(u.nickname), u.user_id
       ) AS members,
       ARRAY(
         SELECT jsonb_build_object('id', u.user_id, 'nickname', u.nickname)
         FROM group_join_requests AS requests
         JOIN users AS u ON u.user_id = requests.user_id
         WHERE requests.group_id = g.group_id AND viewer.role = 'admin'
         ORDER BY requests.requested_at, u.user_id
       ) AS join_requests,
       ARRAY(
         SELECT jsonb_build_object('id', lists.list_id, 'title', lists.title)
         FROM custom_lists AS lists
         WHERE lists.group_id = g.group_id
         ORDER BY lists.list_id DESC
       ) AS lists
     FROM groups AS g
     JOIN group_members AS viewer ON viewer.group_id = g.group_id AND viewer.user_id = $1
     WHERE g.group_id = $2`,
    [req.user.user_id, req.groupId],
  )
  if (!group) fail(404, 'Ryhmää ei löytynyt.')
  res.json({ group })
})

router.put('/:groupId', async (req, res) => {
  const input = groupSchema.safeParse(req.body)
  if (!input.success) fail(400, 'Anna ryhmälle 1–50 merkin nimi ja enintään 500 merkin kuvaus.')
  const { name, description, open_join } = input.data
  const { nickname } = req.user
  const chatChanged = await changeGroup(req, async (client, group, membership) => {
    requireAdmin(membership)
    await client.query(
      'UPDATE groups SET group_name = $2, description = $3, is_private = $4 WHERE group_id = $1',
      [req.groupId, name, description, !open_join],
    )

    const nameChanged = group.name !== name
    const descriptionChanged = (group.description ?? '') !== description
    const joinSettingChanged = group.open_join !== open_join
    if (nameChanged) {
      await addChatNotice(client, req.groupId, `${nickname} vaihtoi ryhmän nimeksi ”${name}”.`)
    }
    if (descriptionChanged) {
      await addChatNotice(client, req.groupId, `${nickname} muutti ryhmän kuvausta.`)
    }
    if (joinSettingChanged) {
      if (open_join) {
        await addChatNotice(client, req.groupId, `${nickname} salli ryhmään liittymisen ilman hyväksyntää.`)
      } else {
        await addChatNotice(client, req.groupId, `${nickname} otti käyttöön liittymispyyntöjen hyväksynnän.`)
      }
    }
    return nameChanged || descriptionChanged || joinSettingChanged
  })
  if (chatChanged) notifyChatChanged(req)
  res.json({ message: 'Ryhmän muutokset tallennettiin.' })
})

router.post('/:groupId/join', async (req, res) => {
  const params = [req.groupId, req.user.user_id]
  const { joined, ...membershipStatus } = await changeGroup(req, async (client, group, membership) => {
    const memberCount = await countMembers(client, req.groupId)
    if (membership) return { is_member: true, join_requested: false, member_count: memberCount }
    if (memberCount === 0) fail(404, 'Ryhmää ei löytynyt.')
    if (memberCount >= group.max_members) fail(409, 'Ryhmä on täynnä.')

    if (!group.open_join) {
      await client.query(
        'INSERT INTO group_join_requests (group_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        params,
      )
      return { is_member: false, join_requested: true, member_count: memberCount }
    }

    await client.query('INSERT INTO group_members (group_id, user_id) VALUES ($1, $2)', params)
    await client.query('DELETE FROM group_join_requests WHERE group_id = $1 AND user_id = $2', params)
    await addChatNotice(client, req.groupId, `${req.user.nickname} liittyi ryhmään.`)
    return { is_member: true, join_requested: false, member_count: memberCount + 1, joined: true }
  })
  if (joined) notifyChatChanged(req)
  res.json(membershipStatus)
})

router.get('/:groupId/member-candidates', async (req, res) => {
  const { rows: [membership] } = await pool.query(
    'SELECT role FROM group_members WHERE group_id = $1 AND user_id = $2',
    [req.groupId, req.user.user_id],
  )
  requireAdmin(membership)

  const search = searchSchema.safeParse(req.query.q)
  if (!search.success) fail(400, 'Anna 1–100 merkin hakusana.')

  const { rows: users } = await pool.query(
    `SELECT u.user_id AS id, u.nickname, u.avatar_url
     FROM users AS u
     WHERE strpos(lower(u.nickname), lower($2)) > 0
       AND NOT EXISTS (
         SELECT 1 FROM group_members AS existing
         WHERE existing.group_id = $1 AND existing.user_id = u.user_id
       )
     ORDER BY lower(u.nickname), u.user_id
     LIMIT 20`,
    [req.groupId, search.data],
  )
  res.json({ users })
})

router.route('/:groupId/join-requests/:userId')
  .put(resolveJoinRequest)
  .delete(resolveJoinRequest)

async function resolveJoinRequest(req, res) {
  const approved = req.method === 'PUT'
  await changeGroup(req, async (client, group, membership) => {
    requireAdmin(membership)
    const params = [req.groupId, req.userId]
    const { rows: [applicant] } = await client.query(
      `DELETE FROM group_join_requests AS requests USING users AS u
       WHERE requests.group_id = $1 AND requests.user_id = $2 AND u.user_id = requests.user_id
       RETURNING u.nickname`,
      params,
    )
    if (!applicant) fail(404, 'Liittymispyyntöä ei löytynyt.')
    if (approved) {
      if (await countMembers(client, req.groupId) >= group.max_members) fail(409, 'Ryhmä on täynnä.')
      await client.query('INSERT INTO group_members (group_id, user_id) VALUES ($1, $2)', params)
      await addChatNotice(client, req.groupId, `${req.user.nickname} hyväksyi käyttäjän ${applicant.nickname} liittymispyynnön.`)
    }
  })
  if (approved) notifyChatChanged(req)
  res.json({ message: 'Liittymispyyntö käsiteltiin.' })
}

router.put('/:groupId/members/:userId', async (req, res) => {
  const params = [req.groupId, req.userId]

  const added = await changeGroup(req, async (client, group, membership) => {
    requireAdmin(membership)

    const { rows: [candidate] } = await client.query(
      'SELECT nickname FROM users WHERE user_id = $1 FOR KEY SHARE',
      [req.userId],
    )
    if (!candidate) fail(404, 'Käyttäjää ei löytynyt.')

    const { rowCount: existingCount } = await client.query(
      'SELECT 1 FROM group_members WHERE group_id = $1 AND user_id = $2',
      params,
    )
    if (!existingCount) {
      if (await countMembers(client, req.groupId) >= group.max_members) {
        fail(409, 'Ryhmä on täynnä.')
      }
      await client.query(
        'INSERT INTO group_members (group_id, user_id) VALUES ($1, $2)',
        params,
      )
      await addChatNotice(client, req.groupId, `${req.user.nickname} lisäsi käyttäjän ${candidate.nickname} ryhmään.`)
    }

    await client.query(
      'DELETE FROM group_join_requests WHERE group_id = $1 AND user_id = $2',
      params,
    )
    return !existingCount
  })

  if (added) notifyChatChanged(req)
  res.json({ message: 'Jäsen lisättiin ryhmään.' })
})

router.put('/:groupId/members/:userId/admin', async (req, res) => {
  const promoted = await changeGroup(req, async (client, _group, membership) => {
    requireAdmin(membership)
    const { rows: [target] } = await client.query(
      `SELECT members.role, users.nickname
       FROM group_members AS members
       JOIN users ON users.user_id = members.user_id
       WHERE members.group_id = $1 AND members.user_id = $2`,
      [req.groupId, req.userId],
    )
    if (!target) fail(404, 'Jäsentä ei löytynyt.')
    if (target.role === 'admin') return false

    await client.query(
      "UPDATE group_members SET role = 'admin' WHERE group_id = $1 AND user_id = $2",
      [req.groupId, req.userId],
    )
    await addChatNotice(client, req.groupId, `${req.user.nickname} teki käyttäjästä ${target.nickname} ylläpitäjän.`)
    return true
  })
  if (promoted) notifyChatChanged(req)
  res.json({ message: 'Jäsenestä tehtiin ylläpitäjä.' })
})

router.delete('/:groupId/members/:userId', async (req, res) => {
  const removingOtherMember = req.userId !== req.user.user_id
  await changeGroup(req, async (client, _group, membership) => {
    if (!membership) fail(404, 'Ryhmää ei löytynyt.')
    if (removingOtherMember) {
      requireAdmin(membership)
      const target = await findMembership(client, req.groupId, req.userId)
      if (!target) fail(404, 'Jäsentä ei löytynyt.')
      if (target.role === 'admin') fail(403, 'Ylläpitäjä voi poistua ryhmästä vain itse.')
    }
    const { rows: [removed] } = await client.query(
      `DELETE FROM group_members AS members USING users AS u
       WHERE members.group_id = $1 AND members.user_id = $2 AND u.user_id = members.user_id
       RETURNING members.role, u.nickname`,
      [req.groupId, req.userId],
    )
    if (!removed) fail(404, 'Jäsentä ei löytynyt.')
    if (removingOtherMember) {
      await addChatNotice(client, req.groupId, `${req.user.nickname} poisti käyttäjän ${removed.nickname} ryhmästä.`)
    } else {
      await addChatNotice(client, req.groupId, `${removed.nickname} poistui ryhmästä.`)
    }
    if (removed.role === 'admin') {
      const { rows: [remaining] } = await client.query(
        `SELECT members.user_id, members.role, users.nickname
         FROM group_members AS members
         JOIN users ON users.user_id = members.user_id
         WHERE members.group_id = $1
         ORDER BY (members.role = 'admin') DESC NULLS LAST, members.joined_at, members.user_id LIMIT 1`,
        [req.groupId],
      )
      if (!remaining) return
      if (remaining.role !== 'admin') {
        await client.query(
          "UPDATE group_members SET role = 'admin' WHERE group_id = $1 AND user_id = $2",
          [req.groupId, remaining.user_id],
        )
        await addChatNotice(client, req.groupId, `${remaining.nickname} sai automaattisesti ylläpitäjän oikeudet.`)
      }
    }
  })
  if (req.app.locals.groupChat) {
    req.app.locals.groupChat
      .in(`group:${req.groupId}:user:${req.userId}`)
      .disconnectSockets(true)
  }
  notifyChatChanged(req)
  res.json({ message: 'Jäsenyys päättyi.' })
})

router.get('/:groupId/lists/:listId', async (req, res) => {
  const listId = parseId(req.params.listId)

  if (listId === null) {
    return res.status(400).json({ error: 'Virheellinen listan ID' })
  }

  const membership = await findMembership(pool, req.groupId, req.user.user_id)

  if (!membership) {
    fail(404, 'Ryhmää ei löytynyt.')
  }

  const result = await pool.query(
    `SELECT
      lists.list_id,
      lists.title,
      lists.description,
      lists.is_private,
      users.nickname,
      ARRAY(
        SELECT movie_id
        FROM list_items
        WHERE list_id = lists.list_id
        ORDER BY added_at, movie_id
      ) AS movie_ids
    FROM custom_lists AS lists
    JOIN users
      ON users.user_id = lists.user_id
    WHERE lists.list_id = $1
      AND lists.group_id = $2
      AND lists.type = 'group_list'`,
    [listId, req.groupId]
  )

  if (result.rows.length === 0) {
    return res.status(404).json({ error: 'Listaa ei löytynyt.' })
  }

  const { movie_ids, ...list } = result.rows[0]

  const movies = await fetchListMovies(movie_ids)

  res.json({
    list: {
      ...list,
      is_owner: membership.role === 'admin',
      movies: movie_ids.map(id => movies.get(id))
    }
  })
})

router.put('/:groupId/lists/:listId', async (req, res) => {
  const listId = parseId(req.params.listId)

  if (listId === null) {
    return res.status(400).json({ error: 'Virheellinen listan ID' })
  }

  const input = validateListInput(req.body)

  if (input.error) {
    return res.status(400).json({ error: input.error })
  }

  const { list, changed } = await changeGroup(
    req,
    async (client, _group, membership) => {
      requireAdmin(membership)

      const { rows: [updated] } = await client.query(
        `WITH previous AS (
           SELECT list_id, title, description, is_private
           FROM custom_lists
           WHERE list_id = $1 AND group_id = $2 AND type = 'group_list'
         )
         UPDATE custom_lists AS lists
         SET title = $3,
             description = $4,
             is_private = $5
         FROM previous
         WHERE lists.list_id = previous.list_id
         RETURNING
           lists.list_id,
           lists.user_id,
           lists.group_id,
           lists.title,
           lists.description,
           lists.is_private,
           (previous.title <> lists.title
             OR COALESCE(previous.description, '') <> lists.description
             OR COALESCE(previous.is_private, FALSE) <> lists.is_private) AS details_changed`,
        [
          listId,
          req.groupId,
          input.title,
          input.description,
          input.is_private
        ]
      )

      if (!updated) {
        fail(404, 'Listaa ei löytynyt.')
      }
      const { details_changed: detailsChanged, ...list } = updated

      const { rowCount: removedCount } = await client.query(
        `DELETE FROM list_items
         WHERE list_id = $1
         AND NOT (movie_id = ANY($2::integer[]))`,
        [listId, input.movieIds]
      )

      const addedCount = await insertListItems(client, listId, input.movieIds)

      const changed = detailsChanged || removedCount > 0 || addedCount > 0
      if (changed) {
        await addChatNotice(client, req.groupId, `${req.user.nickname} muokkasi ryhmän listaa ”${list.title}”.`)
      }
      return { list, changed }
    }
  )

  if (changed) notifyChatChanged(req, { listsChanged: true })
  res.json({ list })
})

router.delete('/:groupId/lists/:listId', async (req, res) => {
  const listId = parseId(req.params.listId)

  if (listId === null) {
    return res.status(400).json({ error: 'Virheellinen listan ID' })
  }

  await changeGroup(req, async (client, _group, membership) => {
    requireAdmin(membership)

    const { rows: [list] } = await client.query(
      `DELETE FROM custom_lists
       WHERE list_id = $1
         AND group_id = $2
         AND type = 'group_list'
       RETURNING title`,
      [listId, req.groupId]
    )

    if (!list) {
      fail(404, 'Listaa ei löytynyt.')
    }
    await addChatNotice(client, req.groupId, `${req.user.nickname} poisti ryhmän listan ”${list.title}”.`)
  })

  notifyChatChanged(req, { listsChanged: true })
  res.json({ message: 'Lista poistettu.' })
})

router.get('/:groupId/messages', async (req, res) => {

  const { rows: [result] } = await pool.query(
    `SELECT ${messageFeed} AS messages
     FROM groups AS g
     JOIN group_members AS viewer ON viewer.group_id = g.group_id AND viewer.user_id = $1
     WHERE g.group_id = $2`,
    [req.user.user_id, req.groupId],
  )
  if (!result) fail(404, 'Ryhmää ei löytynyt.')
  res.json(result.messages)
})

/**/ 
router.get('/:groupId/lists', async (req, res) => {
  const { rows: [membership] } = await pool.query(
    'SELECT 1 FROM group_members WHERE group_id = $1 AND user_id = $2',
    [req.groupId, req.user.user_id]
  )

  if (!membership) {
    fail(404, 'Ryhmää ei löytynyt.')
  }

  const result = await pool.query(
    `SELECT
      lists.list_id,
      lists.user_id,
      lists.group_id,
      lists.title,
      lists.description,
      lists.is_private,
      users.nickname,
      (
        SELECT COUNT(*)::integer
        FROM list_items
        WHERE list_id = lists.list_id
      ) AS movie_count,
      ARRAY(
        SELECT movie_id
        FROM list_items
        WHERE list_id = lists.list_id
        ORDER BY added_at, movie_id
        LIMIT 3
      ) AS preview_movie_ids
    FROM custom_lists AS lists
    JOIN users
      ON users.user_id = lists.user_id
    WHERE lists.group_id = $1
      AND lists.type = 'group_list'
    ORDER BY lists.list_id DESC`,
    [req.groupId]
  )

  const movieIds = new Set(
    result.rows.flatMap(list => list.preview_movie_ids)
  )

  const movies = await loadListMoviePreviews([...movieIds])

  const lists = formatListPreviews(result.rows, movies)

  res.json({ lists })
})
/**/


router.post('/:groupId/lists', async (req, res) => {
  const input = validateListInput(req.body)

  if (input.error) {
    return res.status(400).json({ error: input.error })
  }

  const list = await changeGroup(req, async (client, _group, membership) => {
    requireAdmin(membership)

    const result = await client.query(
      `INSERT INTO custom_lists (
        user_id,
        group_id,
        title,
        description,
        is_private,
        type
      )
      VALUES ($1, $2, $3, $4, $5, 'group_list')
      RETURNING
        list_id,
        user_id,
        group_id,
        title,
        description,
        is_private`,
      [
        req.user.user_id,
        req.groupId,
        input.title,
        input.description,
        input.is_private
      ]
    )

    const list = result.rows[0]

    await insertListItems(
      client,
      list.list_id,
      input.movieIds
    )
    await addChatNotice(client, req.groupId, `${req.user.nickname} loi ryhmän listan ”${list.title}”.`)

    return list
  })

  notifyChatChanged(req, { listsChanged: true })
  res.status(201).json({ list })
})



router.post('/:groupId/messages', async (req, res) => {
  const input = messageSchema.safeParse(req.body)
  if (!input.success) fail(400, 'Viestin on oltava 1–500 merkkiä.')
  const message = await changeGroup(req, async (client, _group, membership) => {
    if (!membership) fail(404, 'Ryhmää ei löytynyt.')
    const { rows: [row] } = await client.query(
      `INSERT INTO group_messages (group_id, user_id, message_text)
       VALUES ($1, $2, $3)
       RETURNING group_message_id AS id, user_id, message_text, is_system, created_at`,
      [req.groupId, req.user.user_id, input.data.message_text],
    )
    return { ...row, author: req.user.nickname, own: true }
  })
  notifyChatChanged(req)
  res.status(201).json({ message })
})

router.delete('/:groupId/messages/:messageId', async (req, res) => {
  await changeGroup(req, async (client, _group, membership) => {
    requireAdmin(membership)
    const { rowCount } = await client.query(
      `UPDATE group_messages SET is_deleted = TRUE
       WHERE group_id = $1 AND group_message_id = $2 AND is_deleted IS NOT TRUE AND NOT is_system`,
      [req.groupId, req.messageId],
    )
    if (!rowCount) fail(404, 'Viestiä ei löytynyt.')
    await addChatNotice(client, req.groupId, `${req.user.nickname} poisti viestin ryhmän chatista.`)
  })
  notifyChatChanged(req)
  res.json({ message: 'Viesti poistettiin.' })
})

export default router
