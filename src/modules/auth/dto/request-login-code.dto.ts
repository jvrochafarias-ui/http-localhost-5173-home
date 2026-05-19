import { ApiProperty } from '@nestjs/swagger';
import { IsEmail } from 'class-validator';

export class RequestLoginCodeDto {
  @ApiProperty({ example: 'joao@detran.sp.gov.br' })
  @IsEmail()
  email!: string;
}
