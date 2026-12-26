// CrewTAK: union members (IAFF) are ticked on Settings → Crew Users
// (users.union_member). Only they see the IAFF Union module.
// The server checks it too for Union Docs (resources/blocks.go).
export const isUnionMember = profile => Boolean(profile?.unionMember)

// Union Docs is stored as a document block with this key.
export const UNION_DOCS = 'union'
