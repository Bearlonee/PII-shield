"""
Email service for sending password reset emails
Supports both SMTP (Gmail) and Resend API (recommended for production)
"""
import os
import sys
import socket
import smtplib
from flask import Flask
from flask_mail import Mail, Message
from typing import Optional

# Global mail instance (will be initialized in app.py)
mail = Mail()

# Try to import Resend (optional - only needed if using Resend API)
# We'll try importing it when needed instead of at module level
RESEND_AVAILABLE = None  # Will be checked dynamically


def init_mail(app: Flask):
    """Initialize Flask-Mail with app configuration"""
    app.config['MAIL_SERVER'] = os.getenv('MAIL_SERVER', 'smtp.gmail.com')
    app.config['MAIL_PORT'] = int(os.getenv('MAIL_PORT', '587'))
    app.config['MAIL_USE_TLS'] = os.getenv('MAIL_USE_TLS', 'true').lower() == 'true'
    app.config['MAIL_USE_SSL'] = os.getenv('MAIL_USE_SSL', 'false').lower() == 'true'
    app.config['MAIL_USERNAME'] = os.getenv('MAIL_USERNAME', '')
    app.config['MAIL_PASSWORD'] = os.getenv('MAIL_PASSWORD', '')
    app.config['MAIL_DEFAULT_SENDER'] = os.getenv('MAIL_DEFAULT_SENDER', app.config.get('MAIL_USERNAME', ''))
    app.config['MAIL_TIMEOUT'] = int(os.getenv('MAIL_TIMEOUT', '10'))
    
    # Resend API configuration (optional - preferred for production)
    app.config['RESEND_API_KEY'] = os.getenv('RESEND_API_KEY', '')
    app.config['RESEND_FROM_EMAIL'] = os.getenv('RESEND_FROM_EMAIL', 'noreply@yourdomain.com')
    
    mail.init_app(app)


def send_password_reset_email(
    recipient_email: str,
    reset_link: str
) -> bool:
    """
    Send password reset email to user
    Uses Resend API if configured, otherwise falls back to SMTP
    
    Args:
        recipient_email: Email address of the user
        reset_link: The password reset link with token
    
    Returns:
        True if email sent successfully, False otherwise
    
    Note: This function must be called within a Flask application context
    """
    from flask import current_app
    
    # Check for Resend API key first (preferred method)
    resend_api_key = current_app.config.get('RESEND_API_KEY', '').strip()
    print(f"[EMAIL] Checking email service configuration...")
    print(f"[EMAIL] RESEND_API_KEY: {'SET (length: ' + str(len(resend_api_key)) + ')' if resend_api_key else 'NOT SET'}")
    sys.stdout.flush()
    
    # Use Resend API via HTTP if API key is set (no package import needed)
    if resend_api_key and len(resend_api_key) > 0:
        print(f"[EMAIL] Using Resend API (HTTP method)")
        sys.stdout.flush()
        return _send_via_resend(recipient_email, reset_link, resend_api_key, current_app)
    
    # Fall back to SMTP
    if not resend_api_key:
        print(f"[EMAIL] RESEND_API_KEY not set, using SMTP")
    sys.stdout.flush()
    return _send_via_smtp(recipient_email, reset_link, current_app)


def _send_via_resend(recipient_email: str, reset_link: str, api_key: str, app) -> bool:
    """Send email using Resend API via HTTP requests (works without resend package)"""
    try:
        import requests
        
        from_email = app.config.get('RESEND_FROM_EMAIL', 'onboarding@resend.dev')
        
        subject = "Password Reset Request - PII Shield"
        
        html_body = _get_html_template(reset_link)
        text_body = _get_text_template(reset_link)
        
        print(f"[EMAIL] Sending via Resend API (HTTP)...")
        print(f"[EMAIL] From: {from_email}")
        print(f"[EMAIL] To: {recipient_email}")
        sys.stdout.flush()
        
        # Call Resend API directly via HTTP
        url = "https://api.resend.com/emails"
        headers = {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json"
        }
        payload = {
            "from": from_email,
            "to": [recipient_email],
            "subject": subject,
            "html": html_body,
            "text": text_body,
        }
        
        response = requests.post(url, json=payload, headers=headers, timeout=10)
        
        if response.status_code == 200:
            result = response.json()
            email_id = result.get('id', 'N/A')
            print(f"[EMAIL] [SUCCESS] Email sent via Resend to {recipient_email}")
            print(f"[EMAIL] Resend email ID: {email_id}")
            sys.stdout.flush()
            return True
        else:
            print(f"[EMAIL] [FAILED] Resend API returned status {response.status_code}")
            print(f"[EMAIL] Response: {response.text}")
            sys.stdout.flush()
            return False
        
    except Exception as e:
        print(f"[EMAIL] [FAILED] Resend API error: {str(e)}")
        print(f"[EMAIL] Error type: {type(e).__name__}")
        import traceback
        print(f"[EMAIL] Full traceback:\n{traceback.format_exc()}")
        sys.stdout.flush()
        return False


def _send_via_smtp(recipient_email: str, reset_link: str, app) -> bool:
    """Send email using SMTP (Gmail, etc.)"""
    mail_username = app.config.get('MAIL_USERNAME')
    mail_password = app.config.get('MAIL_PASSWORD')
    
    print(f"[EMAIL] Checking SMTP configuration...")
    print(f"[EMAIL] MAIL_USERNAME: {mail_username if mail_username else 'NOT SET'}")
    print(f"[EMAIL] MAIL_PASSWORD: {'SET' if mail_password else 'NOT SET'}")
    
    if not mail_username or not mail_password:
        print("[EMAIL] [ERROR] SMTP not configured. Set MAIL_USERNAME and MAIL_PASSWORD, or use RESEND_API_KEY.")
        return False
    
    try:
        subject = "Password Reset Request - PII Shield"
        html_body = _get_html_template(reset_link)
        text_body = _get_text_template(reset_link)
        
        msg = Message(
            subject=subject,
            recipients=[recipient_email],
            html=html_body,
            body=text_body
        )
        
        print(f"[EMAIL] Attempting to send email via SMTP...")
        print(f"[EMAIL] SMTP Server: {app.config.get('MAIL_SERVER')}")
        print(f"[EMAIL] SMTP Port: {app.config.get('MAIL_PORT')}")
        print(f"[EMAIL] Using TLS: {app.config.get('MAIL_USE_TLS')}")
        print(f"[EMAIL] Sender: {app.config.get('MAIL_DEFAULT_SENDER')}")
        print(f"[EMAIL] Recipient: {recipient_email}")
        sys.stdout.flush()
        
        mail_timeout = app.config.get('MAIL_TIMEOUT', 10)
        print(f"[EMAIL] Sending email via smtplib (timeout: {mail_timeout}s)...")
        sys.stdout.flush()
        
        socket.setdefaulttimeout(mail_timeout)
        
        smtp_server = app.config.get('MAIL_SERVER', 'smtp.gmail.com')
        smtp_port = app.config.get('MAIL_PORT', 587)
        use_tls = app.config.get('MAIL_USE_TLS', True)
        use_ssl = app.config.get('MAIL_USE_SSL', False)
        smtp_username = app.config.get('MAIL_USERNAME')
        smtp_password = app.config.get('MAIL_PASSWORD')
        
        print(f"[EMAIL] Connecting to {smtp_server}:{smtp_port}...")
        sys.stdout.flush()
        
        if use_ssl:
            server = smtplib.SMTP_SSL(smtp_server, smtp_port, timeout=mail_timeout)
        else:
            server = smtplib.SMTP(smtp_server, smtp_port, timeout=mail_timeout)
        
        try:
            if use_tls and not use_ssl:
                print(f"[EMAIL] Starting TLS...")
                sys.stdout.flush()
                server.starttls()
            
            print(f"[EMAIL] Logging in...")
            sys.stdout.flush()
            server.login(smtp_username, smtp_password)
            
            print(f"[EMAIL] Sending message...")
            sys.stdout.flush()
            
            from email.utils import formataddr
            from_addr = formataddr((None, app.config.get('MAIL_DEFAULT_SENDER', smtp_username)))
            
            server.sendmail(
                from_addr,
                [recipient_email],
                msg.as_string()
            )
            
            print(f"[EMAIL] [SUCCESS] Password reset email sent successfully to {recipient_email}")
            print(f"[EMAIL] Email should arrive within a few seconds. Check inbox and spam folder.")
            sys.stdout.flush()
            return True
            
        finally:
            try:
                server.quit()
            except:
                pass
        
    except Exception as e:
        print(f"[EMAIL] [FAILED] Failed to send email to {recipient_email}")
        print(f"[EMAIL] Error type: {type(e).__name__}")
        print(f"[EMAIL] Error message: {str(e)}")
        import traceback
        print("[EMAIL] Full traceback:")
        traceback.print_exc()
        sys.stdout.flush()
        return False


def _get_html_template(reset_link: str) -> str:
    """Get HTML email template"""
    return f"""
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


def _get_text_template(reset_link: str) -> str:
    """Get plain text email template"""
    return f"""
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
