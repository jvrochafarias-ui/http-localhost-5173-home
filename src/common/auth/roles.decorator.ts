import { SetMetadata } from '@nestjs/common';

export type UserRole = 'pm' | 'admin';

export const ROLES_KEY = 'roles';

export const RequireRoles = (...roles: UserRole[]) =>
  SetMetadata(ROLES_KEY, roles);
