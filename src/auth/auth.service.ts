/* eslint-disable prettier/prettier */
import {
  Injectable,
  UnauthorizedException,
  ConflictException,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import { PrismaService } from '../prisma/prisma.service';
import { TokensService } from '../tokens/tokens.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokensService,
  ) {}

  async signup(email: string, password: string, displayName?: string) {
    const exists = await this.prisma.user.findUnique({ where: { email } });
    if (exists) throw new ConflictException('Email já cadastrado');

    const passwordHash = await argon2.hash(password);
    const user = await this.prisma.user.create({
      data: {
        email,
        passwordHash,
        displayName,
        provider: 'LOCAL',
        roles: { create: [{ role: { connect: { name: 'USER' } } }] },
      },
      include: { roles: { include: { role: true } } },
    });

    const roles = user.roles.map((r) => r.role.name);
    const access_token = await this.tokens.signAccessToken({
      id: user.id,
      email: user.email,
      roles,
    });
    const refresh_token = await this.tokens.signRefreshToken(user.id);
    return { access_token, refresh_token };
  }

  async login(email: string, password: string) {
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: { roles: { include: { role: true } } },
    });
    if (!user || !user.passwordHash) throw new UnauthorizedException();

    const ok = await argon2.verify(user.passwordHash, password);
    if (!ok) throw new UnauthorizedException();

    const roles = user.roles.map((r) => r.role.name);
    const access_token = await this.tokens.signAccessToken({
      id: user.id,
      email: user.email,
      roles,
    });
    const refresh_token = await this.tokens.signRefreshToken(user.id);
    return { access_token, refresh_token };
  }

  async refresh(userId: string, rawRefresh: string) {
    const valid = await this.tokens.validateRefreshToken(userId, rawRefresh);
    if (!valid) throw new UnauthorizedException('Refresh inválido');
    await this.tokens.revokeRefreshToken(valid.id);
    const access_token = await this.tokens.signAccessToken({
      id: userId,
      email: (await this.prisma.user.findUnique({ where: { id: userId } }))!
        .email,
      roles: (await this.prisma.user.findUnique({
        where: { id: userId },
        include: { roles: { include: { role: true } } },
      }))!.roles.map((r) => r.role.name),
    });
    const refresh_token = await this.tokens.signRefreshToken(userId);
    return { access_token, refresh_token };
  }

  async logout(userId: string, rawRefresh: string) {
    const match = await this.tokens.validateRefreshToken(userId, rawRefresh);
    if (match) await this.tokens.revokeRefreshToken(match.id);
    return { ok: true };
  }

  // ===== Google (provisionar e emitir tokens próprios) =====
  async upsertGoogleUser(profile: {
    id: string;
    email: string;
    name?: string;
    picture?: string;
  }) {
    const existingByProvider = await this.prisma.user.findUnique({
      where: { providerId: profile.id },
    });
    const existingByEmail = await this.prisma.user.findUnique({
      where: { email: profile.email },
    });

    let user = existingByProvider ?? existingByEmail;
    if (!user) {
      user = await this.prisma.user.create({
        data: {
          email: profile.email,
          provider: 'GOOGLE',
          providerId: profile.id,
          displayName: profile.name,
          avatarUrl: profile.picture,
          roles: { create: [{ role: { connect: { name: 'USER' } } }] },
        },
        include: { roles: { include: { role: true } } },
      });
    } else if (!existingByProvider) {
      // vincula providerId a conta existente por email
      user = await this.prisma.user.update({
        where: { id: user.id },
        data: {
          provider: 'GOOGLE',
          providerId: profile.id,
          avatarUrl: profile.picture ?? user.avatarUrl,
        },
        include: { roles: { include: { role: true } } },
      });
    } else {
      user = await this.prisma.user.findUnique({
        where: { id: user.id },
        include: { roles: { include: { role: true } } },
      })!;
    }

    const roles = user!.roles.map((r) => r.role.name);
    const access_token = await this.tokens.signAccessToken({
      id: user!.id,
      email: user!.email,
      roles,
    });
    const refresh_token = await this.tokens.signRefreshToken(user!.id);
    return { access_token, refresh_token };
  }
}
