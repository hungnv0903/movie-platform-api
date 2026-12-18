import { Module, Global } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { JwtStrategy } from './jwt.strategy.js';
import { User, UserSchema } from '../schemas/user.schema.js';

@Global()
@Module({
  imports: [
    MongooseModule.forFeature([{ name: User.name, schema: UserSchema }]),
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<string>('JWT_SECRET'),
        signOptions: {
          expiresIn: configService.getOrThrow<string | number>('JWT_ACCESS_TOKEN_EXPIRES_IN', '15m') as any,
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    JwtStrategy,
    {
      provide: 'REFRESH_TOKEN_SERVICE',
      useFactory: (configService: ConfigService) =>
        new JwtService({
          secret:
            configService.get<string>('JWT_REFRESH_SECRET') ||
            configService.getOrThrow<string>('JWT_SECRET'),
          signOptions: {
            expiresIn: configService.get<string | number>('JWT_REFRESH_TOKEN_EXPIRES_IN', '7d') as any,
          },
        }),
      inject: [ConfigService],
    },
  ],
  exports: [JwtModule, PassportModule, AuthService, 'REFRESH_TOKEN_SERVICE'],
})
export class AuthModule {}
