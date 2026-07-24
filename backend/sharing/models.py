from django.db import models
from django.conf import settings


class ClipboardShare(models.Model):
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='shares_created'
    )
    shared_with = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='shares_received'
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        constraints = [
            models.UniqueConstraint(
                fields=['owner', 'shared_with'],
                name='unique_owner_shared_with'
            )
        ]

    def __str__(self):
        return f"{self.owner.username} -> {self.shared_with.username}"


class ClipboardItemShare(models.Model):
    item = models.ForeignKey(
        'clipboard.ClipboardItem',
        on_delete=models.CASCADE,
        related_name='individual_shares'
    )
    shared_with = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='individual_shares_received'
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        constraints = [
            models.UniqueConstraint(
                fields=['item', 'shared_with'],
                name='unique_item_shared_with'
            )
        ]

    def __str__(self):
        return f"{self.item.user.username}'s Item {self.item.id} -> {self.shared_with.username}"

