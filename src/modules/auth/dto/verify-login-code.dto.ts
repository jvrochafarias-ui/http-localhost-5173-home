import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, Matches } from 'class-validator';

export class VerifyLoginCodeDto {
  @ApiProperty({ example: 'joao@detran.sp.gov.br' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: '123456' })
  @IsString()
  @Matches(/^\d{6}$/, {
    message: 'O codigo deve conter 6 digitos.',
  })
  code!: string;
}
