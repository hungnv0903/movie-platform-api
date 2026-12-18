import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SlidersController } from './sliders.controller.js';
import { SlidersService } from './sliders.service.js';
import { SliderSetting, SliderSettingSchema } from '../schemas/slider-setting.schema.js';
import { Movie, MovieSchema } from '../schemas/movie.schema.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: SliderSetting.name, schema: SliderSettingSchema },
      { name: Movie.name, schema: MovieSchema },
    ]),
  ],
  controllers: [SlidersController],
  providers: [SlidersService],
  exports: [SlidersService],
})
export class SlidersModule {}
