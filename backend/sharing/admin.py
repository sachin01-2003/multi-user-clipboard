from django.contrib import admin
from .models import ClipboardShare


@admin.register(ClipboardShare)
class ClipboardShareAdmin(admin.ModelAdmin):
    list_display = ('id', 'owner', 'shared_with', 'created_at')
    list_filter = ('created_at', 'owner')
    search_fields = ('owner__username', 'shared_with__username')
