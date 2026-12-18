# SheCycle — Project Documentation

**Project type:** Full-stack web application  
**Technology:** MERN-based application (MongoDB, Express.js, React, Node.js)  
**Domain:** Women's health and wellness  
**Project level:** BCA final-year project

## 1. Introduction

SheCycle is a web application for recording menstrual periods, reviewing cycle history, viewing estimates based on a user's own records, receiving reminders, and asking an optional AI assistant general menstrual-health questions. It is designed to make personal record keeping and access to educational information more convenient and private.

Cycle dates and upcoming periods are estimates, not guaranteed predictions or medical advice. The assistant is educational and does not replace a qualified healthcare professional.

## 2. Problem Statement

People may find it difficult to remember previous period dates, calculate cycle intervals, or keep a consistent record of symptoms and flow. They may also have questions about common menstrual-health topics and prefer a private way to find general educational information.

SheCycle addresses these needs with per-user period records, cycle summaries, estimates, reminders, a calendar and analytics views, and an optional educational chatbot.

## 3. Project Objectives

- Provide account registration, login, and logout.
- Let each user create, view, update, and delete their own period records.
- Calculate period duration and cycle intervals from saved dates.
- Present cycle averages and clearly labelled estimates using available history.
- Show calendar, history, and chart views based on real user records.
- Generate reminders subject to the user's settings.
- Provide optional educational chat while keeping AI credentials on the server.
- Protect private records and allow users to manage saved chat history and delete their account.

## 4. Project Scope

The application includes authentication, period record management, date and cycle calculations, estimated next-period information, notifications, a calendar, analytics, settings, and an optional AI chatbot. Period data is scoped to the signed-in user.

The chatbot is not a diagnostic tool, does not prescribe medication, and cannot guarantee that its responses are complete or accurate. Predictions depend on user-entered records and can be less useful when history is limited or cycles vary.

## 5. Technology Stack

| Technology | Use in SheCycle |
| --- | --- |
| HTML, CSS, JavaScript | Browser document structure, styling, and application logic |
| React | Component-based frontend |
| Vite | Frontend development server and production build |
| React Router | Client-side page navigation |
| Axios | HTTP requests from the frontend to the API |
| Recharts, Lucide React | Charts and interface icons |
| Node.js | Backend JavaScript runtime |
| Express.js | REST API and middleware |
| MongoDB, Mongoose | Document database and schemas |
| JSON Web Tokens, httpOnly cookies | User sessions |
| bcryptjs | Password hashing |
| Helmet, CORS, express-rate-limit | HTTP security headers, origin policy, and request throttling |
| node-cron | Scheduled reminder checks |
| Web Push API, web-push | Optional push notifications |
| OpenAI-compatible chat-completions API | Optional server-side chatbot provider |

## 6. Main Modules

### 6.1 Authentication

Users can register, log in, inspect their current session, and log out. Passwords are hashed before storage. The server issues an httpOnly session cookie, checks session validity on protected routes, and increments a token version on logout so older sessions can be invalidated.

### 6.2 Period Record Management

A period record stores a start date, an optional end date, calculated duration, optional flow intensity, selected symptoms, and notes. The server validates input, rejects future or invalid dates, enforces a duration limit, and prevents overlapping records. Each record is queried and modified in the context of its owner.

The UI can leave the end date empty while a period is ongoing. The prediction service does not provide a next-period estimate while the latest record is still ongoing.

### 6.3 Cycle Calculation and Estimates

Cycle length is the number of calendar days between consecutive period start dates:

$$L_i = S_i - S_{i-1}$$

The summary uses up to the seven most recent valid intervals in the supported 15–60 day range. The average is rounded to a whole day:

$$\bar{L} = \operatorname{round}\left(\frac{1}{n}\sum_{i=1}^{n} L_i\right)$$

When enough completed history is available, the next date is estimated as:

$$\text{Estimated next start} = \text{Latest start date} + \bar{L}$$

The implementation uses UTC-based date-only operations to avoid local-time and daylight-saving shifts. Confidence is described as limited or moderate based on available history and cycle variability; it is not a clinical assessment. Start timing can be labelled early, around the estimate, or later by comparing a new start date to the prior estimate.

### 6.4 Notifications and Preferences

The app stores user-scoped notifications and supports read/delete actions. The scheduled job checks enabled reminder preferences daily at 09:00 UTC. Implemented notification events include an approaching estimate, a passed estimate, a sufficiently late estimate after the configured grace period, and a newly recorded period classified relative to its prior estimate. Unique per-user notification keys prevent duplicate scheduled alerts.

Users can configure whether reminders are enabled and how many days before an estimate they should be reminded. Browser notifications can be used while the app is open; Web Push requires VAPID configuration and a valid subscription. Delivery and scheduling depend on browser permission, service availability, and deployment uptime.

### 6.5 Calendar, History, and Analytics

The calendar and history show saved records and available cycle estimates. Analytics are calculated from the user's saved data and include cycle-length and period-duration summaries. The app does not generate fabricated cycle records or statistics.

### 6.6 AI Menstrual-Health Assistant

The frontend sends a question to the authenticated API. The server sends the question, selected recent chat context, and safety instructions to an optional OpenAI-compatible provider, then returns the provider's response. Period records are not included in the chatbot request. Chat history can be disabled or cleared by the user; when enabled, the server retains a bounded message history for follow-up context.

The system prompt instructs the assistant to provide general education, avoid diagnosis and prescriptions, acknowledge uncertainty, and recommend professional care for concerning symptoms. This instruction is not a guarantee that every generated response is safe or correct. AI credentials belong only in the backend environment. If the provider is not configured or is unavailable, the chat endpoint reports an error instead of fabricating an answer.

## 7. System Workflow

1. A user registers or logs in.
2. The frontend calls the Express API using Axios; protected requests include the session cookie.
3. The server validates input and stores records in MongoDB under the authenticated user's ID.
4. Cycle summaries and date estimates are calculated from that user's saved history.
5. The dashboard, calendar, and analytics display available records and estimates.
6. The scheduled job checks enabled reminder preferences and stores idempotent notifications.
7. A user may update or remove records, change settings, or ask the optional chatbot an educational question.

## 8. Database Design

The application uses MongoDB collections managed by Mongoose.

### 8.1 Users

Stores the user's name, normalized email, password hash, token version, and timestamps. Password and internal session-lock fields are not returned as public profile data.

### 8.2 Period Records

Stores `userId`, start and end dates, duration, flow intensity, symptoms, notes, and timestamps. Queries are scoped by `userId`.

### 8.3 Notifications

Stores `userId`, title, message, notification type, scheduled/created date, read status, and a unique notification key. A per-user unique index supports duplicate suppression.

### 8.4 User Settings

Stores reminder enablement and lead time, browser-notification preference, Web Push subscriptions, and whether chatbot history is enabled.

### 8.5 Chat History

Stores a user-scoped array of role/content messages and timestamps when chat history is enabled. Users can clear the saved history.

## 9. System Requirements

### Hardware

- Laptop or desktop computer.
- 4 GB RAM minimum; 8 GB recommended.
- Internet access for hosted services and optional AI responses.

### Software

- Windows, Linux, or macOS.
- Node.js 20.19+ or 22.12+ and npm 10+.
- MongoDB locally or a MongoDB Atlas database.
- Modern browser, Visual Studio Code, and Git/GitHub.
- Postman or another HTTP client for optional API testing.

See the main [README](README.md) for local setup, environment variables, and deployment instructions.

## 10. Expected Output

A working SheCycle installation provides account access; period record creation and maintenance; calculated cycle and duration summaries; estimates based on available user history; calendar and analytics views; preference-controlled notifications; and an optional, educational AI chat experience.

## 11. Testing

Automated tests cover date-only calculations, prediction behavior, cycle variability, CORS and Render proxy configuration, API authentication and ownership, period validation and duplicate retries, notifications, settings, chat behavior, and account deletion.

From the repository root:

- `npm run check` runs server syntax checks/tests and builds the client.
- `npm test --workspace client` runs client utility tests.
- `npm run test:api --workspace server` runs database-backed integration tests against an isolated test database derived from the configured MongoDB URI. Run this only when MongoDB is available.

## 12. Security and Privacy

- Passwords are hashed; session cookies are httpOnly and use secure production attributes.
- Protected data is scoped to the authenticated user and inputs are validated on the server.
- CORS uses an explicit origin allowlist; Helmet and rate limits are enabled.
- Secrets such as `JWT_SECRET`, `MONGODB_URI`, AI credentials, and VAPID private keys must remain in server environment settings, never in the frontend bundle or Git.
- The user can disable saved chat history, clear it, and request account/data deletion.
- Notifications use generic wording and predictions are estimates rather than medical claims.

## 13. Limitations

- Estimates depend on correct, sufficient user-entered history and can be less reliable for irregular cycles.
- The chatbot depends on a configured third-party provider and may be unavailable, rate-limited, or inaccurate.
- Browser and Web Push notifications require permission and compatible browser support.
- Scheduled notifications run in the API process; a sleeping or multiply scaled service may miss jobs or run duplicate jobs. A dedicated always-on worker/cron design is preferable for reliable scheduled delivery.
- Separate frontend/backend hosting origins can affect cookie behavior. Custom domains under the same site are recommended for the most reliable authentication across browsers.
- The application does not diagnose conditions or replace professional medical care.

## 14. Future Enhancements

Potential extensions include a native mobile application, additional accessible language options, exportable user-controlled reports, more notification channels, richer symptom history, and independently evaluated prediction methods. Any future analytics should continue to distinguish estimates from medical advice.

## 15. Conclusion

SheCycle combines private menstrual record keeping, date-aware cycle summaries, reminders, and optional AI-supported education in a full-stack web application. Its estimates are based on saved user data and clearly remain estimates. The system is designed to support—not replace—personal judgment and professional healthcare.
