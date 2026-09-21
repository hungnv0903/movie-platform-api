import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Country } from '../schemas/country.schema.js';

@Injectable()
export class CountriesService {
  constructor(@InjectModel(Country.name) private countryModel: Model<Country>) {}

  async findAll() {
    return this.countryModel.find().exec();
  }
}
