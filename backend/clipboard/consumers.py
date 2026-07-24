import json
from channels.generic.websocket import AsyncWebsocketConsumer

class ClipboardConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        # Retrieve authenticated user from middleware scope
        self.user = self.scope.get('user')
        
        if not self.user or self.user.is_anonymous:
            # Reject connection if user is anonymous (unauthorized)
            await self.close()
            return

        self.group_name = f"user_{self.user.id}"

        # Join the private user group
        await self.channel_layer.group_add(
            self.group_name,
            self.channel_name
        )

        await self.accept()
        print(f"[WebSocket] User @{self.user.username} (ID: {self.user.id}) connected to real-time sync.")

    async def disconnect(self, close_code):
        if hasattr(self, 'group_name'):
            # Leave the private user group
            await self.channel_layer.group_discard(
                self.group_name,
                self.channel_name
            )
            print(f"[WebSocket] User @{self.user.username} disconnected.")

    # Helper method to receive broadcast notifications from group
    async def clipboard_event(self, event):
        # Transmit event details to WebSocket client
        await self.send(text_data=json.dumps(event['data']))
