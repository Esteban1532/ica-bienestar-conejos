import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

export interface Adjunto {
  filename: string;
  content: Buffer;
}

/**
 * Envío de correos (RF04, RF38, RF40).
 * Sin SMTP configurado, los correos se registran en el log para no bloquear la operación.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: nodemailer.Transporter | null;

  constructor(private readonly config: ConfigService) {
    const host = config.get<string>('SMTP_HOST');
    this.transporter = host
      ? nodemailer.createTransport({
          host,
          port: Number(config.get('SMTP_PORT') ?? 587),
          auth: { user: config.get('SMTP_USER'), pass: config.get('SMTP_PASS') },
        })
      : null;
  }

  async enviar(para: string, asunto: string, html: string, adjuntos: Adjunto[] = []): Promise<void> {
    if (!this.transporter) {
      this.logger.log(`[correo simulado] para=${para} asunto="${asunto}"\n${html.replace(/<[^>]+>/g, ' ')}`);
      return;
    }
    try {
      await this.transporter.sendMail({
        from: this.config.get('SMTP_FROM'),
        to: para,
        subject: asunto,
        html,
        attachments: adjuntos,
      });
    } catch (err) {
      this.logger.error(`No se pudo enviar correo a ${para}: ${(err as Error).message}`);
    }
  }
}
