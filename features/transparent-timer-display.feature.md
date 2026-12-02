# Feature: Transparent timer display (TTD)

## Rules:
* The TTD must show the remaining time
* The TTD must show the name of the current driver
* The TTD must show the name of the current navigator
* The TTD should be 30% transparent with a white background and black text
* The TTD should always first open on the bottom right corner of the screen

### Scenario: Show TTD
* Given the timer is running
* When the application is minimized
* Then the TTD should show at the bottom corner of the screen

### Scenario: Hide TTD on app open
* Given the TTD is shown
* When the mob timer application is opened from a minified state
* Then the TTD should be hidden

### Scenario: Hide TTD on timer complete
* Given the TTD is shown
* When the mob timer time is up
* Then the TTD should be hidden

### Scenario: Hover effect of TTD
* Given the TTD is shown in one corner of the screen
* When the user hovers over the TTD
* Then the TTD should move to the opposing lower corner of the screen
