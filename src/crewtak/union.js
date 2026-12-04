// CrewTAK: union members (IAFF) are ticked on Settings → Crew Users
// (users.union_member). Only they see the IAFF Union module.
export const isUnionMember = profile => Boolean(profile?.unionMember)
