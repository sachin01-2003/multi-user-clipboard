from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import User


@admin.register(User)
class CustomUserAdmin(UserAdmin):
    list_display = ('id', 'username', 'email', 'created_at', 'is_staff')
    ordering = ('id',)
    fieldsets = UserAdmin.fieldsets + (
        ('Extra Fields', {'fields': ('created_at',)}),
    )
    readonly_fields = ('created_at',)
