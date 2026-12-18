# SheCycle

SheCycle is a full-stack menstrual wellness application for recording period dates, understanding cycle patterns, receiving estimates and reminders, and accessing supportive educational guidance. Predictions are estimates, not medical advice.

For the complete BCA final-year project report—including objectives, scope, workflows, modules, database design, limitations, and conclusion—see [PROJECT_DOCUMENTATION.md](PROJECT_DOCUMENTATION.md).

## Features

- Registration and login with bcrypt-hashed passwords and httpOnly JWT cookies.
- User-owned period records with date validation, overlap prevention, symptoms, flow, notes, edit, and delete.
- Date-only-safe cycle calculations, recent-cycle averages, confidence notes, and estimates that pause for an ongoing record.
- Responsive overview, monthly calendar, real-data cycle and period charts, and history.
- Persisted reminders with read/delete actions, user preferences, browser notifications, and optional Web Push.
- Server-side, rate-limited AI health education integration with clear configuration errors and user-controlled chat history.
- Account deletion that removes the user's stored records.
- No fabricated cycle data or analytics.

## Stack

- **Client:** React, Vite, React Router, Axios, Recharts, Lucide React
- **Server:** Node.js, Express, Mongoose, JWT, bcryptjs, Helmet, rate limiting, node-cron, web-push
- **Database:** MongoDB
- **AI:** server-side OpenAI-compatible API integration (optional configuration; credentials never belong in the client)

## Folder structure

```text
.
├── client/
│   ├── public/sw.js
│   ├── src/
│   │   ├── components/       # app shell, forms, messages, reusable cards
│   │   ├── context/          # authenticated user state
│   │   ├── pages/            # landing, auth, dashboard, calendar, records, etc.
│   │   ├── services/         # API clients and feature services
│   │   ├── styles/           # global, responsive dashboard, and auth styles
│   │   ├── utils/            # date-only-safe display helpers
│   │   ├── App.jsx
│   │   ├── AppRoutes.jsx
│   │   └── main.jsx
│   ├── index.html
│   └── package.json
├── server/
│   ├── config/               # MongoDB connection
│   ├── controllers/          # REST handlers
│   ├── jobs/                 # daily reminder job
│   ├── middleware/           # auth and error responses
│   ├── models/               # Mongoose schemas and indexes
│   ├── routes/               # API routes
│   ├── services/             # prediction, notification, and AI logic
│   ├── test/                 # date and prediction unit tests
│   ├── utils/                # UTC date-only operations
│   └── server.js
├── .env.example
├── .github/copilot-instructions.md
├── .gitignore
├── package-lock.json
└── package.json
```

## Requirements

- Node.js 20.19+ or 22.12+ (required by the current Vite toolchain)
- npm 10+
- A local MongoDB service or MongoDB Atlas database

## Setup

From the SheCycle project root:

1. Install dependencies: `npm install`
2. Create your private environment file: `cp .env.example .env`
3. Generate a JWT secret, then set it and your Mongo URI in `.env`:

	```sh
	openssl rand -base64 48
	```

	Set the output as `JWT_SECRET`. Use `mongodb://127.0.0.1:27017/shecycle` if local MongoDB is running, or paste your MongoDB Atlas URI into `MONGODB_URI`.
4. On Linux with MongoDB already installed, start its service with `sudo systemctl start mongod`. Otherwise configure a MongoDB Atlas database and use its connection string.
5. Start API and client together: `npm run dev`
6. Visit `http://localhost:5173`; API health check: `http://localhost:5000/api/health`.

To run just the backend, use `npm run dev:server` (or `npm run dev` inside `server/`). The API loads the root `.env`, connects to MongoDB before listening, and exits with a clear startup error if the database URI or JWT secret is invalid. For a production client bundle, run `npm run build`; for just the frontend use `npm run dev:client`. The server loads the root `.env` file when run through root or workspace npm scripts.

## Deploying the backend on Render

Create a **Web Service** from this repository with the repository root as the root directory:

- Build command: `npm ci`
- Start command: `npm start`
- Health-check path: `/api/health`
- Runtime: Node.js 20.19+ or 22.12+

Set these backend environment variables in Render (never commit their values):

- `MONGODB_URI`: production MongoDB connection string. Ensure the database permits connections from Render.
- `JWT_SECRET`: a randomly generated secret with at least 32 characters.
- `CLIENT_URL`: the exact frontend origin, such as `https://shecycle-frontend.onrender.com` (no trailing slash).
- `NODE_ENV`: `production` (Render's Node runtime normally sets this automatically).

Render supplies `PORT`; the server binds to it. Optional AI and VAPID variables are described in `.env.example`. The client uses `VITE_API_BASE_URL` as a build-time override; otherwise production builds use the SheCycle Render API URL and local development uses `http://localhost:5000/api`.

**Authentication domain note:** production sessions use an httpOnly, secure, partitioned `SameSite=None` cookie for the frontend/backend `*.onrender.com` setup. This requires a browser that supports partitioned cookies and allows cross-site cookies for the site. For the most reliable cookie-based login across browsers, use a custom domain for both services under the same site (for example, `app.example.com` and `api.example.com`) or serve the API through the frontend's same-site origin.

The notification scheduler runs inside the API process. Keep a single always-on backend instance for scheduled reminders, or move the scheduler to a dedicated cron/worker service; sleeping or scaling the web service can make in-process schedules unreliable or run them more than once.

## Environment variables

See `.env.example`. `AI_API_KEY`, `AI_BASE_URL`, and `AI_MODEL` configure the optional OpenAI-compatible chat-completions endpoint. If not configured, the chat API returns a friendly 503 instead of a pretend answer. Keys are server-only; never add credentials to source control or any `VITE_` variable.

Web Push additionally requires VAPID keys. Generate a pair using `npx web-push generate-vapid-keys`, set the public/private values and a `VAPID_SUBJECT` in `.env`, then restart the server. Without VAPID configuration, opted-in foreground browser notifications still work while the app is open.

## API foundation

- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout`
- `POST /api/periods`, `GET /api/periods`, `GET /api/periods/:id`, `PUT /api/periods/:id`, `DELETE /api/periods/:id`
- `GET /api/predictions/next-period`, `GET /api/predictions/cycle-summary`
- `GET /api/notifications`, `PUT /api/notifications/:id/read`, `DELETE /api/notifications/:id`
- `GET /api/settings`, `PUT /api/settings`, plus authenticated push key/subscription routes.
- `POST /api/chatbot/message`, `GET /api/chatbot/history`, `DELETE /api/chatbot/history`
- `DELETE /api/account` — requires password confirmation.
- `GET /api/health` — verifies API process reachability.

Private routes require the httpOnly session cookie. Every record query is scoped to the authenticated user.

## Testing

- Run `npm run check` for server syntax checks, date/prediction tests, and a production client build. Run `npm run test:api --workspace server` to exercise API endpoints against a separate `shecycle_test_<process-id>` database derived from `MONGODB_URI`; this drops only that generated test database after the run. Ensure MongoDB is available before running it. The API tests cover registration/login/logout, authorization and cross-user isolation, period CRUD and overlap/date validation (including concurrent requests), predictions, notification CRUD, settings/push subscriptions, chatbot history/provider success and failure, and account deletion.
- Exercise authenticated API endpoints in Postman after configuring MongoDB and starting the app. Register/login first; the httpOnly cookie is set by the API.

## Privacy and safety

Cycle predictions are approximate, based on user-entered records, and not a diagnosis. No period history is sent to the AI. Chat is educational and not a substitute for clinical care. Do not store or commit secrets in the client. A user can disable saved chat and delete their account/data in Settings.

## Screenshots

To be added after running the application locally.

## Planned phases

1. Evaluate additional prediction methods while keeping estimates transparent and non-diagnostic.
2. Expand accessibility and localization coverage.
3. Add user-controlled account export and review data-retention policies.
4. Consider a separate always-on worker for scheduled notifications in production.
5. Explore mobile application support and richer symptom history.
# SheCycle
