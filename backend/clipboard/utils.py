from channels.layers import get_channel_layer
from asgiref.sync import async_to_sync
from sharing.models import ClipboardShare

def broadcast_clipboard_change(event_type, item_data, user):
    """
    Broadcasts clipboard CRUD events to the owner's group,
    and shares/notifications to collaborators who have access.
    """
    channel_layer = get_channel_layer()
    if not channel_layer:
        return

    owner_group = f"user_{user.id}"

    if event_type == 'clipboard.created':
        # 1. Notify the owner
        async_to_sync(channel_layer.group_send)(
            owner_group,
            {
                "type": "clipboard.event",
                "data": {
                    "type": "clipboard.created",
                    "item": item_data
                }
            }
        )

        # 2. Find all collaborators whom this user shares their clipboard with
        shares = ClipboardShare.objects.filter(owner=user)
        for share in shares:
            collaborator_group = f"user_{share.shared_with.id}"
            async_to_sync(channel_layer.group_send)(
                collaborator_group,
                {
                    "type": "clipboard.event",
                    "data": {
                        "type": "clipboard.shared",
                        "item": {
                            "id": item_data["id"],
                            "content": item_data["content"],
                            "owner_username": user.username,
                            "created_at": item_data.get("created_at"),
                            "updated_at": item_data.get("updated_at")
                        }
                    }
                }
            )

    elif event_type == 'clipboard.deleted':
        # 1. Notify the owner
        async_to_sync(channel_layer.group_send)(
            owner_group,
            {
                "type": "clipboard.event",
                "data": {
                    "type": "clipboard.deleted",
                    "item_id": item_data["id"]
                }
            }
        )

        # 2. Notify collaborators who had access to this owner's clipboard
        shares = ClipboardShare.objects.filter(owner=user)
        for share in shares:
            collaborator_group = f"user_{share.shared_with.id}"
            async_to_sync(channel_layer.group_send)(
                collaborator_group,
                {
                    "type": "clipboard.event",
                    "data": {
                        "type": "clipboard.deleted",
                        "item_id": item_data["id"]
                    }
                }
            )


def broadcast_share_access_granted(owner, collaborator):
    """
    Broadcasts a notification to the collaborator when sharing permissions are granted.
    """
    channel_layer = get_channel_layer()
    if not channel_layer:
        return

    collaborator_group = f"user_{collaborator.id}"
    async_to_sync(channel_layer.group_send)(
        collaborator_group,
        {
            "type": "clipboard.event",
            "data": {
                "type": "clipboard.shared_access_granted",
                "owner_username": owner.username
            }
        }
    )


def broadcast_share_access_revoked(owner, collaborator):
    """
    Broadcasts a notification to the collaborator when sharing access is revoked.
    """
    channel_layer = get_channel_layer()
    if not channel_layer:
        return

    collaborator_group = f"user_{collaborator.id}"
    async_to_sync(channel_layer.group_send)(
        collaborator_group,
        {
            "type": "clipboard.event",
            "data": {
                "type": "clipboard.share_revoked",
                "owner_username": owner.username
            }
        }
    )


def broadcast_item_share_access_granted(item, collaborator):
    """
    Broadcasts a notification to the collaborator when an individual item is shared.
    """
    channel_layer = get_channel_layer()
    if not channel_layer:
        return

    from .serializers import SharedClipboardItemSerializer
    item_data = SharedClipboardItemSerializer(item).data

    collaborator_group = f"user_{collaborator.id}"
    async_to_sync(channel_layer.group_send)(
        collaborator_group,
        {
            "type": "clipboard.event",
            "data": {
                "type": "clipboard.shared",
                "item": item_data
            }
        }
    )


def broadcast_item_share_access_revoked(item, collaborator):
    """
    Broadcasts a notification to the collaborator when an individual item share is revoked.
    """
    channel_layer = get_channel_layer()
    if not channel_layer:
        return

    collaborator_group = f"user_{collaborator.id}"
    async_to_sync(channel_layer.group_send)(
        collaborator_group,
        {
            "type": "clipboard.event",
            "data": {
                "type": "clipboard.deleted",
                "item_id": item.id
            }
        }
    )

