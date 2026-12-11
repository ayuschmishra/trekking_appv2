
import os
import csv

from datetime import date, datetime, timedelta
from html import escape

from sqlalchemy import func
from flask import current_app

from extensions import db
from jobs.celery_app import celery
from jobs.mailer import send_email
from models import User, Booking, Trek


# ---------------------------------------------------------
# TASK 1: Export a user's booking history as a CSV file.
# ---------------------------------------------------------

@celery.task
def export_csv(user_id):

    # Find the user who requested the export.
    user = db.session.get(User, user_id)

    if not user:
        raise ValueError("User not found")

    # Get all bookings belonging to this user.
    bookings = Booking.query.filter_by(user_id=user_id).all()

    # Get the folder where CSV files will be saved.
    export_folder = current_app.config["EXPORT_FOLDER"]

    # Create the folder if it does not already exist.
    os.makedirs(export_folder, exist_ok=True)

    # Create a separate CSV filename for each user.
    filename = f"history_{user_id}.csv"
    file_path = os.path.join(export_folder, filename)

    # Write the booking history into the CSV file.
    with open(file_path, "w", newline="", encoding="utf-8") as file:

        writer = csv.writer(file)

        # Write the column headings.
        writer.writerow([
            "User ID",
            "Trek Name",
            "Location",
            "Booking Status",
            "Start Date",
            "End Date"
        ])

        # Write one row for every booking.
        for booking in bookings:

            writer.writerow([
                booking.user_id,
                booking.trek.name,
                booking.trek.location,
                booking.status,
                booking.trek.start_date,
                booking.trek.end_date
            ])

    # Email the user when the export is ready.
    if user.email:
        send_email(
            user.email,
            "Your booking history export is ready",
            f"""
            <h2>Your export is ready!</h2>
            <p>Your booking history CSV file has been generated successfully.</p>
            <p>Filename: {filename}</p>
            <p>Please find the attached file.</p>
            """,
            attachment_path=file_path
        )

    # Return the generated filename.
    return filename


# ---------------------------------------------------------
# TASK 2: Send reminders for treks starting tomorrow.
# ---------------------------------------------------------

@celery.task
def daily_reminder():

    # Calculate tomorrow's date.
    tomorrow = date.today() + timedelta(days=1)

    # Find bookings that are active and have a trek starting tomorrow.
    bookings = (
        Booking.query
        .join(Booking.trek)
        .filter(
            Booking.status == "Booked",
            Trek.start_date == tomorrow
        )
        .all()
    )

    # Count the number of reminder emails sent.
    sent_count = 0

    # Send a reminder email to each eligible user.
    for booking in bookings:

        user = booking.user
        trek = booking.trek

        # Skip users who do not have an email address.
        if not user.email:
            continue

        # Send the trek reminder.
        send_email(
            user.email,
            "Reminder: Your trek starts tomorrow!",
            f"""
            <h2>Your trek is tomorrow!</h2>
            <p>Hello {escape(user.name or user.username)},</p>
            <p>Your trek <b>{escape(trek.name)}</b> at {escape(trek.location)}
            starts on {trek.start_date}.</p>
            <p>Please remember to carry your ID and reach by 6 AM.</p>
            <p>Have a great trek!</p>
            """
        )

        sent_count += 1

    # Return the number of reminder emails sent.
    return sent_count


# ---------------------------------------------------------
# TASK 3: Generate and email the monthly admin report.
# ---------------------------------------------------------

@celery.task
def monthly_report():

    # Find the first day of the current month.
    today = date.today()
    this_month_start = today.replace(day=1)

    # Calculate the first day of the previous month.
    last_month_start = (
        this_month_start - timedelta(days=1)
    ).replace(day=1)

    # Convert dates into datetime values for database filtering.
    start_date = datetime.combine(last_month_start, datetime.min.time())
    end_date = datetime.combine(this_month_start, datetime.min.time())

    # Get bookings created during the previous calendar month.
    last_month_bookings = Booking.query.filter(
        Booking.booking_date >= start_date,
        Booking.booking_date < end_date
    )

    # Count distinct treks completed through bookings last month.
    completed_treks = (
        last_month_bookings
        .filter(Booking.status == "Completed")
        .with_entities(func.count(func.distinct(Booking.trek_id)))
        .scalar()
    )

    # Count distinct users who completed treks last month.
    people_participated = (
        last_month_bookings
        .filter(Booking.status == "Completed")
        .with_entities(func.count(func.distinct(Booking.user_id)))
        .scalar()
    )

    # Find the most popular treks based on last month's bookings.
    popular_treks = (
        db.session.query(
            Trek.name,
            Trek.location,
            func.count(Booking.id).label("booking_count")
        )
        .join(Booking, Booking.trek_id == Trek.id)
        .filter(
            Booking.booking_date >= start_date,
            Booking.booking_date < end_date,
            Booking.status != "Cancelled"
        )
        .group_by(Trek.id, Trek.name, Trek.location)
        .order_by(func.count(Booking.id).desc())
        .limit(10)
        .all()
    )

    # Build the HTML table for the popular treks.
    table_rows = ""

    for trek in popular_treks:
        table_rows += f"""
        <tr>
            <td>{escape(trek.name or "")}</td>
            <td>{escape(trek.location or "")}</td>
            <td>{trek.booking_count}</td>
        </tr>
        """

    # Show a message if there were no bookings last month.
    if not table_rows:
        table_rows = """
        <tr>
            <td colspan="3">No bookings found last month.</td>
        </tr>
        """

    # Build the complete monthly report email.
    html = f"""
    <h2>TrekApp Monthly Report</h2>

    <h3>Report Period: {last_month_start} to {this_month_start}</h3>

    <h3>Monthly Summary</h3>
    <p>Completed treks: {completed_treks or 0}</p>
    <p>People who participated: {people_participated or 0}</p>

    <h3>Top 10 Popular Treks</h3>

    <table border="1" cellpadding="8" cellspacing="0">
        <tr>
            <th>Trek Name</th>
            <th>Location</th>
            <th>Bookings</th>
        </tr>
        {table_rows}
    </table>
    """

    # Send the report to the admin.
    admin_email = current_app.config["ADMIN_EMAIL"]

    send_email(
        admin_email,
        "TrekApp Monthly Report",
        html
    )

    # Return a short summary after sending the report.
    return {
        "completed_treks": completed_treks or 0,
        "people_participated": people_participated or 0,
        "popular_treks_count": len(popular_treks)
    }
