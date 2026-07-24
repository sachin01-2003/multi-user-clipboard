from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase
from django.contrib.auth import get_user_model

User = get_user_model()


class AuthenticationAPITests(APITestCase):

    def setUp(self):
        self.register_url = reverse('accounts:register')
        self.login_url = reverse('accounts:login')
        self.me_url = reverse('accounts:me')

        self.user_a_data = {
            'username': 'user_a',
            'email': 'usera@example.com',
            'password': 'Password123'
        }

        self.user_b_data = {
            'username': 'user_b',
            'email': 'userb@example.com',
            'password': 'Password123'
        }

    def test_user_a_flow(self):
        # 1. Register User A
        reg_resp = self.client.post(self.register_url, self.user_a_data, format='json')
        self.assertEqual(reg_resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(reg_resp.data['username'], 'user_a')
        self.assertEqual(reg_resp.data['email'], 'usera@example.com')
        self.assertIn('id', reg_resp.data)
        self.assertIn('created_at', reg_resp.data)
        self.assertNotIn('password', reg_resp.data)

        # 2. Login User A
        login_resp = self.client.post(self.login_url, {
            'username': 'user_a',
            'password': 'Password123'
        }, format='json')
        self.assertEqual(login_resp.status_code, status.HTTP_200_OK)
        self.assertIn('access', login_resp.data)
        self.assertIn('refresh', login_resp.data)

        access_token_a = login_resp.data['access']

        # 3. Call /api/auth/me/ with User A access token
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access_token_a}')
        me_resp = self.client.get(self.me_url)
        self.assertEqual(me_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(me_resp.data['username'], 'user_a')
        self.assertEqual(me_resp.data['email'], 'usera@example.com')
        self.assertNotIn('password', me_resp.data)

    def test_user_b_flow(self):
        # Register and login User B
        self.client.post(self.register_url, self.user_b_data, format='json')
        login_resp = self.client.post(self.login_url, {
            'username': 'user_b',
            'password': 'Password123'
        }, format='json')
        self.assertEqual(login_resp.status_code, status.HTTP_200_OK)
        access_token_b = login_resp.data['access']

        # Call /api/auth/me/ for User B
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access_token_b}')
        me_resp = self.client.get(self.me_url)
        self.assertEqual(me_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(me_resp.data['username'], 'user_b')
        self.assertEqual(me_resp.data['email'], 'userb@example.com')

    def test_duplicate_username_rejected(self):
        self.client.post(self.register_url, self.user_a_data, format='json')
        dup_data = {
            'username': 'user_a',
            'email': 'different@example.com',
            'password': 'Password123'
        }
        resp = self.client.post(self.register_url, dup_data, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('username', resp.data)

    def test_duplicate_email_rejected(self):
        self.client.post(self.register_url, self.user_a_data, format='json')
        dup_data = {
            'username': 'different_user',
            'email': 'usera@example.com',
            'password': 'Password123'
        }
        resp = self.client.post(self.register_url, dup_data, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('email', resp.data)

    def test_invalid_login_credentials_rejected(self):
        self.client.post(self.register_url, self.user_a_data, format='json')
        resp = self.client.post(self.login_url, {
            'username': 'user_a',
            'password': 'WrongPassword123'
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_missing_required_fields_rejected(self):
        # Missing password
        resp = self.client.post(self.register_url, {
            'username': 'user_c',
            'email': 'userc@example.com'
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_unauthenticated_me_rejected(self):
        resp = self.client.get(self.me_url)
        self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_invalid_token_me_rejected(self):
        self.client.credentials(HTTP_AUTHORIZATION='Bearer invalid_token_12345')
        resp = self.client.get(self.me_url)
        self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_user_token_isolation(self):
        # Create User A and User B
        self.client.post(self.register_url, self.user_a_data, format='json')
        self.client.post(self.register_url, self.user_b_data, format='json')

        token_a = self.client.post(self.login_url, {'username': 'user_a', 'password': 'Password123'}, format='json').data['access']
        token_b = self.client.post(self.login_url, {'username': 'user_b', 'password': 'Password123'}, format='json').data['access']

        # Verify User A token returns User A
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token_a}')
        resp_a = self.client.get(self.me_url)
        self.assertEqual(resp_a.data['username'], 'user_a')

        # Verify User B token returns User B
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token_b}')
        resp_b = self.client.get(self.me_url)
        self.assertEqual(resp_b.data['username'], 'user_b')
