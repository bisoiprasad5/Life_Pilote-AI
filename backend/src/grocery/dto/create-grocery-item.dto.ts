import { IsString, IsNotEmpty, IsOptional, IsNumber, IsEnum, Min } from 'class-validator';
import { GroceryCategory } from '../entities/grocery-item.entity';

export class CreateGroceryItemDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsOptional()
  @IsNumber()
  @Min(0.01)
  quantity?: number = 1.0;

  @IsOptional()
  @IsString()
  unit?: string = 'pcs';

  @IsOptional()
  @IsEnum(GroceryCategory)
  category?: GroceryCategory;

  @IsOptional()
  @IsString()
  mealId?: string;
}
