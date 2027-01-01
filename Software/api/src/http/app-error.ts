/** Códigos de error del contrato y el estado HTTP con que se responden. Cada módulo agrega aquí los suyos. */
export const ERROR_STATUS = {
  'solicitud-invalida': 400,
  'no-encontrado': 404,
  'cuerpo-demasiado-grande': 413,
  'error-interno': 500,
  'servicio-no-disponible': 503,
} as const;

export type ErrorCode = keyof typeof ERROR_STATUS;

/**
 * Error previsto por el contrato. Los casos de uso lo lanzan sin saber de HTTP.
 * La pantalla muestra `message` tal cual; `cause` queda solo en el registro del servidor.
 */
export class AppError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
  }
}
