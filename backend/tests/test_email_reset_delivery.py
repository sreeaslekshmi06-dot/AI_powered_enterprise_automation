import os
import sys
import unittest
from unittest.mock import patch, MagicMock

# Ensure backend root is on sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from app import create_app
from models import db, User


class TestDynamicEmailResetDelivery(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app()
        cls.app.config['TESTING'] = True
        cls.client = cls.app.test_client()

        with cls.app.app_context():
            db.create_all()
            # Ensure Test User A exists
            if not User.query.filter_by(email="test_user_a@enterprise.com").first():
                user_a = User(
                    username="user_a",
                    email="test_user_a@enterprise.com",
                    role="employee",
                    password_hash="mock_hash_a"
                )
                db.session.add(user_a)

            # Ensure Test User B exists
            if not User.query.filter_by(email="test_user_b@company.org").first():
                user_b = User(
                    username="user_b",
                    email="test_user_b@company.org",
                    role="manager",
                    password_hash="mock_hash_b"
                )
                db.session.add(user_b)

            db.session.commit()

    @patch('smtplib.SMTP')
    def test_01_dynamic_recipient_for_account_a(self, mock_smtp_cls):
        """Test A: Password reset requested for User A sends email strictly to User A's address."""
        mock_server = MagicMock()
        mock_smtp_cls.return_value.__enter__.return_value = mock_server

        resp = self.client.post('/api/auth/forgot-password', json={
            'email': 'test_user_a@enterprise.com'
        })
        self.assertEqual(resp.status_code, 200)
        self.assertTrue(resp.json['success'])
        self.assertIn("If an account exists for this email, a password reset link has been sent.", resp.json['message'])

        # Verify SMTP sendmail was called
        mock_server.sendmail.assert_called_once()
        sender_arg, recipient_arg, raw_msg = mock_server.sendmail.call_args[0]

        # Assert dynamic recipient is Account A
        self.assertEqual(recipient_arg, "test_user_a@enterprise.com")
        # Assert sender is the configured SMTP_USER from environment
        import os
        expected_sender = os.getenv('SMTP_USER', '').strip()
        self.assertEqual(sender_arg, expected_sender)

        # Assert Subject and Content
        self.assertIn("Subject: InquireAI Password Reset", raw_msg)
        self.assertIn("To: test_user_a@enterprise.com", raw_msg)
        self.assertIn("A password reset was requested for your InquireAI account.", raw_msg)
        self.assertNotIn("PasswordA123!", raw_msg)  # NEVER leaks password

    @patch('smtplib.SMTP')
    def test_02_dynamic_recipient_for_account_b(self, mock_smtp_cls):
        """Test B: Password reset requested for User B sends email strictly to User B's address."""
        mock_server = MagicMock()
        mock_smtp_cls.return_value.__enter__.return_value = mock_server

        resp = self.client.post('/api/auth/forgot-password', json={
            'email': 'test_user_b@company.org'
        })
        self.assertEqual(resp.status_code, 200)
        self.assertTrue(resp.json['success'])

        mock_server.sendmail.assert_called_once()
        sender_arg, recipient_arg, raw_msg = mock_server.sendmail.call_args[0]

        # Assert dynamic recipient changed to Account B
        self.assertEqual(recipient_arg, "test_user_b@company.org")
        self.assertIn("To: test_user_b@company.org", raw_msg)

    @patch('smtplib.SMTP')
    def test_03_non_existent_account_generic_security_response(self, mock_smtp_cls):
        """Security: Non-existent email returns generic message without sending email."""
        mock_server = MagicMock()
        mock_smtp_cls.return_value.__enter__.return_value = mock_server

        resp = self.client.post('/api/auth/forgot-password', json={
            'email': 'non_existent_user_9999@random.com'
        })
        self.assertEqual(resp.status_code, 200)
        self.assertTrue(resp.json['success'])
        self.assertIn("If an account exists for this email, a password reset link has been sent.", resp.json['message'])

        # sendmail should NOT be called for non-existent users
        mock_server.sendmail.assert_not_called()

    def test_04_invalid_email_format_validation(self):
        """Validation: Invalid email formats are rejected cleanly with 400."""
        resp = self.client.post('/api/auth/forgot-password', json={
            'email': 'invalid-email-no-at-sign'
        })
        self.assertEqual(resp.status_code, 400)
        self.assertIn("valid email address", resp.json.get('error', '').lower())


if __name__ == '__main__':
    unittest.main()
