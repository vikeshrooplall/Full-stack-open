const { test, describe, beforeEach, after } = require('node:test')
const assert = require('node:assert')
const bcrypt = require('bcrypt')
const mongoose = require('mongoose')
const supertest = require('supertest')
const app = require('../app')
const User = require('../models/user')

const api = supertest(app)

describe('login', () => {
  beforeEach(async () => {
    await User.deleteMany({})

    const passwordHash = await bcrypt.hash('sekret', 10)
    const user = new User({ username: 'root', name: 'Superuser', passwordHash })
    await user.save()
  })

  test('succeeds with correct credentials', async () => {
    const credentials = {
      username: 'root',
      password: 'sekret',
    }

    const response = await api
      .post('/api/login')
      .send(credentials)
      .expect(200)
      .expect('Content-Type', /application\/json/)

    assert(response.body.token)                          
    assert.strictEqual(typeof response.body.token, 'string')
    assert.strictEqual(response.body.username, 'root')
    assert.strictEqual(response.body.name, 'Superuser')
  })

  test('fails with 401 if password is wrong', async () => {
    const credentials = {
      username: 'root',
      password: 'wrongpassword',
    }

    const response = await api
      .post('/api/login')
      .send(credentials)
      .expect(401)
      .expect('Content-Type', /application\/json/)

    assert(response.body.error)
    assert.strictEqual(response.body.token, undefined)
  })

  test('fails with 401 if username does not exist', async () => {
    const credentials = {
      username: 'nonexistent',
      password: 'sekret',
    }

    const response = await api
      .post('/api/login')
      .send(credentials)
      .expect(401)
      .expect('Content-Type', /application\/json/)

    assert(response.body.error)
    assert.strictEqual(response.body.token, undefined)
  })

  test('fails with 401 if username is missing', async () => {
    await api
      .post('/api/login')
      .send({ password: 'sekret' })
      .expect(401)
  })

  test('fails with 401 if password is missing', async () => {
    await api
      .post('/api/login')
      .send({ username: 'root' })
      .expect(401)
  })
})

after(async () => {
  await mongoose.connection.close()
})
