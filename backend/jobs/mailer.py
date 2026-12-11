
import os
import smtplib

from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from email.mime.application import MIMEApplication

from flask import current_app


def send_email(to, subject, html, attachment_path=None):

    # Read email settings from Flask's config.py.
    mail_server = current_app.config["MAIL_SERVER"]
    mail_port = current_app.config["MAIL_PORT"]
    sender = current_app.config["MAIL_SENDER"]

    # Create a multipart email.
    message = MIMEMultipart()
    message["Subject"] = subject
    message["From"] = sender
    message["To"] = to

    # Add the HTML email body.
    message.attach(MIMEText(html, "html"))

    # Attach a file if a file path is provided.
    if attachment_path:

        with open(attachment_path, "rb") as file:
            attachment = MIMEApplication(
                file.read(),
                _subtype="csv"
            )

        # Set the attachment filename.
        filename = os.path.basename(attachment_path)

        attachment.add_header(
            "Content-Disposition",
            "attachment",
            filename=filename
        )

        message.attach(attachment)

    # Connect to Gmail and send the email.
    with smtplib.SMTP(mail_server, mail_port) as server:

        server.starttls()

        server.login(
            current_app.config["MAIL_USERNAME"],
            current_app.config["MAIL_PASSWORD"]
        )

        server.sendmail(
            sender,
            to,
            message.as_string()
        )
