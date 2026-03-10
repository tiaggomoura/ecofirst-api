import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import type { StringValue } from 'ms';
import { UsersModule } from 'src/users/users.module';
import { AuthController } from './auth.comtroller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './strategies/jwt.strategy';

function resolveJwtExpiration(): number | StringValue {
  const raw = process.env.JWT_ACCESS_TTL ?? process.env.JWT_EXPIRATION;

  if (!raw) return '60m';

  const value = raw.trim();
  if (!value) return '60m';

  return /^\d+$/.test(value) ? Number(value) : (value as StringValue);
}

@Module({
  imports: [
    UsersModule,
    PassportModule,
    JwtModule.register({
      secret:
        process.env.JWT_SECRET?.trim() || 'dev-only-jwt-secret-change-me',
      signOptions: {
        expiresIn: resolveJwtExpiration()
      }
    })
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy],
  exports: [AuthService]
})
export class AuthModule {}
