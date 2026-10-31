import { OrderSource } from "../types/orders.types";
import {
  IsInt,
  IsNotEmpty,
  IsString,
  IsOptional,
  IsNumber,
  IsIn,
  IsEnum,
  Min,
  Matches,
  MaxLength,
  IsISO8601,
} from "class-validator";
import { Type } from "class-transformer";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

// ─── ADMIN DTOs ──────────────────────────────────────────────────────────────

export class CreateOrderDto {
  @ApiProperty({ description: "Company ID", example: 1 })
  @IsInt()
  company_id: number;

  @ApiProperty({ description: "Pickup address", example: "Kochi Airport, Kerala" })
  @IsString()
  @IsNotEmpty({ message: "Pickup address is required" })
  @MaxLength(500)
  pickup_location: string;

  @ApiProperty({ description: "Drop address", example: "Infopark Kochi, Kerala" })
  @IsString()
  @IsNotEmpty({ message: "Drop address is required" })
  @MaxLength(500)
  drop_location: string;

  @ApiPropertyOptional({
    description: "Scheduled pickup as ISO 8601. Use this OR (requested_date + requested_time).",
    example: "2026-10-15T10:00:00Z",
  })
  @IsOptional()
  @IsISO8601({}, { message: "scheduled_at must be a valid ISO 8601 datetime" })
  scheduled_at?: string;

  @ApiPropertyOptional({ description: "Pickup date (YYYY-MM-DD)", example: "2026-10-15" })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: "requested_date must be in YYYY-MM-DD format" })
  requested_date?: string;

  @ApiPropertyOptional({ description: "Pickup time (HH:MM)", example: "10:00" })
  @IsOptional()
  @Matches(/^\d{2}:\d{2}(:\d{2})?$/, { message: "requested_time must be in HH:MM or HH:MM:SS format" })
  requested_time?: string;

  @ApiPropertyOptional({ description: "Vehicle type", example: "sedan", enum: ["sedan", "suv", "van", "bus", "truck"] })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  vehicle_type?: string;

  @ApiPropertyOptional({ description: "Number of passengers", example: 1, minimum: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  passenger_count?: number;

  @ApiPropertyOptional({ description: "Estimated amount (INR)", example: 850.0 })
  @IsOptional()
  @IsNumber()
  estimated_amount?: number;

  @ApiPropertyOptional({ description: "Estimated duration (minutes)", example: 45 })
  @IsOptional()
  @IsInt()
  @Min(1, { message: "Estimated trip duration must be at least 1 minute." })
  estimated_duration_minutes?: number;

  @ApiPropertyOptional({ description: "Estimated distance (km)", example: 22.5 })
  @IsOptional()
  @IsNumber()
  estimated_distance_km?: number;

  @ApiPropertyOptional({ description: "Contact person at pickup", example: "Rahul Sharma" })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  contact_person?: string;

  @ApiPropertyOptional({ description: "Contact phone at pickup", example: "9876543210" })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  @Matches(/^\+?[0-9\s\-()]{7,20}$/, { message: "Please enter a valid phone number (e.g. +91 9876543210)" })
  contact_phone?: string;

  @ApiPropertyOptional({ description: "Receiver phone at drop (optional)", example: "9876543211" })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  @Matches(/^\+?[0-9\s\-()]{7,20}$/, { message: "Please enter a valid phone number (e.g. +91 9876543210)" })
  receiver_phone?: string;

  @ApiPropertyOptional({ description: "Special instructions / dispatch notes", example: "Handle with care" })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;

  @ApiPropertyOptional({
    description: "Order booking source ('portal' | 'admin')",
    example: "admin",
    enum: ["portal", "admin"],
  })
  @IsOptional()
  @IsEnum(['portal', 'admin'], { message: "source must be either 'portal' or 'admin'" })
  source?: OrderSource;
}

export class AcceptOrderDto {
  @ApiPropertyOptional({ description: "Driver ID to assign", example: 3 })
  @IsOptional()
  @IsInt()
  driver_id?: number;

  @ApiPropertyOptional({ description: "Agreed trip amount (INR)", example: 750.0, minimum: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  trip_amount?: number;

  @ApiPropertyOptional({ description: "Internal dispatch notes", example: "Priority booking" })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({ description: "Overridden trip duration in minutes", example: 195 })
  @IsOptional()
  @IsInt()
  @Min(1, { message: "Estimated trip duration must be at least 1 minute." })
  estimated_duration_minutes?: number;

  @ApiPropertyOptional({ description: "Overridden pickup address", example: "Kochi Airport, Kerala" })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  pickup_location?: string;

  @ApiPropertyOptional({ description: "Overridden drop address", example: "Infopark Kochi, Kerala" })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  drop_location?: string;

  @ApiPropertyOptional({ description: "Overridden driving distance in km", example: 42.5 })
  @IsOptional()
  @IsNumber()
  @Min(0, { message: "Estimated distance must be at least 0 km." })
  estimated_distance_km?: number;
}

export class RejectOrderDto {
  @ApiProperty({ description: "Reason for rejection", example: "No drivers available in that zone" })
  @IsString()
  @IsNotEmpty()
  rejection_reason: string;

  @ApiPropertyOptional({ description: "Admin user ID who rejected", example: 7 })
  @IsOptional()
  @IsInt()
  rejected_by?: number;
}

// ─── COMPANY-FACING DTOs (BE-201) ────────────────────────────────────────────

export class CreateCompanyOrderDto {
  @ApiProperty({
    description: "Full pickup address",
    example: "Kochi Airport Terminal 2, Nedumbassery, Kerala - 683572",
  })
  @IsString()
  @IsNotEmpty({ message: "Pickup address is required" })
  @MaxLength(500)
  pickup_location: string;

  @ApiProperty({
    description: "Full drop/delivery address",
    example: "Infopark Phase 1, Kakkanad, Kochi - 682042",
  })
  @IsString()
  @IsNotEmpty({ message: "Drop/delivery address is required" })
  @MaxLength(500)
  drop_location: string;

  @ApiPropertyOptional({
    description: "Scheduled pickup as ISO 8601. Use this OR (requested_date + requested_time), not both.",
    example: "2026-10-15T10:00:00Z",
  })
  @IsOptional()
  @IsISO8601({}, { message: "scheduled_at must be a valid ISO 8601 datetime" })
  scheduled_at?: string;

  @ApiPropertyOptional({
    description: "Pickup date (YYYY-MM-DD). Required if scheduled_at is not provided.",
    example: "2026-10-15",
  })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: "requested_date must be in YYYY-MM-DD format" })
  requested_date?: string;

  @ApiPropertyOptional({
    description: "Pickup time (HH:MM). Required if scheduled_at is not provided.",
    example: "10:00",
  })
  @IsOptional()
  @Matches(/^\d{2}:\d{2}(:\d{2})?$/, { message: "requested_time must be in HH:MM or HH:MM:SS format" })
  requested_time?: string;

  @ApiPropertyOptional({
    description: "Vehicle type",
    example: "sedan",
    enum: ["sedan", "suv", "van", "bus", "truck"],
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  vehicle_type?: string;

  @ApiPropertyOptional({ description: "Number of passengers", example: 1, minimum: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  passenger_count?: number;

  @ApiPropertyOptional({ description: "Contact person at pickup", example: "Arjun Menon" })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  contact_person?: string;

  @ApiPropertyOptional({ description: "Contact phone at pickup", example: "9876543210" })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  @Matches(/^\+?[0-9\s\-()]{7,20}$/, { message: "contact_phone must be a valid phone number" })
  contact_phone?: string;

  @ApiPropertyOptional({ description: "Receiver phone at drop", example: "9876543211" })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  @Matches(/^\+?[0-9\s\-()]{7,20}$/, { message: "Please enter a valid phone number (e.g. +91 9876543210)" })
  receiver_phone?: string;

  @ApiPropertyOptional({
    description: "Special delivery instructions (max 1000 chars)",
    example: "Fragile items - handle with care. Call before arrival.",
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;

  @ApiPropertyOptional({ description: "Estimated driving distance in km", example: 26.1 })
  @IsOptional()
  @IsNumber()
  estimated_distance_km?: number;

  @ApiPropertyOptional({ description: "Estimated duration in minutes", example: 57 })
  @IsOptional()
  @IsInt()
  @Min(1, { message: "Estimated trip duration must be at least 1 minute." })
  estimated_duration_minutes?: number;
}

export class UpdateCompanyOrderDto {
  @ApiPropertyOptional({ description: "Updated pickup address", example: "MG Road, Kochi" })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  pickup_location?: string;

  @ApiPropertyOptional({ description: "Updated drop address", example: "Kalamassery, Kochi" })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  drop_location?: string;

  @ApiPropertyOptional({
    description: "Updated scheduled datetime (ISO 8601)",
    example: "2026-10-16T09:00:00Z",
  })
  @IsOptional()
  @IsISO8601({}, { message: "scheduled_at must be a valid ISO 8601 datetime" })
  scheduled_at?: string;

  @ApiPropertyOptional({ description: "Updated pickup date (YYYY-MM-DD)", example: "2026-10-16" })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: "requested_date must be YYYY-MM-DD" })
  requested_date?: string;

  @ApiPropertyOptional({ description: "Updated pickup time (HH:MM)", example: "09:00" })
  @IsOptional()
  @Matches(/^\d{2}:\d{2}(:\d{2})?$/, { message: "requested_time must be HH:MM or HH:MM:SS" })
  requested_time?: string;

  @ApiPropertyOptional({ description: "Updated vehicle type", example: "suv" })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  vehicle_type?: string;

  @ApiPropertyOptional({ description: "Updated number of passengers", example: 1, minimum: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  passenger_count?: number;

  @ApiPropertyOptional({ description: "Updated contact person", example: "Priya Nair" })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  contact_person?: string;

  @ApiPropertyOptional({ description: "Updated contact phone", example: "9000000001" })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  @Matches(/^\+?[0-9\s\-()]{7,20}$/, { message: "contact_phone must be a valid phone number" })
  contact_phone?: string;

  @ApiPropertyOptional({ description: "Updated receiver phone", example: "9000000002" })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  @Matches(/^\+?[0-9\s\-()]{7,20}$/, { message: "Please enter a valid phone number (e.g. +91 9876543210)" })
  receiver_phone?: string;

  @ApiPropertyOptional({ description: "Updated notes", example: "Changed drop to Gate 2" })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;

  @ApiPropertyOptional({ description: "Updated estimated driving distance in km", example: 26.1 })
  @IsOptional()
  @IsNumber()
  estimated_distance_km?: number;

  @ApiPropertyOptional({ description: "Updated estimated duration in minutes", example: 57 })
  @IsOptional()
  @IsInt()
  @Min(1, { message: "Estimated trip duration must be at least 1 minute." })
  estimated_duration_minutes?: number;
}

export class CancelCompanyOrderDto {
  @ApiPropertyOptional({
    description: "Reason for cancellation",
    example: "Travel plans changed",
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  cancellation_reason?: string;
}

export class ListCompanyOrdersQueryDto {
  @ApiPropertyOptional({
    description: "Filter by order status",
    enum: ["received", "accepted", "rejected", "cancelled"],
    example: "received",
  })
  @IsOptional()
  @IsIn(["received", "accepted", "rejected", "cancelled"])
  status?: "received" | "accepted" | "rejected" | "cancelled";

  @ApiPropertyOptional({ description: "Orders from this date (YYYY-MM-DD)", example: "2026-10-01" })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: "from_date must be YYYY-MM-DD" })
  from_date?: string;

  @ApiPropertyOptional({ description: "Orders up to this date (YYYY-MM-DD)", example: "2026-10-31" })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: "to_date must be YYYY-MM-DD" })
  to_date?: string;

  @ApiPropertyOptional({ description: "Page number", example: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ description: "Results per page (max 100)", example: 20, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number;
}