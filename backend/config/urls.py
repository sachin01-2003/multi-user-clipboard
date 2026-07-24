from django.contrib import admin
from django.urls import path, include
from accounts.views import search_users
from clipboard.views import SharedClipboardListView, CopySharedItemView
from sharing.views import ShareListCreateView, RevokeShareView
from rest_framework_simplejwt.views import TokenRefreshView

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/auth/', include('accounts.urls')),
    path('api/users/search/', search_users, name='user-search'),
    path('api/clipboard/', include('clipboard.urls')),
    path('api/clipboard/shares/', ShareListCreateView.as_view(), name='clipboard-shares-list'),
    path('api/clipboard/shares/<int:pk>/', RevokeShareView.as_view(), name='clipboard-shares-revoke'),
    path('api/clipboard/shared-with-me/', SharedClipboardListView.as_view(), name='shared-with-me'),
    path('api/shared-clipboard/', SharedClipboardListView.as_view(), name='shared-clipboard-list'),
    path('api/shared-clipboard/<int:pk>/copy/', CopySharedItemView.as_view(), name='shared-clipboard-copy'),
    path('api/sharing/', include('sharing.urls')),
    path('api/token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
]
