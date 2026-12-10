# packages/

Reserved for the code `apps/api` and `apps/ui` share, such as a schema package
both generate from. Nothing lives here yet.

A package here is private and never published: the apps name it as
`workspace:^`, never `workspace:*`, so one pull request changes both sides.
A package another product needs does not belong here: it is published from its
own repository.
