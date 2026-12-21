Feature: The lobby
  With the lobby on, a person who joins asks to join and waits; a moderator admits or rejects the person.

  Background:
    Given I am the person "Hana"
    And I join the meeting "lobby-check" as the host "host" named "Hana"
    When I turn on the lobby
    Then the lobby should be on
    When I close the "Security Options" dialog

  Scenario: A moderator admits a person from the lobby
    When I switch to the person "Sam"
    And I join the meeting "lobby-check" as "Sam"
    Then I should be waiting in the lobby
    And I should not be in the meeting
    When I switch to the person "Hana"
    Then "Sam" should be waiting in the lobby
    When I admit "Sam" from the lobby
    Then "Sam" should not be waiting in the lobby
    And the participants pane should list "Sam"
    When I switch to the person "Sam"
    Then I should be in the meeting

  Scenario: A moderator rejects a person, and turns the lobby off
    When I switch to the person "Lea"
    And I join the meeting "lobby-check" as "Lea"
    Then I should be waiting in the lobby
    When I switch to the person "Hana"
    And I reject "Lea" from the lobby
    Then the participants pane should not list "Lea"
    When I switch to the person "Lea"
    Then the meeting should tell me "Your join request was rejected by a moderator."
    And I should not be in the meeting
    When I switch to the person "Hana"
    And I turn off the lobby
    Then the lobby should be off
