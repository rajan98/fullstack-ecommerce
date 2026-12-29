/** Admin-plugin access control for our three roles (specs §10). Safe on client and server. */
import { createAccessControl } from 'better-auth/plugins/access';
import { adminAc, defaultStatements, userAc } from 'better-auth/plugins/admin/access';
import type { Role } from '@/core/types';

/** True when the user's role is in the list. */
export function hasRole(user: { role?: string | null }, roles: Role[]): boolean {
  return roles.includes(user.role as Role);
}

/** Who can use the admin panel; admin-only areas say ['admin']. */
export const STAFF_ROLES: Role[] = ['staff', 'admin'];

export const accessControl = createAccessControl(defaultStatements);

/** Only admins may manage users; staff permissions for the admin panel are checked by role. */
export const authRoles = {
  customer: userAc,
  staff: accessControl.newRole({ user: [], session: [] }),
  admin: adminAc,
};
