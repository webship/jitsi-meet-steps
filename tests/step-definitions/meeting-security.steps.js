/**
 * @file A moderator's security options (the lobby and the meeting's password), and the person's settings (a tab of
 * the settings, the person's name).
 */
const { When, Then } = require('@cucumber/cucumber');
const h = require('./meeting-helpers');

/**
 * Turns the meeting's lobby on or off (a moderator: "Enable lobby" of the security options, opened from the "More
 * actions" menu when it is closed), then waits until the switch says so.
 *
 * Example #1: When I turn on the lobby
 * Example #2: When I turn off the lobby
 * Example #3: And I turn on the lobby
 * Example #4: When turn on the lobby
 * Example #5: When we turn off the lobby
 */
When(/^(?:I |we )*turn (on|off) the lobby$/, async function (how) {
  const dialog = await h.securityDialog(this);
  const box = dialog.getByRole('checkbox', { name: 'Enable lobby', exact: true });
  await h.waitState(this, box, {
    message: 'The security options offer no lobby.',
    found: async () => `the dialog reads "${h.excerpt(await dialog.innerText(), 160)}"`,
    hint: 'only a moderator turns the lobby on.',
    // A host is made a moderator a moment after joining, and the dialog draws the lobby then.
  }, { state: 'attached', kind: 'step' });
  // The switch turns once the server has turned the lobby on or off, a moment after the click, so the step clicks it
  // as a person does and waits for it to turn (a check() that wants the new state at once would fail).
  if (await box.isChecked() !== (how === 'on')) await h.clickLocator(this.page, box, 'Enable lobby', { world: this });
  await h.waitState(this, how === 'on' ? box.and(this.page.locator(':checked')) : box.and(this.page.locator(':not(:checked)')), {
    message: `The lobby did not turn ${how}.`,
  }, { state: 'attached', kind: 'step' });
  await this.smartSettle();
});

/**
 * The meeting's lobby is on or off, as the security options say (opened when they are closed).
 *
 * Example #1: Then the lobby should be on
 * Example #2: Then the lobby should be off
 * Example #3: And the lobby should be on
 * Example #4: Then lobby should be off
 * Example #5: But the lobby should be off
 */
Then(/^(?:the )*lobby should be (on|off)$/, async function (how) {
  const dialog = await h.securityDialog(this);
  const box = dialog.getByRole('checkbox', { name: 'Enable lobby', exact: true });
  await h.waitState(this, box.and(this.page.locator(how === 'on' ? ':checked' : ':not(:checked)')), {
    message: `The lobby is not ${how}.`,
    found: async () => ((await box.count()) ? `it is ${await box.isChecked() ? 'on' : 'off'}` : 'the security options offer no lobby'),
    hint: `turn it with: When I turn ${how} the lobby`,
  }, { state: 'attached', kind: 'step' });
});

/**
 * Sets the meeting's password (a moderator, in the security options), or removes it; then waits until the dialog says
 * so.
 *
 * Example #1: When I set the meeting password "room-secret"
 * Example #2: When I remove the meeting password
 * Example #3: And I set the meeting password "1234"
 * Example #4: When set the meeting password "room-secret"
 * Example #5: When we remove the meeting password
 */
When(/^(?:I |we )*(?:set the meeting password "([^"]+)"|(remove) the meeting password)$/, async function (password, remove) {
  const dialog = await h.securityDialog(this);
  const add = dialog.getByRole('button', { name: 'Add password', exact: true });
  const removeButton = dialog.getByRole('button', { name: 'Remove (Password)', exact: true });
  await h.waitState(this, add.or(removeButton), {
    message: 'The security options offer no password.',
    found: async () => `the dialog reads "${h.excerpt(await dialog.innerText(), 160)}"`,
    hint: 'only a moderator sets a password.',
  }, { kind: 'step' });
  if (remove) {
    if (await removeButton.count()) await h.clickLocator(this.page, removeButton, 'Remove (Password)', { world: this });
    await h.waitState(this, add, { message: 'The meeting password was not removed.' }, { kind: 'step' });
  } else {
    if (await removeButton.count()) {
      throw h.failure(this.page, 'The meeting has a password already.', {
        hint: 'remove it first: When I remove the meeting password',
      });
    }
    await h.clickLocator(this.page, add, 'Add password', { world: this });
    const box = dialog.getByRole('textbox', { name: 'Add password', exact: true });
    await h.waitState(this, box, { message: 'The password box did not open.' });
    await h.fillLocator(this.page, box, password, 'Add password');
    await h.clickLocator(this.page, dialog.getByRole('button', { name: 'Add (Password)', exact: true }), 'Add (Password)', { world: this });
    await h.waitState(this, removeButton, {
      message: 'The meeting password was not set.',
      found: async () => `the dialog reads "${h.excerpt(await dialog.innerText(), 160)}"`,
      hint: 'a password may be refused by the server\'s rules (digits only, a length).',
    }, { kind: 'step' });
  }
  await this.smartSettle();
});

/**
 * The meeting has a password, or not, as the security options say ("Password: ******").
 *
 * Example #1: Then the meeting should have a password
 * Example #2: Then the meeting should not have a password
 * Example #3: And the meeting should have a password
 * Example #4: Then meeting should have a password
 * Example #5: But the meeting should not have a password
 */
Then(/^(?:the )*meeting should( not)* have a password$/, async function (not) {
  const dialog = await h.securityDialog(this);
  await h.waitState(this, dialog.getByRole('button', { name: not ? 'Add password' : 'Remove (Password)', exact: true }), {
    message: not ? 'The meeting has a password.' : 'The meeting has no password.',
    found: async () => `the dialog reads "${h.excerpt(await dialog.innerText(), 160)}"`,
    hint: not ? 'remove it: When I remove the meeting password' : 'set one: When I set the meeting password "…"',
  }, { kind: 'step' });
});

/**
 * Closes a dialog of the meeting by its title ("Security Options", "Settings"), with its own "Close dialog" button.
 *
 * Example #1: When I close the "Security Options" dialog
 * Example #2: When I close the "Settings" dialog
 * Example #3: And I close the "Security Options" dialog
 * Example #4: When close the "Settings" dialog
 * Example #5: When we close the "Security Options" dialog
 */
When(/^(?:I |we )*close the "([^"]+)" dialog$/, async function (title) {
  const dialog = this.page.getByRole('dialog', { name: title, exact: true });
  await h.waitState(this, dialog, {
    message: `No dialog "${title}" is open.`,
    found: async () => `the dialogs ${h.quoted(await this.page.getByRole('dialog').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') || '').filter(Boolean)))}`,
  });
  await h.clickLocator(this.page, dialog.getByRole('button', { name: 'Close dialog', exact: true }), 'Close dialog', { world: this });
  await h.waitState(this, dialog, { message: `The dialog "${title}" did not close.` }, { state: 'detached', kind: 'step' });
});

/**
 * Opens the person's settings at a tab ("Audio", "Video", "Profile", "General" …), from the "More actions" menu.
 *
 * Example #1: When I open the "Profile" tab of my settings
 * Example #2: When I open the "General" tab of my settings
 * Example #3: And I open the "Audio" tab of my settings
 * Example #4: When open the "Video" tab of my settings
 * Example #5: When we open the "Profile" tab of my settings
 */
When(/^(?:I |we )*open the "([^"]+)" tab of my settings$/, async function (tab) {
  await h.settingsTab(this, tab);
});

/**
 * Changes the person's name in the meeting (the "Name" of the settings' "Profile" tab, then "OK"), and waits until the
 * person's own picture carries it.
 *
 * Example #1: When I change my name to "Hana K."
 * Example #2: When I change my name to "Sam from sales"
 * Example #3: And I change my name to "Lea"
 * Example #4: When change my name to "Hana"
 * Example #5: When we change my name to "The guests"
 */
When(/^(?:I |we )*change my name to "([^"]+)"$/, async function (name) {
  const { dialog, panel } = await h.settingsTab(this, 'Profile');
  await h.fillLocator(this.page, panel.getByRole('textbox', { name: 'Name', exact: true }), name, 'Name');
  await h.clickLocator(this.page, dialog.getByRole('button', { name: /^OK/ }), 'OK', { world: this });
  await h.eventually(this, () => h.ownName(this), (n) => n === name, {
    message: `The person's name did not become "${name}".`,
    found: (n) => (n === null ? 'the page shows no picture of the person' : `the name is "${n}"`),
  });
});

/**
 * The person's name in the meeting (on the person's own picture), or not.
 *
 * Example #1: Then my name in the meeting should be "Hana"
 * Example #2: Then my name in the meeting should not be "Sam"
 * Example #3: And my name in the meeting should be "Hana K."
 * Example #4: Then my name in the meeting should be "Lea"
 * Example #5: But my name in the meeting should not be "Hana"
 */
Then(/^my name in the meeting should( not)* be "([^"]+)"$/, async function (not, name) {
  await h.inMeeting(this);
  await h.eventually(this, () => h.ownName(this), (n) => (not ? n !== name : n === name), {
    message: not ? `The person's name is "${name}".` : `The person's name is not "${name}".`,
    found: (n) => (n === null ? 'the page shows no picture of the person' : `the name is "${n}"`),
    hint: 'change it with: When I change my name to "…"',
  });
});
