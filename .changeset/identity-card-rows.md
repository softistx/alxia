---
'@softistx/alxia-react-router': minor
---

`ManagedIdentityCard` (`/clavix/react`) says more about an account that lives in
Clavix. `emailVerified={false}` shows a warning badge beside the e-mail, on its
own line when there is no room. `rows={['password', 'deletion']}` adds read-only
rows saying each is managed in Clavix. `ClavixAccountMessages` gains
`emailUnverified`, `password`, `deletion` and `managedInClavix`, in English and
French; they are optional, with the English words as the fallback. Nothing
changes when the new props are left out.
