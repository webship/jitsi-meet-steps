Feature: The toolbar of a meeting
  The microphone and the camera (the browser's fake devices), the tile view, the raised hand, and the person's own
  name in the settings.

  Background:
    Given I join the meeting "toolbar-check" as the host "host" named "Hana"

  Scenario: The microphone and the camera turn off and on
    Then my microphone should be on
    And my camera should be on
    When I turn off my microphone
    Then my microphone should be off
    When I turn off my camera
    Then my camera should be off
    When I turn on my microphone
    And I turn on my camera
    Then my microphone should be on
    And my camera should be on

  Scenario: The tile view and the raised hand
    When I enter the tile view
    Then the meeting should be in the tile view
    When I leave the tile view
    Then the meeting should not be in the tile view
    When I raise my hand
    Then "Hana" should have a raised hand
    When I lower my hand
    Then "Hana" should not have a raised hand

  Scenario: The person changes the name in the settings
    Then my name in the meeting should be "Hana"
    When I change my name to "Hana K."
    Then my name in the meeting should be "Hana K."
    And my name in the meeting should not be "Hana"
    When I open the "General" tab of my settings
    And I close the "Settings" dialog
    Then the participants pane should list "Hana K." as a moderator
