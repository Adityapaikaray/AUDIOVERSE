# AUDIOVERSE repository workflow

For every coding task in this repository, complete and review the requested changes, then synchronize legitimate project work to the configured GitHub remote and current branch.

## Before committing

- Inspect the current branch, remote, working tree, staged changes, and untracked files.
- Fetch the remote branch before integrating updates. Preserve existing work and history; never reset, clean, discard, rewrite, or force-push.
- Review the complete diff and include legitimate pre-existing project changes that are part of the requested sync.
- Exclude credentials, API keys, OAuth tokens, passwords, private certificates, production secrets, local environment files, and generated artifacts. Keep local environment files intact and respect `.gitignore`.
- Run relevant tests, lint checks, and build checks. Fix failures caused by the current task. Report unrelated or environment-caused failures clearly.

## Commit and publish

- Commit reviewed project changes with a concise, meaningful message.
- Push to the configured remote and current working branch without force-pushing.
- Verify the remote branch head or published commit before reporting success. If Git transport credentials are unavailable, use an authorized GitHub integration only when it can publish the exact reviewed tree and verify the resulting remote commit. Never claim a push succeeded without remote confirmation.
- Report the change summary, modified files, checks, commit message and hash, push confirmation, and remaining uncommitted changes.

Do not configure automatic production deployment unless explicitly requested.
