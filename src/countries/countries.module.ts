import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CountriesController } from './countries.controller.js';
import { CountriesService } from './countries.service.js';
import { Country, CountrySchema } from '../schemas/country.schema.js';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Country.name, schema: CountrySchema }]),
  ],
  controllers: [CountriesController],
  providers: [CountriesService]
})
export class CountriesModule {}
