import { IsString, IsOptional, IsNumber, IsEnum, IsBoolean, Min } from 'class-validator';
import { GroceryCategory } from '../entities/grocery-item.entity';

export class UpdateGroceryItemDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsNumber()
  @Min(0.01)
  quantity?: number;

  @IsOptional()
  @IsString()
  unit?: string;

  @IsOptional()
  @IsEnum(GroceryCategory)
  category?: GroceryCategory;

  @IsOptional()
  @IsBoolean()
  isBought?: boolean;
}
