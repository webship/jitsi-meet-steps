Feature: The meeting password
  A moderator locks the meeting with a password; a person who joins is asked for it.

  Scenario: A person joins a meeting with its password
    Given I am the person "Hana"
    And I join the meeting "password-check" as the host "host" named "Hana"
    Then the meeting should not have a password
    When I set the meeting password "room-secret"
    Then the meeting should have a password
    When I close the "Security Options" dialog
    And I switch to the person "Sam"
    And I join the meeting "password-check" as "Sam"
    Then I should be asked for the meeting password
    When I enter the meeting password "room-secret"
    Then I should be in the meeting
    And the meeting should have 2 participants
    When I switch to the person "Hana"
    And I remove the meeting password
    Then the meeting should not have a password
