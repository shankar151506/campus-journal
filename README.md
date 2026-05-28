# Campus Journal — Advanced Academic Blogging Platform

A polished academic blogging platform built with Node.js, Express, SQLite, and vanilla JavaScript. Designed for learning full-stack development with real-world content management features and a refined publishing workflow.

## What’s included

- User registration and secure authentication via JWT
- Professional author dashboard with article and response metrics
- Create, edit, delete research-style posts with tag metadata
- Comment threads to foster academic discussion
- Search by title, body, and tags, plus pagination and author privileges
- Cover image support for richer article presentation
- Draft saving and publishing workflow for polished authoring
- Light/dark theme toggle for comfortable drafting
- Dedicated article preview modal with full Markdown rendering and discussion
- Modern frontend with responsive layout and modal editing
- SQLite database storage for local deployment

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create environment variables from the example:

   ```bash
   copy .env.example .env
   ```

3. Start the application:

   ```bash
   npm start
   ```

4. Open the app in your browser.
   By default it starts on port `4000`, but if that port is busy the server will try the next available port (for example `4001`, `4002`, etc.).

   ```text
   http://localhost:4000
   ```

## Environment

- `PORT` — port number for the server (default: `4000`)
- `JWT_SECRET` — secret key used to sign authentication tokens

## API Endpoints

- `POST /api/register` — Register a new user
- `POST /api/login` — Login and receive a JWT token
- `GET /api/me` — Fetch authenticated user profile and statistics
- `GET /api/posts` — List posts with pagination and search
- `GET /api/posts/:id` — Get a single post with comments
- `POST /api/posts` — Create a new post
- `PUT /api/posts/:id` — Edit an existing post (author only)
- `DELETE /api/posts/:id` — Delete a post (author only)
- `POST /api/posts/:id/comments` — Add a comment to a post
- `DELETE /api/comments/:id` — Remove a comment (author only)

## Academic features

- Professional layout and responsive design
- Modular backend query patterns for maintainability
- Demo-ready UI with search and author actions
- Good foundation for adding categories, ratings, or file uploads

## Notes

- The app stores data locally in `database.sqlite`.
- Keep `JWT_SECRET` secure in `.env` for production deployments.
