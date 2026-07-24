"""
ASGI config for config project.

It exposes the ASGI callable as a module-level variable named ``application``.

For more information on this file, see
https://docs.djangoproject.com/en/6.0/howto/deployment/asgi/
"""

import os
from django.core.asgi import get_asgi_application

# Initialize Django ASGI application early to ensure the app registry is loaded
# before importing consumers, routing paths, or custom middleware classes.
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django_asgi_app = get_asgi_application()

from channels.routing import ProtocolTypeRouter, URLRouter
from clipboard.middleware import JWTAuthMiddleware
from clipboard.routing import websocket_urlpatterns

application = ProtocolTypeRouter({
    # Handle standard HTTP requests
    "http": django_asgi_app,
    
    # Handle WebSocket connections securely authenticated by JWT
    "websocket": JWTAuthMiddleware(
        URLRouter(
            websocket_urlpatterns
        )
    ),
})
