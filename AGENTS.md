# Project conventions

- Use a restrained graphite, Apple-inspired visual system with semantic tokens and system UI typography so every route feels consistent.
- Keep product and configurator logic independent from presentation changes so visual redesigns cannot alter pricing or selections.
- Store app images as real files under `public/img/...` instead of Lovable Assets pointers, because the site is deployed on the brandalum.ru VPS where the Lovable asset CDN route is unreachable.
- Compute projection proportions in the presentation-only geometry helper, without clamping valid sash ratios, so drawings match dimensions without altering calculations.
- Paginate PDF sections when they exceed the printable area; never omit overflow rows, so every quoted price survives export.
- Persist admin accounts and pricing in a private atomic JSON store outside the Git checkout on the single-process Node VPS; this keeps edits across deploys without an external service.
- Keep administrator permissions separate from profile fields and recheck the stored active account on every privileged server call; dealer sessions never grant admin rights.
- Evaluate pricing with the bounded arithmetic parser and a shared pricing config, never eval/Function; calculator, catalog labels and PDF totals must use that same config.- Dealer accounts live in the same private admin JSON store; dealer sessions store the dealer id and every dealer-mode check rereads that account, so closing access takes effect immediately.
- Technical-info and aluminium-profile page content live in the admin JSON store (defaults in src/lib/technicalContent.ts and src/lib/profilesContent.ts); uploads go to the data dir and are served by /media/<folder>/$name so they survive deploys.
