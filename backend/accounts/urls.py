from django.urls import path
from .views import register_user, login_user, get_current_user

app_name = 'accounts'

urlpatterns = [
    path('register/', register_user, name='register'),
    path('login/', login_user, name='login'),
    path('me/', get_current_user, name='me'),
]
