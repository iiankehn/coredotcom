# Threads publishing

Store the long-lived tester token in the repository Actions secret THREADS_ACCESS_TOKEN. Validate CORE Threads account reads the app-scoped profile and checks @iianakehn. Rotate the token through the Meta tester generator before expiry, replace the GitHub secret and run validation. Expired or revoked credentials require reauthorization. Never place credentials in workflow inputs, logs, or repository files.

For an authorized public test, dispatch Publish CORE to Threads on main with the new article filename and PUBLISH. The job checks the public page, reserves the article in .github/social-published.json before sending, then records the returned Threads post ID. Repeating the same article skips it. Confirm the post on Threads before setting SOCIAL_ACTIVATION_SHA to the current main commit and SOCIAL_PUBLISH_ENABLED to true in repository Actions variables. Set SOCIAL_PUBLISH_ENABLED to false to pause distribution.

A pending record means the result is uncertain. Check the account and match the canonical article link before taking action. If the post exists, record its ID and published status. Never remove a pending record or resend until its absence has been independently confirmed. For a failed public-page check before reservation, verify deployment and manually dispatch the affected article. Use the same filename for retries.
