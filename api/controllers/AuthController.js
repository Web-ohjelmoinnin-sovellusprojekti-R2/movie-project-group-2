import pool from '../models/db.js'
import jwt from 'jsonwebtoken'

export const register = async (req, res) => {
  const { email, nickname, password } = req.body

  if (!email || !nickname || !password) {
    return res.status(400).json({ error: 'Missing required fields' })
  }

  try {
    const existingUser = await pool.query('SELECT * FROM users WHERE email = $1', [email])
    if (existingUser.rows.length > 0) {
      return res.status(409).json({ error: 'User already exists' })
    }
    
    const result = await pool.query(
      'INSERT INTO users (email, nickname, password) VALUES ($1, $2, $3) RETURNING id, email, nickname',
      [email, nickname, password]
    )

    res.status(201).json({ message: 'User created', user: result.rows[0] })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
}

export const login = async (req, res) => {
  const { email, password } = req.body

  if (!email || !password) {
    return res.status(400).json({ error: 'Missing email or password' })
  }

  try {
    const result = await pool.query('SELECT * FROM users WHERE email = $1', [email])
    
    if (result.rows.length === 0 || result.rows[0].password !== password) {
      return res.status(401).json({ error: 'Invalid email or password' })
    }

    const user = result.rows[0]
    const token = jwt.sign({ id: user.id, email: user.email }, process.env.JWT_SECRET, { expiresIn: '24h' })

    res.json({ token, user: { id: user.id, email: user.email, nickname: user.nickname } })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
}
