# Minerva blueprint

Stopped here on 31 Oct 2026. Branch: `feature/postgres-full-persistence`.

Minerva presents a PDF textbook one sentence at a time. The point of this branch is that a course survives a reload, and the same person can continue it from the PC or the phone.

## Done

- Native Postgres, not a container. Backend reads `backend/.env` (`DATABASE_URL`). That file is gitignored.
- Schema is applied on server start from `backend/db/schema.sql`.
- Upload a PDF. Text is split into sentences and stored. The original PDF bytes are not stored.
- Reload keeps the courses. Open a course and the message history is there, with timestamps.
- `present`, `pause`, and `resume` stream sentences and save the sentence index.
- Delete a course. That removes its sentences, progress, and messages.
- One profile, looked up by name. Type the same name on the phone and the PC and both use the same profile row. Nothing is seeded. There is no built-in "chester" row and no progress count of 2.
- Messages for a course are shared. Phone and PC see the same thread.
- Multi toggle is saved in `client_settings` for that profile.
- Phone layout: chat list and the open chat are separate screens. **Chats** goes back to the list.
- `npm run start:pan` on both apps listens for other devices on the LAN.
- `package-lock.json` and `angular.json` are gitignored. `angular.json` still has to exist on disk or `ng serve` will not start.

## Tables

| Table | What it is |
|---|---|
| `profiles` | `id`, `name`. Empty until a name is typed in the app. |
| `courses` | One row per uploaded PDF. `metadata` is JSONB, currently unused. |
| `sentences` | The split text, in order. |
| `progress` | One row per profile + course. `current_index` is the sentence you are on. Not a count of courses. |
| `messages` | Chat lines for a course: user commands, sentences, pause/resume. `created_at` is the timestamp. |
| `client_settings` | `multi_mode` for that profile. |

`progress.client_id` and `messages.client_id` hold the profile id. Older rows may still say `shared`.

## Not done

- Vectors. The column is not created yet. Later, quiz questions should be ranked by how important a sentence is at the time of the course.
- Quiz.
- Storing the PDF file itself (object storage). Only the extracted sentences are kept.
- A real login. The profile is a shared name, not an account.
- Merging this branch into `dev`.

## Run

Postgres must already be running locally, database `minerva`.

```bash
# backend/.env
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/minerva
```

```bash
cd backend && npm run start:pan
cd frontend && npm run start:pan
```

PC: `http://localhost:4200`. Phone, same Wi-Fi: `http://<PC-LAN-IP>:4200`. Backend is port 3000.
