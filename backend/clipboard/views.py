from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.shortcuts import get_object_or_404

from .models import ClipboardItem
from .serializers import ClipboardItemSerializer, SharedClipboardItemSerializer
from sharing.models import ClipboardShare, ClipboardItemShare


class ClipboardListCreateView(APIView):
    """
    GET /api/clipboard/ - List all clipboard items for the authenticated user (supports optional ?search=<query> parameter).
    POST /api/clipboard/ - Create a new clipboard item for the authenticated user.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        items = ClipboardItem.objects.filter(user=request.user)
        search_query = request.query_params.get('search', '').strip()
        if search_query:
            items = items.filter(content__icontains=search_query)
        serializer = ClipboardItemSerializer(items, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def post(self, request):
        serializer = ClipboardItemSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(user=request.user)
            try:
                from .utils import broadcast_clipboard_change
                broadcast_clipboard_change('clipboard.created', serializer.data, request.user)
            except Exception as e:
                print(f"[Broadcast Error] Failed to send clipboard.created event: {e}")
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class ClipboardDetailView(APIView):
    """
    GET /api/clipboard/<id>/ - Retrieve a specific clipboard item owned by the authenticated user.
    DELETE /api/clipboard/<id>/ - Delete a specific clipboard item owned by the authenticated user.
    """
    permission_classes = [IsAuthenticated]

    def get_object(self, pk, user):
        return get_object_or_404(ClipboardItem, pk=pk, user=user)

    def get(self, request, pk):
        item = self.get_object(pk, request.user)
        serializer = ClipboardItemSerializer(item)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def delete(self, request, pk):
        item = self.get_object(pk, request.user)
        item_data = ClipboardItemSerializer(item).data
        item.delete()
        try:
            from .utils import broadcast_clipboard_change
            broadcast_clipboard_change('clipboard.deleted', item_data, request.user)
        except Exception as e:
            print(f"[Broadcast Error] Failed to send clipboard.deleted event: {e}")
        return Response(status=status.HTTP_204_NO_CONTENT)


class SharedClipboardListView(APIView):
    """
    GET /api/shared-clipboard/ - Retrieve all clipboard items shared with the authenticated user.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        from django.db.models import Q
        owner_ids = ClipboardShare.objects.filter(shared_with=request.user).values_list('owner_id', flat=True)
        individual_item_ids = ClipboardItemShare.objects.filter(shared_with=request.user).values_list('item_id', flat=True)
        
        shared_items = ClipboardItem.objects.filter(
            Q(user_id__in=owner_ids) | Q(id__in=individual_item_ids)
        ).distinct()
        
        serializer = SharedClipboardItemSerializer(shared_items, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)


class CopySharedItemView(APIView):
    """
    POST /api/shared-clipboard/<id>/copy/ - Copy a shared item to the authenticated user's own clipboard.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        item = get_object_or_404(ClipboardItem, pk=pk)

        # Verify that the item's owner has shared their clipboard with request.user OR it is individually shared
        is_entirely_shared = ClipboardShare.objects.filter(owner=item.user, shared_with=request.user).exists()
        is_individually_shared = ClipboardItemShare.objects.filter(item=item, shared_with=request.user).exists()
        
        if not (is_entirely_shared or is_individually_shared):
            return Response(
                {'detail': 'You do not have permission to access or copy this shared item.'},
                status=status.HTTP_404_NOT_FOUND
            )

        # Create a new ClipboardItem owned by request.user
        new_item = ClipboardItem.objects.create(
            user=request.user,
            content=item.content
        )

        serializer = ClipboardItemSerializer(new_item)
        return Response(serializer.data, status=status.HTTP_201_CREATED)
