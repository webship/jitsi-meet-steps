/**
 * @file The helpers of the video meeting steps: no step is defined here (the one hook of this file leaves the
 * meetings a scenario is still in, so the server lets them go at once).
 *
 * Every wait takes its length from webship-js's waitBudget (worldParameters.timeouts, or the WEBSHIP_WAIT_* variables),
 * and joining a meeting from this pack's own setting (worldParameters.meeting.joinWait); every press and type goes
 * through webship-js's own helpers (clickLocator, fillLocator, setChecked, ifShown); every failure goes through
 * failure(), so it says what was looked for, what is there, the page and the next step to try.
 *
 * The app names its parts for a person: the screen before a meeting has the "Enter your name" box and the "Join
 * meeting" button; the toolbar's buttons are named by what they do now ("Mute microphone", "Start camera", "Enter
 * tile view", "Leave the meeting"); the participants pane has a heading "Participants" and a list item per person;
 * dialogs are named by their titles ("Waiting for a moderator…", "Authentication required", "Password required",
 * "Security Options", "Settings"); the app's notices are status and alert regions. The toolbar slides away while the
 * mouse rests: a step moves the mouse over the meeting first, as a person does, then presses the button. The few hooks
 * of tests/selectors/meeting.json (named selectors a project may set to its own) say which part of the page a step is
 * in where the app names nothing a person reads.
 *
 * People: a scenario may have more than one person in a meeting. The browser a scenario starts with is the first
 * person; "I switch to the person …" opens another browser of its own (a context of its own, through webship-js's
 * openContext, so it keeps the smart waits and the page setups) or comes back to one already open. webship-js has no
 * people of its own yet (webship/webship-js#801 proposes them); this pack moves to them once released.
 */
const path = require('path');
const fs = require('fs');
const { After } = require('@cucumber/cucumber');
const {
  waitBudget, clickLocator, fillLocator, setChecked, oneVisible, ifShown, failure, isTimeout, excerpt, eventually,
  gotoUrl, resolveUrl, resolveUser, pageTextLocator, pollPage, humanize,
} = require('webship-js/tests/step-definitions/webship');

/** The selector preset of this pack: names a project may set to its own selectors in worldParameters.selectors.css. */
const PRESET_FILE = path.join(__dirname, '..', 'selectors', 'meeting.json');
const PRESET = JSON.parse(fs.readFileSync(PRESET_FILE, 'utf8'));

/**
 * A named selector of the registry, or the preset's.
 *
 * @param {object} world - The cucumber World.
 * @param {string} name - A name of tests/selectors/meeting.json, such as "participants pane".
 * @returns {string}
 */
function sel(world, name) {
  const css = world && world.__selectorsCss && world.__selectorsCss[name];
  return (typeof css === 'string' && css.trim()) ? css : PRESET.css[name];
}

/** The settings of this pack (worldParameters.meeting). */
function settings(world) {
  return (world && world.parameters && world.parameters.meeting) || {};
}

/**
 * How long a step waits for a meeting to let a person in (the server starts the meeting, the focus answers): MEETING_JOIN_WAIT,
 * then worldParameters.meeting.joinWait, then the page wait of webship-js. Kept below the step timeout.
 */
function joinWait(world) {
  const fromEnv = Number(process.env.MEETING_JOIN_WAIT);
  if (fromEnv > 0) return fromEnv;
  const fromConfig = Number(settings(world).joinWait);
  if (fromConfig > 0) return fromConfig;
  return waitBudget(world, 'page');
}

/** Collapses white space. */
function clean(text) {
  return String(text || '').replace(/\s+/g, ' ').trim();
}

/** Escapes a text for a regular expression. */
function escape(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** A regular expression that matches a whole text, white space collapsed. */
function wholeText(text) {
  return new RegExp(`^\\s*${escape(String(text).trim()).replace(/\s+/g, '\\s+')}\\s*$`);
}

/** Quotes a list of texts for a message: "a", "b", "c". */
function quoted(list) {
  return list.length ? list.map((t) => `"${excerpt(t, 80)}"`).join(', ') : 'none';
}

/** Splits a list a step names: "a, b and c". */
function listOf(text) {
  return String(text).split(/\s*,\s*|\s+and\s+/).map((t) => t.trim()).filter(Boolean);
}

/** The texts of the visible matches of a locator, white space collapsed, each once. */
async function visibleTexts(locator) {
  const texts = await locator.evaluateAll((els) => els
    .filter((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden')
    .map((e) => (e.innerText || e.textContent || '').replace(/\s+/g, ' ').trim())
    .filter(Boolean));
  return [...new Set(texts)];
}

/** The start of what the page shows, for a message. */
async function pageStart(world) {
  const text = await world.page.locator('body').innerText().catch(() => '');
  return `the page shows "${excerpt(text, 120)}"`;
}

/**
 * Waits for a locator to be in a state, or fails with a message of the step's own.
 *
 * @param {object} world - The cucumber World.
 * @param {import('playwright').Locator} locator - What is waited for.
 * @param {object} miss - { message, found (a function returning the text), hint }.
 * @param {object} [o] - { state: 'visible' (default), 'attached', 'hidden' or 'detached'; kind: 'lookup' (default),
 *   'step' or 'page', or a length in milliseconds }.
 */
async function waitState(world, locator, miss, o = {}) {
  const kind = o.kind || 'lookup';
  try {
    await locator.first().waitFor({ state: o.state || 'visible', timeout: typeof kind === 'number' ? kind : waitBudget(world, kind) });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    throw failure(world.page, miss.message, {
      found: miss.found ? await miss.found() : await describeStanding(world),
      hint: miss.hint || `it did not come within ${Math.round(Number(locatorWait(world, kind)) / 1000)} s; on a slow machine raise worldParameters.timeouts (WEBSHIP_WAIT_${typeof kind === 'number' ? 'PAGE' : kind.toUpperCase()}).`,
    });
  }
}

/** The length of a wait kind in milliseconds (a number is a length already). */
function locatorWait(world, kind) {
  return typeof kind === 'number' ? kind : waitBudget(world, kind);
}

// ---------------------------------------------------------------------------
// People
// ---------------------------------------------------------------------------

/** The people of the scenario: { people: Map(name → { context, page }), current: name or '' }. */
function people(world) {
  if (!world.__meetingPeople) world.__meetingPeople = { people: new Map(), current: '' };
  return world.__meetingPeople;
}

/** The name of the person whose browser the steps act in now ("first" when the scenario named nobody yet). */
function currentPerson(world) {
  const p = people(world);
  if (!p.current) {
    p.current = 'first';
    p.people.set('first', { context: world.context, page: world.page });
  }
  return p.current;
}

/**
 * Names the person whose browser the steps act in now.
 *
 * @param {object} world - The cucumber World.
 * @param {string} name - The person's name, such as "Hana".
 */
function namePerson(world, name) {
  const p = people(world);
  const other = p.people.get(name);
  if (other && other.page !== world.page) {
    throw failure(world.page, `The person "${name}" is another browser of this scenario.`, {
      found: `the people ${quoted([...p.people.keys()])}`,
      hint: `switch to that person instead: When I switch to the person "${name}"`,
    });
  }
  if (p.current && p.current !== name) p.people.delete(p.current);
  p.current = name;
  p.people.set(name, { context: world.context, page: world.page });
}

/**
 * Makes another person the one the steps act for: one already in the scenario, or a new one, who gets a browser of
 * their own (a new context with its own storage, opened by webship-js's openContext).
 *
 * @param {object} world - The cucumber World.
 * @param {string} name - The person's name.
 */
async function switchPerson(world, name) {
  const p = people(world);
  const from = currentPerson(world);
  p.people.set(from, { context: world.context, page: world.page });
  if (name === from) return;
  const known = p.people.get(name);
  if (known) {
    world.context = known.context;
    world.page = known.page;
    world.frame = null;
    p.current = name;
    await world.page.bringToFront();
    return;
  }
  await world.openContext();
  p.people.set(name, { context: world.context, page: world.page });
  p.current = name;
}

// ---------------------------------------------------------------------------
// Pages and the meeting
// ---------------------------------------------------------------------------

/** The start page's room name box. */
function roomBox(world) {
  return world.page.getByRole('textbox', { name: 'Enter room name', exact: true });
}

/** Opens the start page and waits for its room name box. */
async function openStart(world) {
  await gotoUrl(world.page, resolveUrl(world.parameters.launchUrl, '/'));
  await waitState(world, roomBox(world), {
    message: 'The page shows no start page of a meeting server (no "Enter room name" box).',
    found: () => pageStart(world),
    hint: 'check launchUrl: it is the address of the meeting server.',
  }, { kind: 'page' });
  await world.smartSettle();
}

/** The name box of the screen before a meeting. */
function nameBox(world) {
  return world.page.getByRole('textbox', { name: 'Enter your name', exact: true });
}

/** A room's path from the name a step gives: "Weekly sync" → "/weekly-sync" (as the start page makes it). */
function roomPath(room) {
  const name = String(room).trim();
  if (/^https?:\/\//.test(name) || name.startsWith('/')) return name;
  return `/${encodeURIComponent(name.replace(/\s+/g, '-').toLowerCase())}`;
}

/** Opens a meeting's own address and waits for the screen before the meeting (its name box). */
async function openMeeting(world, room) {
  await gotoUrl(world.page, resolveUrl(world.parameters.launchUrl, roomPath(room)));
  await waitState(world, nameBox(world), {
    message: `The meeting "${room}" shows no screen to join it (no "Enter your name" box).`,
    found: () => pageStart(world),
    hint: 'check launchUrl: it is the address of the meeting server.',
  }, { kind: 'page' });
  await world.smartSettle();
}

/**
 * The participants button of the toolbar: there only once a person is in the meeting. An open dialog hides the rest
 * of the page from assistive technology (aria-hidden), so the button is looked for there too: this says where the
 * person is, it is never pressed through this locator.
 */
function participantsButton(world) {
  return world.page.getByRole('button', { name: /^(Open participants panel|Close participants pane)/, includeHidden: true });
}

/** The dialog that says the meeting waits for its host. */
function waitingDialog(world) {
  return world.page.getByRole('dialog', { name: /^Waiting for a moderator/ });
}

/** The dialog that asks for the meeting's password. */
function passwordDialog(world) {
  return world.page.getByRole('dialog', { name: 'Password required', exact: true });
}

/** The screen of a person who asked to join a meeting with a lobby. */
function knockingHeading(world) {
  return world.page.getByRole('heading', { name: /^Asking to join meeting/ });
}

/** The app's notices: status and alert regions, and the dialogs that carry a message. */
function notices(world) {
  return world.page.locator('[role="status"], [role="alert"], [role="dialog"]');
}

/**
 * Where a person stands now: 'meeting', 'waiting' (for the host), 'password', 'lobby' (asking to join), 'screen'
 * (the screen before the meeting) or 'start' (the start page), or '' when none of those shows.
 */
async function standing(world) {
  if (await participantsButton(world).count()) return 'meeting';
  if (await waitingDialog(world).count()) return 'waiting';
  if (await passwordDialog(world).count()) return 'password';
  if (await knockingHeading(world).count()) return 'lobby';
  if (await nameBox(world).count()) return 'screen';
  if (await roomBox(world).count()) return 'start';
  return '';
}

/** Says where a person stands, for a message. */
const STANDING = {
  meeting: 'in the meeting',
  waiting: 'waiting for the host ("Waiting for a moderator…")',
  password: 'asked for the meeting password',
  lobby: 'asking to join (the lobby)',
  screen: 'on the screen before the meeting',
  start: 'on the start page',
  '': 'nowhere a meeting step knows',
};

/** Where a person stands, in words, with the notice the app shows. */
async function describeStanding(world) {
  const where = STANDING[await standing(world)];
  const said = (await visibleTexts(notices(world))).filter((t) => !/^Security Options|^Settings/.test(t));
  return `the person is ${where}${said.length ? `; the app says ${quoted(said.slice(0, 3))}` : ''}`;
}

/**
 * Presses "Join meeting" on the screen before a meeting, then waits until the person is in it, waits for the host,
 * is asked for the password, or asks to join (the lobby).
 *
 * @param {object} world - The cucumber World.
 * @param {string} [name] - The name to join with; the box keeps the one the person gave before when it is left out.
 * @returns {Promise<string>} Where the person stands then.
 */
async function joinFromScreen(world, name) {
  await waitState(world, nameBox(world), {
    message: 'The page shows no screen before a meeting (no "Enter your name" box).',
    found: () => describeStanding(world),
    hint: 'open the meeting first: When I open the meeting "…"',
  });
  if (name !== undefined) await fillLocator(world.page, nameBox(world), name, 'Enter your name');
  await clickLocator(world.page, world.page.getByRole('button', { name: 'Join meeting', exact: true }), 'Join meeting', { world });
  const outcome = participantsButton(world).or(waitingDialog(world)).or(passwordDialog(world)).or(knockingHeading(world));
  await waitState(world, outcome, {
    message: 'The meeting did not let the person in, and asked nothing.',
    found: () => describeStanding(world),
    hint: 'the server starts a meeting within a few seconds; on a slow machine set worldParameters.meeting.joinWait (MEETING_JOIN_WAIT).',
  }, { state: 'attached', kind: joinWait(world) });
  await world.smartSettle();
  return standing(world);
}

/**
 * Waits until the person is a moderator of the meeting: the "Moderator" mark of the person's own picture. A host who
 * signs in is made one a moment after joining; what only a moderator sees (the lobby, the password) is drawn then.
 */
async function becomeModerator(world) {
  await waitState(world, world.page.locator(sel(world, 'own picture')).getByRole('img', { name: 'Moderator', exact: true }), {
    message: 'The person joined, but was not made a moderator of the meeting.',
    found: () => describeStanding(world),
    hint: 'a host who signs in is made a moderator; a guest is not: When I log in as the host "host"',
  }, { state: 'attached', kind: joinWait(world) });
}

/** Waits until the person is in the meeting, or fails saying where the person is. */
async function inMeeting(world, kind) {
  await waitState(world, participantsButton(world), {
    message: 'The person is not in the meeting.',
    found: () => describeStanding(world),
    hint: 'join it first: When I join the meeting "…" as "…"',
  }, { state: 'attached', kind: kind || 'lookup' });
}

/**
 * Signs in as a host in the dialog of a meeting that waits for its host, with an account of worldParameters.users,
 * and waits until the person is in the meeting; fails with the dialog's own refusal.
 *
 * @param {object} world - The cucumber World.
 * @param {string} handle - The account's handle in worldParameters.users.
 */
async function logInAsHost(world, handle) {
  const user = resolveUser(world, handle);
  await waitState(world, waitingDialog(world), {
    message: 'The meeting does not ask for its host.',
    found: () => describeStanding(world),
    hint: 'a meeting asks for its host when the first person joins it: When I join the meeting "…" as "…"',
  });
  await clickLocator(world.page, waitingDialog(world).getByRole('button', { name: 'Log-in', exact: true }), 'Log-in', { world });
  const dialog = world.page.getByRole('dialog', { name: 'Authentication required', exact: true });
  await waitState(world, dialog, { message: 'The sign-in dialog of the host did not open.', found: () => describeStanding(world) });
  await fillLocator(world.page, dialog.getByRole('textbox', { name: 'User', exact: true }), user.username, 'User');
  await fillLocator(world.page, dialog.getByRole('textbox', { name: 'User password', exact: true }), user.password || '', 'User password');
  await clickLocator(world.page, dialog.getByRole('button', { name: 'Login', exact: true }), 'Login', { world });
  const refused = dialog.getByText(/incorrect|not authori[sz]ed|failed/i);
  await waitState(world, participantsButton(world).or(refused), {
    message: `The host "${handle}" was not let into the meeting.`,
    found: () => describeStanding(world),
    hint: 'on a slow machine set worldParameters.meeting.joinWait (MEETING_JOIN_WAIT).',
  }, { state: 'attached', kind: joinWait(world) });
  if (!await participantsButton(world).count()) {
    throw failure(world.page, `The meeting refused the host "${handle}" (user "${user.username}").`, {
      found: `the dialog says "${clean(await refused.first().innerText())}"`,
      hint: `check the account's password in worldParameters.users.${handle} (or WEBSHIP_USER_${handle.toUpperCase()}_PASSWORD).`,
    });
  }
  await becomeModerator(world);
  await world.smartSettle();
}

// ---------------------------------------------------------------------------
// The toolbar
// ---------------------------------------------------------------------------

/** The part of the page that shows the meeting (moving the mouse over it brings the toolbar back). */
function stage(world) {
  return world.page.locator(sel(world, 'meeting stage'));
}

/**
 * Brings the toolbar (and the bar with the meeting's name) into view, as a person does: the mouse moves over the
 * meeting. The app wakes on a move, so the mouse goes to two points of the meeting, one after the other (a mouse that
 * rests where it was moves nothing).
 */
async function wakeToolbar(world, target) {
  const area = world.page.locator(sel(world, 'meeting stage')).first();
  if (!await area.count()) return true;
  const box = await area.boundingBox();
  if (!box) return true;
  const x = box.x + box.width * 0.5;
  const y = box.y + box.height * 0.4;
  await world.page.mouse.move(x, y);
  await world.page.mouse.move(x + 40, y + 24, { steps: 4 });
  // The toolbar slides in from below the page: wait until the button (or the toolbar) is whole in the window.
  const element = target ? await target.first().elementHandle({ timeout: waitBudget(world, 'lookup') }) : null;
  // Shown is what the app says (its toolbar carries the class "visible"; a toolbar that is sliding away has lost it),
  // and the button whole in the window (the slide-in is over).
  const inView = await pollPage(world.page, ([el, css]) => {
    const bar = document.querySelector(css);
    const node = el || bar;
    if (!bar || !node || !bar.classList.contains('visible')) return false;
    const r = node.getBoundingClientRect();
    return r.height > 0 && r.top >= 0 && r.bottom <= window.innerHeight + 1;
  }, [element, sel(world, 'toolbar')], waitBudget(world, 'lookup'));
  // The mouse rests on the button then, as a person's does before a click: the toolbar stays while the mouse is on it.
  const at = inView && element ? await element.boundingBox() : null;
  if (at) await world.page.mouse.move(at.x + at.width * 0.5, at.y + at.height * 0.5, { steps: 2 });
  return inView;
}

/** The buttons of the toolbar, for a message. */
async function toolbarButtons(world) {
  const names = await world.page.locator(sel(world, 'toolbar')).getByRole('button').evaluateAll((els) => els
    .map((e) => e.getAttribute('aria-label') || e.textContent.trim()).filter(Boolean));
  return [...new Set(names)];
}

/**
 * Presses a control of the meeting's toolbar (or of its "More actions" menu) as a keyboard user does: the control takes
 * the focus and Enter presses it. The toolbar slides away a few seconds after the mouse last moved, on a timer the app
 * does not restart while the toolbar shows, so a mouse press can lose the button as it slides; the keyboard reaches the
 * control wherever the toolbar is. A failure says why, in plain words.
 *
 * webship-js's clickLocator() presses with the mouse only; webship/webship-js#803 proposes a keyboard press of its own.
 *
 * @param {object} world - The cucumber World.
 * @param {import('playwright').Locator} control - The control.
 * @param {string} label - The name for a message.
 */
async function pressControl(world, control, label) {
  const target = await oneVisible(control);
  try {
    await target.first().press('Enter', { timeout: waitBudget(world, 'lookup') });
  } catch (e) {
    throw failure(world.page, `Could not press "${label}": ${isTimeout(e) ? 'it did not take the focus' : humanize(e)}.`, {
      found: await describeStanding(world),
      hint: 'a dialog over the meeting keeps the toolbar from the keyboard: close it first.',
    });
  }
}

/**
 * Presses a button of the toolbar by its name (a RegExp or a whole text).
 *
 * @param {object} world - The cucumber World.
 * @param {string|RegExp} name - The button's accessible name.
 * @param {string} label - The name for a message.
 */
async function pressToolbar(world, name, label) {
  const button = world.page.locator(sel(world, 'toolbar')).getByRole('button', typeof name === 'string' ? { name, exact: true } : { name });
  await waitState(world, button, {
    message: `The toolbar has no button "${label}".`,
    found: async () => `the buttons ${quoted(await toolbarButtons(world))}`,
    hint: 'a meeting\'s toolbar shows once the person is in it: When I join the meeting "…" as "…"',
  }, { state: 'attached' });
  // The mouse moves over the meeting first, as a person's does: the toolbar shows, and so do the menus some of its
  // buttons open ("More actions", the leave menu). The press itself is the keyboard's (see pressControl).
  await wakeToolbar(world, await oneVisible(button));
  await pressControl(world, button, label);
}

/** The button of the "More actions" menu by its name, opening the menu first. */
async function chooseMoreAction(world, name) {
  const menu = world.page.getByRole('dialog', { name: 'More actions menu', exact: true });
  // Open now or not: nothing was pressed since, so the page is read as it is.
  if (!await menu.count()) {
    await pressToolbar(world, 'More actions', 'More actions');
    await waitState(world, menu, { message: 'The "More actions" menu did not open.', found: () => describeStanding(world) });
  }
  const item = menu.getByRole('button', { name, exact: true });
  await waitState(world, item, {
    message: `The "More actions" menu has no "${name}".`,
    found: async () => `the menu offers ${quoted(await menu.getByRole('button').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') || e.textContent.trim())))}`,
    hint: 'name an item as its button names it, letter case included: "Security options", "Open settings".',
  }, { state: 'attached' });
  await pressControl(world, item, name);
}

/** The devices a person turns on and off: the toolbar's buttons for each state. */
const DEVICES = {
  microphone: { on: 'Mute microphone', off: 'Unmute microphone' },
  camera: { on: 'Stop camera', off: 'Start camera' },
};

/** Whether a device is on ('on'), off ('off'), or neither shows yet (''). */
async function deviceState(world, device) {
  const names = DEVICES[device];
  if (await world.page.getByRole('button', { name: names.on, exact: true }).count()) return 'on';
  if (await world.page.getByRole('button', { name: names.off, exact: true }).count()) return 'off';
  return '';
}

/** Waits until a device is on or off, or fails saying what it is. */
async function waitDevice(world, device, wanted) {
  const button = world.page.getByRole('button', { name: DEVICES[device][wanted], exact: true });
  await waitState(world, button, {
    message: `The ${device} is not ${wanted}.`,
    found: async () => {
      const now = await deviceState(world, device);
      return now ? `it is ${now}` : `the toolbar shows no ${device} button (the browser may still connect it)`;
    },
    hint: device === 'camera' ? 'turn it with: When I turn on my camera' : 'turn it with: When I turn on my microphone',
  }, { state: 'attached', kind: 'step' });
}

// ---------------------------------------------------------------------------
// Panes: the chat and the participants
// ---------------------------------------------------------------------------

/** The participants pane. */
function participantsPane(world) {
  return world.page.locator(sel(world, 'participants pane'));
}

/** Opens the participants pane when it is closed. */
async function openParticipants(world) {
  await inMeeting(world);
  if (!await world.page.getByRole('button', { name: 'Close participants pane', exact: true }).count()) {
    await pressToolbar(world, /^Open participants panel/, 'Open participants panel');
  }
  await waitState(world, participantsPane(world).getByRole('heading', { name: 'Participants', exact: true }), {
    message: 'The participants pane did not open.',
    found: () => describeStanding(world),
  }, { state: 'attached' });
  // The pane slides in: its rows are where a person points once it has settled.
  await world.smartSettle();
}

/** The person's row of the participants pane (or of its lobby list) by the person's name (its name, whole). */
function personRow(world, name) {
  return participantsPane(world).getByRole('listitem')
    .filter({ has: world.page.locator(sel(world, 'participant name')).filter({ hasText: wholeText(name) }) });
}

/** A lobby row: one with an "Admit …" button. */
function lobbyRow(world, name) {
  return personRow(world, name).filter({ has: world.page.getByRole('button', { name: `Admit ${name}`, exact: true }) });
}

/** A participant row: one without an "Admit …" button. */
function participantRow(world, name) {
  return personRow(world, name).filter({ hasNot: world.page.getByRole('button', { name: `Admit ${name}`, exact: true }) });
}

/** The names the participants pane lists (the lobby's and the meeting's). */
async function listedPeople(world) {
  const names = await participantsPane(world).locator(sel(world, 'participant name')).evaluateAll((els) => els.map((e) => e.textContent.trim()));
  return [...new Set(names.filter(Boolean))];
}

/** Reads the number of participants: the pane's "Meeting participants (N)", else the toolbar button's label. */
async function participantCount(world) {
  const heading = participantsPane(world).getByText(/^Meeting participants \(\d+\)$/);
  if (await heading.count()) return Number((await heading.first().innerText()).match(/\((\d+)\)/)[1]);
  const button = world.page.getByRole('button', { name: /^Open participants panel\. \d+ participants?$/ });
  if (await button.count()) return Number((await button.first().getAttribute('aria-label')).match(/(\d+) participant/)[1]);
  return null;
}

/**
 * Opens a row's own menu ("More participant options", or "More moderation options <name>" in the lobby) and presses
 * one of its items.
 */
async function rowAction(world, row, menuName, item, who) {
  await waitState(world, row, {
    message: `The participants pane lists no "${who}".`,
    found: async () => `the pane lists ${quoted(await listedPeople(world))}`,
    hint: 'a person shows there once in the meeting (or in its lobby).',
  }, { kind: 'step' });
  await row.first().hover({ timeout: waitBudget(world, 'lookup') });
  await clickLocator(world.page, row.first().getByRole('button', { name: menuName, exact: true }), menuName, { world });
  const action = world.page.getByRole('button', { name: item, exact: true });
  await waitState(world, action, {
    message: `The menu of "${who}" has no "${item}".`,
    found: async () => `the page offers the buttons ${quoted((await visibleTexts(participantsPane(world).getByRole('button'))).slice(0, 12))}`,
    hint: 'only a moderator sees what a moderator may do; check it with: Then "…" should be a moderator',
  });
  await clickLocator(world.page, action, item, { world });
}

/** Presses the confirming button of a dialog a moderator's action opens ("Kick", "Yes"). */
async function confirm(world, title, button) {
  const dialog = world.page.getByRole('dialog', { name: title, exact: true });
  await waitState(world, dialog, { message: `The dialog "${title}" did not open.`, found: () => describeStanding(world) });
  await clickLocator(world.page, dialog.getByRole('button', { name: button, exact: true }), button, { world });
  await waitState(world, dialog, { message: `The dialog "${title}" did not close.` }, { state: 'detached', kind: 'step' });
}

/** The chat panel's tab panel ("Chat" or "Polls"), opening the chat and the tab when they are not shown. */
async function openChatTab(world, tab) {
  await inMeeting(world);
  if (!await world.page.getByRole('tablist', { name: 'Chat and Polls' }).count()) {
    await pressToolbar(world, 'Open chat', 'Open chat');
  }
  const tabButton = world.page.getByRole('tab', { name: new RegExp(`^${tab}`) });
  await waitState(world, tabButton, { message: `The chat shows no "${tab}" tab.`, found: () => describeStanding(world) });
  if (await tabButton.first().getAttribute('aria-selected') !== 'true') await clickLocator(world.page, tabButton, tab, { world });
  const panel = world.page.getByRole('tabpanel', { name: tab, exact: true });
  await waitState(world, panel, { message: `The "${tab}" tab did not open.`, found: () => describeStanding(world) });
  return panel;
}

/** The chat's messages: { from, text, mine } each. */
async function chatMessages(world) {
  return world.page.locator(sel(world, 'chat message')).evaluateAll((els, s) => els.map((e) => {
    const from = e.querySelector(s.from);
    const text = e.querySelector(s.text);
    const body = text ? text.cloneNode(true) : null;
    if (body) body.querySelectorAll('.sr-only, [class*="timestamp"], [class*="Footer"]').forEach((x) => x.remove());
    return {
      from: from ? from.textContent.trim() : '',
      text: body ? body.textContent.replace(/\s+/g, ' ').trim() : '',
      mine: /\blocal\b/.test(e.className),
    };
  }), { from: sel(world, 'chat message sender'), text: sel(world, 'chat message text') });
}

/** A poll of the polls tab, by its question: the innermost block that holds the question and its answers. */
function pollBlock(panel, question) {
  return panel.locator('div').filter({ hasText: question }).filter({ has: panel.page().getByRole('list') }).last();
}

/** The questions of the polls the tab shows, for a message. */
async function pollQuestions(panel) {
  const texts = await panel.locator('div').filter({ has: panel.page().getByRole('list') }).evaluateAll((els) => els
    .map((e) => (e.innerText.split('\n')[0] || '').trim()));
  return [...new Set(texts.filter((t) => t && t !== 'Create a poll'))];
}

// ---------------------------------------------------------------------------
// Dialogs: security and settings
// ---------------------------------------------------------------------------

/** The "Security Options" dialog, opened from the "More actions" menu when it is not open. */
async function securityDialog(world) {
  const dialog = world.page.getByRole('dialog', { name: 'Security Options', exact: true });
  if (!await dialog.count()) {
    await inMeeting(world);
    await chooseMoreAction(world, 'Security options');
  }
  await waitState(world, dialog, { message: 'The security options did not open.', found: () => describeStanding(world) });
  return dialog;
}

/** The "Settings" dialog at one of its tabs ("Audio", "Video", "Profile", "General" …). */
async function settingsTab(world, tab) {
  const dialog = world.page.getByRole('dialog', { name: 'Settings', exact: true });
  if (!await dialog.count()) {
    await inMeeting(world);
    await chooseMoreAction(world, 'Open settings');
  }
  await waitState(world, dialog, { message: 'The settings did not open.', found: () => describeStanding(world) });
  const tabButton = dialog.getByRole('tab', { name: tab, exact: true });
  await waitState(world, tabButton, {
    message: `The settings have no "${tab}" tab.`,
    found: async () => `the tabs ${quoted(await visibleTexts(dialog.getByRole('tab')))}`,
    hint: 'name a tab as it reads: "Audio", "Video", "Profile", "General".',
  });
  if (await tabButton.getAttribute('aria-selected') !== 'true') await clickLocator(world.page, tabButton, tab, { world });
  const panel = dialog.getByRole('tabpanel', { name: tab, exact: true });
  await waitState(world, panel, { message: `The "${tab}" tab did not open.` });
  return { dialog, panel };
}

/** The person's own name in the meeting (the "Edit display name, …" button of the person's own picture). */
async function ownName(world) {
  const button = world.page.getByRole('button', { name: /^Edit display name, / });
  if (!await button.count()) return null;
  return (await button.first().getAttribute('aria-label')).replace(/^Edit display name, /, '');
}

// ---------------------------------------------------------------------------
// Leaving
// ---------------------------------------------------------------------------

/**
 * Presses "Leave the meeting"; a moderator with others in the meeting is asked to leave or to end it for all, and
 * chooses `choice` ("Leave meeting" or "End meeting for all").
 */
async function pressLeave(world, choice) {
  await inMeeting(world);
  await pressToolbar(world, 'Leave the meeting', 'Leave the meeting');
  // Either the app asks (a moderator with others in the meeting), or the person is out of it at once.
  const menu = world.page.getByRole('dialog', { name: 'Leave the meeting', exact: true });
  const out = world.page.locator('body').filter({ hasNot: participantsButton(world) });
  await waitState(world, menu.or(out), {
    message: 'Pressing "Leave the meeting" did nothing.',
    found: () => describeStanding(world),
  }, { state: 'attached', kind: 'step' });
  if (await menu.count()) {
    await pressControl(world, menu.getByRole('button', { name: choice, exact: true }), choice);
  } else if (choice !== 'Leave meeting') {
    throw failure(world.page, `The meeting did not offer "${choice}".`, {
      found: 'leaving did not ask (the person is the only one in it, or no moderator)',
      hint: 'a moderator is asked whether to end the meeting for all while others are in it.',
    });
  }
}

// After every scenario: each person still in a meeting leaves it through the app, so the server ends the meeting at
// once and the next scenario (or run) finds the room empty. Registered after webship-js, so cucumber runs it before
// webship-js closes the browser.
After(async function () {
  const state = this.__meetingPeople;
  const pages = state ? [...state.people.values()].map((p) => p.page) : [this.page];
  for (const page of pages) {
    if (!page || page.isClosed()) continue;
    const button = page.getByRole('button', { name: 'Leave the meeting', exact: true, includeHidden: true });
    const inMeetingNow = page.getByRole('button', { name: /^(Open participants panel|Close participants pane)/, includeHidden: true });
    if (!await inMeetingNow.count()) continue;
    try {
      // The person's browser comes to the front, as when the steps switch to the person.
      await page.bringToFront();
      // A menu left open (a participant's menu, the more actions menu) holds the keyboard: Escape closes it. A dialog
      // left open (the security options, the settings) is closed with its own button.
      await page.keyboard.press('Escape');
      const open = page.getByRole('dialog').getByRole('button', { name: 'Close dialog', exact: true });
      if (await open.count()) await open.first().click({ timeout: waitBudget(this, 'lookup') });
      try {
        await page.getByRole('dialog').first().waitFor({ state: 'detached', timeout: waitBudget(this, 'step') });
      } catch (e) {
        // A dialog that stays does not stop the leaving below; anything else does.
        if (!isTimeout(e)) throw e;
      }
      await wakeToolbar({ page, __selectorsCss: this.__selectorsCss }, button);
      await button.press('Enter', { timeout: waitBudget(this, 'step') });
      const menu = page.getByRole('dialog', { name: 'Leave the meeting', exact: true });
      const out = page.locator('body').filter({ hasNot: inMeetingNow });
      await menu.or(out).first().waitFor({ state: 'attached', timeout: waitBudget(this, 'step') });
      if (await menu.count()) await menu.getByRole('button', { name: 'Leave meeting', exact: true }).press('Enter', { timeout: waitBudget(this, 'lookup') });
      // The app has hung up once it shows the start page again; a browser closed before that leaves its person in
      // the meeting until the server times the connection out.
      await page.getByRole('textbox', { name: 'Enter room name', exact: true }).waitFor({ state: 'visible', timeout: waitBudget(this, 'page') });
    } catch (e) {
      // A page that cannot leave (closed, or kicked out meanwhile) is closed with the browser; the server lets its
      // meeting go once its connection times out.
      if (!isTimeout(e)) process.stderr.write(`\n[meeting steps] could not leave a meeting after the scenario: ${excerpt(e.message, 160)}\n`);
    }
  }
});

module.exports = {
  // webship-js
  waitBudget, clickLocator, fillLocator, setChecked, oneVisible, ifShown, failure, isTimeout, excerpt, eventually,
  gotoUrl, resolveUrl, resolveUser, pageTextLocator,
  // this pack
  PRESET, sel, settings, joinWait, clean, escape, wholeText, quoted, listOf, visibleTexts, pageStart, waitState,
  people, currentPerson, namePerson, switchPerson,
  roomBox, openStart, nameBox, roomPath, openMeeting, participantsButton, waitingDialog, passwordDialog, knockingHeading,
  notices, standing, describeStanding, joinFromScreen, inMeeting, becomeModerator, logInAsHost,
  stage, wakeToolbar, toolbarButtons, pressControl, pressToolbar, chooseMoreAction, DEVICES, deviceState, waitDevice,
  participantsPane, openParticipants, personRow, lobbyRow, participantRow, listedPeople, participantCount, rowAction, confirm,
  openChatTab, chatMessages, pollBlock, pollQuestions,
  securityDialog, settingsTab, ownName, pressLeave,
};
