from rest_framework import serializers
from .models import ClipboardItem


class ClipboardItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = ClipboardItem
        fields = ('id', 'content', 'created_at', 'updated_at')
        read_only_fields = ('id', 'created_at', 'updated_at')


class SharedClipboardItemSerializer(serializers.ModelSerializer):
    owner_username = serializers.ReadOnlyField(source='user.username')

    class Meta:
        model = ClipboardItem
        fields = ('id', 'content', 'owner_username', 'created_at', 'updated_at')
        read_only_fields = ('id', 'content', 'owner_username', 'created_at', 'updated_at')
