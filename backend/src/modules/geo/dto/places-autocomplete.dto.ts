import { IsString, IsNotEmpty, MaxLength, IsOptional, Matches } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PlacesAutocompleteQueryDto {
  @ApiProperty({
    description: 'Partial address string to search',
    example: '42 MG Road, Bengaluru',
    maxLength: 200,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  input!: string;

  @ApiPropertyOptional({
    description: 'UUID session token — groups autocomplete calls for Google billing purposes',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsOptional()
  @IsString()
  @Matches(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, {
    message: 'sessiontoken must be a valid UUID v4',
  })
  sessiontoken?: string;

  @ApiPropertyOptional({
    description: 'ISO 3166-1 alpha-2 country code to restrict results',
    example: 'in',
    default: 'in',
  })
  @IsOptional()
  @IsString()
  @Matches(/^[a-z]{2}$/i, { message: 'country must be a 2-letter ISO country code' })
  country?: string;
}
