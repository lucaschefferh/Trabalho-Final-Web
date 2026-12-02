import { Test } from '@nestjs/testing';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { MeController } from '../../src/controllers/me.controller.js';
import { MeService } from '../../src/services/me.service.js';

// Garante que o Swagger documenta o gerenciamento de perfil: rotas, respostas e o corpo.
describe('Swagger: /me', async () => {
  const moduleRef = await Test.createTestingModule({
    controllers: [MeController],
    providers: [{ provide: MeService, useValue: {} }],
  }).compile();
  const app = moduleRef.createNestApplication();
  const doc = SwaggerModule.createDocument(
    app,
    new DocumentBuilder().addBearerAuth().build(),
  );
  const schemas = doc.components?.schemas ?? {};

  it('expõe as rotas de perfil, senha e endereços', () => {
    expect(doc.paths['/me']).toHaveProperty('patch');
    expect(doc.paths['/me/password']).toHaveProperty('put');
    expect(doc.paths['/me/addresses/{id}']).toHaveProperty('put');
    expect(doc.paths['/me/addresses/{id}']).toHaveProperty('delete');
  });

  it('documenta os códigos de resposta da troca de senha', () => {
    const op = doc.paths['/me/password'].put!;
    expect(Object.keys(op.responses)).toEqual(
      expect.arrayContaining(['204', '400', '401', '403']),
    );
    expect(op.security).toEqual([{ bearer: [] }]);
  });

  it('descreve o corpo da troca de senha sem expor exemplo de segredo', () => {
    const body = schemas.ChangePasswordDto as {
      required: string[];
      properties: Record<string, { format?: string }>;
    };
    expect(body.required).toEqual(['currentPassword', 'newPassword']);
    expect(body.properties.newPassword.format).toBe('password');
  });

  it('o perfil só aceita nome e telefone, ambos opcionais', () => {
    const body = schemas.UpdateProfileDto as {
      required?: string[];
      properties: Record<string, unknown>;
    };
    expect(Object.keys(body.properties).sort()).toEqual(['name', 'phone']);
    expect(body.required ?? []).toEqual([]);
  });
});
