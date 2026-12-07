# Sprint Planning Report: Sprint _

*Copy this file into `scrum/planning/` using your team's naming format. Fill in every field. Replace the italic guidance with your team's information.*

---

## 1. Meeting Details

**Date:** 12/7/26

**Scrum Master:** Mamadou

**Attendees:** Nate, Mamadou, Victor, Z

**Absent:** _
N/A
---

## 2. Sprint Goal

*One or two sentences describing a playable outcome, not a list of tickets. e.g., "A player can create a character and enter the first dungeon."*

_Our goal is to create a final boss battle, after which the player is transported to a safe area where they can spend gold that they've picked up at shops. 

---

## 3. Capacity and Velocity

**Sprint dates:** 12/7 to 12/16

**Velocity last sprint (points completed):** 15 *(Sprint 1: write "n/a")*

**Average velocity so far:** 14

**Known absences or reduced availability this sprint:** _ N/A

**Points committed this sprint:** 12

**Why this commitment is realistic:** *(Compare it to your velocity and capacity. If you are committing more than last sprint's velocity, explain why.)*

_We are shooting a little under what we've done in the past so we have extra time to fine tune and test what we've done so far. 

---

## 4. Committed Backlog Items

*Every item listed here must meet the Definition of Ready in your constitution. Items should be taken from the top of the product backlog in priority order. If you skipped a higher-priority item, explain why under "Notes".*

| Issue # | User story | Estimate | Owner | Ready? |
|---------|------------|----------|-------|--------|
|   #2     | As a player, I want my game progress to save automatically only when I reach the safe area, so that my run achievements are preserved without allowing mid-level saves.           |     3    |     Mamadou  | [X]    |
|    #20    | As a player, I want to see the boss's remaining health, so that I can track my progress during a boss fight.    |   3       |  Victor     | [X]    |
|     #8    |  As a player, I want to see how much gold I currently have, so that I know what I can afford.          |      1    |  Z     | [X]    |
|     #4    |  As a player, I want to talk to shopkeepers in the safe area to buy upgrades using gold, so that I can prepare for the next dungeon run.          |  3        |       | [X]    |
|         |            |          |       | [ ]    |

**Total points:** 12

**Notes:** After completing these, most sprint time will be put towards polishing what has already been completed. Also, Nate is doing art work for Shop Keeper Items, Gold Counter, and Boss Battle

---

## 5. Task Breakdown

*Break each story into tasks. Include tasks for writing tests and reviewing PRs, not only coding.*

### Issue #8: Boss Battle

- [Draw the boss ]
- [Give the boss attacks ]
- [Give the boss a health bar ]
- [Test that the boss behaves correctly]
- [Test that the boss can die]
- [Review and merge the PR]

### Issue #2: *Save Game*

- [Add a save button in the pause menu]
- [Have the progress, including gold, consumables, and cosmetics save]
- [Add a reload saved game option in the start menu]
- [Review and merge the PR]
- [Play test the save function]

### Issue #8: *Gold Counter*

- [Add gold that drops when you kill enemies]
- [Add a gold counter in the top of the screen]
- [Review and merge the PR]

### Issue #4: *Shop Keeper Item Purchase*

- [Add a safe "town" area after a dungeon is completed]
- [Add different shopkeeper interfaces to purchase weapons, weapon upgrades, and consumables]
- [Test that safe areas are reachable and the interfaces work correctly]
- [Test that you can spend gold]
- [Review and merge the PR]

*(Repeat for each committed story.)*

---

## 6. Work Distribution

| Member | Stories owned | Points |
|--------|---------------|--------|
|     Mamadou   |     1          |    3    |
|  Victor      |      1         |     3   |
|  Z      |      2         |   4     |
|  Nate      |     3          |    9    |

*If the work is not balanced, explain why:*

_Z has slightly more because Gold is required for the shopkeepers, and Nate has more that everyone because he is involved with each, but to a lesser extent because he is only doing art.

---

## 7. Stories Split or Deferred

*Did you split any stories that were too large for one sprint, or move stories back to the backlog? List them and say why.*

_We did not split any stories.

---

## 8. Retrospective Follow-Through

*Which action items from last sprint's retrospective are part of this sprint's plan, and how? (Sprint 1: write "n/a")*

| Action item | How it shows up in this sprint |
|-------------|--------------------------------|
|  Gold Counter           |  It shows up because it stills needs to be completed                              |
|   Shopkeeper Item Purchase          |  It shows up because it stills needs to be completed                              |
|   Boss Battle         | It shows up because it stills needs to be completed |
|  Save System          | It shows up because it stills needs to be completed |

---

## 9. Risks and Dependencies

*What might stop the team from meeting the sprint goal? Which stories depend on others being finished first?*
The only thing that may stop us from meeting the goal is if some stories are harder than we expected. The Shopkeeper Item Purchase relies on the Gold Counter being done. 

_

---

## 10. Checklist

- [ ] Sprint goal written
- [ ] Every committed story meets the Definition of Ready
- [ ] Every story has an owner
- [ ] Board updated: committed stories in the sprint, tasks created
- [ ] Commitment compared to velocity
- [ ] Report committed to `scrum/planning/` via pull request

