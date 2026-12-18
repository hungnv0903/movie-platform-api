import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { UsersController } from './users.controller.js';
import { UsersService } from './users.service.js';
import { User, UserSchema } from '../schemas/user.schema.js';
import { Movie, MovieSchema } from '../schemas/movie.schema.js';
import { AuthModule } from '../auth/auth.module.js';
import { RoleGuard } from '../auth/role.guard.js';

@Module({
  imports: [
    AuthModule,
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: Movie.name, schema: MovieSchema },
    ]),
  ],
  controllers: [UsersController],
  providers: [UsersService, RoleGuard],
  exports: [UsersService],
})
export class UsersModule {}
