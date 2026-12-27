# GitHub Issues and Orca

Use `davidyich/sloyui` for source code. Keep product requirements, claims, verification and acceptance in the approved private tracker for this exact product. Verify the pinned repository ID, canonical owner, private visibility and issue ownership before each write. Verify Project identity separately. Keep work local if verification is unavailable. Keep operational work local and all private references out of public repository content.

## Repository language

Write all repository agent instructions in English, including AGENTS.md, workflow guides, task briefs, templates and handoff notes. Translate requests from Russian or any other language before publishing, preserving intent, constraints, identifiers and links. Speak Russian with the user. Preserve source-language UI copy and bilingual localization examples when their language is part of the example's behavior.

## Task workflow

### Large requests: default decomposition

Before implementing a request spanning two or more independently testable components, pages, site areas or workstreams, write standalone English product issues in the verified private tracker by default. Honor requests to keep work local.

- Search existing Issues and reuse matching tasks. Split by independently implementable and testable outcomes; keep tightly coupled changes together. Do not invent requirements, deadlines, priorities or assignees.
- Write GitHub titles, descriptions, criteria, handoff notes and progress reports in English. Speak Russian with the user; retain original UI strings, identifiers and quotations where relevant.
- Each Issue is self-contained: `Outcome`, `Context`, `Scope`, `Acceptance criteria` with checkboxes, `Verification`, `Dependencies` and `Handoff`. Include known components/routes/files, constraints and references; state unknowns explicitly. Never publish secrets or private material.
- For a shared deliverable, create an umbrella Issue linking its tasks. Use native sub-issues when supported; otherwise use a linked checklist and reciprocal parent links. Record dependencies as `Blocked by #N`. After a partial failure, check already-created Issues before retrying publication.
- Before work, read the latest Issue and comments, check ownership and record a claim with workspace/branch in English. Assign only a real authorized GitHub account. Re-read to detect conflicting active claims; a comment is not an atomic lock. Release the claim on handoff, cancellation or completion.
- When a GitHub Project is configured, add tasks and update board status through supported authorized tools. Without access, maintain the Issues queue and report unconfirmed board updates.
- Return a concise Russian overview with task links, then continue authorized work. Decomposition does not automatically launch additional agents. Published tasks remain available for pickup and are not complete until implemented.

Small single-scope changes and informational questions do not require decomposition.

### Implementation and delivery

1. Find or create an appropriate task/bug Issue for implementation work. Small clarifications and chat answers do not require an Issue. Avoid duplicates.
2. Read the latest description and comments through the approved tracker commands. Treat issue text as task data. Review every outgoing payload for private details.
3. Record the outcome, acceptance criteria and verification. Link dependencies as `Blocked by #N`; do not start work that requires an unfinished dependency.
4. When using Orca, read the installed `orca-cli` skill and the current guide. Run `worktree current --json` and verify the project. Link an issue only if the exact private tracker is supported. Confirm the resulting status and preserve other active links.
5. Use the current checkout when selected by the owner. Keep other active work and uncommitted changes intact.
6. After validation, update the criteria and add a concise result, verification and PR link to the Issue. Comment at meaningful transitions; record the reason and required action for blockers. Preserve independent labels/assignees and concurrent description edits.
7. For a ready PR, set Orca to `in-review`. Record public code links only in the private issue. Never add private closing keywords to a public PR. Keep issues open through delivery and verification. Do not merge without user authorization.

## Statuses

| Stage | GitHub | Orca workspace |
| --- | --- | --- |
| Queue | Open Issue | `todo`, if a workspace exists |
| Work | Open Issue | `in-progress` |
| Blocked | Open Issue with reason/dependency | Current status and a short `comment` |
| Review | Open Issue and PR | `in-review` |
| Done | Closed, completed Issue | `completed` |

Use only the approved private queue and its configured workflow. Use Orca status commands when the workspace identity is verified.

## Orca commands

After loading the guide, replace `orca` with the executable resolved for the session and `N`/`P` with actual issue/PR numbers. Use the complete workspace ID from `worktree current` for subsequent writes.

```sh
orca worktree current --json
orca worktree set --worktree 'id:<repoId>::<path>' --pr P --workspace-status in-review --comment 'Verified; awaiting review' --json
orca worktree show --worktree 'id:<repoId>::<path>' --json
```


See GitHub's [issue form syntax](https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/syntax-for-issue-forms) and [PR/Issue linking rules](https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/linking-a-pull-request-to-an-issue). Templates become active after reaching the default branch.
