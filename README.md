# Trekking Management Application V2

A web app for managing treks, built for the Modern Application Development II (MAD-II) course project, Sept 2026 term.

## What it does

Trekking groups usually run on spreadsheets and phone calls, which falls apart fast once you have multiple treks, staff, and bookings to juggle. This app puts all of that in one place with three roles:

- **Admin** - the single pre-existing superuser, created programmatically. Creates, updates and removes treks, adds staff and assigns them to treks, approves treks that staff request, searches users, staff and treks, blacklists accounts, and sees totals, recent bookings and treks by difficulty on the dashboard.
- **Trek Staff** - created by the admin (no self-registration). They manage only their assigned treks: update slots, open or close a trek, mark it started or completed, request a new trek, see who has booked, and mark each booking's payment as paid or pending.
- **User (Trekker)** - register, log in, edit their profile, browse open treks, search or filter by difficulty, location and duration, book a trek, cancel a booking, and check their booking history.

The app also handles the annoying edge cases: no overbooking past available slots, no duplicate bookings, and bookings only allowed while a trek is open.

## Background jobs

- **Daily reminders** - users get an email before an upcoming trek, with the start date and instructions.
- **Monthly report** - on the 1st of every month, the admin is emailed an HTML report of treks conducted, users who took part, and the most popular treks.
- **CSV export** - users export their bookings from the dashboard. It runs as a background job and emails them the file when it is ready.

## Tech stack

- Flask (REST API backend) + Flask-JWT-Extended (login)
- VueJS + Bootstrap (frontend)
- SQLite (database, created programmatically)
- Redis (caching)
- Celery + Redis (background and scheduled jobs)
