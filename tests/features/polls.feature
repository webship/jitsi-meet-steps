Feature: Polls
  A host asks a question in the chat's polls; a guest votes, and both see the result.

  Scenario: A host asks, a guest votes, and both see the votes
    Given I am the person "Hana"
    And I join the meeting "polls-check" as the host "host" named "Hana"
    When I switch to the person "Sam"
    And I join the meeting "polls-check" as "Sam"
    And I switch to the person "Hana"
    And I create the poll "Lunch?" with the answers "Pizza, Salad, Soup"
    And I switch to the person "Sam"
    And I vote "Pizza" in the poll "Lunch?"
    Then the poll "Lunch?" should show 1 vote for "Pizza"
    And the poll "Lunch?" should show 0 votes for "Soup"
    When I switch to the person "Hana"
    And I vote "Pizza, Soup" in the poll "Lunch?"
    Then the poll "Lunch?" should show 2 votes for "Pizza"
    And the poll "Lunch?" should show 1 vote for "Soup"
    And the poll "Lunch?" should show 0 votes for "Salad"
