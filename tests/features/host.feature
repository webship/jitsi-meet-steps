Feature: A meeting starts with its host
  A meeting of this server starts once a host signs in. A guest who comes first waits for the host, and is let in as
  soon as the host joins; the host is the meeting's moderator.

  Scenario: A guest waits for the host, and joins when the host comes
    Given I am the person "Sam"
    When I join the meeting "host-check" as "Sam"
    Then I should be waiting for the host
    And I should not be in the meeting
    When I switch to the person "Hana"
    And I join the meeting "host-check" as the host "host" named "Hana"
    Then I should be in the meeting
    And the meeting should tell me "Sam joined the meeting"
    And the participants pane should list "Hana" as a moderator
    When I switch to the person "Sam"
    Then I should be in the meeting
    And the meeting should have 2 participants
    And the meeting should be named "Host Check"
    When I open the participants pane
    Then the participants pane should list "Hana" as a moderator
    And the participants pane should not list "Sam" as a moderator
