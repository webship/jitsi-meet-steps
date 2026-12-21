Feature: What a moderator does to the others
  A moderator mutes a person, makes a person a moderator, kicks a person out, and ends the meeting for everyone.

  Background:
    Given I am the person "Hana"
    And I join the meeting "moderation-check" as the host "host" named "Hana"
    When I switch to the person "Sam"
    And I join the meeting "moderation-check" as "Sam"
    Then my microphone should be on
    When I switch to the person "Hana"
    Then the meeting should have 2 participants

  Scenario: A moderator mutes a person and makes the person a moderator
    When I mute "Sam"
    And I make "Sam" a moderator
    Then the participants pane should list "Sam" as a moderator
    When I switch to the person "Sam"
    Then my microphone should be off

  Scenario: A moderator kicks a person out
    When I kick "Sam" out of the meeting
    Then the participants pane should not list "Sam"
    And the meeting should have 1 participant
    When I switch to the person "Sam"
    Then the meeting should tell me "kicked you out of the meeting"

  Scenario: A moderator ends the meeting for everyone
    When I end the meeting for everyone
    And I switch to the person "Sam"
    Then the meeting should tell me "The meeting has been terminated"
