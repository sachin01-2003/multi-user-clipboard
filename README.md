# Multi-User Clipboard System - Local Network (LAN) Setup & Testing

This project is built to support secure, real-time clipboard sharing and automatic copy synchronization between multiple users over a local network (Wi-Fi/LAN) without relying on external cloud databases.

---

## 1. Network Concepts Explained

### Why `localhost` (127.0.0.1) Does Not Work
- `localhost` (and IP `127.0.0.1`) represents the **loopback interface** of a device. It refers exclusively to the machine on which the client script or browser is currently running.
- If a client device (e.g., Laptop B) attempts to connect to `http://localhost:8000`, the browser queries Laptop B's own loopback port, failing to connect to Laptop A (where the Django server is hosted).

### Why Django Must Bind to `0.0.0.0`
- By default, Django binds to `127.0.0.1` (`localhost`), which tells the operating system to only accept loopback requests from itself.
- Binding to `0.0.0.0` (using `python manage.py runserver 0.0.0.0:8000`) tells the operating system to listen on **all available network interfaces**, including your Ethernet/Wi-Fi adapters. This opens the port to other local network clients.

### Allowed Hosts and CORS Configuration
- **ALLOWED_HOSTS**: Django inspects the incoming `Host` HTTP header. If it doesn't match an entry in `ALLOWED_HOSTS`, it drops the request (`HTTP 400 Bad Request`). For LAN testing, `ALLOWED_HOSTS = ['*']` allows dynamic local network client connections.
- **CORS (Cross-Origin Resource Sharing)**: Browsers enforce security blocks on requests sent from a script on origin A (e.g., Next.js frontend at `http://192.168.1.10:3000`) to origin B (e.g., Django at `http://192.168.1.10:8000`). Setting `CORS_ALLOW_ALL_ORIGINS = True` prevents CORS blocks in development.

---

## 2. Server Configuration Instructions

### Find Server Local IP
- **Windows**: Open Command Prompt/PowerShell, type `ipconfig`, look for **IPv4 Address** under your active Wi-Fi or Ethernet adapter (e.g. `192.168.1.10`).
- **macOS / Linux**: Open Terminal, run `ifconfig` or `ip a` and check the IP (e.g., `192.168.x.x`).

### Start the Server
Navigate to the `backend/` directory, activate the environment, and bind to `0.0.0.0`:
```bash
python manage.py runserver 0.0.0.0:8000
```

---

## 3. Client Configuration Instructions

### Next.js Web Client Setup
Update `frontend/.env.local` to point to the server's local network IP:
```env
NEXT_PUBLIC_API_URL=http://192.168.1.10:8000
```
*Note: Do not append `/api` to `NEXT_PUBLIC_API_URL` because Next.js frontend API service paths (`/api/clipboard/`, etc.) already prefix their path routes.*

### Chrome Extension Setup
The extension reads the target backend URL dynamically from its local storage. 
- Open Chrome DevTools Console for the Extension popup.
- Set the `api_url` storage key to target the server IP:
  ```javascript
  chrome.storage.local.set({ api_url: 'http://192.168.1.10:8000' });
  ```

---

## 4. Connectivity Troubleshooting Guide

If client devices cannot reach `http://192.168.1.10:8000`, check the following:

1. **Windows Defender Firewall Blocks**:
   - Windows might block inbound connections to python.exe on port 8000.
   - *Fix*: Open Windows Defender Firewall -> Advanced Settings -> Inbound Rules -> New Rule -> Port -> TCP -> Specific local ports: `8000` -> Allow the connection.
2. **Access Point (AP) Isolation / Client Isolation**:
   - Many routers feature "AP Isolation" or "Guest Network Isolation" which prevents connected wireless clients from pinging or communicating with each other.
   - *Fix*: Disable AP Isolation in your router settings, or connect devices to a mobile Wi-Fi hotspot (which usually has isolation disabled by default).
3. **Different Subnets / Wi-Fi Networks**:
   - Ensure all testing devices are connected to the exact same Wi-Fi router. Clients on a `192.168.2.x` network cannot communicate with a server on a `192.168.1.x` network without routing rules.
