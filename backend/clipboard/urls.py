from django.urls import path
from .views import ClipboardListCreateView, ClipboardDetailView

app_name = 'clipboard'

urlpatterns = [
    path('', ClipboardListCreateView.as_view(), name='clipboard-list-create'),
    path('<int:pk>/', ClipboardDetailView.as_view(), name='clipboard-detail'),
]
