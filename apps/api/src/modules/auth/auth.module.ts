import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { TokenService } from './token.service';
import { JwtStrategy } from './strategies/jwt.strategy';
import { AppConfig } from '../../config/configuration';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      useFactory: (cfg: AppConfig) => ({
        secret: cfg.jwt.accessSecret,
        signOptions: { expiresIn: cfg.jwt.accessTtl },
      }),
      inject: [AppConfig],
    }),
    NotificationsModule,
  ],
  controllers: [AuthController],
  providers: [AuthService, TokenService, JwtStrategy, AppConfig],
  exports: [AuthService, TokenService, JwtStrategy, JwtModule, PassportModule],
})
export class AuthModule {}
