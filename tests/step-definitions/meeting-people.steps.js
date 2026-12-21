/**
 * @file The participants pane: who is in the meeting and how many, the moderators, the raised hands, and what a
 * moderator does there: admit or reject a person who waits in the lobby, mute a person, make a person a moderator,
 * kick a person out.
 */
const { When, Then } = require('@cucumber/cucumber');
const h = require('./meeting-helpers');

/**
 * Opens or closes a side pane of the meeting: the participants pane or the chat.
 *
 * Example #1: When I open the participants pane
 * Example #2: When I close the participants pane
 * Example #3: When I open the chat
 * Example #4: And I close the chat
 * Example #5: When open the participants pane
 */
When(/^(?:I |we )*(open|close) the (participants pane|chat)$/, async function (how, pane) {
  await h.inMeeting(this);
  if (pane === 'participants pane') {
    if (how === 'open') {
      await h.openParticipants(this);
    } else if (await this.page.getByRole('button', { name: 'Close participants pane', exact: true }).count()) {
      await h.pressToolbar(this, 'Close participants pane', 'Close participants pane');
      await h.waitState(this, h.participantsPane(this).getByRole('heading', { name: 'Participants', exact: true }), {
        message: 'The participants pane did not close.',
      }, { state: 'detached', kind: 'step' });
    }
  } else if (how === 'open') {
    await h.openChatTab(this, 'Chat');
  } else if (await this.page.getByRole('tablist', { name: 'Chat and Polls' }).count()) {
    await h.pressToolbar(this, 'Close chat', 'Close chat');
    await h.waitState(this, this.page.getByRole('tablist', { name: 'Chat and Polls' }), {
      message: 'The chat did not close.',
    }, { state: 'detached', kind: 'step' });
  }
  await this.smartSettle();
});

/**
 * The meeting has a number of participants (the participants pane's count, or the toolbar button's while it is closed);
 * waits until it does, as people come and go.
 *
 * Example #1: Then the meeting should have 2 participants
 * Example #2: Then the meeting should have 1 participant
 * Example #3: And the meeting should have 3 participants
 * Example #4: Then meeting should have 2 participants
 * Example #5: But the meeting should have 1 participant
 */
Then(/^(?:the )*meeting should have (\d+) participants?$/, async function (count) {
  await h.inMeeting(this);
  const wanted = Number(count);
  await h.eventually(this, () => h.participantCount(this), (n) => n === wanted, {
    message: `The meeting does not have ${wanted} participant(s).`,
    found: (n) => (n === null ? 'the page shows no count of participants' : `it has ${n}`),
    hint: 'a person who joins or leaves is counted within a few seconds.',
  });
});

/**
 * The participants pane lists a person by name (the person's own row reads "(you)"), or does not; "as a moderator"
 * checks the row's "Moderator" badge too. Opens the pane when it is closed.
 *
 * Example #1: Then the participants pane should list "Sam"
 * Example #2: Then the participants pane should list "Hana" as a moderator
 * Example #3: Then the participants pane should not list "Lea"
 * Example #4: And the participants pane should list "Sam"
 * Example #5: Then participants pane should list "Hana" as a moderator
 */
Then(/^(?:the )*participants pane should( not)* list "([^"]+)"( as a moderator)*$/, async function (not, name, moderator) {
  await h.openParticipants(this);
  let row = h.participantRow(this, name);
  if (moderator) row = row.filter({ has: this.page.getByText('Moderator', { exact: true }) });
  await h.waitState(this, row, {
    message: not
      ? `The participants pane lists "${name}"${moderator ? ' as a moderator' : ''}.`
      : `The participants pane does not list "${name}"${moderator ? ' as a moderator' : ''}.`,
    found: async () => `the pane lists ${h.quoted(await h.listedPeople(this))}${moderator && await h.participantRow(this, name).count() ? ` ("${name}" without the Moderator badge)` : ''}`,
    hint: moderator ? `a moderator makes another one: When I make "${name}" a moderator` : 'a person shows there once in the meeting.',
  }, { state: not ? 'detached' : 'visible', kind: 'step' });
});

/**
 * A person in the meeting has a raised hand, or not (the "Hand raised" mark of the person's row in the participants
 * pane). Opens the pane when it is closed.
 *
 * Example #1: Then "Sam" should have a raised hand
 * Example #2: Then "Sam" should not have a raised hand
 * Example #3: And "Hana" should have a raised hand
 * Example #4: Then "Lea" should not have a raised hand
 * Example #5: But "Sam" should have a raised hand
 */
Then(/^"([^"]+)" should( not)* have a raised hand$/, async function (name, not) {
  await h.openParticipants(this);
  const row = h.participantRow(this, name);
  await h.waitState(this, row, {
    message: `The participants pane does not list "${name}".`,
    found: async () => `the pane lists ${h.quoted(await h.listedPeople(this))}`,
  }, { kind: 'step' });
  await h.waitState(this, row.getByRole('img', { name: 'Hand raised', exact: true }), {
    message: not ? `"${name}" has a raised hand.` : `"${name}" does not have a raised hand.`,
    found: async () => `the row reads "${h.clean(await row.first().innerText())}"`,
    hint: 'the person raises it with: When I raise my hand',
  }, { state: not ? 'detached' : 'attached', kind: 'step' });
});

/**
 * A person waits in the meeting's lobby, or does not (the lobby list of the participants pane, which a moderator
 * sees). Opens the pane when it is closed.
 *
 * Example #1: Then "Sam" should be waiting in the lobby
 * Example #2: Then "Sam" should not be waiting in the lobby
 * Example #3: And "Lea" should be waiting in the lobby
 * Example #4: Then "Hana" should not be waiting in the lobby
 * Example #5: But "Sam" should be waiting in the lobby
 */
Then(/^"([^"]+)" should( not)* be waiting in the lobby$/, async function (name, not) {
  await h.openParticipants(this);
  await h.waitState(this, h.lobbyRow(this, name), {
    message: not ? `"${name}" waits in the lobby.` : `"${name}" does not wait in the lobby.`,
    found: async () => `the pane lists ${h.quoted(await h.listedPeople(this))}`,
    hint: 'only a moderator sees the lobby; a person waits there once the lobby is on: When I turn on the lobby',
  }, { state: not ? 'detached' : 'visible', kind: 'step' });
});

/**
 * Admits or rejects a person who waits in the lobby (a moderator, from the participants pane), then waits until the
 * person's lobby row is gone.
 *
 * Example #1: When I admit "Sam" from the lobby
 * Example #2: When I reject "Sam" from the lobby
 * Example #3: And I admit "Lea" from the lobby
 * Example #4: When admit "Sam" from the lobby
 * Example #5: When we reject "Lea" from the lobby
 */
When(/^(?:I |we )*(admit|reject) "([^"]+)" from the lobby$/, async function (how, name) {
  await h.openParticipants(this);
  const row = h.lobbyRow(this, name);
  if (how === 'admit') {
    await h.waitState(this, row, {
      message: `"${name}" does not wait in the lobby.`,
      found: async () => `the pane lists ${h.quoted(await h.listedPeople(this))}`,
      hint: 'a person waits there once the lobby is on and the person asked to join.',
    }, { kind: 'step' });
    // The row shows its buttons while the mouse is over it, as for a person.
    await row.first().hover({ timeout: h.waitBudget(this, 'lookup') });
    await h.clickLocator(this.page, row.first().getByRole('button', { name: `Admit ${name}`, exact: true }), `Admit ${name}`, { world: this });
  } else {
    await h.rowAction(this, row, `More moderation options ${name}`, `Reject ${name}`, name);
  }
  await h.waitState(this, row, { message: `"${name}" still waits in the lobby.` }, { state: 'detached', kind: 'step' });
  await this.smartSettle();
});

/**
 * What a moderator does to a person in the meeting from the participants pane: mutes the person's microphone, makes
 * the person a moderator (and confirms), or kicks the person out (and confirms). Waits until it is done: the person's
 * row shows "Moderator", or the row is gone.
 *
 * Example #1: When I mute "Sam"
 * Example #2: When I make "Sam" a moderator
 * Example #3: When I kick "Sam" out of the meeting
 * Example #4: And I mute "Lea"
 * Example #5: When we kick "Lea" out of the meeting
 */
When(/^(?:I |we )*(?:(mute) "([^"]+)"|make "([^"]+)" a (moderator)|(kick) "([^"]+)" out of the meeting)$/, async function (mute, muted, made, moderator, kick, kicked) {
  const name = muted || made || kicked;
  await h.openParticipants(this);
  const row = h.participantRow(this, name);
  if (mute) {
    await h.waitState(this, row, {
      message: `The participants pane does not list "${name}".`,
      found: async () => `the pane lists ${h.quoted(await h.listedPeople(this))}`,
    }, { kind: 'step' });
    await row.first().hover({ timeout: h.waitBudget(this, 'lookup') });
    // The row offers "Mute" once the person's microphone has reached the meeting.
    const muteButton = row.first().getByRole('button', { name: `Mute ${name}`, exact: true });
    await h.waitState(this, muteButton, {
      message: `The participants pane offers no "Mute" for "${name}".`,
      found: async () => `the row reads "${h.clean(await row.first().innerText())}"`,
      hint: 'only a moderator mutes others, and only a person whose microphone is on; on a slow machine raise worldParameters.meeting.joinWait (MEETING_JOIN_WAIT).',
    }, { kind: h.joinWait(this) });
    await h.clickLocator(this.page, muteButton, `Mute ${name}`, { world: this });
    // Once the person is muted, the row's quick action is the next one ("Stop video"), no longer "Mute".
    await h.waitState(this, row.getByRole('button', { name: `Mute ${name}`, exact: true }).filter({ hasNotText: /^\s*Mute\s*$/ }), {
      message: `"${name}" was not muted.`,
      found: async () => `the row reads "${h.clean(await row.first().innerText())}"`,
    }, { state: 'attached', kind: 'step' });
  } else if (moderator) {
    await h.rowAction(this, row, 'More participant options', 'Grant Moderator Rights', name);
    await h.confirm(this, 'Grant moderator rights', 'Yes');
    await h.waitState(this, row.filter({ has: this.page.getByText('Moderator', { exact: true }) }), {
      message: `"${name}" did not become a moderator.`,
      found: async () => `the row reads "${h.clean(await row.first().innerText())}"`,
    }, { kind: 'step' });
  } else {
    await h.rowAction(this, row, 'More participant options', 'Kick out', name);
    await h.confirm(this, 'Kick this participant?', 'Kick');
    await h.waitState(this, row, { message: `"${name}" is still in the meeting.` }, { state: 'detached', kind: 'step' });
  }
  await this.smartSettle();
});
