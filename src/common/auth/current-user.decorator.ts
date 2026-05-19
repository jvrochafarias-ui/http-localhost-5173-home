import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export type CurrentUser = {
  sub: string;
  email: string;
  role: 'pm' | 'admin';
  nome: string;
  loginAt: string;
  sessionId: string;
  permissoes: string[];
  databaseUserId?: number;
};

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): CurrentUser | undefined => {
    const request = context.switchToHttp().getRequest<{ user?: CurrentUser }>();
    return request.user;
  },
);
