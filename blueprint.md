# Minerva Dev Blueprint

**Date:** 31 October 2026

Minerva presents a PDF textbook one sentence at a time. Postgres is the store, so a course can run across a day and still be there after a reload, on the PC or the phone.

This is the state of `dev` after the persistence work was merged.

## Done

- Native Postgres. Backend reads `backend/.env` (`DATABASE_URL`). That file is gitignored. `package-lock.json` is gitignored. `angular.json` is tracked. `ng serve` needs it.
- Schema is applied on server start from `backend/db/schema.sql`.
- Upload a PDF. The text is split into sentences and stored. The original PDF file is not stored.
- Reload keeps the courses. Opening a course loads its messages, with timestamps.
- `present`, `pause`, and `resume` stream sentences and save the sentence index.
- Delete a course. That removes its sentences, progress, and messages.
- A profile is a name. The same name on the phone and the PC is the same row. Nothing is seeded.
- Messages for a course are shared, so both devices see the same thread.
- The multi toggle is saved in `client_settings` for that profile.
- On a phone, the chat list and the open chat are separate screens. **Chats** goes back to the list.
- `npm run start:pan` in `backend` and `frontend` listens on the LAN.

## Tables

| Table | What it is |
|---|---|
| `profiles` | `id`, `name`. Empty until a name is typed in the app. |
| `courses` | One row per uploaded PDF. `metadata` is JSONB and unused. |
| `sentences` | The split text, in order. |
| `progress` | One row per profile and course. `current_index` is the sentence you are on. |
| `messages` | Chat lines for a course. `created_at` is the timestamp. |
| `client_settings` | `multi_mode` for that profile. |

`progress.client_id` and `messages.client_id` hold the profile id. Older rows may still say `shared`.

## Not done

- Vectors. No vector column yet. Later, quiz questions should be ranked by how important a sentence is at that point in the course.
- Quiz.
- Storing the PDF file itself.
- A real login. A profile is only a shared name.

## Run

Postgres must already be running, database `minerva`.

```bash
# backend/.env
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/minerva
```

```bash
cd backend && npm run start:pan
cd frontend && npm run start:pan
```

PC: `http://localhost:4200`. Phone, same Wi-Fi: `http://<PC-LAN-IP>:4200`. Backend is port 3000.
