<p align="center"><img src="https://raw.githubusercontent.com/webship/jitsi-meet-steps/2.0.x/assets/logo.svg" alt="Jitsi Meet logo" width="120"></p>

# jitsi-meet-steps

[![Test](https://github.com/webship/jitsi-meet-steps/actions/workflows/test.yml/badge.svg)](https://github.com/webship/jitsi-meet-steps/actions/workflows/test.yml)

<!-- links:start -->
**Links:** [npm](https://www.npmjs.com/package/@webship-js/jitsi-meet-steps) · [GitHub](https://github.com/webship/jitsi-meet-steps) · [Issues](https://github.com/webship/jitsi-meet-steps/issues) · [Changelog](https://github.com/webship/jitsi-meet-steps/blob/2.0.x/CHANGELOG.md) · [Webship-js](https://webship.co/docs/webship-js/2.0.x)
<!-- links:end -->

Cucumber step definitions for testing the video meeting server Jitsi Meet (its self-hosted Docker release), with
[webship-js](https://webship.co/docs/webship-js/2.0.x), a BDD browser automation harness built on Playwright and
Cucumber-js. The pack covers what people do in a meeting, each in a browser of their own:

- **joining**: the start page and its recent meetings, a meeting's own address, the screen before it (the name, the
  microphone and the camera), the meeting's name;
- **the host**: a meeting starts once a host signs in; a guest who comes first waits for the host and is let in as
  soon as the host joins;
- **the toolbar**: the microphone and the camera, the tile view, the raised hand, the "More actions" menu, the app's
  notices, leaving, ending the meeting for everyone;
- **the people**: the participants pane, how many are in the meeting, the moderators, the raised hands; what a
  moderator does there (admit or reject from the lobby, mute, make a moderator, kick out);
- **the chat and its polls**: sending a message, who sent what, a poll, the votes;
- **security**: the lobby and the meeting's password;
- **the settings**: a tab, the person's own name.

Several people in one scenario: `When I switch to the person "Sam"` opens a browser of Sam's own (a new browser
context, with its own storage, as on another computer) and acts there; switching back to `"Hana"` acts in Hana's
browser again (webship/webship-js#801 proposes people in webship-js itself). The camera and the microphone are the
browser's own fake devices (a test pattern and a tone).

Each step waits for what a person waits for (the meeting letting the person in, the host's sign-in, the toolbar
sliding in, the switch of the lobby, a message arriving), through webship-js's own helpers. No step waits on the clock.

No step phrase names the system: a scenario reads `When I join the meeting "weekly-sync" as "Sam"` and
`Then the meeting should have 2 participants`.

## What is tested

The pack tests the official Docker images of the meeting server (`ghcr.io/jitsi/web`, `prosody`, `jicofo` and `jvb`,
release `stable-11653`; Apache-2.0), on a test site that keeps everything local:

- **a host signs in** (the XMPP server's own accounts, made by the build script), and guests join with a name: the
  server's "secure domain" set-up;
- no STUN server, no third-party request (gravatar and the like), no analytics, no peer-to-peer calls: the media goes
  from the browser to the video bridge on the project's own network;
- no account of any vendor service.

CI builds the pack's test site with [DDEV](https://ddev.com) on the runner, runs the whole suite against it twice on
every push and pull request (Node.js 24 and 26), checks after each run that the server holds what it held before (the
accounts, no meeting left), then runs the assertions that must fail. See [The test site](#the-test-site) and
[`.github/workflows/test.yml`](.github/workflows/test.yml).

## Joining first

A scenario starts by joining a meeting, as a host or as a guest:

| Step | What it does |
| --- | --- |
| `Given I join the meeting "weekly-sync" as the host "host" named "Hana"` | Opens the meeting, joins as "Hana", and signs in as the host when the meeting waits for one |
| `When I join the meeting "weekly-sync" as "Sam"` | Opens the meeting and joins as "Sam" (in it, waiting for the host, asked for the password, or in the lobby) |
| `When I switch to the person "Sam"` | Acts as another person, in a browser of their own |

```gherkin
Scenario: Two people write to each other
  Given I am the person "Hana"
  And I join the meeting "chat-check" as the host "host" named "Hana"
  When I send the chat message "Welcome, everyone"
  And I switch to the person "Sam"
  And I join the meeting "chat-check" as "Sam"
  And I open the chat
  Then the chat should show the message "Welcome, everyone" from "Hana"
```

## From nothing to a green run

What the machine needs: Docker, [DDEV](https://ddev.com), git, and Node.js 24 or later with npm. The site runs in one
DDEV project of five containers (nginx, the web app, the XMPP server, the focus and the bridge), each capped at 1 GB;
about 600 MB in use while a meeting runs.

**1. The site.** Either way makes the same site, see [The test site](#the-test-site).

The pack's own build script (the one CI runs) makes it in a DDEV project:

```bash
git clone https://github.com/webship/jitsi-meet-steps.git
SITE_DIR="$PWD/jitsi-meet-site" jitsi-meet-steps/.github/scripts/build-ddev-site.sh
```

The site answers at `https://jitsimeetsteps.ddev.site`, with the hosts `host` and `cohost`.

In the [Webship Workspace](https://github.com/webship/workspace) (container-based, DDEV by default), its plugin for this
server builds the same site in a sites folder and wires this pack into the testing setup of the site. A new workspace
has the `dev/` sites folder:

```bash
bash core/scripts/plugins.sh --require @webship.co/workspace-jitsi-meet --with-needs
bash core/scripts/plugins.sh --activate jitsi-meet --with-needs
bash core/scripts/plugins.sh --install jitsi-meet
bash dev/cmd-jitsi-meet-project.sh meetsite --install --add-users
bash dev/cmd-tools-testing.sh meetsite --run
```

That site answers at `https://meetsite.ddev.site`.

**2. A test project.**

```bash
mkdir meeting-tests && cd meeting-tests
npm init -y
npm install --save-dev webship-js @webship-js/jitsi-meet-steps
npx init-webship-js
```

**3. `playwright.config.ts`.** A meeting asks for a camera and a microphone: start Chromium with its fake devices and
allow them for the site (this repository's own [`playwright.config.ts`](playwright.config.ts) does):

```typescript
args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', /* … */],
contextOptions: { permissions: ['camera', 'microphone'], viewport: { width: 1600, height: 1000 }, ignoreHTTPSErrors: true },
```

**4. `cucumber.js`.** Add the pack's step definitions after webship-js's own, and give the world its parameters:

```javascript
requireModule: ['tsx/cjs'],
require: [
  'node_modules/webship-js/tests/step-definitions/**/*.js',
  'node_modules/@webship-js/jitsi-meet-steps/tests/step-definitions/**/*.js',
],
tags: process.env.CUCUMBER_TAGS || 'not @wip and not @must-fail',
worldParameters: {
  launchUrl: process.env.LAUNCH_URL || 'https://jitsimeetsteps.ddev.site',
  // The hosts, by handle (WEBSHIP_USER_HOST_PASSWORD and the like win).
  users: {
    host: { username: 'host', password: process.env.MEETING_HOST_PASSWORD || 'meeting-host-1234' },
  },
  // The app logs its own connection steps at the error level; leave them out.
  javascript: { mode: 'warn', levels: ['error'], ignore: 'Strophe|WebSocket connection|xmpp|authenticationRequired|WakeLock|BridgeChannel|Failed to load resource|status of 404' },
  // The waits of the pack's steps, in milliseconds: an element about to be used, what a step waits to see after an
  // action, a page to load. WEBSHIP_WAIT_LOOKUP, WEBSHIP_WAIT_STEP and WEBSHIP_WAIT_PAGE win.
  timeouts: { lookup: 5000, step: 15000, page: 30000 },
  // How long a step waits for a meeting to let a person in, or for a person's microphone to reach the others, in
  // milliseconds (MEETING_JOIN_WAIT wins).
  meeting: { joinWait: 30000 },
  // … webship-js's own parameters (minWaitTime, screenshot …)
},
```

This repository's own [`cucumber.js`](cucumber.js) is a whole example.

**5. A feature.** Copy one of the pack's features (they ship in
`node_modules/@webship-js/jitsi-meet-steps/tests/features/`) into your `tests/features/`, or write one.

**6. Run.** Set `LAUNCH_URL` to the site's address (the default is the build script's), and run:

```bash
LAUNCH_URL=https://jitsimeetsteps.ddev.site npx cucumber-js
LAUNCH_URL=https://meetsite.ddev.site npx cucumber-js       # the Workspace's site
npx cucumber-js tests/features/lobby.feature                # one feature
```

## Install

```bash
npm install --save-dev webship-js @webship-js/jitsi-meet-steps
```

Then add its steps to `cucumber.js`, after those of webship-js, as in [From nothing to a green run](#from-nothing-to-a-green-run).

The pack shares no phrase with webship-js, and loads beside the visual comparison pack (`@webship-js/diffy-steps`).
The packs for CSS frameworks (Bootstrap, Bulma, daisyUI, Headless UI, Material UI, UIkit) also have
`I close the "…" dialog`: a project that tests two systems loads each pack in a profile of its own.

In the [Webship Workspace](https://webship.co/docs/webship-workspace/1.0.x) (container-based, DDEV by default), the
[`@webship.co/workspace-jitsi-meet`](https://github.com/webship/workspace-jitsi-meet) plugin builds the site and wires
this pack into its tests: see [its Install section](https://github.com/webship/workspace-jitsi-meet#install).

## Steps

Each step's JSDoc in [`tests/step-definitions/`](tests/step-definitions) gives five ways to write it and what it says
when it fails.

### People and joining

| Step | What it does |
| --- | --- |
| `Given I am the person "Hana"` | Names the person of the scenario's own browser |
| `When I switch to the person "Sam"` | Acts as another person (a browser of their own, opened at first use) |
| `Given I am on the meeting start page` / `When I go to the meeting start page` | The start page |
| `When I start the meeting "weekly-sync" from the start page` | Types the room name and presses "Start meeting" |
| `Then the recent meetings should list "weekly-sync"` / `should not list` | The start page's recent meetings |
| `When I open the meeting "weekly-sync"` | The meeting's own address: the screen before it |
| `When I join the meeting as "Sam"` / `When I join the meeting` | Joins from the screen before the meeting |
| `When I join the meeting "weekly-sync" as "Sam"` | Opens and joins |
| `When I join the meeting "weekly-sync" as the host "host" named "Hana"` | Opens, joins and signs in as a host |
| `When I log in as the host "host"` | Signs in when the meeting waits for its host; a refusal fails with the dialog's words |
| `When I enter the meeting password "room-secret"` | Answers the "Password required" dialog |
| `Then I should be in the meeting` / `should not be` | In the meeting or not |
| `Then I should be waiting for the host` / `asked for the meeting password` / `waiting in the lobby` | Where the person waits |
| `Then the meeting should be named "Weekly Sync"` / `should not be named` | The room name in words |

### The toolbar

| Step | What it does |
| --- | --- |
| `When I turn off my microphone` / `turn on my camera` | The toolbar's buttons, before the meeting or in it |
| `Then my microphone should be on` / `my camera should be off` | As the button says |
| `When I enter the tile view` / `leave the tile view` | And `Then the meeting should be in the tile view` / `should not be` |
| `When I raise my hand` / `lower my hand` | And `Then "Sam" should have a raised hand` / `should not have` |
| `When I choose "Security options" from the more actions menu` | An item of "More actions" |
| `Then the meeting should tell me "Sam joined the meeting"` / `should not tell me` | A notice, an alert or a dialog's message |
| `When I leave the meeting` | "Leave the meeting" (a moderator with others chooses "Leave meeting") |
| `When I end the meeting for everyone` | A moderator's "End meeting for all" |
| `Then I should be on the meeting start page` / `should not be` | Where the app goes after leaving |

### The people

| Step | What it does |
| --- | --- |
| `When I open the participants pane` / `close the participants pane` / `open the chat` / `close the chat` | The side panes |
| `Then the meeting should have 2 participants` | The pane's count, or the toolbar button's |
| `Then the participants pane should list "Sam"` / `should not list` / `… as a moderator` | A row by name, and its badge |
| `Then "Sam" should be waiting in the lobby` / `should not be` | The lobby list a moderator sees |
| `When I admit "Sam" from the lobby` / `reject "Sam" from the lobby` | A moderator's answer |
| `When I mute "Sam"` / `make "Sam" a moderator` / `kick "Sam" out of the meeting` | A moderator's actions, confirmed |

### The chat and its polls

| Step | What it does |
| --- | --- |
| `When I send the chat message "Hello"` | Sends to everyone, and waits until the chat shows it |
| `Then the chat should show the message "Hello" from "Hana"` / `should not show` | A message, and who sent it |
| `When I create the poll "Lunch?" with the answers "Pizza, Salad"` | Makes and sends a poll |
| `When I vote "Pizza" in the poll "Lunch?"` | Ticks the answers and submits |
| `Then the poll "Lunch?" should show 1 vote for "Pizza"` | The results |

### Security and settings

| Step | What it does |
| --- | --- |
| `When I turn on the lobby` / `turn off the lobby` | And `Then the lobby should be on` / `off` |
| `When I set the meeting password "room-secret"` / `remove the meeting password` | And `Then the meeting should have a password` / `should not have` |
| `When I close the "Security Options" dialog` | A dialog by its title |
| `When I open the "Profile" tab of my settings` | The settings, at a tab |
| `When I change my name to "Hana K."` | And `Then my name in the meeting should be "Hana K."` / `should not be` |

## Rules of a suite

- **The suite keeps nothing on the server.** A meeting lasts while people are in it; after every scenario the pack
  leaves each meeting through the app ("Leave the meeting"), so the server ends it at once and the next scenario finds
  the room empty. CI compares the accounts and the meetings the focus and the bridge hold before and after each run.
- **Suites never create or delete accounts.** The hosts are the build script's.
- **A room name per feature.** Two scenarios that use one room one after the other are fine (each leaves it); two
  runs at once on one server should use rooms of their own.

## What the app does that a suite meets

- The toolbar, and the bar with the meeting's name, slide away a few seconds after the mouse last moved, on a timer
  the app does not restart while they show. The steps move the mouse over the meeting first, as a person does, then
  press a toolbar control as a keyboard user does (it takes the focus, Enter presses it), which works wherever the
  toolbar is (webship/webship-js#803 proposes that press in webship-js).
- A participant's row shows its buttons (Admit, Mute, the row's menu) while the mouse is over it.
- A host becomes the meeting's moderator a moment after joining (the "Moderator" mark of the person's own picture):
  the host steps wait for it, and the security options draw the lobby and the password then.
- A participant's "Mute" shows once the person's microphone has reached the meeting.
- An open dialog hides the rest of the page from assistive technology; after a scenario the pack closes it, then leaves
  the meeting and waits for the start page (the app has hung up then).
- The lobby's switch turns once the server has turned the lobby on or off, a moment after the click.
- A guest who comes before the host waits ("Waiting for a moderator…") and is let in when the host joins.
- A poll's results show to a person who voted.

## The test site

The build script [`.github/scripts/build-ddev-site.sh`](.github/scripts/build-ddev-site.sh) makes the site in a DDEV
project of type `php` (nginx, no database container), Node.js 24, with four more services
([`site/ddev/docker-compose.meet.yaml`](site/ddev/docker-compose.meet.yaml)), each container capped at 1 GB:

1. `meetweb`: the web app (`ghcr.io/jitsi/web`), nginx on port 8000 serving the meeting page and the XMPP websocket;
2. `meetxmpp`: the XMPP server (`ghcr.io/jitsi/prosody`), with internal accounts for the hosts and guests allowed;
3. `meetfocus`: the conference focus (`ghcr.io/jitsi/jicofo`), Java heap 512 MB;
4. `meetbridge`: the video bridge (`ghcr.io/jitsi/jvb`), Java heap 512 MB, media over UDP 10000 on the project's
   network address, no STUN server;
5. nginx ([`site/ddev/nginx-site.conf`](site/ddev/nginx-site.conf)) sends the project's address to the web app,
   websockets included.

The two internal passwords (the focus's and the bridge's) are made at each new site and stay in the project folder.
The hosts `host` and `cohost` get the password `meeting-host-1234` (`HOST_PASSWORD`): a test site only.

Settings: `PROJECT_NAME`, `SITE_DIR`, `APP_VERSION`, `MEMORY_LIMIT`, `HOST_PASSWORD`, `START_LOCK`; `COUNTS_ONLY=1`
prints what the server holds that a run could change (the accounts, the meetings of the focus and the bridge, the
bridge's endpoints), once no meeting is left.

The flows come from the app as it is, explored in a browser, and from reading the app's own end-to-end tests
(WebdriverIO, Apache-2.0), which find the same parts by their accessible names: the toolbar's buttons, the screen
before the meeting, the participants pane, the lobby. Nothing of them is copied.

## Not covered

- Recording, live streaming and transcription (they need further services), the shared document and the whiteboard,
  phone dial-in, end-to-end encryption, screen sharing, virtual backgrounds, breakout rooms, reactions, JWT or LDAP
  sign-in, visitors, the mobile apps, other browsers than Chromium, other languages than English.

## Licence

MIT, see [LICENSE](LICENSE).

---

Logo: the Jitsi icon of [Simple Icons](https://simpleicons.org) 16.41.0 (CC0-1.0), in its grey.
