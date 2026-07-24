from urllib.parse import parse_qs
from django.contrib.auth.models import AnonymousUser
from rest_framework_simplejwt.tokens import AccessToken
from django.contrib.auth import get_user_model
from channels.db import database_sync_to_async

User = get_user_model()

@database_sync_to_async
def get_user_from_token(token_string):
    try:
        # Validate JWT Access Token
        token = AccessToken(token_string)
        user_id = token['user_id']
        return User.objects.get(id=user_id)
    except Exception as e:
        # Gracefully return AnonymousUser if validation fails
        return AnonymousUser()

class JWTAuthMiddleware:
    """
    Custom WebSocket middleware that authenticates users using a JWT token passed in the query string:
    e.g. ws://127.0.0.1:8000/ws/clipboard/?token=<JWT_ACCESS_TOKEN>
    """
    def __init__(self, inner):
        self.inner = inner

    async def __call__(self, scope, receive, send):
        # Extract query parameters from scope string
        query_string = scope.get('query_string', b'').decode()
        query_params = parse_qs(query_string)
        token = query_params.get('token', [None])[0]

        if token:
            scope['user'] = await get_user_from_token(token)
        else:
            scope['user'] = AnonymousUser()

        return await self.inner(scope, receive, send)
