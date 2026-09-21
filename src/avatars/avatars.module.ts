import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AvatarsController } from './avatars.controller.js';
import { AvatarsService } from './avatars.service.js';
import { TypeAvatar, TypeAvatarSchema } from '../schemas/type-avatar.schema.js';
import { ImgAvatar, ImgAvatarSchema } from '../schemas/img-avatar.schema.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: TypeAvatar.name, schema: TypeAvatarSchema },
      { name: ImgAvatar.name, schema: ImgAvatarSchema },
    ]),
  ],
  controllers: [AvatarsController],
  providers: [AvatarsService],
  exports: [AvatarsService],
})
export class AvatarsModule {}