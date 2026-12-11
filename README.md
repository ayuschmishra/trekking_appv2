# Trekking Management Application V2

A web app for managing treks, built for the Modern Application Development II (MAD-II) course project, Sept 2026 term.

## What it does

Trekking groups usually run on spreadsheets and phone calls, which falls apart fast once you have multiple treks, staff, and bookings to juggle. This app puts all of that in one place with three roles:

- **Admin** - the single pre-existing superuser, created programmatically. Creates, updates and removes trek routes, adds staff and assigns them to treks, searches and manages users, staff and treks, deactivates or blacklists accounts, and sees totals, bookings and statistics on the dashboard.
- **Trek Staff** - created by the admin (no self-registration). They manage only their assigned treks: update available slots, open or close a trek, mark it started or completed, and see who's registered.
- **User (Trekker)** - register, log in, edit their profile, browse open treks, search or filter by difficulty, location and duration, book a trek, and track booking status and trekking history.

The app also handles the annoying edge cases: no overbooking past available slots, no duplicate bookings, and bookings only allowed while a trek is open.

## Background jobs

- **Daily reminders** - users get a reminder before an upcoming trek, with the start date and instructions.
- **Monthly report** - on the 1st of every month, the admin is emailed an HTML report covering treks conducted, users who took part, and the most popular treks.
- **CSV export** - users trigger an export of their bookings from the dashboard. It runs as a batch job and alerts them when the file is ready.

## Performance

Frequently accessed trek data is cached in Redis with expiry, so API responses stay fast.

## Tech stack

- Flask (REST API backend)
- VueJS (frontend UI)
- Bootstrap (styling)
- SQLite (database, created programmatically)
- Redis (caching)
- Celery + Redis (background and scheduled jobs)

## How to run (Windows)

You need Python 3 and Redis running on `localhost:6379`.

```
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt

cd backend
python init_db.py      # creates the database and the admin (admin / admin123)
python seed_data.py    # optional: demo staff, users and treks (password = username + "123")
python app.py          # open http://127.0.0.1:5000
```

Background jobs (each in its own terminal, inside `backend`):

```
celery -A jobs.celery_app:celery worker --loglevel=info --pool=solo
celery -A jobs.celery_app:celery beat --loglevel=info
```

Emails: copy `backend/mail_secret_example.py` to `backend/mail_secret.py` and fill in a Gmail address and app password. That file is in `.gitignore`, so it never goes to GitHub. Without it the app still runs; only the emails are off.
