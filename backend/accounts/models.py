from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):  #User model AbstractUser se inherit kar raha hai, isliye Django ke built-in User fields bhi automatically mil rahe hain.
    email = models.EmailField(unique=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.username
