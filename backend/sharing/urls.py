from django.urls import path
from .views import (
    ShareListCreateView,
    RevokeShareView,
    ItemShareListCreateView,
    RevokeItemShareView
)

app_name = 'sharing'

urlpatterns = [
    path('', ShareListCreateView.as_view(), name='share-list-create'),
    path('<int:pk>/', RevokeShareView.as_view(), name='share-detail'),
    path('items/', ItemShareListCreateView.as_view(), name='item-share-list-create'),
    path('items/<int:pk>/', RevokeItemShareView.as_view(), name='item-share-detail'),
]
