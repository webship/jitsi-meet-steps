@must-fail
Feature: Assertions that must fail
  Each scenario asserts what the test site is not, at its last step. tests/check-must-fail.js runs them and checks
  that each one fails with the message of its description, a hint and the page, so that a step that would pass
  anywhere is caught. They keep nothing on the server: every person leaves the meeting at the end of a scenario.

  Scenario: The start page does not list a meeting nobody held
    Fails with: The recent meetings do not list "never-held".
    Given I am on the meeting start page
    Then the recent meetings should list "never-held"

  Scenario: The start page is the start page
    Fails with: The person is on the start page.
    Given I am on the meeting start page
    Then I should not be on the meeting start page

  Scenario: The screen before a meeting is not the meeting
    Fails with: The person is not in the meeting.
    When I open the meeting "must-fail-check"
    Then I should be in the meeting

  Scenario: A guest who did not join does not wait for the host
    Fails with: The person is not waiting for the host.
    When I open the meeting "must-fail-check"
    Then I should be waiting for the host

  Scenario: The meeting's name is its own
    Fails with: The meeting is not named "Board Meeting".
    When I open the meeting "must-fail-check"
    Then the meeting should be named "Board Meeting"

  Scenario: A handle the settings do not list is no account
    Fails with: There is no account "nobody" in worldParameters.users.
    When I join the meeting "must-fail-check" as "Sam"
    And I log in as the host "nobody"

  Scenario: A wrong password does not let a host in
    Fails with: The meeting refused the host "intruder"
    When I join the meeting "must-fail-check" as "Sam"
    Then I should be waiting for the host
    When I log in as the host "intruder"

  Scenario: A person in the meeting is in it
    Fails with: The person is in the meeting.
    Given I join the meeting "must-fail-check" as the host "host" named "Hana"
    Then I should not be in the meeting

  Scenario: A host who is in the meeting is not asked to sign in
    Fails with: The meeting does not ask for its host.
    Given I join the meeting "must-fail-check" as the host "host" named "Hana"
    When I log in as the host "host"

  Scenario: A meeting with no password does not ask for one
    Fails with: The meeting does not ask for a password.
    Given I join the meeting "must-fail-check" as the host "host" named "Hana"
    When I enter the meeting password "room-secret"

  Scenario: The microphone is on
    Fails with: The microphone is not off.
    Given I join the meeting "must-fail-check" as the host "host" named "Hana"
    Then my microphone should be off

  Scenario: The camera that is off is not on
    Fails with: The camera is not on.
    Given I join the meeting "must-fail-check" as the host "host" named "Hana"
    When I turn off my camera
    Then my camera should be on

  Scenario: The meeting is not in the tile view
    Fails with: The meeting is not in the tile view.
    Given I join the meeting "must-fail-check" as the host "host" named "Hana"
    Then the meeting should be in the tile view

  Scenario: A hand nobody raised is not raised
    Fails with: "Hana" does not have a raised hand.
    Given I join the meeting "must-fail-check" as the host "host" named "Hana"
    Then "Hana" should have a raised hand

  Scenario: A meeting of one has one participant
    Fails with: The meeting does not have 3 participant(s).
    Given I join the meeting "must-fail-check" as the host "host" named "Hana"
    Then the meeting should have 3 participants

  Scenario: The pane lists nobody who is not there
    Fails with: The participants pane does not list "Nobody".
    Given I join the meeting "must-fail-check" as the host "host" named "Hana"
    Then the participants pane should list "Nobody"

  Scenario: The pane lists the person
    Fails with: The participants pane lists "Hana".
    Given I join the meeting "must-fail-check" as the host "host" named "Hana"
    Then the participants pane should not list "Hana"

  Scenario: A guest is no moderator
    Fails with: The participants pane does not list "Sam" as a moderator.
    Given I join the meeting "must-fail-check" as the host "host" named "Hana"
    When I switch to the person "Sam"
    And I join the meeting "must-fail-check" as "Sam"
    And I switch to the person "first"
    Then the participants pane should list "Sam" as a moderator

  Scenario: Nobody waits in a lobby that is off
    Fails with: "Sam" does not wait in the lobby.
    Given I join the meeting "must-fail-check" as the host "host" named "Hana"
    Then "Sam" should be waiting in the lobby

  Scenario: Nobody is admitted who does not wait
    Fails with: "Sam" does not wait in the lobby.
    Given I join the meeting "must-fail-check" as the host "host" named "Hana"
    When I admit "Sam" from the lobby

  Scenario: Nobody is kicked out who is not there
    Fails with: The participants pane lists no "Nobody".
    Given I join the meeting "must-fail-check" as the host "host" named "Hana"
    When I kick "Nobody" out of the meeting

  Scenario: The chat shows no message nobody sent
    Fails with: The chat does not show the message "Never sent".
    Given I join the meeting "must-fail-check" as the host "host" named "Hana"
    When I send the chat message "Hello"
    Then the chat should show the message "Never sent"

  Scenario: A message comes from the one who sent it
    Fails with: The chat does not show the message "Hello" from "Sam".
    Given I join the meeting "must-fail-check" as the host "host" named "Hana"
    When I send the chat message "Hello"
    Then the chat should show the message "Hello" from "Sam"

  Scenario: A closed chat is not read
    Fails with: The chat is not open.
    Given I join the meeting "must-fail-check" as the host "host" named "Hana"
    Then the chat should show the message "Hello"

  Scenario: A poll needs two answers
    Fails with: A poll needs two answers or more; the step names 1.
    Given I join the meeting "must-fail-check" as the host "host" named "Hana"
    When I create the poll "Lunch?" with the answers "Pizza"

  Scenario: Nobody votes in a poll nobody asked
    Fails with: The polls tab offers no vote in the poll "Missing?".
    Given I join the meeting "must-fail-check" as the host "host" named "Hana"
    When I vote "Yes" in the poll "Missing?"

  Scenario: A poll shows the votes it has
    Fails with: The poll "Lunch?" does not show 5 vote(s) for "Pizza".
    Given I join the meeting "must-fail-check" as the host "host" named "Hana"
    When I create the poll "Lunch?" with the answers "Pizza, Salad"
    And I vote "Pizza" in the poll "Lunch?"
    Then the poll "Lunch?" should show 5 votes for "Pizza"

  Scenario: The lobby is off until a moderator turns it on
    Fails with: The lobby is not on.
    Given I join the meeting "must-fail-check" as the host "host" named "Hana"
    Then the lobby should be on

  Scenario: A meeting has no password until a moderator sets one
    Fails with: The meeting has no password.
    Given I join the meeting "must-fail-check" as the host "host" named "Hana"
    Then the meeting should have a password

  Scenario: A password is set once
    Fails with: The meeting has a password already.
    Given I join the meeting "must-fail-check" as the host "host" named "Hana"
    When I set the meeting password "room-secret"
    And I set the meeting password "another-one"

  Scenario: The more actions menu has its own items only
    Fails with: The "More actions" menu has no "Print the meeting".
    Given I join the meeting "must-fail-check" as the host "host" named "Hana"
    When I choose "Print the meeting" from the more actions menu

  Scenario: The settings have their own tabs only
    Fails with: The settings have no "Billing" tab.
    Given I join the meeting "must-fail-check" as the host "host" named "Hana"
    When I open the "Billing" tab of my settings

  Scenario: A dialog that is not open is not closed
    Fails with: No dialog "Settings" is open.
    Given I join the meeting "must-fail-check" as the host "host" named "Hana"
    When I close the "Settings" dialog

  Scenario: The name is the one the person joined with
    Fails with: The person's name is not "Someone else".
    Given I join the meeting "must-fail-check" as the host "host" named "Hana"
    Then my name in the meeting should be "Someone else"

  Scenario: The meeting tells nothing it did not say
    Fails with: The meeting does not tell the person "The meeting has been terminated".
    Given I join the meeting "must-fail-check" as the host "host" named "Hana"
    Then the meeting should tell me "The meeting has been terminated"

  Scenario: A guest cannot end the meeting for everyone
    Fails with: The meeting did not offer "End meeting for all".
    Given I join the meeting "must-fail-check" as the host "host" named "Hana"
    When I switch to the person "Sam"
    And I join the meeting "must-fail-check" as "Sam"
    And I end the meeting for everyone

  Scenario: A name of another person is not taken
    Fails with: The person "Sam" is another browser of this scenario.
    Given I am the person "Hana"
    When I switch to the person "Sam"
    And I switch to the person "Hana"
    And I am the person "Sam"
