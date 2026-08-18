# Workflow - NodeGraft

## Development Philosophy
- **TDD / SDD:** Plan every track's specifications and tasks before implementation.
- **Continuous Validation:** Verify code cleanliness, static checking, and clean compiler output with no warnings/errors on every build step.
- **Simplicity:** Keep React component structures clear and clean. Avoid nesting loops or conditions excessively.

## Track Lifecycle
1. Define a spec (`spec.md`) and plan (`plan.md`) under a unique track directory.
2. Register the track in `conductor/tracks.md`.
3. Set the active task to in-progress (`[~]`).
4. Implement and verify the changes.
5. Compile and run automated builds to ensure full correctness.
6. Set the task to complete (`[x]`).
