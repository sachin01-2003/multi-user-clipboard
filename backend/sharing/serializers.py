from rest_framework import serializers
from django.contrib.auth import get_user_model
from .models import ClipboardShare, ClipboardItemShare
from clipboard.models import ClipboardItem

User = get_user_model()


class UserSimpleSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ('id', 'username')


class ClipboardShareSerializer(serializers.ModelSerializer):
    shared_with = serializers.PrimaryKeyRelatedField(queryset=User.objects.all())

    class Meta:
        model = ClipboardShare
        fields = ('id', 'shared_with', 'created_at')
        read_only_fields = ('id', 'created_at')

    def to_representation(self, instance):
        representation = super().to_representation(instance)
        representation['shared_with'] = UserSimpleSerializer(instance.shared_with).data
        return representation

    def validate_shared_with(self, value):
        request = self.context.get('request')
        if request and request.user == value:
            raise serializers.ValidationError("You cannot share your clipboard with yourself.")
        return value

    def validate(self, attrs):
        request = self.context.get('request')
        if request and hasattr(request, 'user'):
            owner = request.user
            shared_with = attrs.get('shared_with')
            if ClipboardShare.objects.filter(owner=owner, shared_with=shared_with).exists():
                raise serializers.ValidationError({"error": "Clipboard is already shared with this user."})
        return attrs


class ClipboardItemShareSerializer(serializers.ModelSerializer):
    item = serializers.PrimaryKeyRelatedField(queryset=ClipboardItem.objects.all())
    shared_with = serializers.PrimaryKeyRelatedField(queryset=User.objects.all())

    class Meta:
        model = ClipboardItemShare
        fields = ('id', 'item', 'shared_with', 'created_at')
        read_only_fields = ('id', 'created_at')

    def to_representation(self, instance):
        representation = super().to_representation(instance)
        representation['shared_with'] = UserSimpleSerializer(instance.shared_with).data
        return representation

    def validate_shared_with(self, value):
        request = self.context.get('request')
        if request and request.user == value:
            raise serializers.ValidationError("You cannot share items with yourself.")
        return value

    def validate(self, attrs):
        request = self.context.get('request')
        if request and hasattr(request, 'user'):
            owner = request.user
            item = attrs.get('item')
            shared_with = attrs.get('shared_with')

            # Ensure the item is owned by the user attempting to share it
            if item.user != owner:
                raise serializers.ValidationError({"error": "You do not own this clipboard item."})

            # Check if user has already shared their entire clipboard with this recipient
            if ClipboardShare.objects.filter(owner=owner, shared_with=shared_with).exists():
                raise serializers.ValidationError({"error": "This item is already accessible because your entire clipboard is shared with this user."})

            # Check if this specific item is already shared with this recipient
            if ClipboardItemShare.objects.filter(item=item, shared_with=shared_with).exists():
                raise serializers.ValidationError({"error": "This item is already shared with this user."})

        return attrs

