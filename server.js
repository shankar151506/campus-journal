require('dotenv').config();
const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const fs = require('fs');
const multer = require('multer');
const path = require('path');

const app = express();
const DB_PATH = path.join(__dirname, 'database.sqlite');
const UPLOAD_DIR = path.join(__dirname, 'public', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeName = path.basename(file.originalname, ext).replace(/[^a-zA-Z0-9_-]/g, '-');
    cb(null, `${Date.now()}-${safeName}${ext}`);
  },
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    cb(null, allowedTypes.includes(file.mimetype));
  },
});
const db = new sqlite3.Database(DB_PATH, (err) => {
  if (err) {
    console.error('Unable to open database', err);
    process.exit(1);
  }
});

const JWT_SECRET = process.env.JWT_SECRET || 'student-blog-secret';
const PORT = Number(process.env.PORT) || 4000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(UPLOAD_DIR));

function queryAll(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) return reject(err);
      resolve(rows);
    });
  });
}

function queryGet(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) return reject(err);
      resolve(row);
    });
  });
}

function queryRun(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) return reject(err);
      resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

function initDb() {
  db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      tags TEXT,
      cover_image TEXT,
      status TEXT NOT NULL DEFAULT 'published',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id)
    )`);

    // Support existing databases by adding missing columns if they do not exist yet.
    db.run("ALTER TABLE posts ADD COLUMN tags TEXT", (err) => {
      if (err && !err.message.includes('duplicate column')) {
        console.warn('Could not alter posts table to add tags column:', err.message);
      }
    });
    db.run("ALTER TABLE posts ADD COLUMN cover_image TEXT", (err) => {
      if (err && !err.message.includes('duplicate column')) {
        console.warn('Could not alter posts table to add cover_image column:', err.message);
      }
    });
    db.run("ALTER TABLE posts ADD COLUMN status TEXT NOT NULL DEFAULT 'published'", (err) => {
      if (err && !err.message.includes('duplicate column')) {
        console.warn('Could not alter posts table to add status column:', err.message);
      }
    });

    db.run(`CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(post_id) REFERENCES posts(id),
      FOREIGN KEY(user_id) REFERENCES users(id)
    )`);

    db.run(`CREATE INDEX IF NOT EXISTS idx_posts_user ON posts(user_id)`);
    db.run(`CREATE INDEX IF NOT EXISTS idx_comments_post ON comments(post_id)`);
  });
}

function getTokenFromRequest(req) {
  const authHeader = req.headers['authorization'];
  if (authHeader) {
    return authHeader.split(' ')[1];
  }
  if (req.headers && req.headers.cookie) {
    const match = req.headers.cookie.match(/(?:^|; )blogsphere_token=([^;]+)/);
    if (match) return match[1];
  }
  return null;
}

function authenticateToken(req, res, next) {
  const token = getTokenFromRequest(req);
  if (!token) {
    return res.status(401).json({ message: 'Authorization token missing' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ message: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
}

function verifyTokenOptional(req) {
  return new Promise((resolve) => {
    const token = getTokenFromRequest(req);
    if (!token) return resolve(null);
    jwt.verify(token, JWT_SECRET, (err, user) => {
      resolve(err ? null : user);
    });
  });
}

app.post('/api/upload', authenticateToken, upload.single('coverImage'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: 'Image upload failed.' });
  }
  res.json({ url: `/uploads/${req.file.filename}` });
});

function buildUserPayload(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
  };
}

function validateEmail(value) {
  const normalized = String(value || '').trim().toLowerCase();
  const pattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return pattern.test(normalized) ? normalized : null;
}

app.post('/api/register', async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required.' });
    }

    const normalizedEmail = validateEmail(email);
    if (!normalizedEmail) {
      return res.status(400).json({ message: 'Invalid email address.' });
    }

    if (password.length < 8) {
      return res.status(400).json({ message: 'Password must be at least 8 characters long.' });
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const result = await queryRun(
      'INSERT INTO users (name, email, password) VALUES (?, ?, ?)',
      [name.trim(), normalizedEmail, hashedPassword]
    );

    const user = buildUserPayload({ id: result.lastID, name: name.trim(), email: normalizedEmail });
    const token = jwt.sign(user, JWT_SECRET, { expiresIn: '12h' });
    res.json({ user, token });
  } catch (error) {
    if (error.message.includes('UNIQUE constraint failed')) {
      return res.status(400).json({ message: 'Email already registered.' });
    }
    next(error);
  }
});

app.post('/api/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const normalizedEmail = validateEmail(email);
    if (!normalizedEmail) {
      return res.status(400).json({ message: 'Invalid email address.' });
    }

    const user = await queryGet('SELECT * FROM users WHERE email = ?', [normalizedEmail]);
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const payload = buildUserPayload(user);
    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '12h' });

    // Set a token cookie so redirects still allow the server to authenticate requests
    res.cookie('blogsphere_token', token, {
      maxAge: 12 * 60 * 60 * 1000, // 12 hours
      sameSite: 'lax',
      path: '/',
    });

    res.json({ user: payload, token });
  } catch (error) {
    next(error);
  }
});

app.post('/api/logout', (req, res) => {
  res.clearCookie('blogsphere_token', { path: '/' });
  res.json({ message: 'Logged out' });
});

app.get('/api/me', authenticateToken, async (req, res, next) => {
  try {
    const stats = await queryGet(
      `SELECT COUNT(DISTINCT p.id) AS posts,
              SUM(CASE WHEN p.status = 'draft' THEN 1 ELSE 0 END) AS drafts,
              COUNT(c.id) AS comments
         FROM users u
         LEFT JOIN posts p ON p.user_id = u.id
         LEFT JOIN comments c ON c.user_id = u.id
        WHERE u.id = ?`,
      [req.user.id]
    );

    res.json({
      ...req.user,
      stats: {
        posts: stats.posts || 0,
        drafts: stats.drafts || 0,
        comments: stats.comments || 0,
      },
    });
  } catch (error) {
    next(error);
  }
});

app.get('/api/posts', async (req, res, next) => {
  try {
    const search = req.query.search ? `%${String(req.query.search).trim()}%` : null;
    const mine = req.query.mine === 'true';
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(12, Number(req.query.limit) || 8);
    const offset = (page - 1) * limit;

    let authUser = null;
    if (mine) {
      authUser = await verifyTokenOptional(req);
      if (!authUser) {
        return res.status(401).json({ message: 'Login required to view your drafts' });
      }
    }

    const whereClauses = [];
    const queryArgs = [];

    if (mine) {
      whereClauses.push('p.user_id = ?');
      queryArgs.push(authUser.id);
    } else {
      whereClauses.push("p.status = 'published'");
    }

    if (search) {
      whereClauses.push('(p.title LIKE ? OR p.body LIKE ? OR COALESCE(p.tags, \'\') LIKE ?)');
      queryArgs.push(search, search, search);
    }

    const where = whereClauses.length ? `WHERE ${whereClauses.join(' AND ')}` : '';

    const total = (await queryGet(`SELECT COUNT(*) AS total FROM posts p ${where}`, queryArgs)).total;
    const posts = await queryAll(
      `SELECT p.id, p.title, p.body, p.tags, p.cover_image, p.status, p.created_at, p.updated_at, p.user_id, u.name AS author,
          COALESCE(c.comment_count, 0) AS comment_count
        FROM posts p
        JOIN users u ON u.id = p.user_id
        LEFT JOIN (
          SELECT post_id, COUNT(id) AS comment_count FROM comments GROUP BY post_id
        ) c ON c.post_id = p.id
        ${where}
        ORDER BY p.created_at DESC
        LIMIT ? OFFSET ?`,
      [...queryArgs, limit, offset]
    );

    res.json({ meta: { total, page, limit }, items: posts });
  } catch (error) {
    next(error);
  }
});

app.get('/api/posts/mine', authenticateToken, async (req, res, next) => {
  try {
    const search = req.query.search ? `%${String(req.query.search).trim()}%` : null;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(12, Number(req.query.limit) || 8);
    const offset = (page - 1) * limit;

    const whereClauses = ['p.user_id = ?'];
    const queryArgs = [req.user.id];
    if (search) {
      whereClauses.push('(p.title LIKE ? OR p.body LIKE ? OR COALESCE(p.tags, \'\') LIKE ?)');
      queryArgs.push(search, search, search);
    }

    const where = `WHERE ${whereClauses.join(' AND ')}`;
    const total = (await queryGet(`SELECT COUNT(*) AS total FROM posts p ${where}`, queryArgs)).total;
    const posts = await queryAll(
      `SELECT p.id, p.title, p.body, p.tags, p.cover_image, p.status, p.created_at, p.updated_at, p.user_id, u.name AS author,
          COALESCE(c.comment_count, 0) AS comment_count
        FROM posts p
        JOIN users u ON u.id = p.user_id
        LEFT JOIN (
          SELECT post_id, COUNT(id) AS comment_count FROM comments GROUP BY post_id
        ) c ON c.post_id = p.id
        ${where}
        ORDER BY p.updated_at DESC
        LIMIT ? OFFSET ?`,
      [...queryArgs, limit, offset]
    );

    res.json({ meta: { total, page, limit }, items: posts });
  } catch (error) {
    next(error);
  }
});

app.get('/api/posts/:id', async (req, res, next) => {
  try {
    const postId = Number(req.params.id);
    const post = await queryGet(
      `SELECT p.id, p.title, p.body, p.tags, p.cover_image, p.status, p.created_at, p.updated_at, p.user_id, u.name AS author
       FROM posts p
       JOIN users u ON u.id = p.user_id
       WHERE p.id = ?`,
      [postId]
    );

    if (!post) {
      return res.status(404).json({ message: 'Post not found.' });
    }

    if (post.status === 'draft') {
      const authUser = await verifyTokenOptional(req);
      if (!authUser || authUser.id !== post.user_id) {
        return res.status(404).json({ message: 'Post not found.' });
      }
    }

    const comments = await queryAll(
      `SELECT c.id, c.post_id, c.body, c.created_at, c.user_id, u.name AS author
       FROM comments c
       JOIN users u ON u.id = c.user_id
       WHERE c.post_id = ?
       ORDER BY c.created_at ASC`,
      [postId]
    );

    res.json({ ...post, comments });
  } catch (error) {
    next(error);
  }
});

app.post('/api/posts', authenticateToken, async (req, res, next) => {
  try {
    const { title, body, tags, cover_image, status } = req.body;
    if (!title || !body) {
      return res.status(400).json({ message: 'Title and body are required.' });
    }

    const safeTags = tags ? String(tags).trim() : '';
    const safeCover = cover_image ? String(cover_image).trim() : '';
    const safeStatus = status === 'draft' ? 'draft' : 'published';

    const result = await queryRun(
      'INSERT INTO posts (user_id, title, body, tags, cover_image, status) VALUES (?, ?, ?, ?, ?, ?)',
      [req.user.id, String(title).trim(), String(body).trim(), safeTags, safeCover, safeStatus]
    );

    res.status(201).json({ id: result.lastID, title, body, tags: safeTags, cover_image: safeCover, status: safeStatus, author: req.user.name, created_at: new Date().toISOString() });
  } catch (error) {
    next(error);
  }
});

app.put('/api/posts/:id', authenticateToken, async (req, res, next) => {
  try {
    const postId = Number(req.params.id);
    const { title, body, tags, cover_image, status } = req.body;

    const post = await queryGet('SELECT * FROM posts WHERE id = ?', [postId]);
    if (!post) {
      return res.status(404).json({ message: 'Post not found.' });
    }
    if (post.user_id !== req.user.id) {
      return res.status(403).json({ message: 'Permission denied.' });
    }

    const safeTags = tags ? String(tags).trim() : '';
    const safeCover = cover_image ? String(cover_image).trim() : '';
    const safeStatus = status === 'draft' ? 'draft' : 'published';
    await queryRun(
      'UPDATE posts SET title = ?, body = ?, tags = ?, cover_image = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [String(title).trim(), String(body).trim(), safeTags, safeCover, safeStatus, postId]
    );
    res.json({ id: postId, title, body, tags: safeTags, cover_image: safeCover, status: safeStatus });
  } catch (error) {
    next(error);
  }
});

app.delete('/api/posts/:id', authenticateToken, async (req, res, next) => {
  try {
    const postId = Number(req.params.id);
    const post = await queryGet('SELECT * FROM posts WHERE id = ?', [postId]);
    if (!post) {
      return res.status(404).json({ message: 'Post not found.' });
    }
    if (post.user_id !== req.user.id) {
      return res.status(403).json({ message: 'Permission denied.' });
    }

    await queryRun('DELETE FROM comments WHERE post_id = ?', [postId]);
    await queryRun('DELETE FROM posts WHERE id = ?', [postId]);
    res.json({ message: 'Post deleted successfully.' });
  } catch (error) {
    next(error);
  }
});

app.post('/api/posts/:id/comments', authenticateToken, async (req, res, next) => {
  try {
    const postId = Number(req.params.id);
    const { body } = req.body;

    if (!body) {
      return res.status(400).json({ message: 'Comment cannot be empty.' });
    }

    const post = await queryGet('SELECT id, user_id, status FROM posts WHERE id = ?', [postId]);
    if (!post) {
      return res.status(404).json({ message: 'Post not found.' });
    }
    if (post.status === 'draft' && post.user_id !== req.user.id) {
      return res.status(404).json({ message: 'Post not found.' });
    }

    const result = await queryRun('INSERT INTO comments (post_id, user_id, body) VALUES (?, ?, ?)', [postId, req.user.id, String(body).trim()]);
    res.status(201).json({ id: result.lastID, post_id: postId, body, author: req.user.name, created_at: new Date().toISOString() });
  } catch (error) {
    next(error);
  }
});

app.delete('/api/comments/:id', authenticateToken, async (req, res, next) => {
  try {
    const commentId = Number(req.params.id);
    const comment = await queryGet('SELECT * FROM comments WHERE id = ?', [commentId]);
    if (!comment) {
      return res.status(404).json({ message: 'Comment not found.' });
    }
    if (comment.user_id !== req.user.id) {
      return res.status(403).json({ message: 'Permission denied.' });
    }

    await queryRun('DELETE FROM comments WHERE id = ?', [commentId]);
    res.json({ message: 'Comment removed successfully.' });
  } catch (error) {
    next(error);
  }
});

app.put('/api/comments/:id', authenticateToken, async (req, res, next) => {
  try {
    const commentId = Number(req.params.id);
    const { body } = req.body;
    if (!body || !String(body).trim()) {
      return res.status(400).json({ message: 'Comment cannot be empty.' });
    }

    const comment = await queryGet('SELECT * FROM comments WHERE id = ?', [commentId]);
    if (!comment) {
      return res.status(404).json({ message: 'Comment not found.' });
    }
    if (comment.user_id !== req.user.id) {
      return res.status(403).json({ message: 'Permission denied.' });
    }

    await queryRun('UPDATE comments SET body = ? WHERE id = ?', [String(body).trim(), commentId]);
    res.json({ id: commentId, body: String(body).trim() });
  } catch (error) {
    next(error);
  }
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ message: 'Server error. Please try again later.' });
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

initDb();

function startServer(port, attempts = 0) {
  const server = app.listen(port, () => {
    console.log(`Campus Journal running on http://localhost:${port}`);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE' && attempts < 3) {
      const nextPort = port + 1;
      console.warn(`Port ${port} already in use. Trying port ${nextPort}...`);
      startServer(nextPort, attempts + 1);
    } else {
      console.error(err);
      process.exit(1);
    }
  });
}

startServer(PORT);
