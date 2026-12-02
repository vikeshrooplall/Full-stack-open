# Blog List API

A RESTful backend for a blog list application, built as part of the
[Full Stack Open](https://fullstackopen.com/) course (University of Helsinki),
Part 4: Testing Express servers, user administration.

## Features

- **CRUD on blogs** — list, create, update (likes), delete
- **User management** — register users with hashed passwords (bcrypt)
- **JWT authentication** — login returns a signed token; protected routes
  require `Authorization: Bearer <token>`
- **Authorization** — only a blog's creator can delete it (403 otherwise)
- **Validation** — required fields, minimum lengths, unique usernames,
  default likes = 0
- **Tests** — unit tests for helpers, API tests for every endpoint

## Tech stack

| Concern | Library |
|---|---|
| Runtime | Node.js |
| HTTP framework | Express |
| Database | MongoDB Atlas + Mongoose |
| Auth | `jsonwebtoken` (JWT), `bcrypt` (password hashing) |
| Config | `dotenv` |
| Helpers | `lodash` |
| Testing | Node's built-in test runner (`node --test`), `node:assert`, `supertest` |

## Project structure

```
part4/bloglist/
├── app.js                  # Express app: middleware, routers, error handling
├── index.js                # Entry point: starts the server
├── controllers/
│   ├── blogs.js            # /api/blogs routes
│   ├── users.js            # /api/users routes
│   └── login.js            # /api/login route
├── models/
│   ├── blog.js             # Blog schema (title, author, url, likes, user)
│   └── user.js             # User schema (username, name, passwordHash, blogs)
├── utils/
│   ├── config.js           # Loads MONGODB_URI, PORT, SECRET from .env
│   ├── logger.js           # Console logger
│   ├── middleware.js       # requestLogger, unknownEndpoint, errorHandler,
│   │                       # tokenExtractor, userExtractor
│   └── list_helper.js      # dummy, totalLikes, favoriteBlog, mostBlogs, mostLikes
├── tests/
│   ├── list_helper.test.js # Unit tests for helpers
│   ├── blog_api.test.js    # API tests for /api/blogs
│   ├── user_api.test.js    # API tests for /api/users
│   └── login_api.test.js   # API tests for /api/login
├── .env                    # Secrets (gitignored)
├── .gitignore
└── package.json
```

## Getting started

### Prerequisites

- Node.js 18+ (the project uses the built-in test runner)
- A MongoDB database (Atlas free tier works)

### 1. Clone and install

```bash
git clone https://github.com/vikeshrooplall/Full-stack-open.git
cd Full-stack-open/part4/bloglist
npm install
```

### 2. Configure environment

Create a `.env` file in `part4/bloglist/`:

```env
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/bloglist?retryWrites=true&w=majority
TEST_MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/bloglist_test?retryWrites=true&w=majority
SECRET=<a 64-char random hex string>
PORT=3001
```

Generate a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 3. Run

```bash
npm run dev    # development, with node --watch
npm start      # production
```

The server listens on `http://localhost:3001`.

### 4. Test

```bash
npm test
```

Tests run sequentially (`--test-concurrency=1`) because the API test files
share `bloglist_test` and would otherwise race on the `root` user.

## API endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/blogs` | public | List all blogs (user populated) |
| `POST` | `/api/blogs` | token | Create a blog |
| `DELETE` | `/api/blogs/:id` | token + owner | Delete a blog |
| `PUT` | `/api/blogs/:id` | public (4.22 scope) | Update a blog's likes |
| `GET` | `/api/users` | public | List users (blogs populated) |
| `POST` | `/api/users` | public | Register a user |
| `POST` | `/api/login` | public | Log in, receive a JWT |

### Example: log in and create a blog

```bash
# 1. Log in
curl -s -X POST http://localhost:3001/api/login \
  -H "Content-Type: application/json" \
  -d '{"username":"root","password":"sekret"}'
# → { "token": "eyJ...", "username": "root", "name": "Superuser" }

# 2. Create a blog with the token
curl -X POST http://localhost:3001/api/blogs \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{"title":"My blog","author":"Me","url":"https://x.com","likes":1}'
```

## Design notes

- **`tokenExtractor`** reads `Authorization: Bearer <token>` and sets
  `request.token`. It always calls `next()` — it never rejects, so public
  routes are unaffected.
- **`userExtractor`** verifies `request.token`, looks up the user, and sets
  `request.user`. It returns **401** if the token is missing or invalid.
- **Ownership check** on DELETE compares `blog.user.toString()` with
  `request.user.id.toString()` and returns **403** if they differ. The
  `.toString()` is required because `blog.user` is an ObjectId and
  `request.user.id` is a string.
- **Error handling** is centralized in `errorHandler`: `CastError` → 400,
  `ValidationError` → 400, duplicate key (`11000`) → 400,
  `JsonWebTokenError`/`TokenExpiredError` → 401.
- **`toJSON` transforms** expose `id` (not `_id`), strip `__v`, and (for
  users) strip `passwordHash`.

## Exercises completed

Part 4, exercises 4.1–4.23:

- 4.1–4.2: Refactor into modules (`app.js`, `controllers/`, `models/`, `utils/`)
- 4.3–4.7: Helper functions + unit tests (`dummy`, `totalLikes`,
  `favoriteBlog`, `mostBlogs`, `mostLikes`)
- 4.8–4.14: API tests for GET/POST/DELETE/PUT; `async/await` refactor;
  `id` rename; required fields; default likes
- 4.15–4.17: User model, user creation (bcrypt), user listing; blog–user
  relationship (`ref` + `populate`)
- 4.18–4.20: Login endpoint (JWT), `tokenExtractor` and `userExtractor`
  middleware, `SECRET` consistency
- 4.21–4.23: DELETE ownership check (403 for non-owners), test catch-up
  for auth, `--test-concurrency=1` to fix the shared-DB race

