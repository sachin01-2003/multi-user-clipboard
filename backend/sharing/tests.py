from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase
from django.contrib.auth import get_user_model
from .models import ClipboardShare
from clipboard.models import ClipboardItem

User = get_user_model()


class Phase7SharingManagementTests(APITestCase):

    def setUp(self):
        self.user_a = User.objects.create_user(
            username='user_a', email='usera@example.com', password='Password123'
        )
        self.user_b = User.objects.create_user(
            username='user_b', email='userb@example.com', password='Password123'
        )
        self.user_c = User.objects.create_user(
            username='user_c', email='userc@example.com', password='Password123'
        )
        self.user_d = User.objects.create_user(
            username='user_d', email='userd@example.com', password='Password123'
        )

        self.shares_url = reverse('clipboard-shares-list')
        self.shared_with_me_url = reverse('shared-with-me')

    def test_1_user_a_shares_with_user_b_success(self):
        self.client.force_authenticate(user=self.user_a)
        resp = self.client.post(self.shares_url, {'shared_with': self.user_b.id}, format='json')
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(resp.data['shared_with']['username'], 'user_b')

    def test_2_user_a_shares_with_himself_rejected(self):
        self.client.force_authenticate(user=self.user_a)
        resp = self.client.post(self.shares_url, {'shared_with': self.user_a.id}, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('error', resp.data)
        self.assertEqual(resp.data['error'], "You cannot share your clipboard with yourself.")

    def test_3_user_a_duplicate_share_rejected(self):
        self.client.force_authenticate(user=self.user_a)
        # First share
        self.client.post(self.shares_url, {'shared_with': self.user_b.id}, format='json')
        # Duplicate attempt
        resp = self.client.post(self.shares_url, {'shared_with': self.user_b.id}, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('error', resp.data)
        self.assertEqual(resp.data['error'], "Clipboard is already shared with this user.")

    def test_4_user_a_get_list_of_shares(self):
        ClipboardShare.objects.create(owner=self.user_a, shared_with=self.user_b)
        ClipboardShare.objects.create(owner=self.user_a, shared_with=self.user_c)
        ClipboardShare.objects.create(owner=self.user_a, shared_with=self.user_d)

        self.client.force_authenticate(user=self.user_a)
        resp = self.client.get(self.shares_url)
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(resp.data), 3)
        usernames = [item['shared_with']['username'] for item in resp.data]
        self.assertIn('user_b', usernames)
        self.assertIn('user_c', usernames)
        self.assertIn('user_d', usernames)

    def test_5_user_a_revokes_user_b_success(self):
        share = ClipboardShare.objects.create(owner=self.user_a, shared_with=self.user_b)
        revoke_url = reverse('clipboard-shares-revoke', kwargs={'pk': share.id})

        self.client.force_authenticate(user=self.user_a)
        resp = self.client.delete(revoke_url)
        self.assertEqual(resp.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(ClipboardShare.objects.filter(id=share.id).exists())

    def test_6_user_b_loses_access_immediately_after_revocation(self):
        item_a = ClipboardItem.objects.create(user=self.user_a, content="User A Secret Text")
        share = ClipboardShare.objects.create(owner=self.user_a, shared_with=self.user_b)

        # Before revocation: User B sees User A's item
        self.client.force_authenticate(user=self.user_b)
        before_resp = self.client.get(self.shared_with_me_url)
        self.assertEqual(len(before_resp.data), 1)

        # User A revokes access
        self.client.force_authenticate(user=self.user_a)
        revoke_url = reverse('clipboard-shares-revoke', kwargs={'pk': share.id})
        self.client.delete(revoke_url)

        # After revocation: User B loses access immediately
        self.client.force_authenticate(user=self.user_b)
        after_resp = self.client.get(self.shared_with_me_url)
        self.assertEqual(len(after_resp.data), 0)

    def test_7_user_c_tries_to_access_user_a_private_clipboard(self):
        ClipboardItem.objects.create(user=self.user_a, content="Private User A Text")

        self.client.force_authenticate(user=self.user_c)
        resp = self.client.get(self.shared_with_me_url)
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(resp.data), 0)

    def test_8_user_b_tries_to_revoke_user_a_share_forbidden(self):
        share = ClipboardShare.objects.create(owner=self.user_a, shared_with=self.user_b)
        revoke_url = reverse('clipboard-shares-revoke', kwargs={'pk': share.id})

        self.client.force_authenticate(user=self.user_b)
        resp = self.client.delete(revoke_url)
        self.assertEqual(resp.status_code, status.HTTP_403_FORBIDDEN)
        self.assertIn('error', resp.data)
        self.assertEqual(resp.data['error'], "You do not have permission to revoke this share.")

    def test_9_unauthenticated_user_rejected(self):
        get_resp = self.client.get(self.shares_url)
        self.assertEqual(get_resp.status_code, status.HTTP_401_UNAUTHORIZED)

        post_resp = self.client.post(self.shares_url, {'shared_with': self.user_b.id}, format='json')
        self.assertEqual(post_resp.status_code, status.HTTP_401_UNAUTHORIZED)
