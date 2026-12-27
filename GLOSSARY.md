# CLI API Product

A hosted product for turning a user's command-line program into an authenticated HTTP API callable by automation.

## Language

**User**: A person with an account who owns and manages their own **CLI Scripts**.

**CLI Script**: A Python program with supported command-line options that a **User** can publish as an API.

**Published API**: A stable HTTP endpoint associated with one **CLI Script** and its active **API Version**.

**API Version**: An immutable revision of a **CLI Script** that has been published.

**API Token**: A revocable bearer credential that grants access to one **Published API**.

**Execution**: One invocation of a **Published API** with supplied inputs.

**Invitation**: A one-time offer for a person to create a **User** account.

**API Secret**: A credential configured for a **Published API** and made available to its **Executions**.
