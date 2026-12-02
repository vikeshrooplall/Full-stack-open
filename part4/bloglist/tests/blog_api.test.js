const { test, after, beforeEach, describe } = require('node:test')
const assert = require('node:assert')
const bcrypt = require('bcrypt')
const mongoose = require('mongoose')
const supertest = require('supertest')
const app = require('../app')
const Blog = require('../models/blog')
const User = require('../models/user')

const api = supertest(app)

const initialBlogs = [
  { title: 'React patterns', author: 'Michael Chan', url: 'https://reactpatterns.com/', likes: 7 },
  { title: 'Go To Statement Considered Harmful', author: 'Edsger W. Dijkstra', url: 'http://www.u.arizona.edu/~rubinson/copyright_violations/Go_To_Considered_Harmful.html', likes: 5 }
]

describe('when there is initially some blogs saved', () => {
  let token
  let userId
  let otherToken
  let otherUserId

  beforeEach(async () => {
    await Blog.deleteMany({})
    await Blog.insertMany(initialBlogs)

    await User.deleteMany({})

    const passwordHash = await bcrypt.hash('sekret', 10)

    const root = new User({ username: 'root', name: 'Superuser', passwordHash })
    await root.save()
    userId = root._id.toString()

    const other = new User({ username: 'other', name: 'Other', passwordHash })
    await other.save()
    otherUserId = other._id.toString()

    // Log in as root
    const loginResponse = await api
      .post('/api/login')
      .send({ username: 'root', password: 'sekret' })
    token = loginResponse.body.token

    const otherLogin = await api
      .post('/api/login')
      .send({ username: 'other', password: 'sekret' })
    otherToken = otherLogin.body.token
  })

  test('blogs are returned as json', async () => {
    await api
      .get('/api/blogs')
      .expect(200)
      .expect('Content-Type', /application\/json/)
  })

  test('Blog list returns the correct amount of blog posts', async () => {
    const response = await api.get('/api/blogs')
    assert.strictEqual(response.body.length, initialBlogs.length)
  })

  test('Unique identifier of the blog posts is named id', async () => {
    const response = await api.get('/api/blogs')
    const firstBlog = response.body[0]
    assert(firstBlog.id !== undefined)
  })

  describe('addition of a new blog', () => {
    test('A valid blog can be added', async () => {
      const newBlog = {
        title: 'async/await simplifies making async calls',
        author: 'Vikesh Rooplall',
        url: 'https://fullstackopen.com/en/part4',
        likes: 10,
      }

      await api
        .post('/api/blogs')
        .set('Authorization', `Bearer ${token}`)
        .send(newBlog)
        .expect(201)
        .expect('Content-Type', /application\/json/)

      const blogsAtEnd = await Blog.find({})
      assert.strictEqual(blogsAtEnd.length, initialBlogs.length + 1)

      const titles = blogsAtEnd.map(b => b.title)
      assert(titles.includes(newBlog.title))
    })

    test('If likes property is missing, default likes value will be 0', async () => {
      const newBlog = {
        title: 'Defaulting likes to 0',
        author: 'FullStackOpen',
        url: 'https://fullstackopen.com/en/part4'
      }

      await api
        .post('/api/blogs')
        .set('Authorization', `Bearer ${token}`)
        .send(newBlog)
        .expect(201)

      const savedBlog = await Blog.findOne({ title: newBlog.title })
      assert.strictEqual(savedBlog.likes, 0)
    })

    test('A blog without a title is rejected with 400', async () => {
      const newBlog = {
        author: 'Vikesh Rooplall',
        url: 'https://fullstackopen.com/en/part4',
        likes: 10,
      }

      await api
        .post('/api/blogs')
        .set('Authorization', `Bearer ${token}`)
        .send(newBlog)
        .expect(400)

      const blogsAtEnd = await Blog.find({})
      assert.strictEqual(blogsAtEnd.length, initialBlogs.length)
    })

    test('A blog without a url is rejected with 400', async () => {
      const newBlog = {
        title: 'async/await simplifies making async calls',
        author: 'Vikesh Rooplall',
        likes: 10,
      }

      await api
        .post('/api/blogs')
        .set('Authorization', `Bearer ${token}`)
        .send(newBlog)
        .expect(400)

      const blogsAtEnd = await Blog.find({})
      assert.strictEqual(blogsAtEnd.length, initialBlogs.length)
    })

    test('fails with 401 if no token is provided', async () => {
      const newBlog = {
        title: 'No token blog',
        author: 'Anon',
        url: 'https://example.com/no-token',
        likes: 1,
      }

      await api
        .post('/api/blogs')
        .send(newBlog)
        .expect(401)

      const blogsAtEnd = await Blog.find({})
      assert.strictEqual(blogsAtEnd.length, initialBlogs.length)
    })
  })

  describe('deletion of a blog', () => {
    test('succeeds with 204 when the owner deletes their blog', async () => {
      // Create a blog as root (so it has an owner)
      const newBlog = {
        title: 'Root blog to delete',
        author: 'Root',
        url: 'https://example.com/root-delete',
        likes: 1,
      }

      const createResponse = await api
        .post('/api/blogs')
        .set('Authorization', `Bearer ${token}`)
        .send(newBlog)
        .expect(201)

      const blogId = createResponse.body.id

      await api
        .delete(`/api/blogs/${blogId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(204)

      const blogInDb = await Blog.findById(blogId)
      assert.strictEqual(blogInDb, null)
    })

    test('fails with 403 when a non-owner tries to delete', async () => {
      const newBlog = {
        title: 'Root blog for 403',
        author: 'Root',
        url: 'https://example.com/root-403',
        likes: 2,
      }

      const createResponse = await api
        .post('/api/blogs')
        .set('Authorization', `Bearer ${token}`)
        .send(newBlog)
        .expect(201)

      const blogId = createResponse.body.id

      await api
        .delete(`/api/blogs/${blogId}`)
        .set('Authorization', `Bearer ${otherToken}`)
        .expect(403)

      const blogInDb = await Blog.findById(blogId)
      assert(blogInDb)
      assert.strictEqual(blogInDb.title, 'Root blog for 403')
    })

    test('fails with 401 when no token is provided', async () => {
      const newBlog = {
        title: 'Root blog for 401',
        author: 'Root',
        url: 'https://example.com/root-401',
        likes: 3,
      }

      const createResponse = await api
        .post('/api/blogs')
        .set('Authorization', `Bearer ${token}`)
        .send(newBlog)
        .expect(201)

      const blogId = createResponse.body.id

      await api
        .delete(`/api/blogs/${blogId}`)
        .expect(401)

      const blogInDb = await Blog.findById(blogId)
      assert(blogInDb)
    })
  })

  describe('updating a blog', () => {
    test('Updating the likes of a blog returns 200', async () => {
      const newBlog = {
        title: 'Blog to update',
        author: 'Root',
        url: 'https://example.com/update',
        likes: 5,
      }

      const createResponse = await api
        .post('/api/blogs')
        .set('Authorization', `Bearer ${token}`)
        .send(newBlog)
        .expect(201)

      const blogToUpdate = createResponse.body
      const newLikes = blogToUpdate.likes + 1

      const response = await api
        .put(`/api/blogs/${blogToUpdate.id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ likes: newLikes })
        .expect(200)

      assert.strictEqual(response.body.likes, newLikes)

      const blogsAtEnd = await api.get('/api/blogs')
      const updatedBlog = blogsAtEnd.body.find(b => b.id === blogToUpdate.id)
      assert.strictEqual(updatedBlog.likes, newLikes)
    })
  })
})

after(async () => {
  await mongoose.connection.close()
})
