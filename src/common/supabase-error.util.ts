import {
  BadRequestException,
  ConflictException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';

type SupabaseLikeError = {
  code?: string;
  message?: string;
  details?: string;
};

export function throwSupabaseError(
  error: SupabaseLikeError | null,
  fallbackMessage: string,
): never {
  if (!error) {
    throw new InternalServerErrorException(fallbackMessage);
  }

  if (error.code === 'PGRST116') {
    throw new NotFoundException(fallbackMessage);
  }

  if (error.code === '23505') {
    throw new ConflictException(error.message ?? fallbackMessage);
  }

  if (error.code?.startsWith('23')) {
    throw new BadRequestException(error.message ?? fallbackMessage);
  }

  throw new InternalServerErrorException(error.message ?? fallbackMessage);
}
