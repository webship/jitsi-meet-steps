/**
 * @file The people of a scenario, the start page, and joining a meeting: the screen before it, the host who signs in,
 * the guest who waits for the host, the password, the lobby.
 */
const { Given, When, Then } = require('@cucumber/cucumber');
const h = require('./meeting-helpers');

/**
 * Names the person whose browser the steps act in now (the scenario's own browser, before any other person comes).
 *
 * Example #1: Given I am the person "Hana"
 * Example #2: Given I am the person "Sam"
 * Example #3: And I am the person "The host"
 * Example #4: Given am the person "Hana"
 * Example #5: Given we am the person "Lea"
 */
Given(/^(?:I |we )*am the person "([^"]+)"$/, async function (name) {
  h.namePerson(this, name);
});

/**
 * Acts as another person from now on: one already in the scenario, or a new one, who gets a browser of their own
 * (cookies and storage of their own, as on another computer). The scenario's first browser is "first" until a step
 * names it.
 *
 * Example #1: When I switch to the person "Sam"
 * Example #2: When I switch to the person "Hana"
 * Example #3: And I switch to the person "first"
 * Example #4: Given I switch to the person "Lea"
 * Example #5: When switch to the person "Sam"
 */
When(/^(?:I |we )*switch to the person "([^"]+)"$/, async function (name) {
  await h.switchPerson(this, name);
});

/**
 * Opens the start page of the meeting server (its room name box).
 *
 * Example #1: Given I am on the meeting start page
 * Example #2: When I go to the meeting start page
 * Example #3: And I am on the meeting start page
 * Example #4: Given am on the meeting start page
 * Example #5: When we go to the meeting start page
 */
Given(/^(?:I |we )*(?:am on|go to) the meeting start page$/, async function () {
  await h.openStart(this);
});

/**
 * Starts a meeting from the start page: types its room name and presses "Start meeting", then waits for the screen
 * before the meeting.
 *
 * Example #1: When I start the meeting "weekly-sync" from the start page
 * Example #2: When I start the meeting "design review" from the start page
 * Example #3: And I start the meeting "team-call" from the start page
 * Example #4: When start the meeting "weekly-sync" from the start page
 * Example #5: When we start the meeting "standup" from the start page
 */
When(/^(?:I |we )*start the meeting "([^"]+)" from the start page$/, async function (room) {
  await h.waitState(this, h.roomBox(this), {
    message: 'The page is not the start page (no "Enter room name" box).',
    found: () => h.describeStanding(this),
    hint: 'open it first: Given I am on the meeting start page',
  });
  await h.fillLocator(this.page, h.roomBox(this), room, 'Enter room name');
  await h.clickLocator(this.page, this.page.getByRole('button', { name: 'Start meeting', exact: true }), 'Start meeting', { world: this });
  await h.waitState(this, h.nameBox(this), {
    message: `The meeting "${room}" did not open.`,
    found: () => h.describeStanding(this),
  }, { kind: 'page' });
  await this.smartSettle();
});

/**
 * The start page's list of recent meetings lists a room, or does not (the browser keeps the list of the meetings the
 * person was in).
 *
 * Example #1: Then the recent meetings should list "weekly-sync"
 * Example #2: Then the recent meetings should not list "board-meeting"
 * Example #3: And the recent meetings should list "team-call"
 * Example #4: Then recent meetings should list "weekly-sync"
 * Example #5: But the recent meetings should not list "weekly-sync"
 */
Then(/^(?:the )*recent meetings should( not)* list "([^"]+)"$/, async function (not, room) {
  await h.waitState(this, h.roomBox(this), {
    message: 'The page is not the start page.',
    found: () => h.describeStanding(this),
    hint: 'open it first: Given I am on the meeting start page',
  }, { kind: 'step' });
  const region = this.page.getByRole('region', { name: 'Recent', exact: true });
  const entry = this.page.getByRole('button', { name: room, exact: true });
  await h.waitState(this, entry, {
    message: not ? `The recent meetings list "${room}".` : `The recent meetings do not list "${room}".`,
    found: async () => {
      const names = await h.visibleTexts(this.page.locator('main').getByRole('button'));
      return (await region.count()) ? `the list says "${h.excerpt(await region.innerText(), 120)}"` : `the buttons ${h.quoted(names)}`;
    },
    hint: 'a meeting shows there once the person has left it.',
  }, { state: not ? 'detached' : 'visible', kind: 'step' });
});

/**
 * Opens a meeting by its own address (the room name, or a path) and waits for the screen before the meeting.
 *
 * Example #1: When I open the meeting "weekly-sync"
 * Example #2: Given I open the meeting "design-review"
 * Example #3: And I open the meeting "/team-call"
 * Example #4: When open the meeting "weekly-sync"
 * Example #5: When we open the meeting "standup"
 */
When(/^(?:I |we )*open the meeting "([^"]+)"$/, async function (room) {
  await h.openMeeting(this, room);
});

/**
 * Joins the meeting of the screen before it (with the name given, or the one in its box), and waits until the person is
 * in it, waits for the host, is asked for the password, or asks to join.
 *
 * Example #1: When I join the meeting as "Sam"
 * Example #2: When I join the meeting
 * Example #3: And I join the meeting as "Hana"
 * Example #4: When join the meeting as "Lea"
 * Example #5: When we join the meeting as "The guests"
 */
When(/^(?:I |we )*join the meeting(?: as "([^"]+)")*$/, async function (name) {
  await h.joinFromScreen(this, name === undefined ? undefined : name);
});

/**
 * Opens a meeting by its room name and joins it with a name, in one step.
 *
 * Example #1: When I join the meeting "weekly-sync" as "Sam"
 * Example #2: Given I join the meeting "design-review" as "Hana"
 * Example #3: And I join the meeting "team-call" as "Lea"
 * Example #4: When join the meeting "weekly-sync" as "Sam"
 * Example #5: When we join the meeting "standup" as "The guests"
 */
When(/^(?:I |we )*join the meeting "([^"]+)" as "([^"]+)"$/, async function (room, name) {
  await h.openMeeting(this, room);
  await h.joinFromScreen(this, name);
});

/**
 * Joins a meeting by its room name as its host: joins with a name, and when the meeting waits for its host, signs in
 * with an account of worldParameters.users (its handle).
 *
 * Example #1: Given I join the meeting "weekly-sync" as the host "host" named "Hana"
 * Example #2: When I join the meeting "design-review" as the host "cohost" named "Lea"
 * Example #3: And I join the meeting "team-call" as the host "host" named "The host"
 * Example #4: Given join the meeting "weekly-sync" as the host "host" named "Hana"
 * Example #5: Given we join the meeting "standup" as the host "host" named "Hana"
 */
When(/^(?:I |we )*join the meeting "([^"]+)" as the host "([^"]+)" named "([^"]+)"$/, async function (room, handle, name) {
  h.resolveUser(this, handle);
  await h.openMeeting(this, room);
  const where = await h.joinFromScreen(this, name);
  if (where === 'waiting') {
    await h.logInAsHost(this, handle);
  } else {
    // The meeting had begun: a host who joins it without being asked is not signed in, so is no moderator here.
    await h.inMeeting(this);
  }
});

/**
 * Signs in as the host when the meeting waits for its host ("Log-in" in the "Waiting for a moderator…" dialog), with an
 * account of worldParameters.users, and waits until the person is in the meeting. A refusal fails with the dialog's
 * own words.
 *
 * Example #1: When I log in as the host "host"
 * Example #2: When I log in as the host "cohost"
 * Example #3: And I log in as the host "host"
 * Example #4: When log in as the host "host"
 * Example #5: When we log in as the host "cohost"
 */
When(/^(?:I |we )*log in as the host "([^"]+)"$/, async function (handle) {
  await h.logInAsHost(this, handle);
});

/**
 * Types the meeting's password in the "Password required" dialog and presses "OK", then waits until the person is in
 * the meeting (a wrong password leaves the dialog open).
 *
 * Example #1: When I enter the meeting password "room-secret"
 * Example #2: When I enter the meeting password "1234"
 * Example #3: And I enter the meeting password "room-secret"
 * Example #4: When enter the meeting password "room-secret"
 * Example #5: When we enter the meeting password "room-secret"
 */
When(/^(?:I |we )*enter the meeting password "([^"]*)"$/, async function (password) {
  const dialog = h.passwordDialog(this);
  await h.waitState(this, dialog, {
    message: 'The meeting does not ask for a password.',
    found: () => h.describeStanding(this),
    hint: 'a meeting asks for one once a moderator set it: When I set the meeting password "…"',
  });
  await h.fillLocator(this.page, dialog.getByRole('textbox').first(), password, 'the meeting password');
  await h.clickLocator(this.page, dialog.getByRole('button', { name: 'OK', exact: true }), 'OK', { world: this });
  await h.waitState(this, h.participantsButton(this), {
    message: 'The meeting did not take the password.',
    found: () => h.describeStanding(this),
    hint: 'check the password the moderator set.',
  }, { state: 'attached', kind: h.joinWait(this) });
  await this.smartSettle();
});

/**
 * The person is in the meeting (its toolbar shows the participants), or is not.
 *
 * Example #1: Then I should be in the meeting
 * Example #2: Then I should not be in the meeting
 * Example #3: And I should be in the meeting
 * Example #4: Then should be in the meeting
 * Example #5: But we should not be in the meeting
 */
Then(/^(?:I |we )*should( not)* be in the meeting$/, async function (not) {
  await h.waitState(this, h.participantsButton(this), {
    message: not ? 'The person is in the meeting.' : 'The person is not in the meeting.',
    found: () => h.describeStanding(this),
    hint: not ? 'leave it first: When I leave the meeting' : 'join it first: When I join the meeting "…" as "…"',
  }, { state: not ? 'detached' : 'attached', kind: 'step' });
});

/**
 * Where the person waits before the meeting: for its host ("Waiting for a moderator…"), for the meeting's password
 * ("Password required"), or in its lobby ("Asking to join meeting…").
 *
 * Example #1: Then I should be waiting for the host
 * Example #2: Then I should be asked for the meeting password
 * Example #3: Then I should be waiting in the lobby
 * Example #4: And I should be waiting for the host
 * Example #5: Then should be waiting in the lobby
 */
Then(/^(?:I |we )*should be (waiting for the host|asked for the meeting password|waiting in the lobby)$/, async function (what) {
  const target = {
    'waiting for the host': h.waitingDialog(this),
    'asked for the meeting password': h.passwordDialog(this),
    'waiting in the lobby': h.knockingHeading(this),
  }[what];
  await h.waitState(this, target, {
    message: `The person is not ${what}.`,
    found: () => h.describeStanding(this),
    hint: 'join the meeting first: When I join the meeting "…" as "…"',
  }, { kind: h.joinWait(this) });
});

/**
 * The meeting's name, as the screen before it shows it, and the meeting on its top bar while the toolbar shows (the
 * app shows that bar once others are in the meeting): the room name in words, "weekly-sync" shows as "Weekly Sync".
 *
 * Example #1: Then the meeting should be named "Weekly Sync"
 * Example #2: Then the meeting should be named "Design Review"
 * Example #3: And the meeting should be named "Team Call"
 * Example #4: Then meeting should be named "Weekly Sync"
 * Example #5: But the meeting should not be named "Board Meeting"
 */
Then(/^(?:the )*meeting should( not)* be named "([^"]+)"$/, async function (not, name) {
  const names = this.page.locator(h.sel(this, 'meeting name'));
  // In a meeting the name sits on the bar that slides away with the toolbar: the mouse brings it back.
  if (await h.participantsButton(this).count()) await h.wakeToolbar(this);
  await h.waitState(this, names.filter({ hasText: h.wholeText(name), visible: true }), {
    message: not ? `The meeting is named "${name}".` : `The meeting is not named "${name}".`,
    found: async () => {
      const shown = await h.visibleTexts(names);
      return shown.length ? `the name ${h.quoted(shown)}` : await h.describeStanding(this);
    },
    hint: 'the name is the room name in words, each word starting with a capital.',
  }, { state: not ? 'detached' : 'visible', kind: 'step' });
});
