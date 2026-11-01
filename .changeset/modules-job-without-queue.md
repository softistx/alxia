---
'@alxia/modules': minor
---

Add the `modules.job-without-queue` code to `ModuleGraphErrorCode` and `assertJobQueues(jobs, hasQueue)`, which throws it, naming each module and its jobs, when the host has no queue for a module that declares jobs.
