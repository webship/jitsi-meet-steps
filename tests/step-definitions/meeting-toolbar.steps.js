/**
 * @file The meeting's toolbar: the microphone and the camera, the tile view, the raised hand, the "More actions" menu,
 * the app's notices, and leaving.
 */
const { When, Then } = require('@cucumber/cucumber');
const h = require('./meeting-helpers');

/**
 * Turns the person's microphone or camera on or off (its toolbar button, on the screen before the meeting or in it),
 * then waits until its button says so.
 *
 * Example #1: When I turn off my microphone
 * Example #2: When I turn on my microphone
 * Example #3: When I turn off my camera
 * Example #4: And I turn on my camera
 * Example #5: When turn off my microphone
 */
When(/^(?:I |we )*turn (on|off) my (microphone|camera)$/, async function (wanted, device) {
  await h.waitState(this, this.page.getByRole('button', { name: new RegExp(`^(${Object.values(h.DEVICES[device]).join('|')})$`) }), {
    message: `The page shows no ${device} button.`,
    found: () => h.describeStanding(this),
    hint: 'the screen before a meeting and the meeting show it: When I open the meeting "…"',
  }, { state: 'attached', kind: 'step' });
  if (await h.deviceState(this, device) === wanted) return;
  const button = h.DEVICES[device][wanted === 'on' ? 'off' : 'on'];
  if (await h.participantsButton(this).count()) await h.pressToolbar(this, button, button);
  else await h.clickLocator(this.page, this.page.getByRole('button', { name: button, exact: true }), button, { world: this });
  await h.waitDevice(this, device, wanted);
});

/**
 * The person's microphone or camera is on or off, as its toolbar button says ("Mute microphone" while it is on, "Start
 * camera" while it is off).
 *
 * Example #1: Then my microphone should be on
 * Example #2: Then my microphone should be off
 * Example #3: Then my camera should be on
 * Example #4: And my camera should be off
 * Example #5: Then microphone should be on
 */
Then(/^(?:my )*(microphone|camera) should be (on|off)$/, async function (device, wanted) {
  await h.waitDevice(this, device, wanted);
});

/**
 * Enters or leaves the tile view (everyone's picture side by side), then waits until the toolbar says so.
 *
 * Example #1: When I enter the tile view
 * Example #2: When I leave the tile view
 * Example #3: And I enter the tile view
 * Example #4: When enter the tile view
 * Example #5: When we leave the tile view
 */
When(/^(?:I |we )*(enter|leave) the tile view$/, async function (how) {
  await h.inMeeting(this);
  const [press, then] = how === 'enter' ? ['Enter tile view', 'Exit tile view'] : ['Exit tile view', 'Enter tile view'];
  if (await this.page.getByRole('button', { name: then, exact: true }).count()) return;
  await h.pressToolbar(this, press, press);
  await h.waitState(this, this.page.getByRole('button', { name: then, exact: true }), {
    message: `The meeting did not ${how} the tile view.`,
    found: () => h.describeStanding(this),
  }, { state: 'attached', kind: 'step' });
  await this.smartSettle();
});

/**
 * The meeting shows the tile view, or does not (its toolbar's button reads "Exit tile view" in it).
 *
 * Example #1: Then the meeting should be in the tile view
 * Example #2: Then the meeting should not be in the tile view
 * Example #3: And the meeting should be in the tile view
 * Example #4: Then meeting should be in the tile view
 * Example #5: But the meeting should not be in the tile view
 */
Then(/^(?:the )*meeting should( not)* be in the tile view$/, async function (not) {
  await h.inMeeting(this);
  await h.waitState(this, this.page.getByRole('button', { name: not ? 'Enter tile view' : 'Exit tile view', exact: true }), {
    message: not ? 'The meeting is in the tile view.' : 'The meeting is not in the tile view.',
    found: async () => `the toolbar's buttons ${h.quoted(await h.toolbarButtons(this))}`,
    hint: not ? 'leave it: When I leave the tile view' : 'enter it: When I enter the tile view',
  }, { state: 'attached', kind: 'step' });
});

/**
 * Raises or lowers the person's hand, then waits until the toolbar's button says so.
 *
 * Example #1: When I raise my hand
 * Example #2: When I lower my hand
 * Example #3: And I raise my hand
 * Example #4: When raise my hand
 * Example #5: When we lower my hand
 */
When(/^(?:I |we )*(raise|lower) my hand$/, async function (how) {
  await h.inMeeting(this);
  const [press, then] = how === 'raise' ? ['Raise your hand', 'Lower your hand'] : ['Lower your hand', 'Raise your hand'];
  if (await this.page.getByRole('button', { name: then, exact: true }).count()) return;
  await h.pressToolbar(this, press, press);
  await h.waitState(this, this.page.getByRole('button', { name: then, exact: true }), {
    message: `The hand was not ${how === 'raise' ? 'raised' : 'lowered'}.`,
    found: () => h.describeStanding(this),
  }, { state: 'attached', kind: 'step' });
  await this.smartSettle();
});

/**
 * Chooses an item of the toolbar's "More actions" menu by its button's name ("Security options", "Open settings",
 * "Toggle participants statistics", "Toggle shortcuts" …).
 *
 * Example #1: When I choose "Security options" from the more actions menu
 * Example #2: When I choose "Open settings" from the more actions menu
 * Example #3: And I choose "Toggle shortcuts" from the more actions menu
 * Example #4: When choose "Security options" from the more actions menu
 * Example #5: When we choose "Embed meeting" from the more actions menu
 */
When(/^(?:I |we )*choose "([^"]+)" from the more actions menu$/, async function (name) {
  await h.inMeeting(this);
  await h.chooseMoreAction(this, name);
  await this.smartSettle();
});

/**
 * The app tells the person something: a notice ("Sam joined the meeting"), an alert ("Join request rejected."), or a
 * dialog's message ("The meeting has been terminated"); a part of its text is enough. Or it does not (anymore).
 *
 * Example #1: Then the meeting should tell me "Sam joined the meeting"
 * Example #2: Then the meeting should tell me "Your join request was rejected by a moderator."
 * Example #3: Then the meeting should tell me "The meeting has been terminated"
 * Example #4: And the meeting should tell me "kicked you out of the meeting"
 * Example #5: But the meeting should not tell me "The meeting has been terminated"
 */
Then(/^(?:the )*meeting should( not)* tell me "([^"]+)"$/, async function (not, text) {
  await h.waitState(this, h.notices(this).filter({ hasText: text }), {
    message: not ? `The meeting tells the person "${text}".` : `The meeting does not tell the person "${text}".`,
    found: async () => {
      const said = await h.visibleTexts(h.notices(this));
      return said.length ? `the app says ${h.quoted(said.slice(0, 4))}` : 'the app shows no notice';
    },
    hint: 'a notice stays a few seconds; check it right after what raises it.',
  }, { state: not ? 'hidden' : 'visible', kind: 'step' });
});

/**
 * Leaves the meeting ("Leave the meeting"; a moderator with others in it chooses "Leave meeting"), and waits until the
 * person is out of it and the app shows the start page again (it has hung up then).
 *
 * Example #1: When I leave the meeting
 * Example #2: And I leave the meeting
 * Example #3: When leave the meeting
 * Example #4: When we leave the meeting
 * Example #5: Then I leave the meeting
 */
When(/^(?:I |we )*leave the meeting$/, async function () {
  await h.pressLeave(this, 'Leave meeting');
  await h.waitState(this, h.participantsButton(this), {
    message: 'The person did not leave the meeting.',
    found: () => h.describeStanding(this),
  }, { state: 'detached', kind: 'step' });
  // The app has hung up once it shows the start page again (it thanks the person first).
  await h.waitState(this, h.roomBox(this), {
    message: 'The person left the meeting, but the app did not go back to the start page.',
    found: () => h.describeStanding(this),
    hint: 'the app goes to the start page a few seconds after the person leaves; on a slow machine raise worldParameters.timeouts.page (WEBSHIP_WAIT_PAGE).',
  }, { kind: 'page' });
  await this.smartSettle();
});

/**
 * Ends the meeting for everyone in it (a moderator: "Leave the meeting", then "End meeting for all"), and waits until
 * the app says the meeting has been terminated.
 *
 * Example #1: When I end the meeting for everyone
 * Example #2: And I end the meeting for everyone
 * Example #3: When end the meeting for everyone
 * Example #4: When we end the meeting for everyone
 * Example #5: Then I end the meeting for everyone
 */
When(/^(?:I |we )*end the meeting for everyone$/, async function () {
  await h.pressLeave(this, 'End meeting for all');
  await h.waitState(this, h.notices(this).filter({ hasText: 'The meeting has been terminated' }), {
    message: 'The meeting was not ended for everyone.',
    found: () => h.describeStanding(this),
  }, { kind: 'step' });
  await this.smartSettle();
});

/**
 * The person is back on the start page (after leaving a meeting the app goes there).
 *
 * Example #1: Then I should be on the meeting start page
 * Example #2: And I should be on the meeting start page
 * Example #3: Then should be on the meeting start page
 * Example #4: Then we should be on the meeting start page
 * Example #5: But I should not be on the meeting start page
 */
Then(/^(?:I |we )*should( not)* be on the meeting start page$/, async function (not) {
  await h.waitState(this, h.roomBox(this), {
    message: not ? 'The person is on the start page.' : 'The person is not on the start page.',
    found: () => h.describeStanding(this),
    hint: 'the app goes to the start page a few seconds after the person leaves a meeting.',
  }, { state: not ? 'detached' : 'visible', kind: 'page' });
});
