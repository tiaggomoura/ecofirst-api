import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as argon2 from 'argon2';
import { PrismaService } from '../prisma/prisma.service'; // ajuste o path

@Injectable()
export class TokensService {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  async signAccessToken(user: { id: string; email: string; roles: string[] }) {
    const payload = { sub: user.id, email: user.email, roles: user.roles };
    return this.jwt.signAsync(payload, {
      secret: this.config.get('JWT_ACCESS_SECRET'),
      expiresIn: this.config.get('JWT_ACCESS_TTL') ?? '15m',
    });
  }

  async signRefreshToken(userId: string) {
    const payload = { sub: userId };
    const token = await this.jwt.signAsync(payload, {
      secret: this.config.get('JWT_REFRESH_SECRET'),
      expiresIn: this.config.get('JWT_REFRESH_TTL') ?? '30d',
    });
    const hash = await argon2.hash(token);
    await this.prisma.refreshToken.create({ data: { userId, hash } });
    return token;
  }

  async rotateRefreshToken(userId: string) {
    // invalidar todos os refresh tokens desse user, ou só o em uso (sua escolha)
    await this.prisma.refreshToken.updateMany({
      where: { userId },
      data: { valid: false },
    });
    return this.signRefreshToken(userId);
  }

  async validateRefreshToken(userId: string, rawToken: string) {
    const list = await this.prisma.refreshToken.findMany({
      where: { userId, valid: true },
    });
    for (const rt of list) {
      if (await argon2.verify(rt.hash, rawToken)) {
        return rt;
      }
    }
    return null;
  }

  async revokeRefreshToken(id: string) {
    await this.prisma.refreshToken.update({
      where: { id },
      data: { valid: false },
    });
  }
}
