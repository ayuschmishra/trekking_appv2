from celery import Celery
from celery.schedules import crontab

# Import the Flask app so Celery tasks can use its configuration and database.
from app import app


# Create the Celery application.
celery = Celery(
    "trekapp",
    broker=app.config["CELERY_BROKER_URL"],
    backend=app.config["CELERY_RESULT_BACKEND"],
    include=["jobs.tasks"]
)


# Give every Celery task access to Flask's application context.
class FlaskContextTask(celery.Task):

    def __call__(self, *args, **kwargs):
        with app.app_context():
            return self.run(*args, **kwargs)


# Make this the default task class for our Celery application.
celery.Task = FlaskContextTask


# Configure scheduled background jobs.
celery.conf.beat_schedule = {

    # Send booking reminders every day at 6 PM.
    "daily-reminder": {
        "task": "jobs.tasks.daily_reminder",
        "schedule": crontab(hour=18, minute=0),
    },

    # Send the monthly report on the 1st of every month at 9 AM.
    "monthly-report": {
        "task": "jobs.tasks.monthly_report",
        "schedule": crontab(day_of_month=1, hour=9, minute=0),
    },
}


# Use Indian Standard Time for scheduled jobs.
celery.conf.timezone = "Asia/Kolkata"
