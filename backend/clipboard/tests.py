from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase
from django.contrib.auth import get_user_model
from .models import ClipboardItem
from sharing.models import ClipboardShare

User = get_user_model()


class ClipboardAPITests(APITestCase):

    def setUp(self):
        self.user_a = User.objects.create_user(
            username='user_a',
            email='usera@example.com',
            password='Password123'
        )
        self.user_b = User.objects.create_user(
            username='user_b',
            email='userb@example.com',
            password='Password123'
        )
        self.user_c = User.objects.create_user(
            username='user_c',
            email='userc@example.com',
            password='Password123'
        )

        self.list_create_url = reverse('clipboard:clipboard-list-create')
        self.shared_list_url = reverse('shared-clipboard-list')

    def test_unauthenticated_access_denied(self):
        get_resp = self.client.get(self.list_create_url)
        self.assertEqual(get_resp.status_code, status.HTTP_401_UNAUTHORIZED)

        post_resp = self.client.post(self.list_create_url, {'content': 'Test'}, format='json')
        self.assertEqual(post_resp.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_post_creates_item_and_assigns_authenticated_user(self):
        self.client.force_authenticate(user=self.user_a)
        response = self.client.post(self.list_create_url, {
            'content': 'User A secret snippet'
        }, format='json')

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertIn('id', response.data)
        self.assertEqual(response.data['content'], 'User A secret snippet')
        self.assertNotIn('user', response.data)

        item = ClipboardItem.objects.get(id=response.data['id'])
        self.assertEqual(item.user, self.user_a)

    def test_get_returns_only_authenticated_users_items(self):
        item_a = ClipboardItem.objects.create(user=self.user_a, content="User A Content")
        item_b = ClipboardItem.objects.create(user=self.user_b, content="User B Content")

        self.client.force_authenticate(user=self.user_a)
        response_a = self.client.get(self.list_create_url)
        self.assertEqual(response_a.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response_a.data), 1)
        self.assertEqual(response_a.data[0]['id'], item_a.id)

        self.client.force_authenticate(user=self.user_b)
        response_b = self.client.get(self.list_create_url)
        self.assertEqual(response_b.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response_b.data), 1)
        self.assertEqual(response_b.data[0]['id'], item_b.id)

    def test_shared_clipboard_list_and_copy(self):
        # User A creates a clipboard item
        item_a = ClipboardItem.objects.create(user=self.user_a, content="Shared Snippet from User A")

        # User A shares clipboard with User B
        ClipboardShare.objects.create(owner=self.user_a, shared_with=self.user_b)

        # User B views shared items
        self.client.force_authenticate(user=self.user_b)
        shared_resp = self.client.get(self.shared_list_url)
        self.assertEqual(shared_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(shared_resp.data), 1)
        self.assertEqual(shared_resp.data[0]['content'], "Shared Snippet from User A")
        self.assertEqual(shared_resp.data[0]['owner_username'], "user_a")

        # User B copies User A's shared item
        copy_url = reverse('shared-clipboard-copy', kwargs={'pk': item_a.id})
        copy_resp = self.client.post(copy_url)
        self.assertEqual(copy_resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(copy_resp.data['content'], "Shared Snippet from User A")

        # Verify User B now owns a new item in My Clipboard
        user_b_items = ClipboardItem.objects.filter(user=self.user_b)
        self.assertEqual(user_b_items.count(), 1)
        self.assertEqual(user_b_items.first().content, "Shared Snippet from User A")

        # User A's original item is unchanged and still owned by User A
        item_a_fresh = ClipboardItem.objects.get(id=item_a.id)
        self.assertEqual(item_a_fresh.user, self.user_a)

    def test_unshared_user_cannot_access_or_copy(self):
        item_a = ClipboardItem.objects.create(user=self.user_a, content="User A Private Content")
        ClipboardShare.objects.create(owner=self.user_a, shared_with=self.user_b)

        # User C (not shared with) attempts to view shared items -> empty list
        self.client.force_authenticate(user=self.user_c)
        shared_resp = self.client.get(self.shared_list_url)
        self.assertEqual(shared_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(shared_resp.data), 0)

        # User C attempts to copy User A's item -> 404 Not Found
        copy_url = reverse('shared-clipboard-copy', kwargs={'pk': item_a.id})
        copy_resp = self.client.post(copy_url)
        self.assertEqual(copy_resp.status_code, status.HTTP_404_NOT_FOUND)

    def test_user_b_cannot_delete_shared_item(self):
        item_a = ClipboardItem.objects.create(user=self.user_a, content="User A Content")
        ClipboardShare.objects.create(owner=self.user_a, shared_with=self.user_b)

        # User B attempts to delete User A's item via /api/clipboard/<id>/ -> 404 Not Found
        self.client.force_authenticate(user=self.user_b)
        detail_url = reverse('clipboard:clipboard-detail', kwargs={'pk': item_a.id})
        del_resp = self.client.delete(detail_url)
        self.assertEqual(del_resp.status_code, status.HTTP_404_NOT_FOUND)
        self.assertTrue(ClipboardItem.objects.filter(id=item_a.id).exists())
