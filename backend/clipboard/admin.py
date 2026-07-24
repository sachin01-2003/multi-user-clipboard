from django.contrib import admin
from .models import ClipboardItem


@admin.register(ClipboardItem)
class ClipboardItemAdmin(admin.ModelAdmin):
    list_display = ('id', 'user', 'content', 'created_at', 'updated_at')
    list_filter = ('created_at', 'user')
    search_fields = ('content', 'user__username')
