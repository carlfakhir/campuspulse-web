-- Push subscriptions from home-screen installs. Never exported, since it holds push credentials.

CREATE TABLE push_subscriptions (
  endpoint TEXT PRIMARY KEY,
  device TEXT NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  created INTEGER NOT NULL
);
