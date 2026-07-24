from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.shortcuts import get_object_or_404

from .models import ClipboardShare, ClipboardItemShare
from .serializers import ClipboardShareSerializer, ClipboardItemShareSerializer


class ShareListCreateView(APIView):
    """
    GET /api/clipboard/shares/ - List all active clipboard shares created by the authenticated owner.
    POST /api/clipboard/shares/ - Share clipboard access with another registered user.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        shares = ClipboardShare.objects.filter(owner=request.user)
        serializer = ClipboardShareSerializer(shares, many=True, context={'request': request})
        return Response(serializer.data, status=status.HTTP_200_OK)

    def post(self, request):
        serializer = ClipboardShareSerializer(data=request.data, context={'request': request})
        if serializer.is_valid():
            share = serializer.save(owner=request.user)
            try:
                from clipboard.utils import broadcast_share_access_granted
                broadcast_share_access_granted(request.user, share.shared_with)
            except Exception as e:
                print(f"[Broadcast Error] Failed to send share granted event: {e}")
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        
        # Format custom error responses for Rule 1 & Rule 2
        errors = serializer.errors
        if 'shared_with' in errors:
            shared_with_err = errors['shared_with']
            if isinstance(shared_with_err, list) and len(shared_with_err) > 0:
                err_msg = str(shared_with_err[0])
                if "yourself" in err_msg.lower():
                    return Response({"error": "You cannot share your clipboard with yourself."}, status=status.HTTP_400_BAD_REQUEST)
        if 'error' in errors:
            err_msg = errors['error']
            if isinstance(err_msg, list) and len(err_msg) > 0:
                return Response({"error": str(err_msg[0])}, status=status.HTTP_400_BAD_REQUEST)
            return Response({"error": err_msg}, status=status.HTTP_400_BAD_REQUEST)
        if 'non_field_errors' in errors:
            return Response({"error": errors['non_field_errors'][0]}, status=status.HTTP_400_BAD_REQUEST)

        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class RevokeShareView(APIView):
    """
    DELETE /api/clipboard/shares/<share_id>/ - Revoke access for a specific clipboard share.
    Only the clipboard owner is permitted to revoke the share.
    """
    permission_classes = [IsAuthenticated]

    def delete(self, request, pk):
        try:
            share = ClipboardShare.objects.get(pk=pk)
        except ClipboardShare.DoesNotExist:
            return Response({"error": "Share record not found."}, status=status.HTTP_404_NOT_FOUND)

        # Rule 3: Only the owner of the share can revoke it
        if share.owner != request.user:
            return Response(
                {"error": "You do not have permission to revoke this share."},
                status=status.HTTP_403_FORBIDDEN
            )

        try:
            from clipboard.utils import broadcast_share_access_revoked
            broadcast_share_access_revoked(share.owner, share.shared_with)
        except Exception as e:
            print(f"[Broadcast Error] Failed to send share revoked event: {e}")

        share.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class ItemShareListCreateView(APIView):
    """
    GET /api/sharing/items/ - List all individual item shares created by the authenticated owner (supports optional ?item=<item_id> parameter).
    POST /api/sharing/items/ - Share a specific clipboard item with another registered user.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        shares = ClipboardItemShare.objects.filter(item__user=request.user)
        item_id = request.query_params.get('item', '').strip()
        if item_id:
            shares = shares.filter(item_id=item_id)
        serializer = ClipboardItemShareSerializer(shares, many=True, context={'request': request})
        return Response(serializer.data, status=status.HTTP_200_OK)

    def post(self, request):
        serializer = ClipboardItemShareSerializer(data=request.data, context={'request': request})
        if serializer.is_valid():
            share = serializer.save()
            try:
                from clipboard.utils import broadcast_item_share_access_granted
                broadcast_item_share_access_granted(share.item, share.shared_with)
            except Exception as e:
                print(f"[Broadcast Error] Failed to send item share granted event: {e}")
            return Response(serializer.data, status=status.HTTP_201_CREATED)

        # Handle custom errors similar to how we did in ShareListCreateView
        errors = serializer.errors
        if 'shared_with' in errors:
            shared_with_err = errors['shared_with']
            if isinstance(shared_with_err, list) and len(shared_with_err) > 0:
                err_msg = str(shared_with_err[0])
                if "yourself" in err_msg.lower():
                    return Response({"error": "You cannot share items with yourself."}, status=status.HTTP_400_BAD_REQUEST)
        if 'error' in errors:
            err_msg = errors['error']
            if isinstance(err_msg, list) and len(err_msg) > 0:
                return Response({"error": str(err_msg[0])}, status=status.HTTP_400_BAD_REQUEST)
            return Response({"error": err_msg}, status=status.HTTP_400_BAD_REQUEST)
        if 'non_field_errors' in errors:
            return Response({"error": errors['non_field_errors'][0]}, status=status.HTTP_400_BAD_REQUEST)

        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class RevokeItemShareView(APIView):
    """
    DELETE /api/sharing/items/<share_id>/ - Revoke access for a specific individual item share.
    Only the clipboard owner is permitted to revoke the share.
    """
    permission_classes = [IsAuthenticated]

    def delete(self, request, pk):
        try:
            share = ClipboardItemShare.objects.get(pk=pk)
        except ClipboardItemShare.DoesNotExist:
            return Response({"error": "Share record not found."}, status=status.HTTP_404_NOT_FOUND)

        # Only the owner of the clipboard item can revoke it
        if share.item.user != request.user:
            return Response(
                {"error": "You do not have permission to revoke this share."},
                status=status.HTTP_403_FORBIDDEN
            )

        try:
            from clipboard.utils import broadcast_item_share_access_revoked
            broadcast_item_share_access_revoked(share.item, share.shared_with)
        except Exception as e:
            print(f"[Broadcast Error] Failed to send item share revoked event: {e}")

        share.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

