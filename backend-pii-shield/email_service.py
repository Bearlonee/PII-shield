"""
Email service for sending password reset emails
"""
import os
import sys
import signal
from flask import Flask
from flask_mail import Mail, Message
from typing import Optional

# Global mail instance (will be initialized in app.py)
mail = Mail()


def init_mail(app: Flask):
    """Initialize Flask-Mail with app configuration"""
    app.config['MAIL_SERVER'] = os.getenv('MAIL_SERVER', 'smtp.gmail.com')
    app.config['MAIL_PORT'] = int(os.getenv('MAIL_PORT', '587'))
    app.config['MAIL_USE_TLS'] = os.getenv('MAIL_USE_TLS', 'true').lower() == 'true'
    app.config['MAIL_USE_SSL'] = os.getenv('MAIL_USE_SSL', 'false').lower() == 'true'
    app.config['MAIL_USERNAME'] = os.getenv('MAIL_USERNAME', '')
    app.config['MAIL_PASSWORD'] = os.getenv('MAIL_PASSWORD', '')
    app.config['MAIL_DEFAULT_SENDER'] = os.getenv('MAIL_DEFAULT_SENDER', app.config.get('MAIL_USERNAME', ''))
    # Prevent long hangs on SMTP connect/send (important on free hosting / flaky networks)
    # Flask-Mail supports MAIL_TIMEOUT (seconds)
    app.config['MAIL_TIMEOUT'] = int(os.getenv('MAIL_TIMEOUT', '10'))
    
    mail.init_app(app)


def send_password_reset_email(
    recipient_email: str,
    reset_link: str
) -> bool:
    """
    Send password reset email to user
    
    Args:
        recipient_email: Email address of the user
        reset_link: The password reset link with token
    
    Returns:
        True if email sent successfully, False otherwise
    
    Note: This function must be called within a Flask application context
    """
    from flask import current_app
    
    # Check if email is configured
    mail_username = current_app.config.get('MAIL_USERNAME')
    mail_password = current_app.config.get('MAIL_PASSWORD')
    
    print(f"[EMAIL] Checking configuration...")
    print(f"[EMAIL] MAIL_USERNAME: {mail_username if mail_username else 'NOT SET'}")
    print(f"[EMAIL] MAIL_PASSWORD: {'SET' if mail_password else 'NOT SET'}")
    
    if not mail_username or not mail_password:
        print("[EMAIL] [ERROR] Email not configured. Set MAIL_USERNAME and MAIL_PASSWORD in .env file.")
        print(f"[EMAIL] Would send reset link to {recipient_email}: {reset_link}")
        return False
    
    try:
        subject = "Password Reset Request - PII Shield"
        
        # HTML email template
        html_body = f"""
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <style>
                body {{
                    font-family: Arial, sans-serif;
                    line-height: 1.6;
                    color: #333;
                    max-width: 600px;
                    margin: 0 auto;
                    padding: 20px;
                }}
                .container {{
                    background-color: #f9f9f9;
                    border-radius: 8px;
                    padding: 30px;
                    border: 1px solid #e0e0e0;
                }}
                .header {{
                    text-align: center;
                    margin-bottom: 30px;
                }}
                .header h1 {{
                    color: #2563eb;
                    margin: 0;
                }}
                .content {{
                    background-color: white;
                    padding: 20px;
                    border-radius: 6px;
                    margin-bottom: 20px;
                }}
                .button {{
                    display: inline-block;
                    padding: 12px 24px;
                    background-color: #2563eb;
                    color: white;
                    text-decoration: none;
                    border-radius: 6px;
                    margin: 20px 0;
                    font-weight: bold;
                }}
                .button:hover {{
                    background-color: #1d4ed8;
                }}
                .footer {{
                    text-align: center;
                    color: #666;
                    font-size: 12px;
                    margin-top: 30px;
                }}
                .warning {{
                    background-color: #fef3c7;
                    border-left: 4px solid #f59e0b;
                    padding: 12px;
                    margin: 20px 0;
                    border-radius: 4px;
                }}
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1>🔒 PII Shield</h1>
                </div>
                
                <div class="content">
                    <h2>Password Reset Request</h2>
                    <p>Hello,</p>
                    <p>We received a request to reset your password for your PII Shield account.</p>
                    <p>Click the button below to reset your password:</p>
                    
                    <div style="text-align: center;">
                        <a href="{reset_link}" class="button">Reset Password</a>
                    </div>
                    
                    <p>Or copy and paste this link into your browser:</p>
                    <p style="word-break: break-all; color: #2563eb;">{reset_link}</p>
                    
                    <div class="warning">
                        <strong>⚠️ Important:</strong> This link will expire in 15 minutes. 
                        If you didn't request this password reset, please ignore this email.
                    </div>
                </div>
                
                <div class="footer">
                    <p>This is an automated message. Please do not reply to this email.</p>
                    <p>&copy; 2025 PII Shield. All rights reserved.</p>
                </div>
            </div>
        </body>
        </html>
        """
        
        # Plain text version (fallback)
        text_body = f"""
Password Reset Request - PII Shield

Hello,

We received a request to reset your password for your PII Shield account.

Click the link below to reset your password:
{reset_link}

This link will expire in 15 minutes.

If you didn't request this password reset, please ignore this email.

---
This is an automated message. Please do not reply to this email.
© 2025 PII Shield. All rights reserved.
        """
        
        msg = Message(
            subject=subject,
            recipients=[recipient_email],
            html=html_body,
            body=text_body
        )
        
        print(f"[EMAIL] Attempting to send email via SMTP...")
        print(f"[EMAIL] SMTP Server: {current_app.config.get('MAIL_SERVER')}")
        print(f"[EMAIL] SMTP Port: {current_app.config.get('MAIL_PORT')}")
        print(f"[EMAIL] Using TLS: {current_app.config.get('MAIL_USE_TLS')}")
        print(f"[EMAIL] Sender: {current_app.config.get('MAIL_DEFAULT_SENDER')}")
        print(f"[EMAIL] Recipient: {recipient_email}")
        sys.stdout.flush()  # Ensure logs are flushed
        
        # Send email with timeout protection
        mail_timeout = current_app.config.get('MAIL_TIMEOUT', 10)
        print(f"[EMAIL] Sending email (timeout: {mail_timeout}s)...")
        sys.stdout.flush()
        
        mail.send(msg)
        
        print(f"[EMAIL] [SUCCESS] Password reset email sent successfully to {recipient_email}")
        print(f"[EMAIL] Email should arrive within a few seconds. Check inbox and spam folder.")
        sys.stdout.flush()
        return True
        
    except Exception as e:
        print(f"[EMAIL] [FAILED] Failed to send email to {recipient_email}")
        print(f"[EMAIL] Error type: {type(e).__name__}")
        print(f"[EMAIL] Error message: {str(e)}")
        import traceback
        print("[EMAIL] Full traceback:")
        traceback.print_exc()
        sys.stdout.flush()  # Ensure error logs are flushed
        return False

