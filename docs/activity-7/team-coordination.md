# Activity 7: Team Coordination

## 1. Project Information

**Project Name:** RP-Cloud Labs – Tool-Session Service  
**Activity:** Activity 7 – Coordinating the Team While Developing the Feature  
**Project Coordinator:** Manishimwe Sarah  
**Group Size:** Six Students

## 2. Objective

The objective of this document is to explain how the six group members coordinate their activities during the implementation of the `POST /sessions` endpoint. It describes individual responsibilities, communication methods, task tracking and collaboration rules.

## 3. Team Members and Individual Responsibilities

| Student | Role | Responsibility |
|---|---|---|
| Manishimwe Sarah | Project Coordinator | Coordinate team activities, assign tasks, monitor progress and manage the task board. |
| Usengimana Valens | Database Developer | Prepare database operations and ensure session records are stored correctly. |
| Uwimpuhwe Agrippine | Backend Developer | Implement student account validation. |
| Iyaremye Levis Figo | Backend Developer | Implement college license-capacity checking. |
| Agasaro Keza Douce | Redis Developer | Implement Redis caching for active-session counts. |
| Igiraneza Jean Wilson | Kafka Developer | Publish SessionRequested events when sessions are created. |

## 4. Communication Methods

The team uses the following communication methods:

- **WhatsApp group:** For daily communication, sharing updates and discussing challenges.
- **GitHub Projects:** For assigning tasks and monitoring task progress.
- **GitHub Issues:** For describing individual tasks and responsibilities.
- **GitHub Pull Requests:** For submitting code changes and reviewing contributions.
- **Group meetings:** For discussing progress, solving problems and coordinating integration.

## 5. Task Management

The project coordinator manages the GitHub Projects board.

The board uses four statuses:

- **Todo:** Tasks that have not started.
- **In Progress:** Tasks currently being implemented.
- **In Review:** Tasks waiting for pull-request review.
- **Done:** Tasks completed and merged.

Each task is assigned to its responsible student, with a priority and current status.

## 6. Branching and Code Review Strategy

Each student works on an individual feature branch to avoid conflicts when several members work on the same project.

The team follows these rules:

1. Each student creates a separate feature branch from the updated main branch.
2. Each student implements their assigned task.
3. Members commit and push their changes to their own branches.
4. Members create pull requests to merge their changes into the main branch.
5. At least one teammate reviews each pull request before merging.
6. The project coordinator monitors pull-request progress and ensures that changes are integrated correctly.

## 7. Coordination Risks and Prevention Methods

The team identified the following risks that could affect collaboration and project implementation.

### Risk 1: Conflicting Code Changes

**Description:** Two or more students may modify the same files, causing code conflicts during integration.

**Prevention Methods:**
- Each student works on a separate feature branch.
- Responsibilities are clearly assigned.
- Members communicate before modifying shared files.
- Pull requests are reviewed before merging.

### Risk 2: Missing Dependencies During Integration

**Description:** Some features depend on other components. For example, session creation requires database operations, Redis caching and Kafka event publishing.

**Prevention Methods:**
- Members agree on the required API and data formats.
- Dependencies are discussed before implementation.
- The coordinator monitors progress and coordinates integration.
- The team tests the complete endpoint after integration.

## 8. Coordination and Monitoring Plan

The project coordinator uses GitHub Projects to monitor task progress and WhatsApp for team communication.

The coordinator will:
- Check the status of each student's task.
- Follow up on delayed tasks and technical challenges.
- Monitor submitted pull requests.
- Ensure that each pull request receives at least one teammate review.
- Coordinate the integration of completed features.

## 9. Expected Outcomes

- Clear responsibilities for all six group members.
- Effective communication and collaboration.
- Regular tracking of individual task progress.
- Reduced code conflicts through separate feature branches.
- Better coordination of database, Redis and Kafka dependencies.
- Reviewed and controlled integration of changes.
- Successful implementation of the `POST /sessions` endpoint.
