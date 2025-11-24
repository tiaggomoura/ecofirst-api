/* eslint-disable @typescript-eslint/no-unused-vars */
import { ConflictException, Injectable } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async create(data: {
    username: string;
    password: string;
    email: string;
    phoneNumber?: string;
    name: string;
  }) {
    // Verificar se username ou email já existem
    const existingUser = await this.prisma.user.findFirst({
      where: {
        OR: [
          {
            username: data.username
          },
          { email: data.email }
        ]
      }
    });

    if (existingUser) {
      if (existingUser.username === data.username) {
        throw new ConflictException('Username já está em uso');
      }
      if (existingUser.email === data.email) {
        throw new ConflictException('Email já está em uso');
      }
    }

    // Hash da senha
    const hashedPassword = await bcrypt.hash(data.password, 10);

    // Criar usuário
    const user = await this.prisma.user.create({
      data: {
        ...data,
        password: hashedPassword
      }
    });

    // Remover senha do retorno
    const { password, ...result } = user;
    return result;
  }

  async findByUsername(username: string) {
    return this.prisma.user.findUnique({
      where: { username }
    });
  }

  async findById(id: number) {
    const user = await this.prisma.user.findUnique({
      where: { id }
    });

    if (user) {
      const { password, ...result } = user;
      return result;
    }
    return null;
  }
}
