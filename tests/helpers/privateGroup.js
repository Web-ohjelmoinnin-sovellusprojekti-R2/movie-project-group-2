export async function seedPrivateGroup(database, admin, member) {
  const { rows: [group] } = await database.query(
    'INSERT INTO groups (group_name, is_private, createdby) VALUES ($1, true, $2) RETURNING group_id',
    ['Film club', admin.id],
  )
  await database.query(
    'INSERT INTO group_members (group_id, user_id, role) VALUES ($1, $2, $3), ($1, $4, $5)',
    [group.group_id, admin.id, 'admin', member.id, 'member'],
  )
  return group.group_id
}
