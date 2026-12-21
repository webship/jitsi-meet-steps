Feature: The start page
  A person starts a meeting from the start page by its room name; once the person has left it, the start page lists
  it among the recent meetings (the browser keeps that list).

  Scenario: A host starts a meeting from the start page and finds it among the recent meetings
    Given I am on the meeting start page
    Then the recent meetings should not list "start-page-check"
    When I start the meeting "start-page-check" from the start page
    Then the meeting should be named "Start Page Check"
    When I join the meeting as "Hana"
    Then I should be waiting for the host
    When I log in as the host "host"
    Then I should be in the meeting
    And the meeting should have 1 participant
    When I leave the meeting
    Then I should not be in the meeting
    And I should be on the meeting start page
    And the recent meetings should list "start-page-check"
