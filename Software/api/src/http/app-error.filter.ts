import { Catch, HttpException, Logger, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import type { Response } from 'express';
import { AppError, ERROR_STATUS } from './app-error.ts';

/** Traduce lo que lanzan NestJS y Express antes de llegar a un controlador; lo demás es una falla nuestra. */
function toAppError(exception: unknown): AppError {
  if (exception instanceof AppError) return exception;
  const status =
    exception instanceof HttpException ? exception.getStatus() : (exception as { status?: unknown } | null)?.status;
  if (status === 404) return new AppError('no-encontrado', 'Esta dirección no existe.');
  if (status === 413) return new AppError('cuerpo-demasiado-grande', 'La petición es demasiado grande.');
  if (typeof status === 'number' && status >= 400 && status < 500) {
    return new AppError('solicitud-invalida', 'La petición no es válida.');
  }
  return new AppError('error-interno', 'Ocurrió un error inesperado. Intenta de nuevo.', { cause: exception });
}

/** Responde todos los errores con el formato del contrato, sin revelar el detalle de las fallas internas. */
@Catch()
export class AppErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger('Errores');

  catch(exception: unknown, host: ArgumentsHost): void {
    const { code, message, cause } = toAppError(exception);
    const status = ERROR_STATUS[code];
    if (status >= 500) this.logger.error(cause instanceof Error ? cause.stack : (cause ?? message));
    host.switchToHttp().getResponse<Response>().status(status).json({ error: { code, message } });
  }
}
