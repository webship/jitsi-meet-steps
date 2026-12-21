# Changelog

## 2.0.0 (2026-12-21)

- First release: 44 steps for the video meeting server Jitsi Meet (its Docker release stable-11653), in five files:
  the people of a scenario (each in a browser of their own), the start page and its recent meetings, joining (the
  screen before a meeting, the host's sign-in, the guest who waits for the host, the password, the lobby), the
  toolbar (microphone, camera, tile view, raised hand, "More actions", notices, leaving, ending the meeting), the
  participants pane (the count, the moderators, the raised hands, admit, reject, mute, make a moderator, kick out),
  the chat and its polls, the security options (lobby, password) and the settings (a tab, the person's name).
- A test site built with DDEV (the four official images, 1 GB caps, no STUN server or third-party request) and CI on
  Node.js 24 and 26: the suite twice with the server's counts compared, and the assertions that must fail.
