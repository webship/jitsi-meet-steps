/**
 * @file The meeting's chat and its polls: sending a message, reading the messages and who sent them, making a poll,
 * voting, and reading its results.
 */
const { When, Then } = require('@cucumber/cucumber');
const h = require('./meeting-helpers');

/**
 * Sends a chat message to everyone in the meeting (opens the chat when it is closed), then waits until the chat shows
 * it as the person's own.
 *
 * Example #1: When I send the chat message "Hello everyone"
 * Example #2: When I send the chat message "The slides are ready"
 * Example #3: And I send the chat message "Hi"
 * Example #4: When send the chat message "Hello everyone"
 * Example #5: When we send the chat message "Good morning"
 */
When(/^(?:I |we )*send the chat message "([^"]+)"$/, async function (text) {
  const panel = await h.openChatTab(this, 'Chat');
  const box = panel.getByRole('textbox', { name: 'Type a message', exact: true });
  await h.fillLocator(this.page, box, text, 'Type a message');
  await h.clickLocator(this.page, panel.getByRole('button', { name: 'Send', exact: true }), 'Send', { world: this });
  await h.eventually(this, () => h.chatMessages(this), (list) => list.some((m) => m.mine && m.text === text), {
    message: `The chat does not show the message "${text}" as sent.`,
    found: (list) => (list.length ? `the messages ${h.quoted(list.map((m) => `${m.from}: ${m.text}`))}` : 'no message'),
    hint: 'the chat sends a message once the meeting has connected.',
  });
});

/**
 * The chat shows a message (its whole text), from a person when the step names one; or does not. The chat must be
 * open: a message that arrives while it is closed shows as a notice only.
 *
 * Example #1: Then the chat should show the message "Hello everyone"
 * Example #2: Then the chat should show the message "Hello everyone" from "Hana"
 * Example #3: Then the chat should not show the message "Goodbye"
 * Example #4: And the chat should show the message "Hi" from "Sam"
 * Example #5: Then chat should show the message "Hello everyone"
 */
Then(/^(?:the )*chat should( not)* show the message "([^"]+)"(?: from "([^"]+)")*$/, async function (not, text, from) {
  await h.inMeeting(this);
  await h.waitState(this, this.page.getByRole('log', { name: 'Chat', exact: true }), {
    message: 'The chat is not open.',
    found: () => h.describeStanding(this),
    hint: 'open it first: When I open the chat',
  });
  const holds = (list) => list.some((m) => m.text === text && (!from || m.from === from));
  await h.eventually(this, () => h.chatMessages(this), (list) => (not ? !holds(list) : holds(list)), {
    message: not
      ? `The chat shows the message "${text}"${from ? ` from "${from}"` : ''}.`
      : `The chat does not show the message "${text}"${from ? ` from "${from}"` : ''}.`,
    found: (list) => (list.length ? `the messages ${h.quoted(list.map((m) => `${m.from}: ${m.text}`))}` : 'no message'),
    hint: 'a message shows within a moment of being sent; the sender is the name the person joined with.',
  });
});

/**
 * Makes a poll in the chat's "Polls" tab: its question and two or more answers, then sends it to the meeting.
 *
 * Example #1: When I create the poll "Lunch?" with the answers "Pizza, Salad"
 * Example #2: When I create the poll "Next meeting?" with the answers "Monday, Tuesday and Friday"
 * Example #3: And I create the poll "Ready?" with the answers "Yes, No"
 * Example #4: When create the poll "Lunch?" with the answers "Pizza, Salad, Soup"
 * Example #5: When we create the poll "Lunch?" with the answers "Pizza and Salad"
 */
When(/^(?:I |we )*create the poll "([^"]+)" with the answers "([^"]+)"$/, async function (question, answersText) {
  const answers = h.listOf(answersText);
  if (answers.length < 2) {
    throw h.failure(this.page, `A poll needs two answers or more; the step names ${answers.length}.`, {
      hint: 'name them with commas: "Pizza, Salad"',
    });
  }
  const panel = await h.openChatTab(this, 'Polls');
  await h.clickLocator(this.page, panel.getByRole('button', { name: 'Create a poll', exact: true }), 'Create a poll', { world: this });
  const questionBox = panel.getByRole('textbox', { name: 'Poll Question', exact: true });
  await h.waitState(this, questionBox, { message: 'The poll form did not open.', found: () => h.describeStanding(this) });
  await h.fillLocator(this.page, questionBox, question, 'Poll Question');
  for (let i = 0; i < answers.length; i += 1) {
    const box = panel.getByRole('textbox', { name: `Poll option ${i + 1}`, exact: true });
    if (i >= 2) {
      await h.clickLocator(this.page, panel.getByRole('button', { name: 'Add option', exact: true }), 'Add option', { world: this });
      await h.waitState(this, box, { message: `The poll form did not add an answer box ${i + 1}.` });
    }
    await h.fillLocator(this.page, box, answers[i], `Poll option ${i + 1}`);
  }
  await h.clickLocator(this.page, panel.getByRole('button', { name: 'Save', exact: true }), 'Save', { world: this });
  await h.clickLocator(this.page, panel.getByRole('button', { name: 'Send poll', exact: true }), 'Send poll', { world: this });
  await h.waitState(this, panel.getByRole('button', { name: 'Send poll', exact: true }), {
    message: `The poll "${question}" was not sent.`,
    found: () => h.describeStanding(this),
  }, { state: 'detached', kind: 'step' });
  await this.smartSettle();
});

/**
 * Votes in a poll of the chat's "Polls" tab: ticks one or more answers and presses "Submit", then waits for the
 * results.
 *
 * Example #1: When I vote "Pizza" in the poll "Lunch?"
 * Example #2: When I vote "Monday, Friday" in the poll "Next meeting?"
 * Example #3: And I vote "Yes" in the poll "Ready?"
 * Example #4: When vote "Salad" in the poll "Lunch?"
 * Example #5: When we vote "Pizza and Soup" in the poll "Lunch?"
 */
When(/^(?:I |we )*vote "([^"]+)" in the poll "([^"]+)"$/, async function (answersText, question) {
  const panel = await h.openChatTab(this, 'Polls');
  const poll = h.pollBlock(panel, question);
  const submit = poll.getByRole('button', { name: 'Submit', exact: true });
  await h.waitState(this, submit, {
    message: `The polls tab offers no vote in the poll "${question}".`,
    found: async () => `the polls ${h.quoted(await h.pollQuestions(panel))}`,
    hint: 'a person votes once; a poll shows here once it is sent: When I create the poll "…" with the answers "…"',
  }, { kind: 'step' });
  for (const answer of h.listOf(answersText)) {
    const box = poll.getByRole('checkbox', { name: answer, exact: true });
    await h.waitState(this, box, {
      message: `The poll "${question}" has no answer "${answer}".`,
      found: async () => `the answers ${h.quoted(await h.visibleTexts(poll.getByRole('listitem')))}`,
    }, { state: 'attached' });
    await h.setChecked(box, true, { timeout: h.waitBudget(this, 'lookup') });
  }
  await h.clickLocator(this.page, submit, 'Submit', { world: this });
  await h.waitState(this, poll.getByRole('button', { name: 'Change vote', exact: true }), {
    message: `The vote in the poll "${question}" was not taken.`,
    found: () => h.describeStanding(this),
  }, { kind: 'step' });
  await this.smartSettle();
});

/**
 * The results of a poll the person voted in: an answer has a number of votes ("Pizza 1 (100%)"). Waits for the
 * votes of the others too.
 *
 * Example #1: Then the poll "Lunch?" should show 1 vote for "Pizza"
 * Example #2: Then the poll "Lunch?" should show 0 votes for "Salad"
 * Example #3: And the poll "Next meeting?" should show 2 votes for "Monday"
 * Example #4: Then poll "Lunch?" should show 1 vote for "Pizza"
 * Example #5: But the poll "Ready?" should show 0 votes for "No"
 */
Then(/^(?:the )*poll "([^"]+)" should show (\d+) votes? for "([^"]+)"$/, async function (question, count, answer) {
  const panel = await h.openChatTab(this, 'Polls');
  const poll = h.pollBlock(panel, question);
  const wanted = Number(count);
  const read = async () => {
    const rows = await h.visibleTexts(poll.getByRole('listitem'));
    const row = rows.find((r) => r.startsWith(`${answer} `) && /\d+ \(\d+%\)$/.test(r));
    return { rows, votes: row ? Number(row.match(/(\d+) \(\d+%\)$/)[1]) : null };
  };
  await h.eventually(this, read, (r) => r.votes === wanted, {
    message: `The poll "${question}" does not show ${wanted} vote(s) for "${answer}".`,
    found: (r) => (r.rows.length ? `the answers ${h.quoted(r.rows)}` : `no poll "${question}"`),
    hint: 'the results show to a person who voted: When I vote "…" in the poll "…"',
  });
});
