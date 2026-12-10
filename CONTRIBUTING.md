# Contributing

Thanks for your interest in ProgressXX-Web. This project is under active development. Feedback and focused improvement proposals are welcome.

## Start here

- Read the [README](README.md) for current scope, setup and limitations.
- Search [existing issues](https://github.com/3bHussein/ProgressXX-Web/issues) before opening a new one.
- For a substantial change, discuss the proposal with the maintainer before implementing it. Public source visibility does not itself grant a reuse license; confirm applicable permissions before copying or redistributing code.

## Report a problem

Include the affected version or commit, browser/device, reproduction steps, expected behavior and actual behavior. Use synthetic examples and redact credentials, tokens, personal records and account identifiers. For suspected security vulnerabilities, seek a private reporting channel rather than publishing exploit details.

## Development and review

Use the root `index.html` as the production frontend entry point. For local inspection, run `python3 -m http.server 8765 --bind 127.0.0.1`. Check English and Arabic RTL, mobile layouts, and existing regression tests. Do not change account authorization, synchronization or database migrations without prior maintainer agreement.

Keep changes focused. Explain the reason, scope, tests run and known limitations in any proposed pull request. Credit actual collaborators accurately; never add co-author attribution without their participation. Do not include unrelated changes or generated personal data.

Maintainer review and acceptance are required for proposed changes; a submission does not guarantee a merge.
