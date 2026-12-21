Feature: The chat of a meeting
  Two people in one meeting, each in a browser of their own, write to each other.

  Scenario: Two people write to each other
    Given I am the person "Hana"
    And I join the meeting "chat-check" as the host "host" named "Hana"
    When I send the chat message "Welcome, everyone"
    Then the chat should show the message "Welcome, everyone" from "Hana"
    When I switch to the person "Sam"
    And I join the meeting "chat-check" as "Sam"
    Then I should be in the meeting
    When I open the chat
    Then the chat should show the message "Welcome, everyone" from "Hana"
    When I send the chat message "Thank you"
    And I switch to the person "Hana"
    And I open the chat
    Then the chat should show the message "Thank you" from "Sam"
    And the chat should not show the message "Goodbye"
    When I close the chat
    Then the meeting should have 2 participants
