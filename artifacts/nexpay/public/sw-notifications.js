// Custom service worker extension — handles notification interactions
// This file is imported by the Workbox-generated service worker via importScripts

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || "/";
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        // Focus an existing window if one is open
        for (const client of clientList) {
          if (client.url.includes(self.location.origin) && "focus" in client) {
            return client.focus();
          }
        }
        // Otherwise open a new window
        if (self.clients.openWindow) {
          return self.clients.openWindow(url);
        }
      })
  );
});

// Receive messages from the main thread to show notifications
self.addEventListener("message", (event) => {
  if (event.data?.type === "SHOW_WITHDRAWAL_NOTIFICATION") {
    const { title, body, tag, url } = event.data;
    self.registration.showNotification(title, {
      body,
      tag,
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      renotify: true,
      requireInteraction: true,
      data: { url },
    });
  }
  if (event.data?.type === "CLOSE_WITHDRAWAL_NOTIFICATION") {
    self.registration.getNotifications({ tag: event.data.tag }).then((notifications) => {
      notifications.forEach((n) => n.close());
    });
  }
});
